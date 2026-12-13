import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckSquare, MapPin, Pencil, Users } from 'lucide-react-native';
import { PublicImage } from '@/src/components/media/PublicImage';
import { formatINR } from '@/src/lib/currency';
import { gray } from '@/src/theme/colors';
import type { ApiRoom } from '../roomApi';

const CATEGORY_LABELS: Record<ApiRoom['category'], string> = {
  ROOMS: 'Rooms',
  FLAT: 'Flat',
  PG: 'PG',
  HOSTEL: 'Hostel',
};

const ROOM_TYPE_LABELS: Record<string, string> = {
  ONE_RK: '1 RK',
  SINGLE_ROOM: 'Single Room',
  ONE_BHK: '1 BHK',
  TWO_BHK: '2 BHK',
  SINGLE_PG: 'Single PG',
  DOUBLE_SHARING: 'Double Sharing',
  TRIPLE_SHARING: 'Triple Sharing',
  HOSTEL_BED: 'Hostel Bed',
};

function getStatusMeta(status: string): {
  label: string;
  pillStyle: object;
  textStyle: object;
} {
  switch (status) {
    case 'AVAILABLE':
      return {
        label: 'Available',
        pillStyle: styles.statusAvailable,
        textStyle: styles.statusAvailableText,
      };
    case 'SUSPENDED':
      return {
        label: 'Suspended',
        pillStyle: styles.statusSuspended,
        textStyle: styles.statusSuspendedText,
      };
    default:
      return {
        label: 'Booked',
        pillStyle: styles.statusBooked,
        textStyle: styles.statusBookedText,
      };
  }
}

interface Props {
  listing: ApiRoom;
  onEditListing: (listingId: string) => void;
  onManageOccupancy: (listing: ApiRoom) => void;
  onRequestMarkBooked: (listing: ApiRoom) => void;
}

export const MyListingCard: React.FC<Props> = ({
  listing,
  onEditListing,
  onManageOccupancy,
  onRequestMarkBooked,
}) => {
  const coverPhoto =
    listing.photos.find(photo => photo.isCover)?.imageUrl ?? listing.photos[0]?.imageUrl ?? null;
  const statusMeta = getStatusMeta(listing.status);
  const categoryLabel = CATEGORY_LABELS[listing.category] ?? listing.category;
  const roomTypeLabel =
    ROOM_TYPE_LABELS[listing.roomType] ?? listing.roomType.replaceAll('_', ' ');
  const showTotalRent =
    listing.pricingMode === 'TOTAL_UNIT' || listing.totalMonthlyRent !== listing.perHeadRent;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <PublicImage
          uri={coverPhoto}
          width={82}
          height={82}
          borderRadius={14}
          fallbackText="Photo"
          accessibilityLabel={listing.title}
        />

        <View style={styles.infoCol}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>
              {listing.title}
            </Text>
            <View style={[styles.statusBadge, statusMeta.pillStyle]}>
              <Text style={[styles.statusText, statusMeta.textStyle]}>{statusMeta.label}</Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <MapPin size={12} color={gray[500]} />
            <Text style={styles.metaText} numberOfLines={1}>
              {listing.locality}, {listing.city}
            </Text>
          </View>

          <Text style={styles.categoryText}>
            {categoryLabel} · {roomTypeLabel}
          </Text>

          <View style={styles.metricsRow}>
            <View style={styles.rentGroup}>
              <Text style={styles.perHeadRent}>{formatINR(listing.perHeadRent)}/mo</Text>
              <Text style={styles.rentSub}>per head</Text>
            </View>
            {showTotalRent ? (
              <Text style={styles.totalRent}>
                Total {formatINR(listing.totalMonthlyRent)}/mo
              </Text>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.occupancyRow}>
        <View style={styles.occupancyLeft}>
          <Users size={14} color={gray[700]} />
          <Text style={styles.occupancyText}>
            {listing.availableOccupancy} / {listing.maxOccupancy} spots available
          </Text>
        </View>
        <Text style={styles.pricingTag}>
          {listing.pricingMode === 'TOTAL_UNIT' ? 'Total Unit' : 'Per Head'}
        </Text>
      </View>

      <View style={styles.divider} />

      <View style={styles.actionsRow}>
        <Pressable
          style={styles.actionBtn}
          onPress={() => onEditListing(listing.id)}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${listing.title}`}
        >
          <Pencil size={13} color={gray[900]} />
          <Text style={styles.actionText}>Edit Listing</Text>
        </Pressable>

        <Pressable
          style={styles.actionBtn}
          onPress={() => onManageOccupancy(listing)}
          accessibilityRole="button"
          accessibilityLabel={`Manage occupancy for ${listing.title}`}
        >
          <Users size={13} color={gray[900]} />
          <Text style={styles.actionText}>Manage Occupancy</Text>
        </Pressable>

        {listing.status === 'AVAILABLE' ? (
          <Pressable
            style={[styles.actionBtn, styles.bookedActionBtn]}
            onPress={() => onRequestMarkBooked(listing)}
            accessibilityRole="button"
            accessibilityLabel={`Mark ${listing.title} as booked`}
          >
            <CheckSquare size={13} color={gray.white} />
            <Text style={styles.bookedActionText}>Mark as Booked</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    padding: 14,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    gap: 12,
  },
  infoCol: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: gray[900],
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusAvailable: {
    backgroundColor: gray[900],
  },
  statusAvailableText: {
    color: gray.white,
  },
  statusBooked: {
    backgroundColor: gray[200],
  },
  statusBookedText: {
    color: gray[800],
  },
  statusSuspended: {
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[400],
  },
  statusSuspendedText: {
    color: gray[700],
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    flex: 1,
    fontSize: 12.5,
    color: gray[600],
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '600',
    color: gray[700],
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  rentGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  perHeadRent: {
    fontSize: 15,
    fontWeight: '800',
    color: gray[900],
  },
  rentSub: {
    fontSize: 11,
    color: gray[500],
  },
  totalRent: {
    fontSize: 12,
    fontWeight: '600',
    color: gray[600],
  },
  occupancyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  occupancyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  occupancyText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[800],
  },
  pricingTag: {
    fontSize: 11,
    fontWeight: '700',
    color: gray[500],
  },
  divider: {
    height: 1,
    backgroundColor: gray[200],
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[900],
  },
  bookedActionBtn: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  bookedActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray.white,
  },
});
