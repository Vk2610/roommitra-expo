import { create } from 'zustand';
export const useChatRevision = create<{ revision: number; invalidate: () => void }>((set) => ({
  revision: 0,
  invalidate: () => set((s) => ({ revision: s.revision + 1 })),
}));
