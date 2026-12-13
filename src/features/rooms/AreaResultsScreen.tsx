import { useEffect, useRef, useState } from 'react';
import { roomApi, searchInput, toRoom, type ApiRoom } from './roomApi';
import { useAuthStore } from '@/src/store/authStore';
import React from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { useCityStore } from '../../store/cityStore';
import { CategoryFilter, filterRoomListings, SortMode, useFilterStore } from '../../store/filterStore';
import { ArrowLeftIcon, PinIcon, SlidersIcon } from '../../components/common/Icons';
import { RichRoomCard } from './RichRoomCard';

const CATS: CategoryFilter[] = ['All', 'Rooms', 'Flat', 'PG', 'Hostel'];
const SORTS: Array<{ key: SortMode; label: string }> = [
  { key: 'relevance', label: 'Relevance' },
  { key: 'newest', label: 'Newest' },
  { key: 'price-asc', label: 'Price: Low → High' },
  { key: 'price-desc', label: 'Price: High → Low' },
  { key: 'rating', label: 'Top Rated' },
];

export const AreaResultsScreen: React.FC = () => {
  const city = useCityStore(s => s.city);
  const {
    listings,
    savedIds,
    searchQuery,
    resultsCategory,
    sortBy,
    filters,
    setResultsCategory,
    setSortBy,
    resetFilters,
    toggleSaved,
    activeFilterCount,
  } = useFilterStore();

  const areaLabel = searchQuery || `All ${city}`;
  const filterCount = activeFilterCount();
  const session=useAuthStore(s=>s.user?.id);
  const listingsRevision=useFilterStore(s=>s.listingsRevision);
  const input=searchInput(city,searchQuery,resultsCategory,filters,sortBy);
  const key=JSON.stringify([input,session,listingsRevision]);
  const [page,setPage]=useState<{key:string;items:ApiRoom[];total:number;more:boolean}>({key:'',items:[],total:0,more:false});
  const [loading,setLoading]=useState(false); const [error,setError]=useState('');
  const generation=useRef(0); const busy=useRef(false);
  const load=async(offset:number,version:number)=>{
    if(busy.current)return; busy.current=true;setLoading(true);setError('');
    try{const {searchRooms:r}=await roomApi.search({...input,offset});if(version!==generation.current)return;
      setPage(prev=>({key,items:offset?[...new Map([...prev.items,...r.items].map(x=>[x.id,x])).values()]:r.items,total:r.totalCount,more:r.hasMore}));
    }catch(e){if(version===generation.current)setError(e instanceof Error?e.message:'Search failed.');}
    finally{if(version===generation.current){busy.current=false;setLoading(false);}}
  };
  useEffect(()=>{const version=++generation.current;busy.current=false;void load(0,version);return()=>{generation.current++;};},[key]);
  useEffect(()=>{if(page.key!==key)return;const rows=page.items;useFilterStore.setState(state=>({savedIds:[...new Set([...state.savedIds.filter(id=>!rows.some(r=>r.id===id)),...rows.filter(r=>r.isSaved).map(r=>r.id)])]}));},[page,key]);
  const visible=page.key===key?page:undefined;
  const results=(visible?.items??[]).map(toRoom);

  const cycleSort = () => {
    const idx = SORTS.findIndex(s => s.key === sortBy);
    setSortBy(SORTS[(idx + 1) % SORTS.length].key);
  };
  const currentSortLabel = SORTS.find(s => s.key === sortBy)?.label || 'Relevance';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.topRow}>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <ArrowLeftIcon size={17} color={gray[900]} />
          </Pressable>

          <Pressable style={styles.areaPill} onPress={() => router.push('/location-search')}>
            <View style={styles.areaLeft}>
              <PinIcon size={13} color={gray[900]} />
              <Text style={styles.areaText} numberOfLines={1}>{areaLabel}</Text>
            </View>
            <Text style={styles.editLabel}>Edit</Text>
          </Pressable>

          <Pressable style={styles.filterBtn} onPress={() => router.push('/filter')}>
            <SlidersIcon size={13} color={brand.onPrimary} />
            <Text style={styles.filterBtnText}>Filter</Text>
            {filterCount > 0 && (
              <View style={styles.countCircle}>
                <Text style={styles.countCircleText}>{filterCount}</Text>
              </View>
            )}
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
          {CATS.map(tab => {
            const active = resultsCategory === tab;
            return (
              <Pressable
                key={tab}
                style={[styles.catPill, active && styles.catPillActive]}
                onPress={() => setResultsCategory(tab)}
              >
                <Text style={[styles.catText, active && styles.catTextActive]}>{tab}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.summaryRow}>
          <Text style={styles.summaryText} numberOfLines={1}>
            {visible?.total??0} Rooms & Flats in {areaLabel}
          </Text>
          <Pressable style={styles.sortPill} onPress={cycleSort}>
            <Text style={styles.sortText}>Sort: {currentSortLabel}</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.listBody} showsVerticalScrollIndicator={false}>
<Text onPress={()=>void load(0,generation.current)}>{error || (loading ? "Loading rooms…" : "")}</Text>
        {results.length > 0 ? (
          results.map(item => (
            <RichRoomCard
              key={item.id}
              item={item}
              city={city}
              isLiked={savedIds.includes(item.id)}
              onPress={() => router.push({ pathname: '/room/[id]', params: { id: item.id } })}
              onToggleSave={() => toggleSaved(item.id)}
            />
          ))
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No properties match your filters</Text>
            <Text style={styles.emptySub}>Try increasing your budget or resetting active filters.</Text>
            <Pressable style={styles.resetBtn} onPress={resetFilters}>
              <Text style={styles.resetBtnText}>Reset Filters</Text>
            </Pressable>
          </View>
        )}
      {visible?.more ? <Pressable disabled={loading} onPress={()=>void load(visible.items.length,generation.current)}><Text>Load more</Text></Pressable> : null}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray[50] },
  header: { backgroundColor: gray.white, borderBottomWidth: 1, borderColor: gray[200], paddingBottom: 12 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: gray[100], borderWidth: 1, borderColor: gray[200], alignItems: 'center', justifyContent: 'center' },
  areaPill: { flex: 1, height: 40, borderRadius: 999, backgroundColor: gray[50], borderWidth: 1, borderColor: gray[300], paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  areaLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  areaText: { fontSize: 12.5, fontWeight: '600', color: gray[900], flex: 1 },
  editLabel: { fontSize: 11, fontWeight: '500', color: gray[500] },
  filterBtn: { height: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: brand.primary, flexDirection: 'row', alignItems: 'center', gap: 6 },
  filterBtnText: { color: brand.onPrimary, fontSize: 12, fontWeight: '600' },
  countCircle: { minWidth: 17, height: 17, borderRadius: 9, backgroundColor: gray.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  countCircleText: { fontSize: 10, fontWeight: '700', color: gray[900] },
  catRow: { paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  catPill: { height: 32, paddingHorizontal: 14, borderRadius: 999, backgroundColor: gray.white, borderWidth: 1, borderColor: gray[200], justifyContent: 'center' },
  catPillActive: { backgroundColor: brand.primary, borderColor: brand.primary },
  catText: { fontSize: 12, fontWeight: '600', color: gray[700] },
  catTextActive: { color: brand.onPrimary },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  summaryText: { fontSize: 12.5, fontWeight: '600', color: gray[900], flex: 1 },
  sortPill: { height: 28, paddingHorizontal: 10, borderRadius: 999, backgroundColor: gray[50], borderWidth: 1, borderColor: gray[300], justifyContent: 'center' },
  sortText: { fontSize: 11, fontWeight: '600', color: gray[800] },
  listBody: { padding: 16, gap: 14, paddingBottom: 40 },
  emptyCard: { backgroundColor: gray.white, borderRadius: 22, borderWidth: 1, borderColor: gray[200], padding: 24, alignItems: 'center' },
  emptyTitle: { fontSize: 14.5, fontWeight: '700', color: gray[900] },
  emptySub: { fontSize: 12, color: gray[500], marginTop: 4, textAlign: 'center' },
  resetBtn: { marginTop: 14, height: 40, paddingHorizontal: 20, borderRadius: 999, backgroundColor: brand.primary, justifyContent: 'center' },
  resetBtnText: { color: brand.onPrimary, fontSize: 12.5, fontWeight: '600' },
});