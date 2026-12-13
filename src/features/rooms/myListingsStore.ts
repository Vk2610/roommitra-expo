import { create } from 'zustand';
import { registerSensitiveDraftClear } from '@/src/lib/mediaPickers';
import type { ApiRoom, UpdateRoomInput } from './roomApi';

export type { UpdateRoomInput };

interface MyListingsState {
  listings: ApiRoom[];
  ownerSessionKey: string | null;
  setListings: (listings: ApiRoom[], ownerSessionKey?: string | null) => void;
  replaceListing: (updated: ApiRoom) => void;
  clearListings: () => void;
  updateOccupancyLocal: (listingId: string, nextAvailable: number, nextMax: number) => void;
  markBookedLocal: (listingId: string) => void;
  applyEditLocal: (listingId: string, input: UpdateRoomInput) => void;
}

export const useMyListingsStore = create<MyListingsState>(set => ({
  listings: [],
  ownerSessionKey: null,

  setListings: (listings, ownerSessionKey = null) => set({ listings, ownerSessionKey }),

  replaceListing: updated =>
    set(state => ({
      listings: state.listings.some(item => item.id === updated.id)
        ? state.listings.map(item => (item.id === updated.id ? updated : item))
        : [updated, ...state.listings],
    })),

  clearListings: () => set({ listings: [], ownerSessionKey: null }),

  updateOccupancyLocal: (listingId, nextAvailable, nextMax) =>
    set(state => ({
      listings: state.listings.map(item => {
        if (item.id !== listingId) return item;
        const isTotalUnit = item.pricingMode === 'TOTAL_UNIT';
        const perHeadRent = isTotalUnit
          ? Math.round(item.totalMonthlyRent / nextMax)
          : item.perHeadRent;
        const totalMonthlyRent = isTotalUnit
          ? item.totalMonthlyRent
          : item.perHeadRent * nextMax;
        const nextStatus =
          item.status === 'SUSPENDED'
            ? 'SUSPENDED'
            : nextAvailable === 0
              ? 'BOOKED_UNAVAILABLE'
              : 'AVAILABLE';

        return {
          ...item,
          availableOccupancy: nextAvailable,
          maxOccupancy: nextMax,
          perHeadRent,
          totalMonthlyRent,
          status: nextStatus,
        };
      }),
    })),

  markBookedLocal: listingId =>
    set(state => ({
      listings: state.listings.map(item =>
        item.id === listingId
          ? {
              ...item,
              availableOccupancy: 0,
              status: 'BOOKED_UNAVAILABLE',
            }
          : item
      ),
    })),

  applyEditLocal: (listingId, input) =>
    set(state => ({
      listings: state.listings.map(item => {
        if (item.id !== listingId) return item;

        const nextPricingMode = input.pricingMode ?? item.pricingMode;
        const nextMax = input.maxOccupancy ?? item.maxOccupancy;
        const nextAvailable = input.availableOccupancy ?? item.availableOccupancy;

        let nextPerHead = item.perHeadRent;
        let nextTotal = item.totalMonthlyRent;
        let nextMonthlyRent = item.monthlyRent;

        if (nextPricingMode === 'PER_HEAD') {
          const perHeadBase = input.monthlyRent ?? item.perHeadRent;
          nextPerHead = perHeadBase;
          nextMonthlyRent = perHeadBase;
          nextTotal = perHeadBase * nextMax;
        } else {
          const totalBase = input.totalMonthlyRent ?? item.totalMonthlyRent;
          nextTotal = totalBase;
          nextMonthlyRent = totalBase;
          nextPerHead = Math.round(totalBase / nextMax);
        }

        const nextStatus =
          item.status === 'SUSPENDED'
            ? 'SUSPENDED'
            : nextAvailable === 0
              ? 'BOOKED_UNAVAILABLE'
              : 'AVAILABLE';

        return {
          ...item,
          title: input.title ?? item.title,
          pricingMode: nextPricingMode,
          perHeadRent: nextPerHead,
          totalMonthlyRent: nextTotal,
          monthlyRent: nextMonthlyRent,
          securityDeposit: input.securityDeposit ?? item.securityDeposit,
          brokerageCharge: input.brokerageCharge ?? item.brokerageCharge,
          maintenanceCharge: input.maintenanceCharge ?? item.maintenanceCharge,
          maxOccupancy: nextMax,
          availableOccupancy: nextAvailable,
          furnishing: input.furnishing ?? item.furnishing,
          amenities: input.amenities ?? item.amenities,
          availableFrom: input.availableFrom ?? item.availableFrom,
          houseRules: input.houseRules ?? item.houseRules,
          status: nextStatus,
        };
      }),
    })),
}));

// Ensure private myListings state is purged immediately on logout / session expiration.
registerSensitiveDraftClear(() => {
  useMyListingsStore.getState().clearListings();
});
