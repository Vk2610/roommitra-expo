import { create } from 'zustand';
import { CITIES } from '../data/sataraData';
import { authApi } from '../features/auth/api/authApi';
import type { CityInfoItem } from '../features/auth/types';
import { isGraphQLApiError } from '../lib/graphqlClient';

const FALLBACK_CITIES: CityInfoItem[] = CITIES.map(item => ({
  name: item.name,
  isActive: item.active,
  note: item.note,
}));

let preferredCitySyncHandler: ((city: string) => Promise<void>) | null = null;

export function setPreferredCitySyncHandler(
  handler: ((city: string) => Promise<void>) | null,
): void {
  preferredCitySyncHandler = handler;
}

interface CityState {
  city: string;
  cityModalVisible: boolean;
  cities: CityInfoItem[];
  citiesLoading: boolean;
  citiesError: string | null;
  setCity: (city: string) => void;
  setCityModalVisible: (visible: boolean) => void;
  fetchSupportedCities: () => Promise<void>;
  selectCity: (city: string) => void;
}

export const useCityStore = create<CityState>(set => ({
  city: 'Satara',
  cityModalVisible: false,
  cities: FALLBACK_CITIES,
  citiesLoading: false,
  citiesError: null,
  setCity: city => set({ city, cityModalVisible: false }),
  setCityModalVisible: cityModalVisible => set({ cityModalVisible }),
  fetchSupportedCities: async () => {
    set({ citiesLoading: true, citiesError: null });
    try {
      const cities = await authApi.supportedCities();
      set({ cities, citiesLoading: false, citiesError: null });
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
    set({ city: trimmed, cityModalVisible: false });
    if (preferredCitySyncHandler) {
      void preferredCitySyncHandler(trimmed);
    }
  },
}));
