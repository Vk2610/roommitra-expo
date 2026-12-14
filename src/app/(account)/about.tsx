import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';

export default function AboutScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable style={[styles.backBtn]} onPress={() => router.back()} accessibilityRole="button">
          <View>
            <ArrowLeft size={18} color={gray[900]} />
          </View>
        </Pressable>
        <Text style={styles.title}>About RoomMitra</Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.brand}>RoomMitra</Text>
          <Text style={styles.version}>Version 1.0.0</Text>
          <Text style={styles.desc}>
            Discover rooms, flats, PGs, and mess services with transparent pricing, direct visit
            scheduling, and verified stay reviews.
          </Text>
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
  body: { padding: 18 },
  card: {
    backgroundColor: gray.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 18,
    gap: 8,
  },
  brand: { fontSize: 20, fontWeight: '800', color: gray[900] },
  version: { fontSize: 12.5, fontWeight: '600', color: gray[500] },
  desc: { fontSize: 13.5, lineHeight: 20, color: gray[600], marginTop: 4 },
});
