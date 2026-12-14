import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { CITIES } from '../data/sataraData';
import { authApi } from '../features/auth/api/authApi';
import type { CityInfoItem } from '../features/auth/types';
import { isGraphQLApiError } from '../lib/graphqlClient';

const DISCOVERY_CITY_KEY = 'roommitra.discovery.city';

const FALLBACK_CITIES: CityInfoItem[] = CITIES.map(item => ({
  name: item.name,
  isActive: item.active,
  note: item.note,
}));

let webMemoryCity: string | null = null;

async function readStoredCity(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
        return globalThis.localStorage.getItem(DISCOVERY_CITY_KEY);
      }
      return webMemoryCity;
    }
    return await SecureStore.getItemAsync(DISCOVERY_CITY_KEY);
  } catch {
    return null;
  }
}

async function persistStoredCity(city: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      webMemoryCity = city;
      if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
        globalThis.localStorage.setItem(DISCOVERY_CITY_KEY, city);
      }
      return;
    }
    await SecureStore.setItemAsync(DISCOVERY_CITY_KEY, city);
  } catch {
    // Non-fatal; keep in-memory selection active.
  }
}

function defaultActiveCity(cities: CityInfoItem[]): string {
  const satara = cities.find(c => c.isActive && c.name.toLowerCase() === 'satara');
  if (satara) return satara.name;
  const firstActive = cities.find(c => c.isActive);
  return firstActive ? firstActive.name : 'Satara';
}

interface CityState {
  city: string;
  cityHydrated: boolean;
  cityModalVisible: boolean;
  cities: CityInfoItem[];
  citiesLoading: boolean;
  citiesError: string | null;
  setCity: (city: string) => void;
  setCityModalVisible: (visible: boolean) => void;
  hydrateCity: () => Promise<void>;
  fetchSupportedCities: () => Promise<void>;
  selectCity: (city: string) => void;
}

export const useCityStore = create<CityState>((set, get) => ({
  city: 'Satara',
  cityHydrated: false,
  cityModalVisible: false,
  cities: FALLBACK_CITIES,
  citiesLoading: false,
  citiesError: null,
  setCity: city => set({ city, cityModalVisible: false }),
  setCityModalVisible: cityModalVisible => set({ cityModalVisible }),
  hydrateCity: async () => {
    const saved = await readStoredCity();
    const trimmed = saved?.trim();
    if (trimmed) {
      set({ city: trimmed, cityHydrated: true });
      return;
    }
    set({
      city: defaultActiveCity(get().cities),
      cityHydrated: true,
    });
  },
  fetchSupportedCities: async () => {
    set({ citiesLoading: true, citiesError: null });
    try {
      const cities = await authApi.supportedCities();
      const saved = await readStoredCity();
      const hasSaved = Boolean(saved?.trim());
      set({
        cities,
        citiesLoading: false,
        citiesError: null,
        ...(!hasSaved ? { city: defaultActiveCity(cities) } : {}),
      });
    } catch (error) {
      const message = isGraphQLApiError(error)
        ? error.message
        : 'Could not refresh cities. Showing saved list.';
      set({ citiesLoading: false, citiesError: message });
    }
  },
  selectCity: city => {
    const trimmed = city.trim();
    if (!trimmed) return;
    set({ city: trimmed, cityHydrated: true, cityModalVisible: false });
    void persistStoredCity(trimmed);
  },
}));
