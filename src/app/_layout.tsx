import { messagingController } from '@/src/features/inbox/messagingController';
import { realtimeManager } from '@/src/lib/realtime/realtimeManager';
import '@/global.css';

import { useEffect } from 'react';
import { NAV_THEME } from '@/src/lib/theme';
import { ThemeProvider } from 'expo-router/react-navigation';
import { PortalHost } from '@rn-primitives/portal';
import { Stack, router, useRootNavigationState, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { setUnauthenticatedHandler } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { CityPickerModal } from '@/src/components/modals/CityPickerModal';
import { HoverPhotoPeekModal } from '@/src/components/modals/HoverPhotoPeekModal';
import { MessDetailModal } from '@/src/components/modals/MessDetailModal';
import { RatingOverlayModal } from '@/src/components/modals/RatingOverlayModal';
import { isMockMode } from '@/src/mocks/mockConfig';

const MockModeIndicator = isMockMode() ? require('../mocks/MockModeIndicator').MockModeIndicator : null;

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(auth)',
};

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  useEffect(() => realtimeManager.start(), []);
  useEffect(() => messagingController.start(), []);
  const { colorScheme } = useColorScheme();
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const isGuest = useAuthStore(state => state.isGuest);
  const isHydrated = useAuthStore(state => state.isHydrated);
  const pendingPhoneVerification = useAuthStore(state => state.pendingPhoneVerification);
  const sessionRecoveryTarget = useAuthStore(state => state.sessionRecoveryTarget);
  const hydrateSession = useAuthStore(state => state.hydrateSession);
  const clearSessionLocal = useAuthStore(state => state.clearSessionLocal);
  const segments = useSegments();
  const rootNavigationState = useRootNavigationState();
  const firstSegment = segments[0];
  const secondSegment = segments[1];

  useEffect(() => {
    setUnauthenticatedHandler(() => {
      void clearSessionLocal().finally(() => {
        router.replace('/login');
      });
    });
    void hydrateSession();

    return () => {
      setUnauthenticatedHandler(null);
    };
  }, [clearSessionLocal, hydrateSession]);

  useEffect(() => {
    if (isHydrated) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isHydrated]);

  useEffect(() => {
    if (!isHydrated || !rootNavigationState?.key) return;

    const isInAuthGroup = firstSegment === '(auth)';
    const isOnVerifyOtp = isInAuthGroup && secondSegment === 'verify-otp';
    if (!isAuthenticated && !isGuest && !isInAuthGroup) {
      router.replace(sessionRecoveryTarget === 'login' ? '/login' : '/welcome');
    } else if (isAuthenticated && isInAuthGroup && !(isOnVerifyOtp && pendingPhoneVerification)) {
      router.replace('/');
    }
  }, [
    firstSegment,
    secondSegment,
    isAuthenticated,
    isGuest,
    isHydrated,
    pendingPhoneVerification,
    rootNavigationState?.key,
    sessionRecoveryTarget,
  ]);

  return (
    <ThemeProvider value={NAV_THEME[colorScheme ?? 'light']}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }} />
      <CityPickerModal />
      <HoverPhotoPeekModal
        onOpenDetail={id => router.push({ pathname: '/room/[id]', params: { id } })}
      />
      <MessDetailModal />
      <RatingOverlayModal />
      <PortalHost />
      {MockModeIndicator ? <MockModeIndicator /> : null}
    </ThemeProvider>
  );
}
