import { create } from 'zustand';
export const useVisitsRevision = create<{ revision: number; invalidate: () => void }>((set) => ({
  revision: 0,
  invalidate: () => set((s) => ({ revision: s.revision + 1 })),
}));
