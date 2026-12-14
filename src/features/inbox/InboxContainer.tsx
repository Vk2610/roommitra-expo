import { refreshMessagingInbox } from './messagingController';
import React, { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useAuthStore } from '@/src/store/authStore';
import { useAlertBannerStore } from '@/src/store/alertBannerStore';
import { useVisitsRevision } from '../rooms/visitsResource';
import { InboxScreen, type InboxFilterTab } from './InboxScreen';
import { useInboxResource } from './inboxResource';
import { toInboxItem } from './inboxMapping';
import type { Conversation } from './types';
export function InboxContainer() {
  const unreadAlerts = useAlertBannerStore(s => s.unreadNotifCount);
  const owner = useAuthStore((s) => s.user),
    auth = useAuthStore((s) => s.isAuthenticated),
    revision = useInboxResource((s) => s.revision),
    visitsRevision = useVisitsRevision((s) => s.revision);
  const sharedInbox = useInboxResource((s) => s.collection);
  const [tab, setTab] = useState<InboxFilterTab>('ALL'),
    [state, setState] = useState<{ owner: typeof owner; rows: Conversation[] }>({
      owner,
      rows: [],
    });
  const [loading, setLoading] = useState(true),
    [refreshing, setRefreshing] = useState(false),
    [error, setError] = useState<string | null>(null);
  const seq = useRef(0),
    active = useRef(false),
    busy = useRef(false),
    current = useRef(owner);
  current.current = owner;
  const load = useCallback(
    async (refresh = false) => {
      if (!auth || !owner || busy.current) return;
      busy.current = true;
      const request = ++seq.current;
      const valid = () =>
        active.current &&
        seq.current === request &&
        current.current === owner &&
        useAuthStore.getState().user === owner &&
        useAuthStore.getState().isAuthenticated;
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const rows = await refreshMessagingInbox(owner);
        if (!valid()) return;
        setState({ owner, rows });
        useAlertBannerStore
          .getState()
          .setUnreadInboxCount(rows.reduce((sum, c) => sum + c.unreadCount, 0));
      } catch (e) {
        if (valid()) setError(e instanceof Error ? e.message : 'Unable to load Inbox.');
      } finally {
        if (seq.current === request) busy.current = false;
        if (valid()) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [auth, owner]
  );
  useFocusEffect(
    useCallback(() => {
      active.current = true;
      busy.current = false;
      void load(true);
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') void load(true);
      });
      return () => {
        active.current = false;
        seq.current++;
        busy.current = false;
        subscription.remove();
      };
    }, [load, revision, visitsRevision])
  );
  if (!auth || !owner) return <Redirect href="/login" />;
  const rows =
      sharedInbox?.owner === owner ? sharedInbox.rows : state.owner === owner ? state.rows : [],
    visitRows = rows.filter((c) => c.hasVisitRequest),
    chatRows = rows.filter((c) => !c.hasVisitRequest);
  return (
    <InboxScreen
      unreadAlertsCount={unreadAlerts}
      onPressAlerts={() => router.push('/notifications')}
      activeTab={tab}
      onTabChange={setTab}
      conversations={(tab === 'ALL' ? rows : tab === 'VISIT_REQUESTS' ? visitRows : chatRows).map(
        toInboxItem
      )}
      allCount={rows.length}
      visitRequestsCount={visitRows.length}
      chatsCount={chatRows.length}
      loading={loading}
      refreshing={refreshing}
      error={error}
      onRefresh={() => void load(true)}
      onRetry={() => void load()}
      onSelectConversation={(item) => {
        const c = rows.find((c) => c.id === item.conversationId);
        if (c) {
          useInboxResource.getState().select(owner, c);
          router.push({ pathname: '/chat/[id]', params: { id: c.id } });
        }
      }}
    />
  );
}
