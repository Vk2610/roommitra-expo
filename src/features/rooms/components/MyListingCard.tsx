import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, CheckSquare, MapPin, Pencil, Star, Users } from 'lucide-react-native';
import { VerifiedIcon } from '@/src/components/common/Icons';
import { PublicImage } from '@/src/components/media/PublicImage';
import { formatINR, formatVacancy } from '@/src/lib/currency';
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

const FURNISHING_LABELS: Record<string, string> = {
  FULLY_FURNISHED: 'Fully Furnished',
  SEMI_FURNISHED: 'Semi-Furnished',
  UNFURNISHED: 'Unfurnished',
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
  const furnishingLabel =
    FURNISHING_LABELS[listing.furnishing] ?? listing.furnishing.replaceAll('_', ' ');
  const roleTag = listing.postedByRole === 'OWNER' ? 'Tagged as Owner' : 'Tagged as Tenant';
  const showTotalRent =
    listing.pricingMode === 'TOTAL_UNIT' || listing.totalMonthlyRent !== listing.perHeadRent;

  return (
    <View style={styles.card}>
      {/* Prototype-aligned 16:10 Hero Cover */}
      <View style={styles.heroWrap}>
        <PublicImage
          uri={coverPhoto}
          width="100%"
          height="100%"
          borderRadius={0}
          fallbackText="Room Photo"
          accessibilityLabel={listing.title}
        />

        <View style={styles.topTagsRow}>
          <View style={styles.leftTags}>
            <View style={styles.roleTagPill}>
              <Text style={styles.roleTagText}>{roleTag}</Text>
            </View>
            <View style={styles.whitePill}>
              <Text style={styles.whitePillText}>{roomTypeLabel}</Text>
            </View>
            <View style={styles.darkPill}>
              <Text style={styles.darkPillText}>{formatVacancy(listing.availableOccupancy)}</Text>
            </View>
          </View>

          <View style={[styles.statusBadge, statusMeta.pillStyle]}>
            <Text style={[styles.statusText, statusMeta.textStyle]}>{statusMeta.label}</Text>
          </View>
        </View>

        <View style={styles.bottomTagsRow}>
          <View style={styles.bottomLeftTags}>
            {listing.verified ? (
              <View style={styles.whitePill}>
                <VerifiedIcon size={11} color={gray[900]} />
                <Text style={styles.whitePillText}>Verified</Text>
              </View>
            ) : null}
            <View style={styles.whitePill}>
              <Star size={10} color={gray[900]} fill={gray[900]} />
              <Text style={styles.whitePillText}>
                {listing.avgRating} ({listing.reviewCount})
              </Text>
            </View>
          </View>

          <View style={styles.photoCountPill}>
            <Camera size={11} color={gray.white} />
            <Text style={styles.photoCountText}>
              {listing.photos.length} {listing.photos.length === 1 ? 'Photo' : 'Photos'}
            </Text>
          </View>
        </View>
      </View>

      {/* Card Body */}
      <View style={styles.body}>
        <View style={styles.titlePriceRow}>
          <View style={styles.titleCol}>
            <Text style={styles.title} numberOfLines={1}>
              {listing.title}
            </Text>
            <View style={styles.metaRow}>
              <MapPin size={12} color={gray[500]} />
              <Text style={styles.metaText} numberOfLines={1}>
                {listing.locality}, {listing.city}
              </Text>
            </View>
          </View>

          <View style={styles.priceCol}>
            <Text style={styles.perHeadRent}>
              {formatINR(listing.perHeadRent)}
              <Text style={styles.rentUnit}>/mo</Text>
            </Text>
            {showTotalRent ? (
              <Text style={styles.totalRent}>Total {formatINR(listing.totalMonthlyRent)}/mo</Text>
            ) : (
              <Text style={styles.totalRent}>per head</Text>
            )}
          </View>
        </View>

        <View style={styles.specBar}>
          <View style={styles.occupancyLeft}>
            <Users size={13} color={gray[700]} />
            <Text style={styles.occupancyText}>
              {listing.availableOccupancy} / {listing.maxOccupancy} spots · {categoryLabel} · {furnishingLabel}
            </Text>
          </View>
          <Text style={styles.pricingTag}>
            {listing.pricingMode === 'TOTAL_UNIT' ? 'Total Unit' : 'Per Head'}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            style={[styles.actionBtn]}
            onPress={() => onEditListing(listing.id)}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${listing.title}`}
          >
            <View style={styles.actionBtnInner}>
              <Pencil size={13} color={gray[900]} />
              <Text style={styles.actionText}>Edit Listing</Text>
            </View>
          </Pressable>

          <Pressable
            style={[styles.actionBtn]}
            onPress={() => onManageOccupancy(listing)}
            accessibilityRole="button"
            accessibilityLabel={`Manage occupancy for ${listing.title}`}
          >
            <View style={styles.actionBtnInner}>
              <Users size={13} color={gray[900]} />
              <Text style={styles.actionText}>Manage Occupancy</Text>
            </View>
          </Pressable>

          {listing.status === 'AVAILABLE' ? (
            <Pressable
              style={[styles.actionBtn, styles.bookedActionBtn]}
              onPress={() => onRequestMarkBooked(listing)}
              accessibilityRole="button"
              accessibilityLabel={`Mark ${listing.title} as booked`}
            >
              <View style={styles.actionBtnInner}>
                <CheckSquare size={13} color={gray.white} />
                <Text style={styles.bookedActionText}>Mark as Booked</Text>
              </View>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    overflow: 'hidden',
  },
  heroWrap: {
    width: '100%',
    aspectRatio: 16 / 10,
    backgroundColor: gray[200],
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
    position: 'relative',
  },
  topTagsRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 6,
  },
  leftTags: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  roleTagPill: {
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  roleTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: gray.white,
  },
  whitePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: gray[200],
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  whitePillText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: gray[900],
  },
  darkPill: {
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  darkPillText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: gray.white,
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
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
    borderColor: gray[300],
  },
  statusSuspendedText: {
    color: gray[700],
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  bottomTagsRow: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  bottomLeftTags: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  photoCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(24,24,27,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  photoCountText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: gray.white,
  },
  body: {
    padding: 14,
    gap: 10,
  },
  titlePriceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCol: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: gray[900],
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    flex: 1,
    fontSize: 12,
    color: gray[500],
  },
  priceCol: {
    alignItems: 'flex-end',
  },
  perHeadRent: {
    fontSize: 15,
    fontWeight: '700',
    color: gray[900],
  },
  rentUnit: {
    fontSize: 11,
    fontWeight: '400',
    color: gray[500],
  },
  totalRent: {
    fontSize: 10.5,
    color: gray[500],
    marginTop: 1,
  },
  specBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: gray[100],
  },
  occupancyLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  occupancyText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: gray[700],
  },
  pricingTag: {
    fontSize: 10.5,
    fontWeight: '700',
    color: gray[700],
    backgroundColor: gray[100],
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionBtn: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  actionBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '600',
    color: gray[900],
  },
  bookedActionBtn: {
    borderColor: gray[900],
    backgroundColor: gray[900],
  },
  bookedActionText: {
    fontSize: 12,
    fontWeight: '600',
    color: gray.white,
  },
});
