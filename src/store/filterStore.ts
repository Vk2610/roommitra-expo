import { registerSensitiveDraftClear } from '@/src/lib/mediaPickers';
import { roomApi } from '@/src/features/rooms/roomApi';
import type { MessDietFilter, MessSearchListing } from '@/src/features/mess/types';
import { useAuthStore } from './authStore';
import { router } from 'expo-router';
import { Alert } from 'react-native';
const savingIds = new Set<string>();
import { create } from 'zustand';
import type { RoomListing } from '../data/sataraData';

export type SortMode = 'relevance' | 'newest' | 'price-asc' | 'price-desc' | 'rating';
export type ExtendedSortMode = SortMode;
export type CategoryFilter = 'All' | 'Rooms' | 'Flat' | 'PG' | 'Hostel';
export type AvailabilityFilter = 'Any' | 'Available Now' | string;

export const MIN_BUDGET = 1500;
export const UNRESTRICTED_BUDGET = 15000;
export const BUDGET_STEP = 500;

export interface RoomFilters {
  maxBudget: number;
  maxSecurityDeposit: number | null;
  maxBrokerage: number | null;
  roomTypes: string[];
  preferredFor: string;
  furnishing: string[];
  maxDistance: number | 'Any';
  amenities: string[];
  availableOnly: boolean;
  availability: AvailabilityFilter;
  verifiedOnly: boolean;
}

export interface SubmittedRoomRating {
  listingId: string;
  stars: number;
  tags: string[];
  note: string;
}

export const defaultFilters = (): RoomFilters => ({
  maxBudget: UNRESTRICTED_BUDGET,
  maxSecurityDeposit: null,
  maxBrokerage: null,
  roomTypes: [],
  preferredFor: 'Any',
  furnishing: [],
  maxDistance: 'Any',
  amenities: [],
  availableOnly: true,
  availability: 'Any',
  verifiedOnly: false,
});

export function countActiveFilters(f: RoomFilters, category: CategoryFilter = 'All'): number {
  let count = 0;
  if (category !== 'All') count++;
  if (f.maxBudget < UNRESTRICTED_BUDGET) count++;
  if (f.maxSecurityDeposit !== null) count++;
  if (f.maxBrokerage !== null) count++;
  count += f.roomTypes.length;
  if (f.preferredFor !== 'Any') count++;
  count += f.furnishing.length;
  if (f.maxDistance !== 'Any') count++;
  count += f.amenities.length;
  if (!f.availableOnly) count++;
  if (f.availability !== 'Any') count++;
  if (f.verifiedOnly) count++;
  return count;
}

function normalizeAmenity(value: string): string {
  return value.replace('×', 'x').toLowerCase();
}

const ROOM_TYPE_KEY_MAP: Record<string, string> = {
  'Room / 1 RK': 'ONE_RK',
  ONE_RK: 'ONE_RK',
  'Single Room': 'SINGLE_ROOM',
  SINGLE_ROOM: 'SINGLE_ROOM',
  '1 BHK Flat': 'ONE_BHK',
  ONE_BHK: 'ONE_BHK',
  '2 BHK Flat': 'TWO_BHK',
  TWO_BHK: 'TWO_BHK',
  'Single PG': 'SINGLE_PG',
  SINGLE_PG: 'SINGLE_PG',
  'Double Sharing': 'DOUBLE_SHARING',
  DOUBLE_SHARING: 'DOUBLE_SHARING',
  'Triple Sharing': 'TRIPLE_SHARING',
  TRIPLE_SHARING: 'TRIPLE_SHARING',
  'Hostel Bed': 'HOSTEL_BED',
  HOSTEL_BED: 'HOSTEL_BED',
};

