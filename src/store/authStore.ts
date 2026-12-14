import { create } from 'zustand';
import { authApi } from '@/src/features/auth/api/authApi';
import type { AuthPayload, UserProfile } from '@/src/features/auth/types';
import { clearGraphqlCache, isGraphQLApiError } from '@/src/lib/graphqlClient';
import { clearAllSensitiveDrafts } from '@/src/lib/mediaPickers';
import { tokenStorage } from '@/src/lib/tokenStorage';
import { isMockMode } from '../mocks/mockConfig';

type SessionRecoveryTarget = 'welcome' | 'login' | null;

interface AuthState {
  isAuthenticated: boolean;
  isGuest: boolean;
  isHydrated: boolean;
  pendingPhoneVerification: boolean;
  sessionRecoveryTarget: SessionRecoveryTarget;
  sessionNotice: string | null;
  user: UserProfile | null;
  hydrateSession: () => Promise<void>;
  applyAuthPayload: (
    payload: AuthPayload,
    options?: { requirePhoneVerification?: boolean },
  ) => Promise<void>;
  refreshMe: () => Promise<UserProfile>;
  setUser: (user: UserProfile) => void;
  setPendingPhoneVerification: (pending: boolean) => void;
  setSessionNotice: (notice: string | null) => void;
  clearSessionLocal: () => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: (reason?: string) => Promise<boolean>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  isAuthenticated: false,
  isGuest: false,
  isHydrated: false,
  pendingPhoneVerification: false,
  sessionRecoveryTarget: null,
  sessionNotice: null,
  user: null,

  hydrateSession: async () => {
    if (isMockMode()) {
      const { createMockAuthPayload } = await import('../mocks/mockAuth');
      await get().applyAuthPayload(createMockAuthPayload());
      return;
    }
    const accessToken = await tokenStorage.getAccessToken();
    if (!accessToken) {
      set({
        isAuthenticated: false,
        isHydrated: true,
        user: null,
        sessionRecoveryTarget: 'welcome',
      });
      return;
    }

    try {
      const user = await authApi.me({ skipUnauthenticatedHandler: true });
      set({
        user,
        isAuthenticated: true,
        isGuest: false,
        isHydrated: true,
        sessionRecoveryTarget: null,
      });
    } catch (error) {
      if (
        isGraphQLApiError(error) &&
        (error.errorCode === 'UNAUTHENTICATED' || error.errorCode === 'FORBIDDEN')
      ) {
        await tokenStorage.clearTokens();
        clearGraphqlCache();
        set({
          user: null,
          isAuthenticated: false,
          isGuest: false,
          isHydrated: true,
          sessionRecoveryTarget: 'login',
        });
        return;
      }

      set({
        user: null,
        isAuthenticated: false,
        isHydrated: true,
        sessionRecoveryTarget: 'welcome',
      });
    }
  },

  applyAuthPayload: async (payload, options) => {
    if (get().isAuthenticated && !get().isGuest) {
      clearAllSensitiveDrafts();
    }
    await tokenStorage.saveTokens(payload.accessToken, payload.refreshToken);
    set({
      user: payload.user,
      isAuthenticated: true,
      isGuest: false,
      isHydrated: true,
      pendingPhoneVerification: options?.requirePhoneVerification ?? false,
      sessionRecoveryTarget: null,
      sessionNotice: null,
    });
  },

  refreshMe: async () => {
    const user = await authApi.me();
    set({ user });
    return user;
  },

  setUser: user => {
    set({ user });
  },

  setPendingPhoneVerification: pendingPhoneVerification => set({ pendingPhoneVerification }),

  setSessionNotice: sessionNotice => set({ sessionNotice }),

  clearSessionLocal: async () => {
    clearAllSensitiveDrafts();
    await tokenStorage.clearTokens();
    clearGraphqlCache();
    set({
      isAuthenticated: false,
      isGuest: false,
      pendingPhoneVerification: false,
      user: null,
      sessionRecoveryTarget: null,
    });
  },

  logout: async () => {
    try {
      await authApi.logout();
    } catch {
      // Logout must still succeed locally even if the network/backend is unreachable.
    } finally {
      await get().clearSessionLocal();
    }
  },

  deleteAccount: async reason => {
    const deleted = await authApi.requestAccountDeletion(reason);
    if (deleted) {
      await get().clearSessionLocal();
    }
    return deleted;
  },
}));
