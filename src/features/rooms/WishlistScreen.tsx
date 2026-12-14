import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { AuthButton } from '@/src/features/auth/components/AuthButton';
import { useAuthStore } from '@/src/store/authStore';
import { ArrowLeftIcon } from '../../components/common/Icons';
import { useCityStore } from '../../store/cityStore';
import { useFilterStore } from '../../store/filterStore';
import { gray } from '../../theme/colors';
import { RichRoomCard } from './RichRoomCard';
import { roomApi, toRoom } from './roomApi';
import { useRoomResource } from './useRoomResource';

export const WishlistScreen: React.FC = () => {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const userId = useAuthStore(s => s.user?.id ?? null);
  const city = useCityStore(s => s.city);
  const { savedIds, toggleSaved } = useFilterStore();
  const [savedTab, setSavedTab] = useState<'ROOMS' | 'MESS'>('ROOMS');

  const resource = useRoomResource('wishlist', roomApi.wishlist, Boolean(isAuthenticated));

  useEffect(() => {
    if (!isAuthenticated) {
      useFilterStore.setState({ savedIds: [], totalSavedCount: 0 });
      return;
    }
    if (resource.data && useAuthStore.getState().user?.id === userId) {
      useFilterStore.setState({
        savedIds: resource.data.myWishlist.map(r => r.id),
        totalSavedCount: resource.data.myWishlist.length,
      });
    }
  }, [isAuthenticated, userId, resource.data]);

  const savedListings = isAuthenticated
    ? (resource.data?.myWishlist ?? []).filter(r => savedIds.includes(r.id)).map(toRoom)
    : [];

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <ArrowLeftIcon size={17} color={gray[900]} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title}>Saved Wishlist</Text>
            <Text style={styles.subtitle}>Sign in required</Text>
          </View>
        </View>

        <View style={styles.guestWrap}>
          <View style={styles.guestCard}>
            <Text style={styles.guestTitle}>Log in to view your saved stays</Text>
            <Text style={styles.guestSubtitle}>
              Sign in or create an account to save rooms and sync your wishlist across devices.
            </Text>
            <View style={styles.guestActions}>
              <AuthButton label="Log in" onPress={() => router.push('/login')} />
              <AuthButton
                label="Create an account"
                variant="secondary"
                onPress={() => router.push('/register')}
              />
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <ArrowLeftIcon size={17} color={gray[900]} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>Saved Wishlist</Text>
          <Text style={styles.subtitle}>{savedListings.length} saved stays</Text>
        </View>
      </View>

      <View style={styles.tabsRow} accessibilityRole="tablist">
        <Pressable
          style={[styles.tabPill, savedTab === 'ROOMS' && styles.tabPillActive]}
          onPress={() => setSavedTab('ROOMS')}
          accessibilityRole="tab"
          accessibilityState={{ selected: savedTab === 'ROOMS' }}
        >
          <Text style={[styles.tabText, savedTab === 'ROOMS' && styles.tabTextActive]}>Rooms</Text>
        </Pressable>
        <Pressable
          style={[styles.tabPill, savedTab === 'MESS' && styles.tabPillActive]}
          onPress={() => setSavedTab('MESS')}
          accessibilityRole="tab"
          accessibilityState={{ selected: savedTab === 'MESS' }}
        >
          <Text style={[styles.tabText, savedTab === 'MESS' && styles.tabTextActive]}>Mess</Text>
        </Pressable>
      </View>

      {savedTab === 'ROOMS' ? (
        <>
          <Text onPress={resource.refresh}>
            {resource.error || (resource.loading ? 'Loading wishlist…' : '')}
          </Text>
          <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
            {savedListings.length > 0 ? (
              savedListings.map(item => (
                <RichRoomCard
                  key={item.id}
                  item={item}
                  city={city}
                  isLiked
                  onPress={() => router.push({ pathname: '/room/[id]', params: { id: item.id } })}
                  onToggleSave={() => toggleSaved(item.id)}
                />
              ))
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No saved stays yet</Text>
                <Text style={styles.emptySubtitle}>
                  Tap the heart on a stay to add it to your wishlist.
                </Text>
              </View>
            )}
          </ScrollView>
        </>
      ) : (
        <View style={styles.list}>
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Saved mess listings unavailable</Text>
            <Text style={styles.emptySubtitle}>
              Backend saved/wishlist support for mess listings is not yet available.
            </Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray[50] },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: gray.white,
    borderBottomWidth: 1,
    borderColor: gray[200],
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1 },
  title: { fontSize: 17, fontWeight: '700', color: gray[900] },
  subtitle: { fontSize: 11.5, color: gray[500], marginTop: 1 },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  tabPill: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: { backgroundColor: gray[900], borderColor: gray[900] },
  tabText: { fontSize: 13, fontWeight: '600', color: gray[700] },
  tabTextActive: { color: gray.white, fontWeight: '700' },
  guestWrap: { flex: 1, padding: 18 },
  guestCard: {
    backgroundColor: gray.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 20,
    gap: 12,
  },
  guestTitle: { fontSize: 17, fontWeight: '700', color: gray[900] },
  guestSubtitle: { fontSize: 13.5, lineHeight: 20, color: gray[600] },
  guestActions: { gap: 10, marginTop: 4 },
  list: { padding: 16, gap: 14, paddingBottom: 40, flexGrow: 1 },
  emptyCard: {
    backgroundColor: gray.white,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 24,
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 14.5, fontWeight: '700', color: gray[900] },
  emptySubtitle: { fontSize: 12, color: gray[500], marginTop: 4, textAlign: 'center' },
});