function normalizeRoomTypeKey(value: string): string {
  return ROOM_TYPE_KEY_MAP[value] ?? value.toUpperCase().replaceAll(' ', '_');
}

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function isListingAvailableByDate(availableFrom: string, targetIsoDate: string): boolean {
  const clean = availableFrom.trim();
  if (!clean || clean.toLowerCase() === 'immediate') return true;

  const target = new Date(`${targetIsoDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return true;

  const match = clean.match(/^(\d{1,2})\s+([A-Za-z]{3})/);
  if (!match) return true;

  const day = Number(match[1]);
  const month = MONTH_INDEX[match[2].toLowerCase()];
  if (month === undefined) return true;

  const candidate = new Date(target.getFullYear(), month, day);
  return candidate.getTime() <= target.getTime();
}

export function filterRoomListings(
  listings: RoomListing[],
  queryText: string,
  categoryTab: CategoryFilter,
  filters: RoomFilters,
  sortBy: SortMode
): RoomListing[] {
  const q = queryText.trim().toLowerCase();
  let result = listings.filter(item => {
    if (q) {
      const hay = [
        item.title,
        item.locality,
        item.nearCollege,
        item.category,
        item.roomType,
        ...item.landmarks,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (categoryTab !== 'All' && item.category !== categoryTab) return false;
    if (filters.maxBudget < UNRESTRICTED_BUDGET && item.price > filters.maxBudget) return false;
    if (filters.maxSecurityDeposit !== null && item.deposit > filters.maxSecurityDeposit) {
      return false;
    }
    if (filters.maxBrokerage !== null && item.brokerage > filters.maxBrokerage) return false;
    if (filters.availableOnly && item.vacancy <= 0) return false;
    if (filters.roomTypes.length > 0) {
      const itemTypeKey = normalizeRoomTypeKey(item.filterType);
      const matchesType = filters.roomTypes.some(rt => normalizeRoomTypeKey(rt) === itemTypeKey);
      if (!matchesType) return false;
    }
    if (filters.preferredFor !== 'Any' && item.gender !== filters.preferredFor) return false;
    if (filters.furnishing.length > 0 && !filters.furnishing.includes(item.furnishing)) return false;
    if (filters.maxDistance !== 'Any' && item.distance > filters.maxDistance) return false;
    if (filters.amenities.length > 0) {
      const itemAmenities = item.amenities.map(normalizeAmenity);
      const matchesAll = filters.amenities.every(am =>
        itemAmenities.includes(normalizeAmenity(am))
      );
      if (!matchesAll) return false;
    }
    if (filters.availability === 'Available Now') {
      if (item.availableFrom.trim().toLowerCase() !== 'immediate') return false;
    } else if (filters.availability !== 'Any') {
      if (!isListingAvailableByDate(item.availableFrom, filters.availability)) return false;
    }
    if (filters.verifiedOnly && !item.verified) return false;
    return true;
  });

  if (sortBy === 'price-asc') result = [...result].sort((a, b) => a.price - b.price);
  if (sortBy === 'price-desc') result = [...result].sort((a, b) => b.price - a.price);
  if (sortBy === 'rating') result = [...result].sort((a, b) => b.rating - a.rating);
  return result;
}

interface FilterAndDataState {
  listings: RoomListing[];
  savedIds: string[];
  totalSavedCount: number;
  submittedRatings: SubmittedRoomRating[];
  homeCategory: CategoryFilter;
  searchQuery: string;
  recentSearches: string[];
  resultsCategory: CategoryFilter;
  sortBy: SortMode;
  sortPreference: ExtendedSortMode;
  filters: RoomFilters;
  messDietFilter: MessDietFilter;
  messSearchQuery: string;
  hoverPeekListingId: string | null;
  ratingListingId: string | null;
  selectedMessId: string | null;
  selectedMess: MessSearchListing | null;
  messDiscoveryRevision: number;
  messDiscoveryNotice: string | null;
  refreshMessDiscovery: (notice: string) => void;
  listingsRevision: number;

  setHomeCategory: (cat: CategoryFilter) => void;
  toggleSaved: (id: string) => void;
  setSearchQuery: (q: string) => void;
  addRecentSearch: (term: string) => void;
  clearRecentSearches: () => void;
  setResultsCategory: (cat: CategoryFilter) => void;
  setSortBy: (sort: SortMode) => void;
  setSortPreference: (sort: ExtendedSortMode) => void;
  setFilters: (next: RoomFilters) => void;
  resetFilters: () => void;
  activeFilterCount: () => number;
  setMessDietFilter: (diet: MessDietFilter) => void;
  setMessSearchQuery: (q: string) => void;
  openHoverPeek: (listingId: string | null) => void;
  openRatingModal: (listingId: string | null) => void;
  openMessDetail: (messId: string | null, mess?: MessSearchListing) => void;
  submitRoomRating: (listingId: string, stars: number, tags: string[], note: string) => void;
  bumpListingsRevision: () => void;
}

export const useFilterStore = create<FilterAndDataState>((set, get) => ({
  listings: [],
  savedIds: [],
  totalSavedCount: 0,
  submittedRatings: [],
  homeCategory: 'All',
  searchQuery: '',
  recentSearches: [],
  resultsCategory: 'All',
  sortBy: 'relevance',
  sortPreference: 'relevance',
  filters: defaultFilters(),
  messDietFilter: 'All',
  messSearchQuery: '',
  hoverPeekListingId: null,
  ratingListingId: null,
  selectedMessId: null,
  selectedMess: null,
  messDiscoveryRevision: 0,
  messDiscoveryNotice: null,
  refreshMessDiscovery: messDiscoveryNotice => set(state => ({
    messDiscoveryRevision: state.messDiscoveryRevision + 1,
    messDiscoveryNotice,
  })),
  listingsRevision: 0,

  setHomeCategory: homeCategory => set({ homeCategory }),
  toggleSaved: id => {
    if (!useAuthStore.getState().isAuthenticated) { router.push('/login'); return; }
    if (savingIds.has(id)) return;
    savingIds.add(id);
    const before=get().savedIds.includes(id); const owner=useAuthStore.getState().user?.id;
    const apply=(saved:boolean)=>set(state=>({savedIds:saved?[...new Set([...state.savedIds,id])]:state.savedIds.filter(x=>x!==id)}));
    apply(!before);
    void roomApi.toggle(id).then(({toggleWishlist:r})=>{if(useAuthStore.getState().user?.id===owner){apply(r.isSaved);set({totalSavedCount:r.totalSavedCount});}}).catch(e=>{if(useAuthStore.getState().user?.id===owner){apply(before);Alert.alert('Wishlist',e instanceof Error?e.message:'Could not save listing.');}}).finally(()=>savingIds.delete(id));
  },
  setSearchQuery: searchQuery => set({ searchQuery }),
  addRecentSearch: term => {
    const clean = term.trim();
    if (!clean) return;
    set(state => ({
      recentSearches: [
        clean,
        ...state.recentSearches.filter(r => r.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 5),
    }));
  },
  clearRecentSearches: () => set({ recentSearches: [] }),
  setResultsCategory: resultsCategory => set({ resultsCategory }),
  setSortBy: sortBy => set({ sortBy, sortPreference: sortBy }),
  setSortPreference: sortPreference =>
    set({
      sortPreference,
      sortBy: sortPreference,
    }),
  setFilters: filters => set({ filters }),
  resetFilters: () =>
    set({
      filters: defaultFilters(),
      resultsCategory: 'All',
      sortBy: 'relevance',
      sortPreference: 'relevance',
    }),
  activeFilterCount: () => countActiveFilters(get().filters, get().resultsCategory),
  setMessDietFilter: messDietFilter => set({ messDietFilter }),
  setMessSearchQuery: messSearchQuery => set({ messSearchQuery }),
  openHoverPeek: hoverPeekListingId => set({ hoverPeekListingId }),
  openRatingModal: ratingListingId => set({ ratingListingId }),
  openMessDetail: (selectedMessId, mess) => set({
    selectedMessId,
    selectedMess: mess?.id === selectedMessId ? mess : null,
  }),
  submitRoomRating: (listingId, stars, tags, note) =>
    set(state => ({
      submittedRatings: [...state.submittedRatings, { listingId, stars, tags: [...tags], note }],
      listings: state.listings.map(item => {
        if (item.id !== listingId) return item;
        const nextReviews = item.reviews + 1;
        const nextRating =
          Math.round(((item.rating * item.reviews + stars) / nextReviews) * 10) / 10;
        return { ...item, reviews: nextReviews, rating: nextRating };
      }),
      ratingListingId: null,
    })),
  bumpListingsRevision: () => set(state => ({ listingsRevision: state.listingsRevision + 1 })),
}));

registerSensitiveDraftClear(() => {
  useFilterStore.setState({
    savedIds: [],
    totalSavedCount: 0,
    recentSearches: [],
    selectedMessId: null,
    selectedMess: null,
    messDiscoveryNotice: null,
  });
});

useAuthStore.subscribe((state,previous)=>{if(state.user?.id!==previous.user?.id)useFilterStore.setState({listings:[],savedIds:[],totalSavedCount:0,recentSearches:[]});});
