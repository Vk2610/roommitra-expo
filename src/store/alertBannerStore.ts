import { create } from 'zustand';

interface AlertState {
  unreadInboxCount: number;
  unreadNotifCount: number;
  setUnreadInboxCount: (count: number) => void;
  setUnreadNotifCount: (count: number) => void;
}

export const useAlertBannerStore = create<AlertState>(set => ({
  unreadInboxCount: 0,
  unreadNotifCount: 0,
  setUnreadInboxCount: unreadInboxCount => set({ unreadInboxCount }),
  setUnreadNotifCount: unreadNotifCount => set({ unreadNotifCount }),
}));
