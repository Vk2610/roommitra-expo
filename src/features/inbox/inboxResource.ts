import { create } from 'zustand';
import { registerSensitiveDraftClear } from '@/src/lib/mediaPickers';
import { useAlertBannerStore } from '@/src/store/alertBannerStore';
import type { Conversation } from './types';
export const useInboxResource = create<{
  revision: number;
  collection: { owner: object; rows: Conversation[] } | null;
  pending: { owner: object; conversation: Conversation } | null;
  invalidate: () => void;
  select: (owner: object, conversation: Conversation) => void;
  clear: () => void;
}>((set) => ({
  revision: 0,
  collection: null,
  pending: null,
  invalidate: () => set((s) => ({ revision: s.revision + 1 })),
  select: (owner, conversation) => set({ pending: { owner, conversation } }),
  clear: () => set((s) => ({ pending: null, collection: null, revision: s.revision + 1 })),
}));
registerSensitiveDraftClear(() => {
  useInboxResource.getState().clear();
  useAlertBannerStore.getState().setUnreadInboxCount(0);
});
