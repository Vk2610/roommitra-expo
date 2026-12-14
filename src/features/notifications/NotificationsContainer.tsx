import React, { useCallback, useEffect } from 'react';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useAuthStore } from '@/src/store/authStore';
import { NotificationsScreen } from './NotificationsScreen';
import type { NotificationItem } from './NotificationCard';
import { notificationController, useNotificationResource } from './notificationResource';

function relativeTime(value: string): string {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}
export function NotificationsContainer() {
  const owner = useAuthStore(s => s.user);
  const authenticated = useAuthStore(s => s.isAuthenticated && !s.isGuest);
  const state = useNotificationResource();
  useEffect(() => {
    if (!state.notice || state.owner !== owner) return;
    const timer = setTimeout(() => {
      if (useNotificationResource.getState().owner === owner)
        useNotificationResource.setState({ notice: null });
    }, 3500);
    return () => clearTimeout(timer);
  }, [state.notice, state.owner, owner]);
  useFocusEffect(useCallback(() => {
    void notificationController.refresh();
  }, [owner]));
  if (!authenticated || !owner) return <Redirect href="/login" />;
  const current = state.owner === owner;
  const collection = current ? state.collections[state.audience] : null;
  const all = current ? state.collections.ALL : null;
  const navigate = (item: NotificationItem, listingOnly = false) => {
    // Use the validated current collection, never an unchecked route payload or old account item.
    if (useAuthStore.getState().user !== owner) return;
    const s = useNotificationResource.getState();
    const n = s.owner === owner ? s.collections[s.audience].rows.find(n => n.id === item.id) : null;
    if (!n) return;
    if (!listingOnly && n.conversationId) router.push({ pathname: '/chat/[id]', params: { id: n.conversationId } });
    else if (n.listingId) router.push({ pathname: '/room/[id]', params: { id: n.listingId } });
    else router.push('/list'); // Existing My Posts screen; payload supplies no mess identifier.
  };
  return <NotificationsScreen
    activeAudience={current ? state.audience : 'ALL'}
    onAudienceChange={notificationController.select}
    notifications={(collection?.rows ?? []).map(n => ({ ...n, createdAtLabel: relativeTime(n.createdAt) }))}
    allCount={all?.loaded ? all.rows.length : undefined}
    listerCount={current && state.collections.LISTER.loaded ? state.collections.LISTER.rows.length
      : all?.loaded ? all.rows.filter(n => n.audience === 'LISTER').length : undefined}
    tenantCount={current && state.collections.TENANT.loaded ? state.collections.TENANT.rows.length
      : all?.loaded ? all.rows.filter(n => n.audience === 'TENANT').length : undefined}
    loading={!current || Boolean(collection?.loading)}
    refreshing={Boolean(collection?.refreshing)}
    error={current ? state.mutationError ?? collection?.error ?? all?.error : null}
    feedback={current ? state.notice : null}
    markingAllRead={current && state.marking}
    markAllReadDisabled={!current || !all?.loaded}
    onBack={() => router.canGoBack() ? router.back() : router.replace('/')}
    onMarkAllRead={() => void notificationController.markAllRead()}
    onRefresh={() => void notificationController.refresh(true)}
    onRetry={() => void (state.mutationError
      ? notificationController.markAllRead() : notificationController.refresh())}
    onPressNotification={item => navigate(item)}
    onOpenConversation={item => navigate(item)}
    onOpenListing={item => navigate(item, true)}
  />;
}
