import { useEffect } from 'react';
import { roomApi, toRoom } from './roomApi';
import { useRoomResource } from './useRoomResource';
import { RefreshControl } from 'react-native';
import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { useCityStore } from '../../store/cityStore';
import { useFilterStore } from '../../store/filterStore';
import { LocationHeader } from '../../components/common/LocationHeader';
import { RoomsMessSwitcher } from '../../components/common/RoomMessSwitcher';
import { SearchPillBar } from '../../components/common/SearchPillBar';
import { FloatingMapBanner } from './FloatingMapBanner';
import { PortraitRoomCard } from './PortraitRoomCard';
import { RichRoomCard } from './RichRoomCard';
import { CompactRecentCard } from './CompactRecentCard';
import { HomeIcon } from '../../components/common/Icons';

const CHIPS: Array<'All' | 'Flat' | 'PG' | 'Rooms' | 'Maps'> = ['All', 'Flat', 'PG', 'Rooms', 'Maps'];

export const HomeScreen: React.FC = () => {
  const city = useCityStore(s => s.city);
  const { listings, savedIds, homeCategory, setHomeCategory, toggleSaved, activeFilterCount } = useFilterStore();

  const resource=useRoomResource(city+homeCategory,()=>roomApi.home(city,homeCategory));
  const feed=resource.data?.homeFeed;
  useEffect(()=>{const rows=resource.data ? [...resource.data.homeFeed.exploreNearYou,...resource.data.homeFeed.popularListings,...resource.data.homeFeed.recentlyAdded] : []; if(!rows.length)return;useFilterStore.setState(state=>({savedIds:[...new Set([...state.savedIds.filter(id=>!rows.some(r=>r.id===id)),...rows.filter(r=>r.isSaved).map(r=>r.id)])],listings:[...state.listings.filter(x=>!rows.some(r=>r.id===x.id)),...rows.map(toRoom)]}));},[resource.data]);
  const within3KmCount=feed?.within3KmCount??0;
  const exploreItems=(feed?.exploreNearYou??[]).map(toRoom);
  const popularItems=(feed?.popularListings??[]).map(toRoom);
  const recentItems=(feed?.recentlyAdded??[]).map(toRoom);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Sticky Top Header */}
      <View style={styles.stickyHeader}>
        <LocationHeader
          onOpenNotifications={() => router.push('/notifications')}
          onOpenWishlist={() => router.push('/wishlist')}
        />
        <RoomsMessSwitcher
          activeMode="rooms"
          onSelectRooms={() => {}}
          onSelectMess={() => router.navigate('/mess')}
        />
        <SearchPillBar
          filterCount={activeFilterCount()}
          onPressSearch={() => router.push('/area-results')}
          onPressFilter={() => router.push('/filter')}
        />
      </View>

      <ScrollView refreshControl={<RefreshControl refreshing={resource.loading} onRefresh={resource.refresh}/>} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
<Text>{resource.error || (resource.loading ? "Loading rooms…" : !feed?.totalActiveCount ? "No rooms available." : "")}</Text>
        {/* Curved Header Bulge: Category Chips + Watermark */}
        <View style={styles.headerBulge}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            {CHIPS.map(chip => {
              const active = chip !== 'Maps' && homeCategory === chip;
              return (
                <Pressable
                  key={chip}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => {
                    if (chip === 'Maps') router.push('/map');
                    else setHomeCategory(chip);
                  }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{chip}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.watermarkRow}>
            <View style={styles.brandLeft}>
              <View style={styles.logoSlot}>
                <HomeIcon size={17} color={gray[900]} />
              </View>
              <Text style={styles.watermark}>RoomMitra</Text>
            </View>
            <Text style={styles.staysCount}>{feed?.totalActiveCount??0} stays in {city}</Text>
          </View>
        </View>

        {/* 1. Floating Map Banner (Above Explore Near You) */}
        <FloatingMapBanner
          city={city}
          within3KmCount={within3KmCount}
          onOpenMap={() => router.push('/map')}
        />

        {/* 2. Explore Near You */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Explore near you</Text>
            <Pressable onPress={() => router.push('/area-results')}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.portraitRow}>
            {exploreItems.map(item => (
              <PortraitRoomCard
                key={item.id}
                item={item}
                isLiked={savedIds.includes(item.id)}
                onPress={() => router.push({ pathname: '/room/[id]', params: { id: item.id } })}
                onToggleSave={() => toggleSaved(item.id)}
              />
            ))}
          </ScrollView>
        </View>

        {/* 3. Popular in Satara */}
        <View style={styles.sectionPadded}>
          <View style={styles.sectionHeaderInline}>
            <Text style={styles.sectionTitle}>Popular in {city}</Text>
            <Pressable onPress={() => router.push('/area-results')}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>
          <View style={styles.stackGap}>
            {popularItems.map(item => (
              <RichRoomCard
                key={item.id}
                item={item}
                city={city}
                isLiked={savedIds.includes(item.id)}
                onPress={() => router.push({ pathname: '/room/[id]', params: { id: item.id } })}
                onToggleSave={() => toggleSaved(item.id)}
              />
            ))}
          </View>
        </View>

        {/* 4. Recently Added */}
        <View style={styles.sectionPadded}>
          <View style={styles.sectionHeaderInline}>
            <Text style={styles.sectionTitle}>Recently added</Text>
            <Text style={styles.livePill}>Updated live</Text>
          </View>
          <View style={styles.recentGap}>
            {recentItems.map(item => (
              <CompactRecentCard
                key={item.id}
                item={item}
                onPress={() => router.push({ pathname: '/room/[id]', params: { id: item.id } })}
              />
            ))}
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerTitle}>RoomMitra • {city}, Maharashtra • Verified local rentals</Text>
          <Text style={styles.footerSub}>Sadar Bazar · Powai Naka · Godoli · Shahupuri · Karanje</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray[200] },
  stickyHeader: { backgroundColor: gray[200], paddingBottom: 10 },
  scrollBody: { backgroundColor: gray.white, paddingBottom: 112 },
  headerBulge: {
    backgroundColor: gray[100],
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    borderBottomWidth: 1,
    borderColor: gray[200],
    paddingTop: 10,
    paddingBottom: 16,
  },
  chipsRow: { paddingHorizontal: 16, gap: 8 },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: brand.primary, borderColor: brand.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: gray[700] },
  chipTextActive: { color: brand.onPrimary },
  watermarkRow: {
    paddingHorizontal: 16,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoSlot: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: gray[400],
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  watermark: { fontSize: 25, fontWeight: '800', color: 'rgba(24,24,27,0.08)' },
  staysCount: { fontSize: 11, fontWeight: '500', color: gray[500] },
  section: { marginTop: 22 },
  sectionPadded: { marginTop: 22, paddingHorizontal: 16 },
  sectionHeader: {
    paddingHorizontal: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeaderInline: {
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: gray[900] },
  seeAll: { fontSize: 12, fontWeight: '600', color: gray[600], textDecorationLine: 'underline' },
  portraitRow: { paddingHorizontal: 16, gap: 10 },
  stackGap: { gap: 14 },
  recentGap: { gap: 10 },
  livePill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    fontSize: 10.5,
    fontWeight: '600',
    color: gray[700],
    overflow: 'hidden',
  },
  footer: { marginTop: 28, paddingTop: 16, borderTopWidth: 1, borderColor: gray[200], alignItems: 'center', paddingHorizontal: 16 },
  footerTitle: { fontSize: 11.5, fontWeight: '600', color: gray[600] },
  footerSub: { fontSize: 10.5, color: gray[400], marginTop: 4 },
});