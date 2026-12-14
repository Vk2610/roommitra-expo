import { AppState } from 'react-native';
import { create } from 'zustand';
import { router } from 'expo-router';
import { useAuthStore } from '@/src/store/authStore';
import { useAlertBannerStore } from '@/src/store/alertBannerStore';
import { registerSensitiveDraftClear } from '@/src/lib/mediaPickers';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { realtimeManager, useRealtimeState } from '@/src/lib/realtime/realtimeManager';
import { getActiveConversationId } from '@/src/features/inbox/messagingController';
import {
  notificationApi,
  normalizeAudience,
  type Notification,
  type NotificationAudience,
  type NotificationPreferences,
} from './notificationApi';

type Owner = NonNullable<ReturnType<typeof useAuthStore.getState>['user']>;
interface Collection { rows: Notification[]; loaded: boolean; loading: boolean; refreshing: boolean; error: string | null }
const empty = (): Collection => ({ rows: [], loaded: false, loading: false, refreshing: false, error: null });
const collections = (): Record<NotificationAudience, Collection> => ({ ALL: empty(), TENANT: empty(), LISTER: empty() });
const MAX_NOTIFICATIONS = 50;
export const useNotificationResource = create<{
  owner: Owner | null;
  audience: NotificationAudience;
  collections: Record<NotificationAudience, Collection>;
  marking: boolean;
  mutationError: string | null;
  notice: string | null;
  banner: Notification | null;
  preferences: NotificationPreferences | null;
  preferencesHydrated: boolean;
  preferencesLoading: boolean;
  preferencesSaving: boolean;
  preferencesError: string | null;
  pendingPreferencesInput: NotificationPreferences | null;
  lastCommittedPreferences: NotificationPreferences | null;
}>(() => ({
  owner: null,
  audience: 'ALL',
  collections: collections(),
  marking: false,
  mutationError: null,
  notice: null,
  banner: null,
  preferences: null,
  preferencesHydrated: false,
  preferencesLoading: false,
  preferencesSaving: false,
  preferencesError: null,
  pendingPreferencesInput: null,
  lastCommittedPreferences: null,
}));
let generation = 0;
let sessionEpoch = 0;
let prefRequestSeq = 0;
let prefSavingInFlight = false;
let prefQueuedInput: NotificationPreferences | null = null;
const seenPushIds = new Set<string>();
let recentPushes: Notification[] = [];
const requests: Record<NotificationAudience, number> = { ALL: 0, TENANT: 0, LISTER: 0 };
function eligible(): Owner | null {
  const s = useAuthStore.getState();
  return s.isHydrated && s.isAuthenticated && !s.isGuest ? s.user : null;
}
function current(owner: Owner, epoch: number) {
  return generation === epoch && eligible() === owner && useNotificationResource.getState().owner === owner;
}
function sessionCurrent(owner: Owner, sEpoch: number) {
  return sessionEpoch === sEpoch && eligible() === owner && useNotificationResource.getState().owner === owner;
}
function badge() {
  // API 1 returns at most 50 ALL rows: this is not an all-history unread total.
  const s = useNotificationResource.getState();
  useAlertBannerStore.getState().setUnreadNotifCount(
    s.owner && eligible() === s.owner ? s.collections.ALL.rows.filter(n => !n.isRead).length : 0);
}
function reset(owner: Owner | null = null) {
  generation++;
  sessionEpoch++;
  prefRequestSeq++;
  prefSavingInFlight = false;
  prefQueuedInput = null;
  seenPushIds.clear();
  recentPushes = [];
  useNotificationResource.setState({
    owner,
    audience: 'ALL',
    collections: collections(),
    marking: false,
    mutationError: null,
    notice: null,
    banner: null,
    preferences: null,
    preferencesHydrated: false,
    preferencesLoading: false,
    preferencesSaving: false,
    preferencesError: null,
    pendingPreferencesInput: null,
    lastCommittedPreferences: null,
  });
  badge();
}
function mergeNotificationRows(
  existing: Notification[],
  incoming: Notification[],
  audience: NotificationAudience
): Notification[] {
  const byId = new Map<string, Notification>();
  for (const item of existing) {
    if (audience === 'ALL' || item.audience === audience) byId.set(item.id, item);
  }
  for (const item of incoming) {
    if (audience !== 'ALL' && item.audience !== audience) continue;
    const prev = byId.get(item.id);
    byId.set(item.id, prev ? { ...prev, ...item, isRead: prev.isRead || item.isRead } : item);
  }
  return [...byId.values()]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id))
    .slice(0, MAX_NOTIFICATIONS);
}
function update(audience: NotificationAudience, patch: Partial<Collection>) {
  useNotificationResource.setState(s => ({ collections: { ...s.collections, [audience]: { ...s.collections[audience], ...patch } } }));
}
function authFailure(error: unknown, owner: Owner, epoch: number, useSessionEpoch = false): boolean {
  if (!isGraphQLApiError(error) ||
    !(error.errorCode === 'UNAUTHENTICATED' || error.errorCode === 'UNAUTHORIZED' || error.httpStatus === 401)) return false;
  const stillValid = useSessionEpoch ? sessionCurrent(owner, epoch) : current(owner, epoch);
  if (stillValid) void useAuthStore.getState().clearSessionLocal().finally(() => {
    if (!useAuthStore.getState().isAuthenticated) router.replace('/login');
  });
  return true;
}
async function load(audience: NotificationAudience, refresh = false): Promise<void> {
  const s = useNotificationResource.getState(), owner = s.owner, epoch = generation;
  if (!owner || !current(owner, epoch) || s.marking) return;
  const request = ++requests[audience];
  const pushStartIndex = recentPushes.length;
  const valid = () => current(owner, epoch) && requests[audience] === request;
  update(audience, { loading: !refresh, refreshing: refresh, error: null });
  try {
    const rows = await notificationApi.list(audience);
    if (!valid()) return;
    const overlapping = recentPushes.slice(pushStartIndex);
    const merged = overlapping.length > 0 ? mergeNotificationRows(rows, overlapping, audience) : rows;
    update(audience, { rows: merged, loaded: true, loading: false, refreshing: false, error: null });
    if (audience === 'ALL') badge();
  } catch (error) {
    if (!valid() || authFailure(error, owner, epoch)) return;
    update(audience, { loading: false, refreshing: false, error: error instanceof Error ? error.message : 'Unable to load notifications. Please retry.' });
    if (audience !== 'ALL' && useNotificationResource.getState().audience === audience &&
      isGraphQLApiError(error) && error.errorCode === 'VALIDATION_ERROR') {
      useNotificationResource.setState({ audience: 'ALL' });
      await load('ALL', refresh);
    }
  }
}
async function refresh(refreshing = false) {
  const audience = useNotificationResource.getState().audience;
  await Promise.all([load('ALL', refreshing), ...(audience === 'ALL' ? [] : [load(audience, refreshing)])]);
}
function prefsEqual(a: NotificationPreferences | null, b: NotificationPreferences | null): boolean {
  return Boolean(
    a &&
    b &&
    a.inquiryAlertsEnabled === b.inquiryAlertsEnabled &&
    a.listingChangeAlertsEnabled === b.listingChangeAlertsEnabled &&
    a.newListingAlertsEnabled === b.newListingAlertsEnabled
  );
}
async function loadPreferences(): Promise<void> {
  const s = useNotificationResource.getState(), owner = s.owner, sEpoch = sessionEpoch;
  if (!owner || !sessionCurrent(owner, sEpoch) || prefSavingInFlight) return;
  const reqId = ++prefRequestSeq;
  useNotificationResource.setState({ preferencesLoading: true, preferencesError: null });
  try {
    const serverPrefs = await notificationApi.preferences();
    if (!sessionCurrent(owner, sEpoch) || prefRequestSeq !== reqId || prefSavingInFlight) return;
    useNotificationResource.setState({
      preferences: serverPrefs,
      lastCommittedPreferences: serverPrefs,
      preferencesHydrated: true,
      preferencesLoading: false,
      preferencesError: null,
      pendingPreferencesInput: null,
    });
  } catch (error) {
    if (!sessionCurrent(owner, sEpoch) || prefRequestSeq !== reqId || authFailure(error, owner, sEpoch, true)) return;
    useNotificationResource.setState({
      preferencesLoading: false,
      preferencesError: error instanceof Error ? error.message : 'Unable to load notification preferences. Please retry.',
    });
  }
}
async function flushPreferencesQueue(initialPayload: NotificationPreferences): Promise<void> {
  const owner = useNotificationResource.getState().owner, sEpoch = sessionEpoch;
  if (!owner || !sessionCurrent(owner, sEpoch)) return;
  prefSavingInFlight = true;
  let nextPayload: NotificationPreferences | null = initialPayload;
  try {
    while (nextPayload) {
      const payloadToSend = nextPayload;
      prefQueuedInput = null;
      const serverPrefs = await notificationApi.updatePreferences(payloadToSend);
      if (!sessionCurrent(owner, sEpoch)) return;
      useNotificationResource.setState({
        lastCommittedPreferences: serverPrefs,
        preferencesHydrated: true,
      });
      if (prefQueuedInput && !prefsEqual(prefQueuedInput, serverPrefs)) {
        nextPayload = prefQueuedInput;
      } else {
        prefQueuedInput = null;
        useNotificationResource.setState({
          preferences: serverPrefs,
          preferencesSaving: false,
          preferencesError: null,
          pendingPreferencesInput: null,
        });
        nextPayload = null;
      }
    }
  } catch (error) {
    if (!sessionCurrent(owner, sEpoch) || authFailure(error, owner, sEpoch, true)) return;
    const intendedPayload = prefQueuedInput ?? nextPayload;
    prefQueuedInput = null;
    const baseline = useNotificationResource.getState().lastCommittedPreferences;
    useNotificationResource.setState({
      preferences: baseline,
      preferencesSaving: false,
      preferencesError: error instanceof Error ? error.message : 'Could not update notification preferences. Please retry.',
      pendingPreferencesInput: intendedPayload,
    });
  } finally {
    if (sessionCurrent(owner, sEpoch)) {
      prefSavingInFlight = false;
    }
  }
}
function receiveNotification(event: Notification): void {
  const s = useNotificationResource.getState(), owner = s.owner;
  if (!owner || eligible() !== owner) return;
  const alreadyInStore = s.collections.ALL.rows.some((n) => n.id === event.id);
  const alreadySeen = seenPushIds.has(event.id) || alreadyInStore;
  seenPushIds.add(event.id);
  recentPushes = [...recentPushes.filter((n) => n.id !== event.id), event].slice(-MAX_NOTIFICATIONS);

  const nextCollections = { ...s.collections };
  nextCollections.ALL = {
    ...s.collections.ALL,
    rows: mergeNotificationRows(s.collections.ALL.rows, [event], 'ALL'),
  };
  nextCollections[event.audience] = {
    ...s.collections[event.audience],
    rows: mergeNotificationRows(s.collections[event.audience].rows, [event], event.audience),
  };

  const suppressBanner =
    alreadySeen ||
    event.isRead ||
    (event.type === 'NEW_MESSAGE' &&
      Boolean(event.conversationId) &&
      getActiveConversationId() === event.conversationId);

  useNotificationResource.setState({
    collections: nextCollections,
    ...(suppressBanner ? {} : { banner: event }),
  });
  badge();
}
export const notificationController = {
  refresh,
  dismissBanner() {
    useNotificationResource.setState({ banner: null });
  },
  loadPreferences,
  togglePreference(key: keyof NotificationPreferences, nextValue: boolean) {
    const s = useNotificationResource.getState(), owner = s.owner, sEpoch = sessionEpoch;
    if (!owner || !sessionCurrent(owner, sEpoch) || !s.preferencesHydrated || !s.preferences) return;
    const nextPayload: NotificationPreferences = { ...s.preferences, [key]: nextValue };
    if (prefSavingInFlight && prefsEqual(s.pendingPreferencesInput, nextPayload)) return;
    if (!prefSavingInFlight && !s.preferencesError && prefsEqual(s.lastCommittedPreferences, nextPayload)) return;
    prefRequestSeq++;
    useNotificationResource.setState({
      preferences: nextPayload,
      preferencesSaving: true,
      preferencesError: null,
      pendingPreferencesInput: nextPayload,
    });
    if (prefSavingInFlight) {
      prefQueuedInput = nextPayload;
      return;
    }
    void flushPreferencesQueue(nextPayload);
  },
  async retryPreferences() {
    const s = useNotificationResource.getState(), owner = s.owner, sEpoch = sessionEpoch;
    if (!owner || !sessionCurrent(owner, sEpoch) || prefSavingInFlight) return;
    if (!s.preferencesHydrated || !s.lastCommittedPreferences) {
      await loadPreferences();
      return;
    }
    if (s.pendingPreferencesInput) {
      const intended = s.pendingPreferencesInput;
      prefRequestSeq++;
      useNotificationResource.setState({
        preferences: intended,
        preferencesSaving: true,
        preferencesError: null,
      });
      await flushPreferencesQueue(intended);
      return;
    }
    await loadPreferences();
  },
  select(value: unknown) {
    useNotificationResource.setState({ audience: normalizeAudience(value), mutationError: null, notice: null });
    void refresh();
  },
  async markAllRead() {
    const before = useNotificationResource.getState(), owner = before.owner;
    if (!owner || before.marking || !current(owner, generation)) return;
    // Invalidate pre-mutation reads so they cannot restore unread flags mid-mutation.
    const epoch = ++generation;
    const unreadIdsBefore = new Set(
      before.collections.ALL.rows.filter(n => !n.isRead).map(n => n.id)
    );
    const optimistic = collections();
    for (const audience of ['ALL', 'TENANT', 'LISTER'] as const)
      optimistic[audience] = { ...before.collections[audience], loading: false, refreshing: false,
        rows: before.collections[audience].rows.map(n => ({ ...n, isRead: true })) };
    useNotificationResource.setState({ collections: optimistic, marking: true, mutationError: null, notice: null });
    badge();
    try {
      await notificationApi.markAllRead();
      if (!current(owner, epoch)) return;
      useNotificationResource.setState({ notice: 'All notifications marked read' });
    } catch (error) {
      if (!current(owner, epoch) || authFailure(error, owner, epoch)) return;
      const latest = useNotificationResource.getState();
      const rollback = collections();
      for (const audience of ['ALL', 'TENANT', 'LISTER'] as const)
        rollback[audience] = {
          ...latest.collections[audience],
          loading: false,
          refreshing: false,
          rows: latest.collections[audience].rows.map(n =>
            unreadIdsBefore.has(n.id) ? { ...n, isRead: false } : n
          ),
        };
      useNotificationResource.setState({ collections: rollback, mutationError: error instanceof Error ? error.message : 'Could not mark notifications read. Please retry.' });
      badge();
    } finally {
      if (current(owner, epoch)) {
        useNotificationResource.setState({ marking: false });
        // Also reconciles uncertain network outcomes; never automatically replays the mutation.
        await refresh(true);
      }
    }
  },
  start() {
    let disposeRealtime: (() => void) | null = null;
    let wasConnected = false;
    const bindRealtime = (owner: Owner | null) => {
      disposeRealtime?.();
      disposeRealtime = null;
      wasConnected = false;
      if (owner) {
        disposeRealtime = realtimeManager.subscribe('notifications', receiveNotification);
      }
    };
    const sync = () => {
      const owner = eligible();
      if (owner !== useNotificationResource.getState().owner) {
        reset(owner);
        bindRealtime(owner);
        if (owner) void load('ALL');
      }
    };
    const unsubscribe = useAuthStore.subscribe(sync);
    const unsubscribeRealtimeState = useRealtimeState.subscribe((state) => {
      if (state.state === 'CONNECTED') {
        if (wasConnected && eligible()) void refresh(true);
        wasConnected = true;
      }
    });
    const appSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && eligible()) void refresh(true);
    });
    sync();
    return () => {
      disposeRealtime?.();
      disposeRealtime = null;
      unsubscribe();
      unsubscribeRealtimeState();
      appSubscription.remove();
      reset();
    };
  },
};
registerSensitiveDraftClear(() => reset());
