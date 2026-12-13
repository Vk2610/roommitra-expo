import React from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import type { MessDietFilter } from './types';
import { useMessDiscovery } from './useMessDiscovery';
import { useCityStore } from '../../store/cityStore';
import { useFilterStore } from '../../store/filterStore';
import { LocationHeader } from '../../components/common/LocationHeader';
import { RoomsMessSwitcher } from '../../components/common/RoomMessSwitcher';
import { CloseIcon, PlusIcon, SearchIcon } from '../../components/common/Icons';
import { MessCard } from './MessCard';

const DIETS: MessDietFilter[] = ['All', 'Veg', 'Non-Veg', 'Veg & Non-Veg'];

const MessCardSkeleton = () => (
  <View
    style={styles.skeletonCard}
    accessibilityLabel="Loading mess listing"
    accessibilityState={{ busy: true }}>
    <View style={styles.skeletonMedia} />
    <View style={styles.skeletonBody}>
      <View style={[styles.skeletonLine, { width: '70%' }]} />
      <View style={[styles.skeletonLine, { width: '45%' }]} />
      <View style={styles.skeletonRates} />
      <View style={styles.skeletonLine} />
    </View>
  </View>
);

export const MessScreen: React.FC = () => {
  const city = useCityStore(s => s.city);
  const {
    messDietFilter,
    messSearchQuery,
    setMessDietFilter,
    setMessSearchQuery,
    openMessDetail,
    messDiscoveryNotice,
  } = useFilterStore();

  const discovery = useMessDiscovery(city, messSearchQuery, messDietFilter);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.stickyHeader}>
        <LocationHeader
          onOpenNotifications={() => router.push('/notifications')}
          onOpenWishlist={() => router.push('/wishlist')}
        />
        <RoomsMessSwitcher
          activeMode="mess"
          onSelectRooms={() => router.replace('/')}
          onSelectMess={() => {}}
        />

        <View style={styles.searchWrap}>
          <View style={styles.searchPill}>
            <SearchIcon size={16} color={gray[700]} />
            <TextInput
              value={messSearchQuery}
              onChangeText={setMessSearchQuery}
              placeholder="Search mess, locality, thali, tiffin…"
              placeholderTextColor={gray[500]}
              style={styles.input}
            />
            {messSearchQuery.length > 0 && (
              <Pressable style={styles.clearBtn} onPress={() => setMessSearchQuery('')}>
                <CloseIcon size={11} color={gray[800]} />
              </Pressable>
            )}
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dietRow}>
          {DIETS.map(d => {
            const active = messDietFilter === d;
            return (
              <Pressable
                key={d}
                style={[styles.dietChip, active && styles.dietChipActive]}
                onPress={() => setMessDietFilter(d)}
              >
                <Text style={[styles.dietText, active && styles.dietTextActive]}>{d}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={discovery.loading} onRefresh={discovery.refresh} />
        }>
        {/* Direct Post a Mess CTA */}
        <View style={styles.postBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.postTitle}>Own a Mess or eat at a great one?</Text>
            <Text style={styles.postSub}>
              Owners & customers can post timings, rates & meal photos directly.
            </Text>
          </View>
          <Pressable style={styles.postBtn} onPress={() => router.push('/post-mess')}>
            <PlusIcon size={13} color={brand.onPrimary} />
            <Text style={styles.postBtnText}>Post Mess</Text>
          </Pressable>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Mess & Tiffin in {city}{discovery.loading ? '' : ` (${discovery.items.length})`}
          </Text>
          <Text style={styles.sectionSub}>Live meal photos</Text>
        </View>

        {messDiscoveryNotice && (
          <Text style={styles.emptySub} accessibilityLiveRegion="polite">{messDiscoveryNotice}</Text>
        )}
        {discovery.loading ? (
          <>
            <MessCardSkeleton />
            <MessCardSkeleton />
            <MessCardSkeleton />
          </>
        ) : discovery.error ? (
          <View style={styles.emptyCard} accessibilityLiveRegion="polite">
            <Text style={styles.emptyTitle}>Unable to load mess listings</Text>
            <Text style={styles.emptySub}>{discovery.error}</Text>
            <Pressable style={styles.resetBtn} onPress={discovery.refresh} accessibilityRole="button">
              <Text style={styles.resetBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : discovery.items.length > 0 ? (
          discovery.items.map(mess => (
            <MessCard key={mess.id} mess={mess} onPress={() => openMessDetail(mess.id, mess)} />
          ))
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No mess found</Text>
            <Text style={styles.emptySub}>Try switching the Veg/Non-Veg filter or post one yourself.</Text>
            <Pressable
              style={styles.resetBtn}
              onPress={() => {
                setMessDietFilter('All');
                setMessSearchQuery('');
              }}
            >
              <Text style={styles.resetBtnText}>Show All Mess</Text>
            </Pressable>
            <Pressable
              style={styles.resetBtn}
              onPress={() => router.push('/post-mess')}
              accessibilityRole="button">
              <Text style={styles.resetBtnText}>+ Post Mess</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  skeletonCard: { borderRadius: 20, backgroundColor: gray.white, borderWidth: 1, borderColor: gray[200], overflow: 'hidden' },
  skeletonMedia: { width: '100%', aspectRatio: 16 / 10, backgroundColor: gray[200] },
  skeletonBody: { padding: 14, gap: 12 },
  skeletonLine: { height: 13, backgroundColor: gray[200], borderRadius: 6 },
  skeletonRates: { height: 60, backgroundColor: gray[100], borderRadius: 12 },
  safe: { flex: 1, backgroundColor: gray[200] },
  stickyHeader: {
    backgroundColor: gray[200],
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderColor: gray[300],
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  searchWrap: { paddingHorizontal: 16, paddingTop: 4 },
  searchPill: { height: 46, borderRadius: 999, backgroundColor: gray[50], borderWidth: 1, borderColor: gray[300], paddingLeft: 14, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, fontSize: 13, fontWeight: '500', color: gray[900], paddingVertical: 0 },
  clearBtn: { width: 24, height: 24, borderRadius: 12, backgroundColor: gray[200], alignItems: 'center', justifyContent: 'center' },
  dietRow: { paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  dietChip: { height: 32, paddingHorizontal: 14, borderRadius: 999, backgroundColor: gray.white, borderWidth: 1, borderColor: gray[300], justifyContent: 'center' },
  dietChipActive: { backgroundColor: brand.primary, borderColor: brand.primary },
  dietText: { fontSize: 12, fontWeight: '600', color: gray[700] },
  dietTextActive: { color: brand.onPrimary },
  body: { backgroundColor: gray[50], padding: 16, gap: 14, paddingBottom: 40, flexGrow: 1 },
  postBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: gray.white, borderWidth: 1, borderColor: gray[300] },
  postTitle: { fontSize: 13.5, fontWeight: '700', color: gray[900] },
  postSub: { fontSize: 11.5, color: gray[500], marginTop: 2 },
  postBtn: { height: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: brand.primary, flexDirection: 'row', alignItems: 'center', gap: 4 },
  postBtnText: { color: brand.onPrimary, fontSize: 12, fontWeight: '600' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: gray[900] },
  sectionSub: { fontSize: 11, color: gray[500] },
  emptyCard: { backgroundColor: gray.white, borderRadius: 22, borderWidth: 1, borderColor: gray[200], padding: 24, alignItems: 'center' },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: gray[900] },
  emptySub: { fontSize: 12, color: gray[500], marginTop: 4, textAlign: 'center' },
  resetBtn: { marginTop: 14, height: 36, paddingHorizontal: 16, borderRadius: 999, backgroundColor: brand.primary, justifyContent: 'center' },
  resetBtnText: { color: brand.onPrimary, fontSize: 12, fontWeight: '600' },
});
