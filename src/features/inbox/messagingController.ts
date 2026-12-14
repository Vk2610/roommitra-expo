import { AppState } from 'react-native';
import { create } from 'zustand';
import { useAuthStore } from '@/src/store/authStore';
import { registerSensitiveDraftClear } from '@/src/lib/mediaPickers';
import { realtimeManager, useRealtimeState } from '@/src/lib/realtime/realtimeManager';
import type { MessageEvent, ReadReceiptEvent } from '@/src/lib/realtime/realtimeTypes';
import { generateMessIdempotencyKey } from '../mess/messPublication';
import { isMessListingId } from '../mess/types';
import { useVisitsRevision } from '../rooms/visitsResource';
import { useInboxResource } from './inboxResource';
import { useChatRevision } from './chatResource';
import { useAlertBannerStore } from '@/src/store/alertBannerStore';
import { inboxApi } from './inboxApi';
import type { HistoryMessage, Conversation } from './types';
export interface PendingMessage {
  clientMessageId: string;
  conversationId: string;
  body: string;
  localCreatedAt: string;
  state: 'SENDING' | 'FAILED' | 'UNCERTAIN';
}
interface MessagingState {
  owner: object | null;
  canonical: Record<string, HistoryMessage[]>;
  pending: Record<string, PendingMessage>;
  drafts: Record<string, string>;
  error: string | null;
}
export const useMessagingState = create<MessagingState>(() => ({
  owner: null,
  canonical: {},
  pending: {},
  drafts: {},
  error: null,
}));
let active: string | null = null,
  readTimer: ReturnType<typeof setTimeout> | undefined,
  inboxTimer: ReturnType<typeof setTimeout> | undefined,
  epoch = 0;
export function getActiveConversationId(): string | null {
  return active;
}
const ackTimers = new Map<string, ReturnType<typeof setTimeout>>(),
  readMarkers = new Map<string, string>(),
  seen = new Set<string>();
