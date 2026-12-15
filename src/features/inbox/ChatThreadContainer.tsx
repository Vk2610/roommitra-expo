import { messagingController, useMessagingState } from './messagingController';
import { useRealtimeState } from '@/src/lib/realtime/realtimeManager';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAuthStore } from '@/src/store/authStore';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { isMessListingId } from '../mess/types';
import { visitApi } from '../rooms/visitApi';
import type { VisitRequest } from '../rooms/visitTypes';
import { useVisitsRevision } from '../rooms/visitsResource';
import { VisitActionConfirmation } from '../rooms/components/VisitActionConfirmation';
import { ChatThreadScreen, type ChatThreadDisplayItem } from './ChatThreadScreen';
import { inboxApi } from './inboxApi';
import { useInboxResource } from './inboxResource';
import { useChatRevision } from './chatResource';
import { mapHistory } from './chatMapping';
import type { Conversation, HistoryMessage } from './types';
type Action = 'accept' | 'reschedule' | 'cancel';
export function ChatThreadContainer() {
  const messaging = useMessagingState();
  const connection = useRealtimeState();
  const params = useLocalSearchParams<{ id?: string | string[] }>(),
    id = typeof params.id === 'string' ? params.id : '';
  const owner = useAuthStore((s) => s.user),
    auth = useAuthStore((s) => s.isAuthenticated),
    revision = useChatRevision((s) => s.revision);
  const [state, setState] = useState<{
    owner: typeof owner;
    id: string;
    conversation: Conversation | null;
    messages: HistoryMessage[];
    visits: VisitRequest[];
  }>({ owner, id, conversation: null, messages: [], visits: [] });
  const [loading, setLoading] = useState(true),
    [error, setError] = useState<string | null>(null),
    [busy, setBusy] = useState<string | null>(null),
    [actionError, setActionError] = useState<string | null>(null),
    [dialog, setDialog] = useState<{ visitId: string; mode: 'cancel' | 'reschedule' } | null>(null);
  const focused = useRef(false),
    lastRealtimeRevision = useRef(revision);
  const fetching = useRef<{ owner: object; id: string; generation: number; again: boolean } | null>(
    null
  );
  const life = useRef(0),
    seq = useRef(0),
    lock = useRef(false),
    uncertain = useRef(new Set<string>()),
    view = useRef({ owner, id });
  view.current = { owner, id };
  const valid = (generation: number) =>
    generation === life.current &&
    view.current.id === id &&
    view.current.owner === owner &&
    useAuthStore.getState().user === owner &&
    useAuthStore.getState().isAuthenticated;
  const load = useCallback(async (): Promise<void> => {
    if (!auth || !owner || !isMessListingId(id)) {
      setLoading(false);
      setError('Invalid conversation.');
      return;
    }
    const previous = fetching.current;
    if (previous?.owner === owner && previous.id === id && previous.generation === life.current) {
      previous.again = true;
      return;
    }
    const flight = { owner, id, generation: life.current, again: false };
    fetching.current = flight;
    const generation = life.current,
      request = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const pending = useInboxResource.getState().pending;
      let conversation =
        pending?.owner === owner && pending.conversation.id === id ? pending.conversation : null;
      if (!conversation) conversation = (await inboxApi.list()).find((c) => c.id === id) ?? null;
      if (!valid(generation) || request !== seq.current) return;
      if (!conversation) throw new Error('Conversation unavailable or not accessible.');
      const messages = await inboxApi.messages(id);
      if (!valid(generation) || request !== seq.current) return;
      let visits: VisitRequest[] = [];
      try {
        visits = await visitApi.myScheduled();
      } catch {
        /* History remains readable; no lifecycle authorization without current visits. */
      }
      if (!valid(generation) || request !== seq.current) return;
      messagingController.mergeHistory(owner, id, messages);
      setState({ owner, id, conversation, messages, visits });
      if (
        useInboxResource.getState().pending === pending &&
        pending?.owner === owner &&
        pending.conversation.id === id
      )
        useInboxResource.setState({ pending: null });
    } catch (e) {
      if (!valid(generation) || request !== seq.current) return;
      setError(e instanceof Error ? e.message : 'Unable to load history.');
      if (isGraphQLApiError(e) && ['FORBIDDEN', 'NOT_FOUND'].includes(e.errorCode ?? '')) {
        setState({ owner, id, conversation: null, messages: [], visits: [] });
        useInboxResource.getState().invalidate();
        router.replace('/inbox');
      }
    } finally {
      if (valid(generation) && request === seq.current) setLoading(false);
      if (fetching.current === flight) {
        fetching.current = null;
        if (flight.again && valid(generation) && focused.current) void load();
      }
    }
  }, [owner, auth, id]);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      life.current++;
      lock.current = false;
      setBusy(null);
      setDialog(null);
      setActionError(null);
      uncertain.current.clear();
      void load();
      return () => {
        focused.current = false;
        life.current++;
        seq.current++;
      };
    }, [load])
  );
  useEffect(() => {
    if (lastRealtimeRevision.current !== revision) {
      lastRealtimeRevision.current = revision;
      if (focused.current) void load();
    }
  }, [revision, load]);
  const current = state.owner === owner && state.id === id ? state : null;
  useFocusEffect(
    useCallback(
      () => (current?.conversation && owner ? messagingController.focus(owner, id) : undefined),
      [owner, id, Boolean(current?.conversation)]
    )
  );
  const canonicalRows =
    messaging.owner === owner ? (messaging.canonical[id] ?? current?.messages ?? []) : [];
  const permitted = (v: VisitRequest, a: Action) =>
    Boolean(
      owner &&
      !['CANCELLED', 'COMPLETED'].includes(v.status) &&
      (a === 'cancel'
        ? [v.visitorUserId, v.listerUserId].includes(owner.id)
        : v.listerUserId === owner.id)
    );
  const act = async (visitId: string, action: Action) => {
    if (lock.current || !owner || !auth) return;
    const generation = life.current;
    lock.current = true;
    setBusy(visitId);
    setActionError(null);
    seq.current++;
    try {
      const visits = await visitApi.myScheduled();
      if (!valid(generation)) return;
      const latest = visits.find((v) => v.id === visitId);
      setState((s) => (s.owner === owner && s.id === id ? { ...s, visits } : s));
      if (uncertain.current.has(visitId)) {
        uncertain.current.delete(visitId);
        setDialog(null);
        return;
      }
      if (!latest || !permitted(latest, action))
        throw new Error('This visit action is no longer available.');
      await (action === 'cancel'
        ? visitApi.cancel(visitId)
        : visitApi.respond(visitId, action === 'accept' ? 'ACCEPT' : 'RESCHEDULE'));
      if (!valid(generation)) return;
      setDialog(null);
      useVisitsRevision.getState().invalidate();
      useInboxResource.getState().invalidate();
      void load();
    } catch (e) {
      if (!valid(generation)) return;
      setActionError(e instanceof Error ? e.message : 'Unable to update visit.');
      uncertain.current.add(visitId);
      void load();
    } finally {
      if (valid(generation)) {
        lock.current = false;
        setBusy(null);
      }
    }
  };
  if (!auth || !owner) return <Redirect href="/login" />;
  const items: ChatThreadDisplayItem[] = mapHistory(canonicalRows, owner.id).map((item) => {
    if (item.itemType === 'DATE_SEPARATOR' || !item.visitEvent) return item;
    const source = canonicalRows.find((m) => m.id === item.id),
      latest = current?.visits.find((v) => v.id === source?.visitCard?.id);
    return {
      ...item,
      visitEvent: {
        ...item.visitEvent,
        actions: latest
          ? {
              showAccept: permitted(latest, 'accept'),
              showRequestReschedule: permitted(latest, 'reschedule'),
              showCancel: permitted(latest, 'cancel'),
            }
          : {},
        disabledActions: {
          accept: Boolean(busy),
          reschedule: Boolean(busy),
          cancel: Boolean(busy),
        },
        loadingAction: busy === latest?.id ? ('accept' as const) : null,
        actionError: source?.visitCard?.id === busy ? actionError : null,
      },
    };
  });
  if (messaging.owner === owner)
    for (const pending of Object.values(messaging.pending).filter((p) => p.conversationId === id)) {
      items.push({
        id: 'local:' + pending.clientMessageId,
        kind: 'OUTGOING',
        senderId: owner.id,
        content: pending.body,
        timestamp:
          'Local ' +
          new Date(pending.localCreatedAt).toLocaleTimeString('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
          }),
        status: pending.state,
      });
    }
  const selected = dialog ? current?.visits.find((v) => v.id === dialog.visitId) : undefined;
  const actionId = (messageId: string) =>
    canonicalRows.find((m) => m.id === messageId)?.visitCard?.id;
  return (
    <>
      <ChatThreadScreen
        conversation={
          current?.conversation
            ? {
                conversationId: id,
                participantName: current.conversation.counterpartName,
                propertyTitle: current.conversation.propertyTitle,
                locality: current.conversation.locality,
                conversationStatus: current.conversation.visitStatus,
              }
            : null
        }
        items={items}
        loading={loading}
        error={error ?? actionError}
        onRetry={() => void load()}
        unavailable={!isMessListingId(id)}
        hasOlderMessages={false}
        composerValue={messaging.owner === owner ? (messaging.drafts[id] ?? '') : ''}
        sendingMessage={
          messaging.owner === owner &&
          Object.values(messaging.pending).some(
            (p) => p.conversationId === id && p.state === 'SENDING'
          )
        }
        composerDisabled={!current?.conversation || connection.state !== 'CONNECTED'}
        composerError={
          messaging.error ??
          (connection.state === 'CONNECTED'
            ? null
            : 'Messaging ' + connection.state.toLowerCase() + '. Draft preserved.')
        }
        composerMaxLength={1000}
        onComposerChange={(text) => messagingController.draft(owner, id, text)}
        onSendMessage={() => {
          const isSending =
            messaging.owner === owner &&
            Object.values(messaging.pending).some(
              (p) => p.conversationId === id && p.state === 'SENDING'
            );
          if (current?.conversation && owner && !isSending) {
            void messagingController.send(owner, id);
          }
        }}
        onRetryMessage={(message) => {
          if (message.id.startsWith('local:'))
            void messagingController.retry(owner, message.id.slice(6));
        }}
        emptyMessage="No saved messages yet."
        onBack={() => router.back()}
        onPressProperty={
          current?.conversation
            ? () =>
                router.push({
                  pathname: '/room/[id]',
                  params: { id: current.conversation!.listingId },
                })
            : undefined
        }
        onAcceptVisit={(m) => {
          const v = actionId(m.id);
          if (v) void act(v, 'accept');
        }}
        onRequestReschedule={(m) => {
          const v = actionId(m.id);
          if (v) setDialog({ visitId: v, mode: 'reschedule' });
        }}
        onCancelVisit={(m) => {
          const v = actionId(m.id);
          if (v) setDialog({ visitId: v, mode: 'cancel' });
        }}
      />
      {dialog && selected ? (
        <VisitActionConfirmation
          visible
          mode={dialog.mode}
          summary={{
            propertyTitle: selected.propertyTitle,
            locality: selected.locality,
            visitTimeSlot: selected.visitTimeSlot,
          }}
          loading={Boolean(busy)}
          errorMessage={actionError}
          onDismiss={() => {
            if (!lock.current) setDialog(null);
          }}
          onConfirm={() => void act(selected.id, dialog.mode)}
        />
      ) : null}
    </>
  );
}
