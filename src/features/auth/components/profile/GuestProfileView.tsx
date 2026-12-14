import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { HelpCircle, Info } from 'lucide-react-native';
import { AuthButton } from '../AuthButton';
import { gray } from '@/src/theme/colors';
import { ProfileMenuSection } from './ProfileMenuSection';

export const GuestProfileView: React.FC = () => {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.screenTitle}>My Profile</Text>

        <View style={styles.card}>
          <Text style={styles.heading}>Welcome to RoomMitra</Text>
          <Text style={styles.body}>
            Sign in to save listings, manage your room and mess posts, track scheduled visits, and
            personalize your experience.
          </Text>
          <AuthButton
            label="Log in / Sign up"
            onPress={() => router.replace('/login')}
          />
        </View>

        <ProfileMenuSection
          title="SUPPORT"
          items={[
            {
              key: 'help',
              label: 'Help & Support',
              icon: <HelpCircle size={17} color={gray[800]} />,
              onPress: () => router.push('/help-support'),
            },
            {
              key: 'about',
              label: 'About RoomMitra',
              icon: <Info size={17} color={gray[800]} />,
              onPress: () => router.push('/about'),
            },
          ]}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray[50] },
  scrollContent: { padding: 20, paddingBottom: 120, gap: 16 },
  screenTitle: { fontSize: 24, fontWeight: '800', color: gray[900], letterSpacing: -0.5 },
  card: {
    backgroundColor: gray.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 18,
    gap: 12,
  },
  heading: { fontSize: 18, fontWeight: '700', color: gray[900] },
  body: { fontSize: 13.5, lineHeight: 20, color: gray[600] },
});
