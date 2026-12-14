import React, { useCallback } from 'react';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useAuthStore } from '@/src/store/authStore';
import { NotificationPreferencesScreen } from './NotificationPreferencesScreen';
import { notificationController, useNotificationResource } from './notificationResource';

export function NotificationPreferencesContainer() {
  const owner = useAuthStore((s) => s.user);
  const authenticated = useAuthStore((s) => s.isAuthenticated && !s.isGuest);
  const state = useNotificationResource();

  useFocusEffect(
    useCallback(() => {
      if (!authenticated || !owner) return;
      void notificationController.loadPreferences();
    }, [authenticated, owner])
  );

  if (!authenticated || !owner) return <Redirect href="/login" />;

  const current = state.owner === owner;
  const hydrated = current && state.preferencesHydrated;

  return (
    <NotificationPreferencesScreen
      preferences={current ? state.preferences : null}
      hydrated={hydrated}
      loading={!current || state.preferencesLoading}
      saving={current && state.preferencesSaving}
      error={current ? state.preferencesError : null}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      onTogglePreference={notificationController.togglePreference}
      onRetry={() => void notificationController.retryPreferences()}
    />
  );
}
