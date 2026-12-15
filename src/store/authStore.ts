import { create } from 'zustand';
import { authApi } from '@/src/features/auth/api/authApi';
import type { AuthPayload, UserProfile } from '@/src/features/auth/types';
import { assertSessionRevision, clearGraphqlCache, isAuthenticationFailure } from '@/src/lib/graphqlClient';
import { clearAllSensitiveDrafts } from '@/src/lib/mediaPickers';
import { getSessionRevision, tokenStorage } from '@/src/lib/tokenStorage';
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
    options?: { requirePhoneVerification?: boolean; expectedSessionRevision?: number },
  ) => Promise<void>;
  refreshMe: () => Promise<UserProfile>;
  setUser: (user: UserProfile, expectedSessionRevision?: number) => void;
  setPendingPhoneVerification: (pending: boolean) => void;
  setSessionNotice: (notice: string | null) => void;
  clearSessionLocal: (recoveryTarget?: SessionRecoveryTarget) => Promise<void>;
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
    const revision = getSessionRevision();
    if (isMockMode()) {
      const { createMockAuthPayload } = await import('../mocks/mockAuth');
      if (revision !== getSessionRevision()) return;
      await get().applyAuthPayload(createMockAuthPayload(), { expectedSessionRevision: revision });
      return;
    }
    const accessToken = await tokenStorage.getAccessToken();
    if (revision !== getSessionRevision()) return;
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
      if (revision !== getSessionRevision()) return;
      set({
        user,
        isAuthenticated: true,
        isGuest: false,
        isHydrated: true,
        sessionRecoveryTarget: null,
      });
    } catch (error) {
      if (revision !== getSessionRevision()) return;
      if (isAuthenticationFailure(error)) {
        const clearing = get().clearSessionLocal('login');
        const clearedRevision = getSessionRevision();
        await clearing;
        if (clearedRevision !== getSessionRevision()) return;
        set({
          user: null,
          isAuthenticated: false,
          isGuest: false,
          isHydrated: true,
          sessionRecoveryTarget: 'login',
        });
        return;
      }

      // A permission/network error is not evidence that the stored token expired.
      set({ isHydrated: true, sessionRecoveryTarget: get().isAuthenticated ? null : 'welcome' });
    }
  },

  applyAuthPayload: async (payload, options) => {
    assertSessionRevision(options?.expectedSessionRevision ?? getSessionRevision());
    if (get().isAuthenticated && !get().isGuest) {
      clearAllSensitiveDrafts();
    }
    const saving = tokenStorage.saveTokens(payload.accessToken, payload.refreshToken);
    const revision = getSessionRevision();
    await saving;
    assertSessionRevision(revision);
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
    const revision = getSessionRevision();
    const user = await authApi.me();
    assertSessionRevision(revision);
    set({ user });
    return user;
  },

  setUser: (user, revision = getSessionRevision()) => {
    assertSessionRevision(revision);
    if (!get().isAuthenticated || get().user?.id !== user.id) return;
    set({ user });
  },

  setPendingPhoneVerification: pendingPhoneVerification => set({ pendingPhoneVerification }),

  setSessionNotice: sessionNotice => set({ sessionNotice }),

  clearSessionLocal: async (recoveryTarget = null) => {
    clearAllSensitiveDrafts();
    clearGraphqlCache();
    set({
      isAuthenticated: false,
      isGuest: false,
      pendingPhoneVerification: false,
      user: null,
      sessionRecoveryTarget: recoveryTarget,
    });
    await tokenStorage.clearTokens();
  },

  logout: async () => {
    const revision = getSessionRevision();
    try {
      await authApi.logout();
    } catch {
      // Logout must still succeed locally even if the network/backend is unreachable.
    } finally {
      if (revision === getSessionRevision()) await get().clearSessionLocal('login');
    }
  },

  deleteAccount: async reason => {
    const revision = getSessionRevision();
    const deleted = await authApi.requestAccountDeletion(reason);
    assertSessionRevision(revision);
    if (deleted) {
      await get().clearSessionLocal('login');
    }
    return deleted;
  },
}));
