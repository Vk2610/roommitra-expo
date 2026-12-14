import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Clock } from 'lucide-react-native';
import { brand } from '@/src/theme/brandVariables';
import { gray } from '@/src/theme/colors';

export default function RecentlyViewedScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable style={[styles.backBtn]} onPress={() => router.back()} accessibilityRole="button">
          <View>
            <ArrowLeft size={18} color={gray[900]} />
          </View>
        </Pressable>
        <Text style={styles.title}>Recently Viewed</Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.emptyCard}>
          <View style={styles.iconBox}>
            <Clock size={24} color={gray[500]} />
          </View>
          <Text style={styles.emptyTitle}>Recently viewed history unavailable</Text>
          <Text style={styles.emptyDesc}>
            Cross-session recently viewed history requires backend support. Explore active room and
            mess listings from Home.
          </Text>
          <Pressable
            style={[styles.exploreBtn]}
            onPress={() => router.navigate('/')}
            accessibilityRole="button"
          >
            <View>
              <Text style={styles.exploreText}>Explore Listings</Text>
            </View>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray[50] },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: gray.white,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 17, fontWeight: '700', color: gray[900] },
  spacer: { width: 38 },
  body: { padding: 18, flexGrow: 1, justifyContent: 'center' },
  emptyCard: {
    backgroundColor: gray.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: gray[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: gray[900], textAlign: 'center' },
  emptyDesc: { fontSize: 13, lineHeight: 19, color: gray[600], textAlign: 'center' },
  exploreBtn: {
    marginTop: 6,
    height: 42,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exploreText: { fontSize: 13.5, fontWeight: '600', color: brand.onPrimary },
});
