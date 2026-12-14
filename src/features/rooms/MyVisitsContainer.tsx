import { inboxApi } from '../inbox/inboxApi';
import { useInboxResource } from '../inbox/inboxResource';
import type { Conversation } from '../inbox/types';
import React, { useEffect, useRef, useState } from 'react';
import { Redirect, router } from 'expo-router';
import { useAuthStore } from '@/src/store/authStore';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { MyVisitsScreen, type MyVisitsSection } from './MyVisitsScreen';
import { visitApi } from './visitApi';
import type { VisitRequest } from './visitTypes';
import { visitDateLabel } from './visitValidation';
import { useVisitsRevision } from './visitsResource';
type Action = 'accept' | 'reschedule' | 'cancel';
const closed = (v: VisitRequest) => ['CANCELLED', 'COMPLETED'].includes(v.status);
export function MyVisitsContainer() {
  const user = useAuthStore((s) => s.user),
    authenticated = useAuthStore((s) => s.isAuthenticated),
    revision = useVisitsRevision((s) => s.revision);
  const [chatRows, setChatRows] = useState<{ owner: typeof user; rows: Conversation[] } | null>(
    null
  );
  const [section, setSection] = useState<MyVisitsSection>('UPCOMING');
  const [state, setState] = useState<{ owner: typeof user; visits: VisitRequest[] }>({
    owner: user,
    visits: [],
  });
  const [loading, setLoading] = useState(true),
    [refreshing, setRefreshing] = useState(false),
    [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Record<string, Action | undefined>>({}),
    [errors, setErrors] = useState<Record<string, string>>({});
  const [dialog, setDialog] = useState<{ id: string; mode: 'cancel' | 'reschedule' } | null>(null);
  const life = useRef(0),
    sequence = useRef(0),
    locks = useRef(new Set<string>()),
    uncertain = useRef(new Set<string>()),
    rows = useRef<VisitRequest[]>([]);
  const ownerRef = useRef(user);
  ownerRef.current = user;
  const valid = (owner: typeof user, generation: number) =>
    life.current === generation &&
    ownerRef.current === owner &&
    useAuthStore.getState().user === owner &&
    useAuthStore.getState().isAuthenticated;
  const load = async (refresh = false): Promise<VisitRequest[] | null> => {
    if (!user || !authenticated) return null;
    const owner = user,
      generation = life.current,
      request = ++sequence.current;
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const result = await visitApi.myScheduled();
      if (!valid(owner, generation) || request !== sequence.current) return null;
      rows.current = result;
      setState({ owner, visits: result });
      return result;
    } catch (e) {
      if (valid(owner, generation) && request === sequence.current)
        setError(e instanceof Error ? e.message : 'Unable to load visits.');
      return null;
    } finally {
      if (valid(owner, generation) && request === sequence.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };
  useEffect(() => {
    life.current++;
    locks.current.clear();
    uncertain.current.clear();
    rows.current = [];
    setState({ owner: user, visits: [] });
    setBusy({});
    setErrors({});
    setDialog(null);
    void load();
    return () => {
      life.current++;
      sequence.current++;
    };
  }, [user, authenticated]);
  useEffect(() => {
    let active = true;
    setChatRows(null);
    if (user && authenticated)
      void inboxApi
        .list()
        .then((rows) => {
          if (active && useAuthStore.getState().user === user) setChatRows({ owner: user, rows });
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, authenticated, revision]);
  const resolveChat = (v: VisitRequest) => {
    if (!user || v.visitorUserId !== user.id || chatRows?.owner !== user) return null;
    const matches = chatRows.rows.filter((c) => c.listingId === v.listingId && c.hasVisitRequest);
    return matches.length === 1 ? matches[0] : null;
  };
  const lastRevision = useRef(revision);
  useEffect(() => {
    if (lastRevision.current !== revision) {
      lastRevision.current = revision;
      void load(true);
    }
  }, [revision]);
  const permits = (v: VisitRequest, action: Action) =>
    Boolean(
      user &&
      !closed(v) &&
      (action === 'cancel'
        ? [v.visitorUserId, v.listerUserId].includes(user.id)
        : v.listerUserId === user.id)
    );
  const act = async (id: string, action: Action) => {
    if (!user || !authenticated || locks.current.has(id)) return;
    let visit = rows.current.find((v) => v.id === id);
    if (!visit || !permits(visit, action)) return;
    const owner = user,
      generation = life.current;
    locks.current.add(id);
    sequence.current++;
    setBusy((s) => ({ ...s, [id]: action }));
    setErrors((s) => ({ ...s, [id]: '' }));
    try {
      if (uncertain.current.has(id)) {
        const reconciled = await load(true);
        if (!valid(owner, generation)) return;
        if (!reconciled)
          throw new Error('Refresh visits successfully before retrying this action.');
        uncertain.current.delete(id);
        const latest = reconciled.find((v) => v.id === id);
        if (!latest || latest.status !== visit.status || latest.updatedAt !== visit.updatedAt) {
          setDialog(null);
          return;
        }
        visit = latest;
        if (!permits(visit, action)) return;
        // Reconciliation is its own action. Require a fresh explicit gesture after it,
        // rather than replaying a potentially committed non-idempotent transition.
        setDialog(null);
        return;
      }
      const updated =
        action === 'cancel'
          ? await visitApi.cancel(id)
          : await visitApi.respond(id, action === 'accept' ? 'ACCEPT' : 'RESCHEDULE');
      if (!valid(owner, generation)) return;
      sequence.current++;
      rows.current = rows.current.map((v) => (v.id === id ? updated : v));
      setState({ owner, visits: rows.current });
      setDialog(null);
      // Refresh is independent of the confirmed mutation; failure cannot replay it.
      void load(true);
    } catch (e) {
      if (!valid(owner, generation)) return;
      setErrors((s) => ({
        ...s,
        [id]: e instanceof Error ? e.message : 'Unable to update visit.',
      }));
      if (
        !isGraphQLApiError(e) ||
        e.isNetworkError ||
        e.errorCode === 'INTERNAL_ERROR' ||
        (e.httpStatus ?? 0) >= 500
      )
        uncertain.current.add(id);
      void load(true);
    } finally {
      if (valid(owner, generation)) {
        locks.current.delete(id);
        setBusy((s) => ({ ...s, [id]: undefined }));
        setLoading(false);
      }
    }
  };
  if (!authenticated || !user) return <Redirect href="/login" />;
  const visits = state.owner === user ? state.visits : [];
  const target = dialog ? visits.find((v) => v.id === dialog.id) : undefined;
  return (
    <MyVisitsScreen
      activeSection={section}
      onSectionChange={setSection}
      visits={visits
        .filter((v) => closed(v) === (section === 'CLOSED'))
        .sort(
          (a, b) =>
            b.visitDate.localeCompare(a.visitDate) ||
            Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
            a.id.localeCompare(b.id)
        )}
      upcomingCount={visits.filter((v) => !closed(v)).length}
      closedCount={visits.filter(closed).length}
      loading={loading}
      refreshing={refreshing}
      error={error}
      onRefresh={() => void load(true)}
      onRetry={() => void load()}
      onBack={() => router.back()}
      getVisitActions={(v) => ({
        showAccept: permits(v, 'accept'),
        showRequestReschedule: permits(v, 'reschedule'),
        showCancel: permits(v, 'cancel'),
        showOpenChat: Boolean(resolveChat(v)),
      })}
      getDisabledActions={(v) => ({
        accept: Boolean(busy[v.id]),
        reschedule: Boolean(busy[v.id]),
        cancel: Boolean(busy[v.id]),
        openChat: !resolveChat(v),
      })}
      actionLoadingByVisitId={busy}
      actionErrorByVisitId={errors}
      onAcceptVisit={(v) => void act(v.id, 'accept')}
      onRequestReschedule={(v) => setDialog({ id: v.id, mode: 'reschedule' })}
      onCancelVisit={(v) => setDialog({ id: v.id, mode: 'cancel' })}
      onOpenChat={(v) => {
        const c = resolveChat(v);
        if (c && user) {
          useInboxResource.getState().select(user, c);
          router.push({ pathname: '/chat/[id]', params: { id: c.id } });
        }
      }}
      onPressProperty={(v) => router.push({ pathname: '/room/[id]', params: { id: v.listingId } })}
      confirmationProps={
        dialog && target
          ? {
              visible: true,
              mode: dialog.mode,
              summary: {
                propertyTitle: target.propertyTitle,
                locality: target.locality,
                visitDateLabel: visitDateLabel(target.visitDate),
                visitTimeSlot: target.visitTimeSlot,
              },
              loading: Boolean(busy[target.id]),
              errorMessage: errors[target.id],
              onDismiss: () => {
                if (!locks.current.has(target.id)) setDialog(null);
              },
              onConfirm: () => void act(target.id, dialog.mode),
            }
          : null
      }
    />
  );
}
