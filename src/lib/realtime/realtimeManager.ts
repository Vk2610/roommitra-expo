import { AppState } from 'react-native';
import { GraphQLApiError, recoverAuthentication } from '../graphqlClient';
import type { Client, StompSubscription } from '@stomp/stompjs';
import { create } from 'zustand';
import { useAuthStore } from '@/src/store/authStore';
import { registerSensitiveDraftClear } from '../mediaPickers';
import { getSessionRevision, tokenStorage, subscribeTokenChanges } from '../tokenStorage';
import { isMockMode, assertRealSessionSafe, mockSessionEpoch } from '@/src/mocks/mockConfig';
import { useInboxResource } from '@/src/features/inbox/inboxResource';
import { useChatRevision } from '@/src/features/inbox/chatResource';
import { createStompClient } from './stompClient';
import { parseEvent } from './realtimeValidation';
import type { ConnectionState, RealtimeEvents } from './realtimeTypes';
export const useRealtimeState = create<{
  state: ConnectionState;
  error: string | null;
  transport: 'native' | 'mock' | null;
}>(() => ({ state: 'DISCONNECTED', error: null, transport: null }));
const destinations = {
  messages: '/user/queue/messages',
  receipts: '/user/queue/read-receipts',
  notifications: '/user/queue/notifications',
  errors: '/user/queue/errors',
} as const;
type Listener = { owner: object; channel: keyof RealtimeEvents; receive: (value: never) => void };
const listeners = new Set<Listener>();
let unsubscribeMockMessages: (() => void) | null = null;
let unsubscribeMockNotifications: (() => void) | null = null;
let client: Client | null = null,
  subscriptions: StompSubscription[] = [],
  generation = 0,
  chain = Promise.resolve(),
  session: object | null = null,
  started = false,
  foreground = true,
  hadConnection = false;
const status = (state: ConnectionState, error: string | null = null) =>
  useRealtimeState.setState({ state, error });
