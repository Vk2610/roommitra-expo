import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, type Href } from 'expo-router';
import { AlertCircle, CheckCircle2, UtensilsCrossed } from 'lucide-react-native';
import { AuthButton } from '@/src/features/auth/components/AuthButton';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { useFilterStore } from '@/src/store/filterStore';
import { gray } from '@/src/theme/colors';
import { MyMessCard } from './MyMessCard';
import { useMyMessesStore } from './myMessesStore';
import type { MyMessListing } from './types';
import { messApi } from './messApi';
import { MessManagementResponseError, readMyMessListing } from './messManagement';

export interface MyMessTabContentProps {
  onFetchMesses?: () => Promise<MyMessListing[]>;
  onEditMess?: (listing: MyMessListing) => void;
  onViewMessDetails?: (listing: MyMessListing) => void;
  onPostMess?: () => void;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (isGraphQLApiError(err)) return err.message;
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
}

export function MyMessTabContent({
  onFetchMesses,
  onEditMess,
  onViewMessDetails,
  onPostMess,
}: MyMessTabContentProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const session = useAuthStore((s) => s.user);
  const userId = session?.id ?? null;
  const sessionKey = isAuthenticated && userId ? userId : null;

  const messes = useMyMessesStore((s) => s.messes);
  const ownerSessionKey = useMyMessesStore((s) => s.ownerSessionKey);
  const ownerSession = useMyMessesStore((s) => s.ownerSession);
  const notice = useMyMessesStore((s) => s.notice);
  const setMesses = useMyMessesStore((s) => s.setMesses);
  const setNotice = useMyMessesStore((s) => s.setNotice);
  const clearMesses = useMyMessesStore((s) => s.clearMesses);
  const messDiscoveryRevision = useFilterStore((s) => s.messDiscoveryRevision);

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const loadedSessionRef = useRef<typeof session>(null);
  const requestRef = useRef(0);
  const lastRevisionRef = useRef(messDiscoveryRevision);
  const onFetchMessesRef = useRef(onFetchMesses);
  onFetchMessesRef.current = onFetchMesses;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestRef.current++;
    };
  }, []);

  useEffect(() => {
    if (
      !isAuthenticated ||
      (ownerSessionKey && (ownerSessionKey !== sessionKey || ownerSession !== session))
    ) {
      clearMesses();
      loadedSessionRef.current = null;
    }
  }, [clearMesses, isAuthenticated, ownerSessionKey, ownerSession, session, sessionKey]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => {
      setNotice(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [notice, setNotice]);

  const loadMesses = useCallback(
    async (isRefresh = false) => {
      if (!isAuthenticated || !sessionKey || !session) return;
      const request = ++requestRef.current;
      const revision = useFilterStore.getState().messDiscoveryRevision;
      const isCurrent = () =>
        mountedRef.current &&
        requestRef.current === request &&
        useAuthStore.getState().isAuthenticated &&
        useAuthStore.getState().user === session &&
        useFilterStore.getState().messDiscoveryRevision === revision;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const response = onFetchMessesRef.current
          ? await onFetchMessesRef.current()
          : await messApi.myListings();
        const membership = onFetchMessesRef.current
          ? await messApi.myListings()
          : response;
        if (!isCurrent()) return;
        if (!Array.isArray(response))
          throw new MessManagementResponseError('Invalid My Mess response.');
        const fetched = response.map(readMyMessListing);
        const ownedIds = new Set(membership.map((item) => item.id));
        if (fetched.some((item) => !ownedIds.has(item.id)))
          throw new MessManagementResponseError(
            'My Mess returned a listing without confirmed ownership.'
          );
        const ownedOnly: MyMessListing[] = fetched.map((item) => ({
          ...item,
          isOwnedByCurrentUser: true,
        }));
        setMesses(ownedOnly, sessionKey, session);
        loadedSessionRef.current = session;
      } catch (err) {
        if (!isCurrent()) return;
        // A failed refresh cannot confirm current ownership; remove cached Edit controls.
        clearMesses();
        loadedSessionRef.current = null;
        setError(extractErrorMessage(err, 'Could not load your mess listings.'));
      } finally {
        if (isCurrent()) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [clearMesses, isAuthenticated, session, sessionKey, setMesses]
  );

  useEffect(() => {
    if (!isAuthenticated || !sessionKey) return;
    if (loadedSessionRef.current !== session) {
      void loadMesses(false);
    }
  }, [isAuthenticated, loadMesses, session, sessionKey]);

  useEffect(() => {
    if (lastRevisionRef.current === messDiscoveryRevision) return;
    lastRevisionRef.current = messDiscoveryRevision;
    if (isAuthenticated && sessionKey) {
      void loadMesses(true);
    }
  }, [isAuthenticated, loadMesses, messDiscoveryRevision, sessionKey]);

  const visibleMesses = useMemo(
    () =>
      isAuthenticated && ownerSessionKey === sessionKey && ownerSession === session
        ? messes.filter((item) => item.isOwnedByCurrentUser === true)
        : [],
    [isAuthenticated, messes, ownerSession, ownerSessionKey, session, sessionKey]
  );

  const handleViewDetails = useCallback(
    (listing: MyMessListing) => {
      if (onViewMessDetails) {
        onViewMessDetails(listing);
        return;
      }
      useFilterStore.getState().openMessDetail(listing.id, listing);
    },
    [onViewMessDetails]
  );

  const handleEditMess = useCallback(
    (listing: MyMessListing) => {
      if (listing.isOwnedByCurrentUser !== true) return;
      if (onEditMess) {
        onEditMess(listing);
        return;
      }
      router.push({ pathname: '/edit-mess/[id]', params: { id: listing.id } } as unknown as Href);
    },
    [onEditMess]
  );

  const handlePostMess = useCallback(() => {
    if (onPostMess) {
      onPostMess();
      return;
    }
    router.push('/post-mess' as Href);
  }, [onPostMess]);

  const isInitialLoading = (loading || refreshing) && visibleMesses.length === 0;
  const hasBlockingError = Boolean(error) && visibleMesses.length === 0;

  return (
    <FlatList
      data={!isInitialLoading && !hasBlockingError ? visibleMesses : []}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void loadMesses(true)} />
      }
      ListHeaderComponent={
        <View style={styles.headerBlock}>
          {notice ? (
            <View style={styles.noticeCard} accessibilityLiveRegion="polite">
              <CheckCircle2 size={16} color={gray.white} />
              <Text style={styles.noticeText}>{notice}</Text>
              <Pressable onPress={() => setNotice(null)} hitSlop={8} accessibilityRole="button">
                <Text style={styles.noticeDismiss}>Dismiss</Text>
              </Pressable>
            </View>
          ) : null}

          {error && visibleMesses.length > 0 ? (
            <View style={styles.inlineErrorCard}>
              <AlertCircle size={15} color={gray[900]} />
              <Text style={styles.inlineErrorText}>{error}</Text>
              <Pressable
                onPress={() => void loadMesses(false)}
                accessibilityRole="button"
                accessibilityLabel="Retry loading mess listings">
                <Text style={styles.retryLink}>Retry</Text>
              </Pressable>
            </View>
          ) : null}

          {!isInitialLoading && !hasBlockingError && visibleMesses.length > 0 ? (
            <View style={styles.countRow}>
              <Text style={styles.countText}>
                {visibleMesses.length} mess {visibleMesses.length === 1 ? 'listing' : 'listings'}
              </Text>
            </View>
          ) : null}
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.cardWrap}>
          <MyMessCard
            listing={item}
            onViewDetails={handleViewDetails}
            onEditMess={item.isOwnedByCurrentUser === true ? handleEditMess : undefined}
          />
        </View>
      )}
      ListEmptyComponent={
        isInitialLoading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="small" color={gray[900]} />
            <Text style={styles.stateBody}>Loading your mess posts…</Text>
          </View>
        ) : hasBlockingError ? (
          <View style={styles.stateCard}>
            <AlertCircle size={24} color={gray[900]} />
            <Text style={styles.stateTitle}>Could not load mess posts</Text>
            <Text style={styles.stateBody}>{error}</Text>
            <Pressable
              style={styles.retryBtn}
              onPress={() => void loadMesses(false)}
              accessibilityRole="button">
              <Text style={styles.retryBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.stateCard}>
            <View style={styles.emptyIcon}>
              <UtensilsCrossed size={24} color={gray[500]} strokeWidth={1.7} />
            </View>
            <Text style={styles.stateTitle}>No mess posts yet</Text>
            <Text style={styles.stateBody}>
              Share a mess you manage as a Mess Owner so students nearby can view timings, prices
              and menus.
            </Text>
            <View style={styles.emptyActionWrap}>
              <AuthButton label="Post Mess" onPress={handlePostMess} />
            </View>
          </View>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 110,
    flexGrow: 1,
  },
  headerBlock: {
    gap: 10,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: gray[900],
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: gray.white,
  },
  noticeDismiss: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[300],
  },
  inlineErrorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: gray.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[300],
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inlineErrorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: gray[900],
  },
  retryLink: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[900],
    textDecorationLine: 'underline',
  },
  countRow: {
    paddingBottom: 8,
  },
  countText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: gray[500],
  },
  cardWrap: {
    marginBottom: 12,
  },
  stateCard: {
    backgroundColor: gray.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 26,
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: gray[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: gray[900],
    textAlign: 'center',
  },
  stateBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: gray[600],
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: gray[900],
  },
  retryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: gray.white,
  },
  emptyActionWrap: {
    width: '100%',
    marginTop: 6,
  },
});

export default MyMessTabContent;