const seenReceipts = new Set<string>();
let inboxFlight: Promise<Conversation[]> | null = null;
let inboxDirty = false;
function current(owner: object | null) {
  return (
    !!owner &&
    useMessagingState.getState().owner === owner &&
    useAuthStore.getState().user === owner &&
    useAuthStore.getState().isAuthenticated
  );
}
function mergeRows(old: HistoryMessage[], next: HistoryMessage[], live = false) {
  const map = new Map(old.map((m) => [m.id, m]));
  for (const m of next) {
    const existing = map.get(m.id);
    map.set(m.id, existing ? { ...(live ? m : existing), isRead: existing.isRead || m.isRead } : m);
  }
  return [...map.values()].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id)
  );
}
function clear() {
  epoch++;
  clearTimeout(readTimer);
  clearTimeout(inboxTimer);
  for (const t of ackTimers.values()) clearTimeout(t);
  ackTimers.clear();
  readMarkers.clear();
  seen.clear();
  seenReceipts.clear();
  inboxFlight = null;
  inboxDirty = false;
  active = null;
  useInboxResource.setState({ collection: null });
  useMessagingState.setState({
    owner: null,
    canonical: {},
    pending: {},
    drafts: {},
    error: null,
  });
}
export async function refreshMessagingInbox(owner: object): Promise<Conversation[]> {
  if (!current(owner)) throw new Error('Session changed.');
  if (inboxFlight) return inboxFlight;
  const generation = epoch;
  const request: Promise<Conversation[]> = inboxApi
    .list()
    .then((rows) => {
      if (current(owner) && generation === epoch) {
        useInboxResource.setState({ collection: { owner, rows } });
        useAlertBannerStore
          .getState()
          .setUnreadInboxCount(rows.reduce((n, c) => n + c.unreadCount, 0));
      }
      return rows;
    })
    .finally(() => {
      if (inboxFlight === request) {
        inboxFlight = null;
        if (inboxDirty && current(owner)) {
          inboxDirty = false;
          refreshInboxSoon();
        }
      }
    });
  inboxFlight = request;
  return request;
}
function refreshInboxSoon() {
  if (inboxFlight) inboxDirty = true;
  clearTimeout(inboxTimer);
  const owner = useMessagingState.getState().owner,
    generation = epoch;
  inboxTimer = setTimeout(() => {
    if (owner && current(owner) && epoch === generation)
      void refreshMessagingInbox(owner).catch(() => {});
  }, 250);
}
function readSoon() {
  clearTimeout(readTimer);
  const owner = useMessagingState.getState().owner,
    conversationId = active,
    generation = epoch;
  readTimer = setTimeout(() => {
    if (
      !owner ||
      !conversationId ||
      !current(owner) ||
      epoch !== generation ||
      active !== conversationId ||
      AppState.currentState !== 'active' ||
      useRealtimeState.getState().state !== 'CONNECTED'
    )
      return;
    const user = useAuthStore.getState().user!;
    const rows = useMessagingState.getState().canonical[conversationId] ?? [];
    const incoming = rows.filter(
      (m) => !m.isRead && (m.senderType === 'SYSTEM' || m.senderUserId !== user.id)
    );
    const marker = incoming[incoming.length - 1];
    if (!marker || readMarkers.get(conversationId) === marker.id) return;
    readMarkers.set(conversationId, marker.id);
    void realtimeManager
      .publish('/app/chat.read', { conversationId, upToMessageId: marker.id })
      .then(() => {
        if (current(owner) && epoch === generation) refreshInboxSoon();
      })
      .catch(() => {
        if (current(owner) && epoch === generation) readMarkers.delete(conversationId);
      });
  }, 250);
}
function message(event: MessageEvent) {
  const owner = useMessagingState.getState().owner;
  if (!current(owner)) return;
  const user = useAuthStore.getState().user!;
  const row: HistoryMessage = { ...event, visitCard: event.visitCard ?? null };
  useMessagingState.setState((s) => {
    const pending = { ...s.pending };
    if (event.senderType === 'USER' && event.senderUserId === user.id && event.clientMessageId) {
      const candidate = pending[event.clientMessageId];
      if (candidate?.conversationId === event.conversationId) {
        delete pending[event.clientMessageId];
        clearTimeout(ackTimers.get(event.clientMessageId));
        ackTimers.delete(event.clientMessageId);
      }
    }
    return {
      canonical: {
        ...s.canonical,
        [event.conversationId]: mergeRows(s.canonical[event.conversationId] ?? [], [row], true),
      },
      pending,
    };
  });
  if (!seen.has(event.id)) {
    seen.add(event.id);
    refreshInboxSoon();
    if (event.senderType === 'SYSTEM') {
      useVisitsRevision.getState().invalidate();
      useChatRevision.getState().invalidate();
    }
  }
  if (active === event.conversationId) readSoon();
}
function receipt(event: ReadReceiptEvent) {
  const key = JSON.stringify(event);
  if (seenReceipts.has(key)) return;
  seenReceipts.add(key);
  const owner = useMessagingState.getState().owner;
  if (!current(owner)) return;
  refreshInboxSoon();
  const user = useAuthStore.getState().user!;
  if (event.readByUserId === user.id) return;
  const rows = useMessagingState.getState().canonical[event.conversationId] ?? [],
    boundary = rows.find((m) => m.id === event.upToMessageId);
  if (!boundary) {
    if (active === event.conversationId) useChatRevision.getState().invalidate();
    return;
  }
  useMessagingState.setState((s) => ({
    canonical: {
      ...s.canonical,
      [event.conversationId]: (s.canonical[event.conversationId] ?? []).map((m) =>
        m.senderType === 'USER' &&
        m.senderUserId === user.id &&
        Date.parse(m.createdAt) <= Date.parse(boundary.createdAt)
          ? { ...m, isRead: true }
          : m
      ),
    },
  }));
}
async function publishPending(p: PendingMessage) {
  const owner = useMessagingState.getState().owner,
    generation = epoch;
  if (!current(owner) || useRealtimeState.getState().state !== 'CONNECTED')
    throw new Error('Connection is not ready.');
  useMessagingState.setState((s) => ({
    pending: { ...s.pending, [p.clientMessageId]: { ...p, state: 'SENDING' } },
    error: null,
  }));
  try {
    await realtimeManager.publish('/app/chat.send', {
      conversationId: p.conversationId,
      body: p.body,
      clientMessageId: p.clientMessageId,
    });
    if (!current(owner) || epoch !== generation) return;
    if (useMessagingState.getState().pending[p.clientMessageId]) {
      clearTimeout(ackTimers.get(p.clientMessageId));
      ackTimers.set(
        p.clientMessageId,
        setTimeout(() => {
          if (!current(owner) || epoch !== generation) return;
          useMessagingState.setState((s) => ({
            pending: s.pending[p.clientMessageId]
              ? {
                  ...s.pending,
                  [p.clientMessageId]: { ...s.pending[p.clientMessageId], state: 'UNCERTAIN' },
                }
              : s.pending,
            error: 'Message confirmation is missing. Retry manually with its original identifier.',
          }));
          if (active === p.conversationId) useChatRevision.getState().invalidate();
        }, 30000)
      );
    }
  } catch {
    if (current(owner) && epoch === generation)
      useMessagingState.setState((s) => ({
        pending: s.pending[p.clientMessageId]
          ? {
              ...s.pending,
              [p.clientMessageId]: { ...s.pending[p.clientMessageId], state: 'UNCERTAIN' },
            }
          : s.pending,
        error: 'Sending could not be confirmed. Your original message identifier was retained.',
      }));
    throw new Error('Sending could not be confirmed.');
  }
}
export const messagingController = {
  mergeHistory(owner: object, id: string, rows: HistoryMessage[]) {
    if (!current(owner)) return;
    useMessagingState.setState((s) => ({
      canonical: { ...s.canonical, [id]: mergeRows(s.canonical[id] ?? [], rows) },
    }));
    if (active === id) readSoon();
  },
  focus(owner: object, id: string) {
    if (!current(owner)) return () => {};
    active = id;
    readSoon();
    return () => {
      if (active === id) {
        active = null;
        clearTimeout(readTimer);
      }
    };
  },
  draft(owner: object, id: string, value: string) {
    if (current(owner))
      useMessagingState.setState((s) => ({ drafts: { ...s.drafts, [id]: value } }));
  },
  async send(owner: object, id: string) {
    if (
      !current(owner) ||
      active !== id ||
      !isMessListingId(id) ||
      AppState.currentState !== 'active' ||
      useRealtimeState.getState().state !== 'CONNECTED'
    )
      return;
    const body = useMessagingState.getState().drafts[id] ?? '';
    if (!body.trim() || body.length > 1000) {
      useMessagingState.setState({ error: 'Enter a message of 1 to 1000 characters.' });
      return;
    }
    const p: PendingMessage = {
      conversationId: id,
      body: body.trim(),
      clientMessageId: generateMessIdempotencyKey(),
      localCreatedAt: new Date().toISOString(),
      state: 'SENDING',
    };
    // Reserve the draft synchronously before awaiting transport, blocking repeated taps.
    useMessagingState.setState((s) => ({ drafts: { ...s.drafts, [id]: '' } }));
    try {
      await publishPending(p);
    } catch {
      if (current(owner) && !useMessagingState.getState().pending[p.clientMessageId])
        useMessagingState.setState((s) => ({
          drafts: s.drafts[id] ? s.drafts : { ...s.drafts, [id]: body },
        }));
    }
  },
  async retry(owner: object, key: string) {
    if (!current(owner)) return;
    const p = useMessagingState.getState().pending[key];
    if (!p || p.state === 'SENDING' || active !== p.conversationId) return;
    try {
      await publishPending(p);
    } catch {
      /* Retain original key and feedback. */
    }
  },
  start() {
    let disposers: Array<() => void> = [];
    const bind = () => {
      for (const dispose of disposers) dispose();
      disposers = [];
      const owner = useAuthStore.getState().user;
      clear();
      if (!owner || !useAuthStore.getState().isAuthenticated) return;
      useMessagingState.setState({ owner });
      disposers = [
        realtimeManager.subscribe('messages', message),
        realtimeManager.subscribe('receipts', receipt),
        realtimeManager.subscribe('errors', () => {
          if (current(owner)) {
            useMessagingState.setState({
              error:
                'The server reported a messaging error. Message-level correlation is unavailable.',
            });
            refreshInboxSoon();
          }
        }),
      ];
    };
    bind();
    let owner = useAuthStore.getState().user;
    const auth = useAuthStore.subscribe((s) => {
      if (s.user !== owner) {
        owner = s.user;
        bind();
      }
    });
    const connection = useRealtimeState.subscribe((s) => {
      if (s.state === 'CONNECTED') {
        readMarkers.clear();
        readSoon();
      } else {
        useMessagingState.setState((s) => ({
          pending: Object.fromEntries(
            Object.entries(s.pending).map(([id, p]) => [
              id,
              p.state === 'SENDING' ? { ...p, state: 'UNCERTAIN' } : p,
            ])
          ),
        }));
      }
    });
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') readSoon();
      else clearTimeout(readTimer);
    });
    const sensitive = registerSensitiveDraftClear(clear);
    return () => {
      auth();
      connection();
      app.remove();
      sensitive();
      for (const dispose of disposers) dispose();
      clear();
    };
  },
};