function eligible() {
  const s = useAuthStore.getState();
  return s.isHydrated && s.isAuthenticated && !s.isGuest && !!s.user && foreground;
}
function disconnect() {
  unsubscribeMockMessages?.();
  unsubscribeMockMessages = null;
  unsubscribeMockNotifications?.();
  unsubscribeMockNotifications = null;
  generation++;
  const previous = client;
  client = null;
  for (const subscription of subscriptions) {
    try {
      subscription.unsubscribe();
    } catch {
      /* Socket may already be gone. */
    }
  }
  subscriptions = [];
  if (previous) {
    previous.connectHeaders = {};
    previous.reconnectDelay = 0;
  }
  chain = chain
    .then(async () => {
      if (previous) await previous.deactivate({ force: true });
    })
    .catch(() => {});
  status('DISCONNECTED');
  useRealtimeState.setState({ transport: null });
  return chain;
}
function authFailure(owner: object, epoch: number) {
  if (epoch !== generation || useAuthStore.getState().user !== owner) return;
  void disconnect();
  recoverAuthentication(new GraphQLApiError('Your session expired. Please log in again.', {
    errorCode: 'UNAUTHENTICATED', sessionRevision: getSessionRevision(),
  }));
}
function deliver<K extends keyof RealtimeEvents>(
  channel: K,
  event: RealtimeEvents[K],
  owner: object
) {
  for (const listener of [...listeners])
    if (listener.owner === owner && listener.channel === channel) {
      try {
        listener.receive(event as never);
      } catch {
        /* Feature listeners cannot break transport. */
      }
    }
}
function reconcile() {
  const owner = useAuthStore.getState().user;
  if (owner !== session) {
    listeners.clear();
    session = owner;
    hadConnection = false;
  }
  const teardown = disconnect(),
    epoch = generation;
  if (!started || !eligible() || !owner) return;
  const mock = isMockMode(),
    mockEpoch = mock ? mockSessionEpoch() : null;
  const current = () =>
    started &&
    eligible() &&
    epoch === generation &&
    useAuthStore.getState().user === owner &&
    isMockMode() === mock &&
    (!mock || mockSessionEpoch() === mockEpoch);
  chain = teardown
    .then(async () => {
      if (!current()) return;
      useRealtimeState.setState({ transport: mock ? 'mock' : 'native' });
      status(hadConnection ? 'RECONNECTING' : 'CONNECTING');
      if (mock) {
        const {
          subscribeMockMessages,
          subscribeMockNotifications,
          isMockMessageRead,
        } = await import('@/src/mocks/mockMessaging');
        if (!current()) return;
        unsubscribeMockMessages = subscribeMockMessages((message) => {
          if (!current()) return;
          const event = parseEvent(
            'messages',
            JSON.stringify({
              id: message.id,
              conversationId: message.conversationId,
              senderUserId: message.senderType === 'SYSTEM' ? null : message.senderId,
              senderType: message.senderType ?? 'USER',
              body: message.text,
              isRead: isMockMessageRead(message, owner.id),
              clientMessageId: message.clientMessageId,
              createdAt: message.createdAt,
              visitCard: message.visitCard ?? null,
            })
          );
          if (event) deliver('messages', event, owner);
        });
        unsubscribeMockNotifications = subscribeMockNotifications((notification) => {
          if (!current()) return;
          const event = parseEvent('notifications', JSON.stringify(notification));
          if (event) deliver('notifications', event, owner);
        });
        const recovery = hadConnection;
        status('CONNECTED');
        hadConnection = true;
        if (recovery) {
          useInboxResource.getState().invalidate();
          useChatRevision.getState().invalidate();
        }
        return;
      }
      assertRealSessionSafe();
      const next = createStompClient();
      client = next;
      next.beforeConnect = async () => {
        if (!current()) {
          void next.deactivate({ force: true });
          return;
        }
        let token: string | null;
        try {
          token = await tokenStorage.getAccessToken();
        } catch {
          if (current()) {
            void next.deactivate({ force: true });
            void disconnect();
            status('ERROR', 'Unable to retrieve realtime session credentials.');
          }
          return;
        }
        if (!current()) {
          void next.deactivate({ force: true });
          return;
        }
        if (!token || token.startsWith('roommitra-dev-mock-')) {
          void next.deactivate({ force: true });
          void disconnect();
          status('ERROR', 'No eligible realtime access token.');
          return;
        }
        next.connectHeaders = { Authorization: `Bearer ${token}` };
        status(hadConnection ? 'RECONNECTING' : 'CONNECTING');
      };
      next.onConnect = () => {
        next.connectHeaders = {};
        if (!current()) {
          void next.deactivate({ force: true });
          return;
        }
        subscriptions = [];
        try {
          for (const channel of Object.keys(destinations) as (keyof RealtimeEvents)[]) {
            subscriptions.push(
              next.subscribe(destinations[channel], (frame) => {
                if (!current()) return;
                const event = parseEvent(channel, frame.body);
                if (!event) return;
                if (
                  channel === 'errors' &&
                  (event as RealtimeEvents['errors']).errorCode === 'UNAUTHENTICATED'
                ) {
                  authFailure(owner, epoch);
                  return;
                }
                deliver(channel, event, owner);
              })
            );
          }
        } catch {
          void disconnect();
          status('ERROR', 'Unable to subscribe to private realtime queues.');
          return;
        }
        const recovery = hadConnection;
        hadConnection = true;
        status('CONNECTED');
        if (recovery) {
          useInboxResource.getState().invalidate();
          useChatRevision.getState().invalidate();
        }
      };
      next.onWebSocketClose = () => {
        next.connectHeaders = {};
        subscriptions = [];
        if (current()) status('RECONNECTING', 'Realtime connection interrupted.');
      };
      next.onWebSocketError = () => {
        if (current()) status('ERROR', 'Realtime transport unavailable.');
      };
      next.onStompError = (frame) => {
        if (!current()) return;
        const payload = parseEvent('errors', frame.body);
        if (
          payload?.errorCode === 'UNAUTHENTICATED' ||
          frame.headers['errorCode'] === 'UNAUTHENTICATED'
        ) {
          authFailure(owner, epoch);
          return;
        }
        // Unknown protocol failures may be authorization/configuration errors; stop instead of looping.
        void disconnect();
        status(
          'ERROR',
          'Realtime protocol rejected the connection. Please retry after session/configuration recovery.'
        );
      };
      next.activate();
    })
    .catch(() => {
      if (current()) {
        void disconnect();
        status(
          'ERROR',
          'Realtime unavailable. Check backend configuration and native text encoding support.'
        );
      }
    });
}
export const realtimeManager = {
  async publish(
    destination: '/app/chat.send' | '/app/chat.read',
    payload: {
      conversationId: string;
      body?: string;
      clientMessageId?: string;
      upToMessageId?: string | null;
    }
  ): Promise<void> {
    if (!['/app/chat.send', '/app/chat.read'].includes(destination))
      throw new Error('Unsupported realtime destination.');
    const owner = useAuthStore.getState().user,
      epoch = generation,
      mock = isMockMode(),
      mockEpoch = mock ? mockSessionEpoch() : undefined;
    if (
      !owner ||
      owner !== session ||
      !eligible() ||
      useRealtimeState.getState().state !== 'CONNECTED'
    )
      throw new Error('Realtime transport is not ready.');
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        payload.conversationId
      )
    )
      throw new Error('Invalid conversation.');
    if (
      destination === '/app/chat.send' &&
      (typeof payload.body !== 'string' ||
        !payload.body.trim() ||
        payload.body.length > 1000 ||
        typeof payload.clientMessageId !== 'string' ||
        payload.clientMessageId.length > 80)
    )
      throw new Error('Invalid message payload.');
    if (
      destination === '/app/chat.read' &&
      payload.upToMessageId != null &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.upToMessageId)
    )
      throw new Error('Invalid canonical read marker.');
    if (mock) {
      const { mockRealtimePublish } = await import('@/src/mocks/mockApi');
      let result: Awaited<ReturnType<typeof mockRealtimePublish>>;
      try {
        result = await mockRealtimePublish(destination, payload, mockEpoch);
      } catch (error) {
        if (epoch === generation && useAuthStore.getState().user === owner) {
          const code = (error as { errorCode?: string }).errorCode;
          if (code === 'UNAUTHENTICATED') authFailure(owner, epoch);
          else if (code === 'NETWORK_ERROR') {
            void disconnect();
            status(
              'ERROR',
              'Simulated transport interruption. Reconnect after restoring the mock scenario.'
            );
          } else {
            const event = parseEvent(
              'errors',
              JSON.stringify({
                errorCode: code ?? 'INTERNAL_ERROR',
                message: 'Simulated messaging request failed.',
                timestamp: new Date().toISOString(),
              })
            );
            if (event) deliver('errors', event, owner);
          }
        }
        throw new Error('Mock messaging request could not be confirmed.');
      }
      if (
        epoch !== generation ||
        useAuthStore.getState().user !== owner ||
        !eligible() ||
        !isMockMode() ||
        mockSessionEpoch() !== mockEpoch
      )
        return;
      if (result.message) {
        const event = parseEvent('messages', JSON.stringify(result.message));
        if (event) {
          deliver('messages', event, owner);
          if (result.duplicate) deliver('messages', event, owner);
        }
      }
      if (result.receipt && result.receipt.readByUserId !== owner.id) {
        const event = parseEvent('receipts', JSON.stringify(result.receipt));
        if (event) deliver('receipts', event, owner);
      }
      return;
    }
    if (!client?.connected || isMockMode()) throw new Error('Realtime disconnected.');
    client.publish({
      destination,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },
  subscribe<K extends keyof RealtimeEvents>(
    channel: K,
    receive: (event: RealtimeEvents[K]) => void
  ) {
    const owner = useAuthStore.getState().user;
    if (!owner) return () => {};
    const listener: Listener = { owner, channel, receive: receive as (v: never) => void };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  reconnect() {
    reconcile();
  },
  start() {
    if (started) return () => {};
    started = true;
    foreground = AppState.currentState === 'active';
    let previous = useAuthStore.getState();
    const unsubscribeAuth = useAuthStore.subscribe((next) => {
      if (
        next.user !== previous.user ||
        next.isAuthenticated !== previous.isAuthenticated ||
        next.isGuest !== previous.isGuest ||
        next.isHydrated !== previous.isHydrated
      ) {
        previous = next;
        reconcile();
      } else previous = next;
    });
    const unsubscribeTokens = subscribeTokenChanges(() => reconcile());
    const unsubscribeSensitive = registerSensitiveDraftClear(() => {
      listeners.clear();
      void disconnect();
    });
    const app = AppState.addEventListener('change', (state) => {
      const next = state === 'active';
      if (next === foreground) return;
      foreground = next;
      reconcile();
    });
    reconcile();
    return () => {
      started = false;
      unsubscribeAuth();
      unsubscribeTokens();
      unsubscribeSensitive();
      app.remove();
      listeners.clear();
      session = null;
      hadConnection = false;
      void disconnect();
    };
  },
};
