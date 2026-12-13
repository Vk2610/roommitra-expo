import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Check } from 'lucide-react-native';
import { router } from 'expo-router';
import { AuthButton } from '../components/AuthButton';
import { AuthDivider } from '../components/AuthDivider';
import { AuthLayout } from '../components/AuthLayout';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { useAuthStore } from '@/src/store/authStore';
import { gray } from '@/src/theme/colors';

const BENEFITS = [
  'Find suitable accommodation',
  'Clear rental prices',
  'Discover nearby mess services',
];

export const WelcomeScreen: React.FC = () => {
  const continueAsGuest = useAuthStore(state => state.continueAsGuest);

  const handleNext = () => {
    continueAsGuest();
    router.replace('/');
  };

  return (
    <AuthLayout>
      <View style={styles.content}>
        <View style={styles.hero}>
          <Text style={styles.kicker}>FIND YOUR SPACE</Text>
          <Text style={styles.title}>Find your next home.</Text>
          <Text style={styles.description}>
            Discover rooms, flats, PGs and mess services near you.
          </Text>
        </View>

        <View style={styles.actions}>
          <AuthButton
            label="Create an account"
            onPress={() => router.push('/register')}
            rightAccessory={<ArrowRight size={20} color={gray.white} />}
          />
          <AuthButton
            label="I already have an account"
            variant="secondary"
            onPress={() => router.push('/login')}
          />
          <AuthDivider />
          <GoogleSignInButton
            onPress={() => Alert.alert('Coming soon', 'Google sign-in is coming soon.')}
          />
          <AuthButton
            label="Next"
            variant="outline"
            onPress={handleNext}
            rightAccessory={<ArrowRight size={20} color={gray[900]} />}
          />
          <View style={styles.benefits}>
            {BENEFITS.map(benefit => (
              <View key={benefit} style={styles.benefitRow}>
                <Check size={17} color={gray[700]} />
                <Text style={styles.benefitText}>{benefit}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </AuthLayout>
  );
};

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'space-between', paddingBottom: 8 },
  hero: { alignItems: 'center', paddingTop: 58 },
  kicker: {
    color: gray[700],
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 20,
  },
  title: {
    color: gray[200],
    fontSize: 34,
    fontWeight: '800',
    lineHeight: 42,
    textAlign: 'center',
    letterSpacing: -1,
  },
  description: {
    color: gray[600],
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 22,
    maxWidth: 340,
  },
  actions: { gap: 12, marginTop: 36 },
  benefits: { gap: 18, alignSelf: 'center', marginTop: 24 },
  benefitRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  benefitText: { color: gray[600], fontSize: 14 },
});
