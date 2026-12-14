import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type Href, router } from 'expo-router';
import { Check, MapPin } from 'lucide-react-native';
import { AuthButton } from '@/src/features/auth/components/AuthButton';
import { formatINR } from '@/src/lib/currency';
import { gray } from '@/src/theme/colors';
import type { MessDietType } from './postMessValidation';
import { DIET_LABELS, POSTER_ROLE_LABELS, type MessPosterRole } from './types';

export interface MessPublishedSummary {
  id?: string;
  name?: string;
  locality?: string;
  city?: string;
  dietType?: MessDietType;
  postedByRole?: MessPosterRole;
  dailyRate?: number;
  monthlyTiffinRate?: number;
}

export interface MessPublishedConfirmationProps {
  mess?: MessPublishedSummary | null;
  heading?: string;
  message?: string;
  onGoBackToMess?: () => void;
  onGoBackToHome?: () => void;
}

export const MessPublishedConfirmation: React.FC<MessPublishedConfirmationProps> = ({
  mess,
  heading = 'Mess Published',
  message = 'Your mess listing is now live and ready for students and residents to discover on RoomMitra.',
  onGoBackToMess,
  onGoBackToHome,
}) => {
  const name = mess?.name?.trim() || null;
  const locality = mess?.locality?.trim() || '';
  const city = mess?.city?.trim() || '';
  const locationText = [locality, city].filter(Boolean).join(', ');
  const dietLabel = mess?.dietType ? DIET_LABELS[mess.dietType] : null;
  const roleLabel = mess?.postedByRole ? POSTER_ROLE_LABELS[mess.postedByRole] : null;
  const dailyRate =
    typeof mess?.dailyRate === 'number' && mess.dailyRate > 0 ? Math.round(mess.dailyRate) : null;
  const monthlyTiffinRate =
    typeof mess?.monthlyTiffinRate === 'number' && mess.monthlyTiffinRate > 0
      ? Math.round(mess.monthlyTiffinRate)
      : null;

  const hasDetailRows =
    Boolean(dietLabel) ||
    Boolean(roleLabel) ||
    dailyRate !== null ||
    monthlyTiffinRate !== null;

  const handleGoBackToMess = () => {
    if (onGoBackToMess) {
      onGoBackToMess();
      return;
    }
    router.replace('/mess' as Href);
  };

  const handleGoBackToHome = () => {
    if (onGoBackToHome) {
      onGoBackToHome();
      return;
    }
    router.replace('/' as Href);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.heroSection}>
          <View style={styles.iconOuterRing}>
            <View style={styles.iconCircle}>
              <Check size={30} color={gray.white} strokeWidth={2.8} />
            </View>
          </View>

          <Text style={styles.heading}>{heading}</Text>
          <Text style={styles.supporting}>{message}</Text>
        </View>

        <View style={styles.summaryCard}>
          {name ? <Text style={styles.listingTitle}>{name}</Text> : null}

          {locationText ? (
            <View style={styles.locationRow}>
              <MapPin size={14} color={gray[600]} />
              <Text style={styles.locationText}>{locationText}</Text>
            </View>
          ) : null}

          {(name || locationText) && hasDetailRows ? <View style={styles.divider} /> : null}

          <View style={styles.detailsList}>
            {roleLabel ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Posted as</Text>
                <Text style={styles.detailValue}>{roleLabel}</Text>
              </View>
            ) : null}

            {dietLabel ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Diet type</Text>
                <Text style={styles.detailValue}>{dietLabel}</Text>
              </View>
            ) : null}

            {dailyRate !== null ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Daily meal rate</Text>
                <Text style={styles.detailValue}>{formatINR(dailyRate)}/meal</Text>
              </View>
            ) : null}

            {monthlyTiffinRate !== null ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Monthly tiffin rate</Text>
                <Text style={styles.detailValue}>{formatINR(monthlyTiffinRate)}/mo</Text>
              </View>
            ) : null}

            {!name && !locationText && !hasDetailRows ? (
              <Text style={styles.fallbackNote}>
                Your mess and tiffin listing details have been saved on the server.
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.actions}>
          <AuthButton label="Go Back to Mess" onPress={handleGoBackToMess} />
          <AuthButton
            label="Go Back to Home"
            variant="secondary"
            onPress={handleGoBackToHome}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: gray.white,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 36,
    paddingBottom: 24,
    justifyContent: 'space-between',
    gap: 24,
  },
  heroSection: {
    alignItems: 'center',
    gap: 14,
    paddingTop: 12,
  },
  iconOuterRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    color: gray[900],
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  supporting: {
    fontSize: 14,
    lineHeight: 20,
    color: gray[600],
    textAlign: 'center',
    maxWidth: 320,
  },
  summaryCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 18,
    gap: 12,
  },
  listingTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: gray[900],
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: gray[600],
    flex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: gray[200],
  },
  detailsList: {
    gap: 10,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  detailLabel: {
    fontSize: 13.5,
    color: gray[600],
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: gray[900],
    fontWeight: '700',
  },
  fallbackNote: {
    fontSize: 13,
    color: gray[600],
    lineHeight: 19,
  },
  actions: {
    gap: 10,
  },
});
