import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type Href, router } from 'expo-router';
import { AlertCircle, Plus, RefreshCw } from 'lucide-react-native';
import { AuthButton } from '@/src/features/auth/components/AuthButton';
import { clearGraphqlCache, isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { useFilterStore } from '@/src/store/filterStore';
import { gray } from '@/src/theme/colors';
import { ManageOccupancySheet } from './components/ManageOccupancySheet';
import { MyListingCard } from './components/MyListingCard';
import { useMyListingsStore } from './myListingsStore';
import { type ApiRoom, roomApi, toRoom } from './roomApi';
import { invalidateRoomResources, useRoomResource } from './useRoomResource';
import { MyMessTabContent } from '@/src/features/mess/MyMessTabContent';
import type { MyMessListing } from '@/src/features/mess/types';

type ListingFilterTab = 'ALL' | 'AVAILABLE' | 'BOOKED';
export type MyPostsTab = 'ROOMS' | 'MESS';

export interface MyListingsApiHandlers {
  onFetchListings?: () => Promise<ApiRoom[]>;
  onUpdateOccupancy?: (
    listingId: string,
    availableOccupancy: number,
    maxOccupancy: number
  ) => Promise<ApiRoom | void>;
  onMarkBooked?: (listingId: string) => Promise<ApiRoom | void>;
  onEditListing?: (listingId: string) => void;
  onFetchMesses?: () => Promise<MyMessListing[]>;
  onEditMess?: (listing: MyMessListing) => void;
  onViewMessDetails?: (listing: MyMessListing) => void;
}

interface Props {
  handlers?: MyListingsApiHandlers;
  initialTab?: MyPostsTab;
}

export const MyListingsScreen: React.FC<Props> = ({ handlers, initialTab = 'ROOMS' }) => {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const userId = useAuthStore(s => s.user?.id ?? null);
  const sessionKey = isAuthenticated && userId ? userId : null;

  const listings = useMyListingsStore(s => s.listings);
  const ownerSessionKey = useMyListingsStore(s => s.ownerSessionKey);
  const setListings = useMyListingsStore(s => s.setListings);
  const replaceListing = useMyListingsStore(s => s.replaceListing);
  const clearListings = useMyListingsStore(s => s.clearListings);

  const [postTab, setPostTab] = useState<MyPostsTab>(initialTab);
  const [filterTab, setFilterTab] = useState<ListingFilterTab>('ALL');
  const [occupancyTarget, setOccupancyTarget] = useState<ApiRoom | null>(null);
  const [occupancySaving, setOccupancySaving] = useState(false);
  const [occupancyError, setOccupancyError] = useState<string | null>(null);
  const [markBookedTarget, setMarkBookedTarget] = useState<ApiRoom | null>(null);
  const [markBookedLoading, setMarkBookedLoading] = useState(false);
  const [markBookedError, setMarkBookedError] = useState<string | null>(null);

  const isUpdatingOccupancyRef = useRef(false);
  const isMarkingBookedRef = useRef(false);

  const resource = useRoomResource<ApiRoom[]>(
    'my-listings',
    () =>
      handlers?.onFetchListings
        ? handlers.onFetchListings()
        : roomApi.myListings().then(res => res.myListings),
    Boolean(isAuthenticated)
  );

  // Clear private listings immediately on logout or account switch.
  useEffect(() => {
    if (!isAuthenticated || (ownerSessionKey && ownerSessionKey !== sessionKey)) {
      clearListings();
    }
  }, [isAuthenticated, ownerSessionKey, sessionKey, clearListings]);

  useEffect(() => {
    if (isAuthenticated && resource.data) {
      setListings(resource.data, sessionKey);
    }
  }, [isAuthenticated, resource.data, sessionKey, setListings]);

  const visibleListings = useMemo(
    () => (ownerSessionKey === sessionKey ? listings : []),
    [listings, ownerSessionKey, sessionKey]
  );

  const summary = useMemo(() => {
    const total = visibleListings.length;
    const available = visibleListings.filter(item => item.status === 'AVAILABLE').length;
    const booked = visibleListings.filter(item => item.status === 'BOOKED_UNAVAILABLE').length;
    const suspended = visibleListings.filter(item => item.status === 'SUSPENDED').length;
    return { total, available, booked, suspended };
  }, [visibleListings]);

  const filteredListings = useMemo(() => {
    if (filterTab === 'AVAILABLE') {
      return visibleListings.filter(item => item.status === 'AVAILABLE');
    }
    if (filterTab === 'BOOKED') {
      return visibleListings.filter(item => item.status === 'BOOKED_UNAVAILABLE');
    }
    return visibleListings;
  }, [visibleListings, filterTab]);

  const handleEditListing = (listingId: string) => {
    if (handlers?.onEditListing) {
      handlers.onEditListing(listingId);
      return;
    }
    if (!listingId.trim()) return;
    router.push({ pathname: '/edit-listing/[id]', params: { id: listingId } } as unknown as Href);
  };

  const handleSaveOccupancy = async (
    listingId: string,
    nextAvailable: number,
    nextMax: number
  ) => {
    if (occupancySaving || isUpdatingOccupancyRef.current) return;

    if (
      !Number.isInteger(nextMax) ||
      nextMax < 1 ||
      !Number.isInteger(nextAvailable) ||
      nextAvailable < 0 ||
      nextAvailable > nextMax
    ) {
      setOccupancyError('Enter valid integer occupancy values (0 ≤ available ≤ maximum).');
      return;
    }

    isUpdatingOccupancyRef.current = true;
    setOccupancySaving(true);
    setOccupancyError(null);

    try {
      const updated = handlers?.onUpdateOccupancy
        ? await handlers.onUpdateOccupancy(listingId, nextAvailable, nextMax)
        : (await roomApi.updateRoomOccupancy(listingId, nextAvailable, nextMax))
            .updateRoomOccupancy;

      if (updated) {
        replaceListing(updated);
        const mappedRoom = toRoom(updated);
        useFilterStore.setState(state => ({
          listings: state.listings.some(item => item.id === mappedRoom.id)
            ? state.listings.map(item => (item.id === mappedRoom.id ? mappedRoom : item))
            : [mappedRoom, ...state.listings],
        }));
      }

      useFilterStore.getState().bumpListingsRevision();
      clearGraphqlCache();
      invalidateRoomResources();
      setOccupancyTarget(null);
      setOccupancyError(null);
    } catch (err) {
      if (isGraphQLApiError(err)) {
        switch (err.errorCode) {
          case 'VALIDATION_ERROR':
            setOccupancyError(err.message || 'Check occupancy values and try again.');
            break;
          case 'NOT_FOUND':
            setOccupancyError(err.message || 'This listing could not be found.');
            break;
          case 'FORBIDDEN':
            setOccupancyError(err.message || 'You do not have permission to update this listing.');
            break;
          case 'UNAUTHENTICATED':
            setOccupancyError('Your session expired. Please log in again.');
            break;
          case 'INTERNAL_ERROR':
            setOccupancyError('Could not update occupancy right now. Please try again.');
            break;
          default:
            setOccupancyError(err.message || 'Unable to update occupancy. Please try again.');
            break;
        }
      } else {
        setOccupancyError(
          err instanceof Error ? err.message : 'Unable to update occupancy. Please try again.'
        );
      }
    } finally {
      isUpdatingOccupancyRef.current = false;
      setOccupancySaving(false);
    }
  };

  const handleConfirmMarkBooked = async () => {
    if (!markBookedTarget || markBookedLoading || isMarkingBookedRef.current) return;
    const targetId = markBookedTarget.id;

    isMarkingBookedRef.current = true;
    setMarkBookedLoading(true);
    setMarkBookedError(null);

    try {
      const updated = handlers?.onMarkBooked
        ? await handlers.onMarkBooked(targetId)
        : (await roomApi.markRoomUnavailable(targetId)).markRoomUnavailable;

      if (updated) {
        replaceListing(updated);
        const mappedRoom = toRoom(updated);
        useFilterStore.setState(state => ({
          listings: state.listings.some(item => item.id === mappedRoom.id)
            ? state.listings.map(item => (item.id === mappedRoom.id ? mappedRoom : item))
            : [mappedRoom, ...state.listings],
        }));
      }

      useFilterStore.getState().bumpListingsRevision();
      clearGraphqlCache();
      invalidateRoomResources();
      setMarkBookedTarget(null);
      setMarkBookedError(null);
    } catch (err) {
      if (isGraphQLApiError(err)) {
        switch (err.errorCode) {
          case 'VALIDATION_ERROR':
            setMarkBookedError(err.message || 'This listing cannot be marked as booked.');
            break;
          case 'NOT_FOUND':
            setMarkBookedError(err.message || 'This listing could not be found.');
            break;
          case 'FORBIDDEN':
            setMarkBookedError(
              err.message || 'You do not have permission to modify this listing.'
            );
            break;
          case 'UNAUTHENTICATED':
            setMarkBookedError('Your session expired. Please log in again.');
            break;
          case 'INTERNAL_ERROR':
            setMarkBookedError('Could not update listing status right now. Please try again.');
            break;
          default:
            setMarkBookedError(
              err.message || 'Unable to mark listing as booked. Please try again.'
            );
            break;
        }
      } else {
        setMarkBookedError(
          err instanceof Error
            ? err.message
            : 'Unable to mark listing as booked. Please try again.'
        );
      }
    } finally {
      isMarkingBookedRef.current = false;
      setMarkBookedLoading(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.screenTitle}>My Listings</Text>
        </View>
        <View style={styles.stateWrap}>
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Log in to manage your listings</Text>
            <Text style={styles.stateBody}>
              Sign in with your RoomMitra account to view, update occupancy, or post new room
              listings.
            </Text>
            <View style={styles.stateActions}>
              <AuthButton label="Log in" onPress={() => router.push('/login')} />
              <AuthButton
                label="Create an account"
                variant="secondary"
                onPress={() => router.push('/register')}
              />
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const isInitialLoading = resource.loading && visibleListings.length === 0;
  const hasBlockingError = Boolean(resource.error) && visibleListings.length === 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.screenTitle}>My Posts</Text>
        <Pressable
          style={styles.addBtn}
          onPress={() => router.push(postTab === 'MESS' ? ('/post-mess' as Href) : '/list-room')}
          accessibilityRole="button"
          accessibilityLabel={postTab === 'MESS' ? 'Post Mess' : 'Add Listing'}
        >
          <Plus size={15} color={gray.white} strokeWidth={2.4} />
          <Text style={styles.addBtnText}>{postTab === 'MESS' ? 'Post Mess' : 'Add Listing'}</Text>
        </Pressable>
      </View>

      <View style={styles.topTabsWrap}>
        <View style={styles.topTabsTrack} accessibilityRole="tablist">
          <Pressable
            style={[styles.topTabBtn, postTab === 'ROOMS' && styles.topTabBtnActive]}
            onPress={() => setPostTab('ROOMS')}
            accessibilityRole="tab"
            accessibilityState={{ selected: postTab === 'ROOMS' }}
          >
            <Text style={[styles.topTabText, postTab === 'ROOMS' && styles.topTabTextActive]}>
              Rooms
            </Text>
          </Pressable>
          <Pressable
            style={[styles.topTabBtn, postTab === 'MESS' && styles.topTabBtnActive]}
            onPress={() => setPostTab('MESS')}
            accessibilityRole="tab"
            accessibilityState={{ selected: postTab === 'MESS' }}
          >
            <Text style={[styles.topTabText, postTab === 'MESS' && styles.topTabTextActive]}>
              Mess
            </Text>
          </Pressable>
        </View>
      </View>

      {postTab === 'ROOMS' ? (
      <ScrollView
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={resource.loading} onRefresh={resource.refresh} />
        }
      >
        {/* Summary Stats */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{summary.total}</Text>
            <Text style={styles.summaryLabel}>Total</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{summary.available}</Text>
            <Text style={styles.summaryLabel}>Available</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{summary.booked}</Text>
            <Text style={styles.summaryLabel}>Booked</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{summary.suspended}</Text>
            <Text style={styles.summaryLabel}>Suspended</Text>
          </View>
        </View>

        {/* Filter Tabs */}
        <View style={styles.tabsRow} accessibilityRole="tablist">
          {(
            [
              { key: 'ALL', label: `All (${summary.total})` },
              { key: 'AVAILABLE', label: `Available (${summary.available})` },
              { key: 'BOOKED', label: `Booked (${summary.booked})` },
            ] as const
          ).map(tab => {
            const active = filterTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                style={[styles.tabPill, active && styles.tabPillActive]}
                onPress={() => setFilterTab(tab.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {resource.error && visibleListings.length > 0 ? (
          <View style={styles.inlineErrorCard}>
            <Text style={styles.inlineErrorText}>{resource.error}</Text>
            <Pressable onPress={resource.refresh} style={styles.inlineRetryBtn}>
              <Text style={styles.inlineRetryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {isInitialLoading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="small" color={gray[900]} />
            <Text style={styles.stateBody}>Loading your listings…</Text>
          </View>
        ) : hasBlockingError ? (
          <View style={styles.stateCard}>
            <AlertCircle size={20} color={gray[900]} />
            <Text style={styles.stateTitle}>Could not load listings</Text>
            <Text style={styles.stateBody}>{resource.error}</Text>
            <Pressable
              style={styles.retryBtn}
              onPress={resource.refresh}
              accessibilityRole="button"
            >
              <RefreshCw size={14} color={gray.white} />
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : visibleListings.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No listings yet</Text>
            <Text style={styles.stateBody}>
              Publish your first room, flat, or PG listing to manage occupancy and enquiries here.
            </Text>
            <AuthButton label="Post a Room" onPress={() => router.push('/list-room')} />
          </View>
        ) : filteredListings.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No matching listings</Text>
            <Text style={styles.stateBody}>
              There are no listings under the selected filter tab.
            </Text>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => setFilterTab('ALL')}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryBtnText}>Show All Listings</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.cardsList}>
            {filteredListings.map(item => (
              <MyListingCard
                key={item.id}
                listing={item}
                onEditListing={handleEditListing}
                onManageOccupancy={target => {
                  setOccupancyError(null);
                  setOccupancyTarget(target);
                }}
                onRequestMarkBooked={target => {
                  setMarkBookedError(null);
                  setMarkBookedTarget(target);
                }}
              />
            ))}
          </View>
        )}
      </ScrollView>
      ) : (
        <MyMessTabContent
          onFetchMesses={handlers?.onFetchMesses}
          onEditMess={handlers?.onEditMess}
          onViewMessDetails={handlers?.onViewMessDetails}
        />
      )}

      <ManageOccupancySheet
        visible={Boolean(occupancyTarget)}
        listing={occupancyTarget}
        saving={occupancySaving}
        errorMessage={occupancyError}
        onCancel={() => {
          if (!occupancySaving) {
            setOccupancyError(null);
            setOccupancyTarget(null);
          }
        }}
        onSave={(listingId, nextAvailable, nextMax) => {
          void handleSaveOccupancy(listingId, nextAvailable, nextMax);
        }}
      />

      <Modal
        visible={Boolean(markBookedTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!markBookedLoading) {
            setMarkBookedError(null);
            setMarkBookedTarget(null);
          }
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Mark listing as booked?</Text>
            <Text style={styles.modalBody}>
              This listing will no longer appear as available to tenants searching on RoomMitra.
            </Text>
            {markBookedError ? (
              <Text style={styles.modalErrorText}>{markBookedError}</Text>
            ) : null}
            <View style={styles.modalActions}>
              <Pressable
                style={[styles.modalCancelBtn, markBookedLoading && styles.disabledBtn]}
                disabled={markBookedLoading}
                onPress={() => {
                  setMarkBookedError(null);
                  setMarkBookedTarget(null);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalConfirmBtn, markBookedLoading && styles.disabledBtn]}
                disabled={markBookedLoading}
                onPress={() => void handleConfirmMarkBooked()}
                accessibilityRole="button"
              >
                {markBookedLoading ? (
                  <ActivityIndicator size="small" color={gray.white} />
                ) : null}
                <Text style={styles.modalConfirmText}>
                  {markBookedLoading ? 'Updating…' : 'Confirm'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray[50] },
  topTabsWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    backgroundColor: gray.white,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
  },
  topTabsTrack: {
    flexDirection: 'row',
    backgroundColor: gray[100],
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  topTabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTabBtnActive: {
    backgroundColor: gray[900],
  },
  topTabText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: gray[600],
  },
  topTabTextActive: {
    color: gray.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: gray.white,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
  },
  screenTitle: { fontSize: 22, fontWeight: '800', color: gray[900], letterSpacing: -0.4 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  addBtnText: { fontSize: 12.5, fontWeight: '700', color: gray.white },
  scrollBody: { padding: 16, paddingBottom: 120, gap: 14 },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  summaryValue: { fontSize: 18, fontWeight: '800', color: gray[900] },
  summaryLabel: { fontSize: 11, fontWeight: '600', color: gray[500] },
  tabsRow: { flexDirection: 'row', gap: 8 },
  tabPill: {
    flex: 1,
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  tabPillActive: { backgroundColor: gray[900], borderColor: gray[900] },
  tabText: { fontSize: 12.5, fontWeight: '600', color: gray[700] },
  tabTextActive: { color: gray.white, fontWeight: '700' },
  inlineErrorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[900],
    backgroundColor: gray[100],
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inlineErrorText: { flex: 1, fontSize: 12, fontWeight: '600', color: gray[900] },
  inlineRetryBtn: {
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  inlineRetryText: { fontSize: 11.5, fontWeight: '700', color: gray.white },
  cardsList: { gap: 12 },
  stateWrap: { flex: 1, padding: 18 },
  stateCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    padding: 20,
    gap: 12,
  },
  stateTitle: { fontSize: 17, fontWeight: '700', color: gray[900] },
  stateBody: { fontSize: 13.5, lineHeight: 20, color: gray[600] },
  stateActions: { gap: 10, marginTop: 4 },
  retryBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  retryText: { fontSize: 13, fontWeight: '700', color: gray.white },
  secondaryBtn: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  secondaryBtnText: { fontSize: 12.5, fontWeight: '700', color: gray[900] },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: gray.white,
    borderRadius: 20,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: gray[900] },
  modalBody: { fontSize: 13.5, lineHeight: 20, color: gray[600] },
  modalErrorText: { fontSize: 12.5, fontWeight: '600', color: gray[900] },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  disabledBtn: { opacity: 0.6 },
  modalCancelBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontSize: 14, fontWeight: '700', color: gray[900] },
  modalConfirmBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: gray[900],
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: { fontSize: 14, fontWeight: '700', color: gray.white },
});
