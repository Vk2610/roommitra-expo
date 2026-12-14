import { create } from 'zustand';
import { registerSensitiveDraftClear } from '@/src/lib/mediaPickers';
import type { MyMessListing } from './types';

interface MyMessesState {
  messes: MyMessListing[];
  ownerSessionKey: string | null;
  ownerSession: object | null;
  notice: string | null;
  setMesses: (
    messes: MyMessListing[],
    ownerSessionKey?: string | null,
    ownerSession?: object | null
  ) => void;
  replaceMess: (mess: MyMessListing) => void;
  removeMess: (id: string) => void;
  setNotice: (notice: string | null) => void;
  clearMesses: () => void;
}

export const useMyMessesStore = create<MyMessesState>((set) => ({
  messes: [],
  ownerSessionKey: null,
  ownerSession: null,
  notice: null,
  setMesses: (messes, ownerSessionKey = null, ownerSession = null) =>
    set({ messes, ownerSessionKey, ownerSession }),
  removeMess: (id) => set((state) => ({ messes: state.messes.filter((mess) => mess.id !== id) })),
  replaceMess: (mess) =>
    set((state) => {
      const exists = state.messes.some((item) => item.id === mess.id);
      return {
        messes: exists
          ? state.messes.map((item) => (item.id === mess.id ? mess : item))
          : [mess, ...state.messes],
      };
    }),
  setNotice: (notice) => set({ notice }),
  clearMesses: () => set({ messes: [], ownerSessionKey: null, ownerSession: null, notice: null }),
}));

registerSensitiveDraftClear(() => {
  useMyMessesStore.getState().clearMesses();
});
