import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Bell, HelpCircle, MapPin, Shield } from 'lucide-react-native';
import { ProfileMenuSection } from '@/src/features/auth/components/profile/ProfileMenuSection';
import { useCityStore } from '@/src/store/cityStore';
import { gray } from '@/src/theme/colors';

export default function SettingsScreen() {
  const city = useCityStore(s => s.city);
  const setCityModalVisible = useCityStore(s => s.setCityModalVisible);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable style={[styles.backBtn]} onPress={() => router.back()} accessibilityRole="button">
          <View>
            <ArrowLeft size={18} color={gray[900]} />
          </View>
        </Pressable>
        <Text style={styles.title}>Preferences & Settings</Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <ProfileMenuSection
          title="DISCOVERY"
          items={[
            {
              key: 'city',
              label: 'Discovery City',
              subtitle: city || 'Satara',
              icon: <MapPin size={17} color={gray[800]} />,
              onPress: () => setCityModalVisible(true),
            },
          ]}
        />

        <ProfileMenuSection
          title="ACCOUNT & ALERTS"
          items={[
            {
              key: 'notif-prefs',
              label: 'Notification Preferences',
              subtitle: 'Manage inquiry, listing, and alert settings',
              icon: <Bell size={17} color={gray[800]} />,
              onPress: () => router.push('/notification-preferences'),
            },
            {
              key: 'privacy',
              label: 'Privacy & Security',
              subtitle: 'Password reset, phone verification, account deletion',
              icon: <Shield size={17} color={gray[800]} />,
              onPress: () => router.push('/privacy-security'),
            },
            {
              key: 'help',
              label: 'Help & Support',
              icon: <HelpCircle size={17} color={gray[800]} />,
              onPress: () => router.push('/help-support'),
            },
          ]}
        />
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
  body: { padding: 18, gap: 16 },
});
