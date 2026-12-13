import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { isMockMode, mockConfig } from './mockConfig';
import { resetMockDatabase } from './mockApi';
import { useAuthStore } from '../store/authStore';
import { invalidateRoomResources } from '../features/rooms/useRoomResource';
import { useFilterStore } from '../store/filterStore';

export function MockModeIndicator() {
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');
  if (!isMockMode()) return null;
  const reset = async () => {
    setResetting(true);
    setError('');
    try {
      resetMockDatabase();
      await useAuthStore.getState().clearSessionLocal();
      await useAuthStore.getState().hydrateSession();
      invalidateRoomResources();
      useFilterStore.getState().refreshMessDiscovery('Mock data reset');
      router.replace('/');
    } catch {
      setError('Reset failed. Reload the app.');
    } finally {
      setResetting(false);
    }
  };
  return (
    <View
      style={{
        position: 'absolute',
        bottom: 96,
        right: 8,
        padding: 8,
        borderRadius: 12,
        backgroundColor: '#111',
        gap: 5,
      }}>
      <Text style={{ color: '#fff', fontSize: 10 }}>MOCK MODE · {mockConfig.scenario}</Text>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/list')}
          disabled={resetting}>
          <Text style={{ color: '#fff', fontSize: 11 }}>My Listings</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={reset} disabled={resetting}>
          <Text style={{ color: '#fff', fontSize: 11 }}>
            {resetting ? 'Resetting…' : 'Reset data'}
          </Text>
        </Pressable>
      </View>
      {error ? <Text style={{ color: '#fff', fontSize: 10 }}>{error}</Text> : null}
    </View>
  );
}
