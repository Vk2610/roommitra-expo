import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Clock, Eye, MapPin, Pencil, UtensilsCrossed } from 'lucide-react-native';
import { PublicImage } from '@/src/components/media/PublicImage';
import { formatINR } from '@/src/lib/currency';
import { gray } from '@/src/theme/colors';
import { DIET_LABELS, type MyMessListing } from './types';

export interface MyMessCardProps {
  listing: MyMessListing;
  onViewDetails: (listing: MyMessListing) => void;
  onEditMess?: (listing: MyMessListing) => void;
}

export function MyMessCard({ listing, onViewDetails, onEditMess }: MyMessCardProps) {
  const coverPhoto = [...(listing.photos ?? [])].sort(
    (a, b) => a.displayOrder - b.displayOrder
  )[0];
  const dietLabel = DIET_LABELS[listing.dietType] ?? listing.dietType;
  const canEdit = listing.isOwnedByCurrentUser === true && typeof onEditMess === 'function';

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        {coverPhoto?.imageUrl ? (
          <PublicImage
            uri={coverPhoto.imageUrl}
            width={82}
            height={82}
            borderRadius={12}
            resizeMode="cover"
            accessibilityLabel={`${listing.name} cover photo`}
          />
        ) : (
          <View style={styles.thumbFallback}>
            <UtensilsCrossed size={22} color={gray[500]} strokeWidth={1.8} />
          </View>
        )}

        <View style={styles.meta}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={2}>
              {listing.name}
            </Text>
            <View style={styles.dietPill}>
              <Text style={styles.dietPillText}>{dietLabel}</Text>
            </View>
          </View>

          <View style={styles.locationRow}>
            <MapPin size={12} color={gray[500]} />
            <Text style={styles.locationText} numberOfLines={1}>
              {listing.locality}, {listing.city}
            </Text>
          </View>

          <View style={styles.priceRow}>
            <Text style={styles.priceText}>{formatINR(listing.dailyRate)}/day</Text>
            <Text style={styles.priceDot}>·</Text>
            <Text style={styles.priceText}>{formatINR(listing.monthlyTiffinRate)}/mo tiffin</Text>
          </View>

          <View style={styles.timingsRow}>
            <Clock size={12} color={gray[500]} />
            <Text style={styles.timingsText} numberOfLines={2}>
              {listing.timings}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          style={({ pressed }) => [styles.actionBtn, styles.secondaryBtn, pressed && styles.pressed]}
          onPress={() => onViewDetails(listing)}
          accessibilityRole="button"
          accessibilityLabel={`View details for ${listing.name}`}
        >
          <Eye size={13} color={gray[800]} />
          <Text style={styles.secondaryBtnText}>View Details</Text>
        </Pressable>

        {canEdit ? (
          <Pressable
            style={({ pressed }) => [styles.actionBtn, styles.primaryBtn, pressed && styles.pressed]}
            onPress={() => onEditMess(listing)}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${listing.name}`}
          >
            <Pencil size={13} color={gray.white} />
            <Text style={styles.primaryBtnText}>Edit Mess</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: gray.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 14,
  },
  topRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  thumbFallback: {
    width: 82,
    height: 82,
    borderRadius: 12,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: gray[900],
    lineHeight: 20,
  },
  dietPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
  },
  dietPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: gray[800],
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 5,
  },
  locationText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: gray[500],
  },
  priceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 7,
  },
  priceText: {
    fontSize: 13,
    fontWeight: '700',
    color: gray[900],
  },
  priceDot: {
    fontSize: 13,
    color: gray[400],
    fontWeight: '700',
  },
  timingsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginTop: 5,
  },
  timingsText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: gray[600],
    lineHeight: 16,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: gray[100],
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
  },
  secondaryBtn: {
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[800],
  },
  primaryBtn: {
    backgroundColor: gray[900],
  },
  primaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray.white,
  },
  pressed: {
    opacity: 0.78,
  },
});
