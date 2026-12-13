import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { Check, MapPin } from 'lucide-react-native';
import { AuthButton } from '@/src/features/auth/components/AuthButton';
import { formatINR, formatVacancy } from '@/src/lib/currency';
import { gray } from '@/src/theme/colors';

type RoomPublishedParams = {
  id?: string;
  title?: string;
  locality?: string;
  city?: string;
  perHeadRent?: string;
  totalMonthlyRent?: string;
  availableOccupancy?: string;
  pricingMode?: string;
};

function parsePositiveInt(raw?: string): number | null {
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : null;
}

export const RoomPublishedScreen: React.FC = () => {
  const params = useLocalSearchParams<RoomPublishedParams>();

  const listingId = typeof params.id === 'string' ? params.id.trim() : '';
  const title = typeof params.title === 'string' && params.title.trim() ? params.title.trim() : null;
  const locality = typeof params.locality === 'string' ? params.locality.trim() : '';
  const city = typeof params.city === 'string' ? params.city.trim() : '';
  const locationText = [locality, city].filter(Boolean).join(', ');

  const perHeadRent = parsePositiveInt(params.perHeadRent);
  const totalMonthlyRent = parsePositiveInt(params.totalMonthlyRent);
  const availableOccupancy = parsePositiveInt(params.availableOccupancy);

  const showTotalRent =
    totalMonthlyRent !== null &&
    totalMonthlyRent > 0 &&
    (params.pricingMode === 'TOTAL_UNIT' || totalMonthlyRent !== perHeadRent);

  const handleViewListing = () => {
    if (!listingId) return;
    router.push({ pathname: '/room/[id]', params: { id: listingId } });
  };

  const handleGoHome = () => {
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

          <Text style={styles.heading}>Room published successfully!</Text>
          <Text style={styles.supporting}>
            Your listing is now live and ready for tenants to discover on RoomMitra.
          </Text>
        </View>

        <View style={styles.summaryCard}>
          {title ? <Text style={styles.listingTitle}>{title}</Text> : null}

          {locationText ? (
            <View style={styles.locationRow}>
              <MapPin size={14} color={gray[600]} />
              <Text style={styles.locationText}>{locationText}</Text>
            </View>
          ) : null}

          {title || locationText ? <View style={styles.divider} /> : null}

          <View style={styles.detailsList}>
            {perHeadRent !== null ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Per-head monthly rent</Text>
                <Text style={styles.detailValue}>{formatINR(perHeadRent)}/mo</Text>
              </View>
            ) : null}

            {showTotalRent && totalMonthlyRent !== null ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Total property rent</Text>
                <Text style={styles.detailValue}>{formatINR(totalMonthlyRent)}/mo</Text>
              </View>
            ) : null}

            {availableOccupancy !== null ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Available occupancy</Text>
                <Text style={styles.detailValue}>{formatVacancy(availableOccupancy)}</Text>
              </View>
            ) : null}

            {!title && !locationText && perHeadRent === null && availableOccupancy === null ? (
              <Text style={styles.fallbackNote}>
                Your room listing details have been saved on the server.
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.actions}>
          {listingId ? (
            <AuthButton label="View Listing" onPress={handleViewListing} />
          ) : null}
          <AuthButton
            label="Go Back to Home"
            variant={listingId ? 'secondary' : 'primary'}
            onPress={handleGoHome}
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
