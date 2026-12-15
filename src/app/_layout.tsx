import { getSessionRevision } from '@/src/lib/tokenStorage';
import { messagingController } from '@/src/features/inbox/messagingController';
import { notificationController, useNotificationResource } from '@/src/features/notifications/notificationResource';
import { reviewController } from '@/src/features/reviews/reviewResource';
import { InAppNotificationBanner } from '@/src/features/notifications/InAppNotificationBanner';
import { realtimeManager } from '@/src/lib/realtime/realtimeManager';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
import { useCityStore } from '@/src/store/cityStore';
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
  useEffect(() => notificationController.start(), []);
  useEffect(() => reviewController.start(), []);
  useEffect(() => realtimeManager.start(), []);
  useEffect(() => messagingController.start(), []);
  const { colorScheme } = useColorScheme();
  const banner = useNotificationResource(state => state.banner);
  const resourceOwner = useNotificationResource(state => state.owner);
  const authUser = useAuthStore(state => state.user);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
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
      useAuthStore.getState().setSessionNotice('Session expired. Please log in again.');
      const clearing = clearSessionLocal('login');
      const revision = getSessionRevision();
      void clearing.catch(() => {}).finally(() => {
        if (revision === getSessionRevision() && !useAuthStore.getState().isAuthenticated)
          router.replace('/login');
      });
    });
    void useCityStore.getState().hydrateCity();
    void useCityStore.getState().fetchSupportedCities();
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
    if (!isAuthenticated && !isInAuthGroup) {
      router.replace(sessionRecoveryTarget === 'login' ? '/login' : '/welcome');
    } else if (isAuthenticated && isInAuthGroup && !(isOnVerifyOtp && pendingPhoneVerification)) {
      router.replace('/');
    }
  }, [
    firstSegment,
    secondSegment,
    isAuthenticated,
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
      {isAuthenticated && banner && resourceOwner === authUser ? (
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 100 }}
        >
          <SafeAreaView edges={['top']} pointerEvents="box-none">
            <InAppNotificationBanner
              visible
              badge={banner.audience === 'LISTER' ? 'For Lister / Owner' : 'For Tenant'}
              title={banner.title}
              body={banner.body}
              onDismiss={() => notificationController.dismissBanner()}
              onPress={() => {
                const target = banner;
                notificationController.dismissBanner();
                if (target.conversationId) {
                  router.push({ pathname: '/chat/[id]', params: { id: target.conversationId } });
                } else if (target.listingId) {
                  router.push({ pathname: '/room/[id]', params: { id: target.listingId } });
                } else {
                  router.push('/list');
                }
              }}
            />
          </SafeAreaView>
        </View>
      ) : null}
      {MockModeIndicator ? <MockModeIndicator /> : null}
    </ThemeProvider>
  );
}
