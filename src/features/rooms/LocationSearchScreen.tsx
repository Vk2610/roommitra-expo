import { roomApi } from './roomApi';
import { useRoomResource } from './useRoomResource';
import { useAuthStore } from '@/src/store/authStore';
import { Alert } from 'react-native';
import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { POPULAR_AREAS } from '../../data/sataraData';
import { useCityStore } from '../../store/cityStore';
import { defaultFilters, useFilterStore } from '../../store/filterStore';
import { ArrowLeftIcon, ChevronRightIcon, ClockIcon, CloseIcon, SearchIcon } from '../../components/common/Icons';

export const LocationSearchScreen: React.FC = () => {
  const router = useRouter();
  const city = useCityStore(s => s.city);
  const {
    listings,
    searchQuery,
    recentSearches: unusedHistory,
    setSearchQuery,
    addRecentSearch,
    clearRecentSearches: unusedClear,
    setResultsCategory,
    setFilters,
  } = useFilterStore();

  const [draft, setDraft] = useState(searchQuery);

  const runSearch = (
    raw: string,
    preset?: { maxBudget?: number; category?: 'All' | 'Rooms' | 'Flat' | 'PG'; verifiedOnly?: boolean }
  ) => {
    const clean = raw.trim();
    setSearchQuery(clean);
    if (clean) addRecentSearch(clean);
    setResultsCategory(preset?.category || 'All');
    if (preset) {
      setFilters({
        ...defaultFilters(),
        maxBudget: preset.maxBudget ?? 16000,
        verifiedOnly: Boolean(preset.verifiedOnly),
      });
    }
    router.push({ pathname: '/area-results', params: { query: clean } });
  };

  const authenticated=useAuthStore(s=>s.isAuthenticated);
  const areas=useRoomResource(city,()=>roomApi.areas(city));
  const history=useRoomResource('history',async()=>authenticated?roomApi.history():{recentSearches:[]});
  const recentSearches=history.data?.recentSearches??[];
  const clearRecentSearches=()=>{void roomApi.clearHistory().then(()=>history.refresh()).catch(e=>Alert.alert('Search history',e instanceof Error?e.message:'Could not clear history.'));};
  const popularAreas=areas.data?.popularAreas??[];
  const q = draft.trim().toLowerCase();
  const visibleAreas = q
    ? popularAreas.filter(
        a => a.name.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q)
      )
    : popularAreas;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.topBar}>
        {router.canGoBack() && (
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <ArrowLeftIcon size={17} color={gray[900]} />
          </Pressable>
        )}

        <View style={styles.searchPill}>
          <SearchIcon size={15} color={gray[700]} />
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={() => runSearch(draft)}
            placeholder="Enter area, college, landmark…"
            placeholderTextColor={gray[400]}
            returnKeyType="search"
            style={styles.input}
          />
          {draft.length > 0 && (
            <Pressable style={styles.clearBtn} onPress={() => setDraft('')}>
              <CloseIcon size={10} color={gray[700]} />
            </Pressable>
          )}
          <Pressable style={styles.goBtn} onPress={() => runSearch(draft)}>
            <Text style={styles.goText}>Search</Text>
          </Pressable>
        </View>
      </View>

      <Text onPress={areas.refresh}>{areas.error || history.error || (areas.loading ? "Loading areas…" : "")}</Text><ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* Quick Shortcuts */}
        <View>
          <Text style={styles.kicker}>QUICK SHORTCUTS</Text>
          <View style={styles.chipsWrap}>
            <Pressable style={styles.chip} onPress={() => runSearch('YCIS College')}>
              <Text style={styles.chipText}>Near YCIS College</Text>
            </Pressable>
            <Pressable style={styles.chip} onPress={() => runSearch('Yashoda Technical Campus')}>
              <Text style={styles.chipText}>Near Yashoda Campus</Text>
            </Pressable>
            <Pressable style={styles.chip} onPress={() => runSearch('', { maxBudget: 5000 })}>
              <Text style={styles.chipText}>Under ₹5,000/mo</Text>
            </Pressable>
            <Pressable style={styles.chip} onPress={() => runSearch('', { category: 'PG', verifiedOnly: true })}>
              <Text style={styles.chipText}>Verified PGs</Text>
            </Pressable>
          </View>
        </View>

        {/* Popular Areas */}
        <View>
          <View style={styles.rowBetween}>
            <Text style={styles.kicker}>POPULAR AREAS IN {city.toUpperCase()}</Text>
            <Pressable onPress={() => runSearch('')}>
              <Text style={styles.link}>All {city}</Text>
            </Pressable>
          </View>
          <View style={styles.areaGrid}>
            {visibleAreas.map(area => {
              const count = area.activeListingCount;
              return (
                <Pressable key={area.name} style={styles.areaCard} onPress={() => runSearch(area.name)}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.areaName} numberOfLines={1}>{area.name}</Text>
                    <Text style={styles.countBadge}>{count}</Text>
                  </View>
                  <Text style={styles.areaSub} numberOfLines={1}>{area.subtitle}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Recent Searches */}
        {recentSearches.length > 0 && (
          <View>
            <View style={styles.rowBetween}>
              <Text style={styles.kicker}>RECENT SEARCHES</Text>
              <Pressable onPress={clearRecentSearches}>
                <Text style={styles.clearLink}>Clear</Text>
              </Pressable>
            </View>
            <View style={styles.recentCard}>
              {recentSearches.map((term, i) => (
                <Pressable
                  key={term}
                  style={[styles.recentRow, i > 0 && styles.recentDivider]}
                  onPress={() => runSearch(term)}
                >
                  <View style={styles.recentLeft}>
                    <ClockIcon size={13} color={gray[600]} />
                    <Text style={styles.recentText}>{term}</Text>
                  </View>
                  <ChevronRightIcon size={14} color={gray[400]} />
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray.white },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderColor: gray[200] },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: gray[100], borderWidth: 1, borderColor: gray[200], alignItems: 'center', justifyContent: 'center' },
  searchPill: { flex: 1, height: 44, borderRadius: 999, backgroundColor: gray[50], borderWidth: 1, borderColor: gray[900], paddingLeft: 12, paddingRight: 6, flexDirection: 'row', alignItems: 'center', gap: 6 },
  input: { flex: 1, fontSize: 13, fontWeight: '500', color: gray[900], paddingVertical: 0 },
  clearBtn: { width: 20, height: 20, borderRadius: 10, backgroundColor: gray[200], alignItems: 'center', justifyContent: 'center' },
  goBtn: { height: 32, paddingHorizontal: 12, borderRadius: 999, backgroundColor: brand.primary, alignItems: 'center', justifyContent: 'center' },
  goText: { color: brand.onPrimary, fontSize: 11.5, fontWeight: '600' },
  body: { padding: 16, paddingBottom: 112, gap: 20 },
  kicker: { fontSize: 10.5, fontWeight: '700', color: gray[500], letterSpacing: 0.6, marginBottom: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { fontSize: 11.5, fontWeight: '600', color: gray[600], textDecorationLine: 'underline', marginBottom: 8 },
  clearLink: { fontSize: 11, color: gray[500], marginBottom: 8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: gray[100], borderWidth: 1, borderColor: gray[200] },
  chipText: { fontSize: 12, fontWeight: '500', color: gray[800] },
  areaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  areaCard: { width: '48%', padding: 12, borderRadius: 18, backgroundColor: gray[50], borderWidth: 1, borderColor: gray[200], gap: 4 },
  areaName: { fontSize: 13, fontWeight: '600', color: gray[900], flex: 1 },
  countBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: gray.white, borderWidth: 1, borderColor: gray[200], fontSize: 10, fontWeight: '700', color: gray[900], overflow: 'hidden' },
  areaSub: { fontSize: 11, color: gray[500] },
  recentCard: { borderRadius: 18, backgroundColor: gray.white, borderWidth: 1, borderColor: gray[200], overflow: 'hidden' },
  recentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12 },
  recentDivider: { borderTopWidth: 1, borderColor: gray[100] },
  recentLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  recentText: { fontSize: 12.5, fontWeight: '500', color: gray[800] },
});