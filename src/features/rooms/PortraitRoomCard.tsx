import { PublicImage } from '@/src/components/media/PublicImage';
import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { gray } from '../../theme/colors';
import { RoomListing } from '../../data/sataraData';
import { formatINR, formatVacancyShort } from '../../lib/currency';
import { CameraIcon, HeartIcon, StarIcon, VerifiedIcon } from '../../components/common/Icons';
import { RoomSchematic } from '../../components/common/RoomSchematic';

interface Props {
  item: RoomListing;
  isLiked: boolean;
  onPress: () => void;
  onToggleSave: () => void;
}

export const PortraitRoomCard: React.FC<Props> = ({ item, isLiked, onPress, onToggleSave }) => (
  <Pressable style={styles.card} onPress={onPress}>
    <View style={StyleSheet.absoluteFill}>
      <PublicImage uri={item.photos[0]?.url} width="100%" height="100%" />
    </View>

    <View style={styles.topRow}>
      <View style={styles.localityChip}>
        <Text style={styles.localityText} numberOfLines={1}>{item.locality}</Text>
      </View>
      <Pressable style={styles.heartBtn} onPress={onToggleSave} hitSlop={6}>
        <HeartIcon size={12} color={isLiked ? gray[900] : gray[500]} filled={isLiked} />
      </Pressable>
    </View>

    <View style={styles.midRow}>
      <View style={styles.ratingBadge}>
        <StarIcon size={9} color={gray[900]} />
        <Text style={styles.ratingText}>{item.rating}</Text>
      </View>
      <View style={styles.photoBadge}>
        <CameraIcon size={9} color={gray.white} />
        <Text style={styles.photoText}>{item.photos.length}</Text>
      </View>
    </View>

    <View style={styles.bottomBox}>
      <View style={styles.tagRow}>
        <Text style={styles.typePill} numberOfLines={1}>{item.roomType}</Text>
        <Text style={styles.vacancyPill}>{formatVacancyShort(item.vacancy)}</Text>
      </View>
      <View style={styles.priceRow}>
        <Text style={styles.price}>{formatINR(item.price)}/mo</Text>
        {item.verified && <VerifiedIcon size={12} color={gray[900]} />}
      </View>
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  card: {
    width: 128,
    height: 188,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[200],
    overflow: 'hidden',
    padding: 8,
    justifyContent: 'space-between',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  localityChip: {
    maxWidth: 78,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: gray[200],
  },
  localityText: { fontSize: 9, fontWeight: '600', color: gray[800] },
  heartBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  midRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: gray[300],
  },
  ratingText: { fontSize: 9, fontWeight: '700', color: gray[900] },
  photoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(24,24,27,0.85)',
  },
  photoText: { fontSize: 9, fontWeight: '600', color: gray.white },
  bottomBox: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 13,
    padding: 6,
    borderWidth: 1,
    borderColor: gray[200],
    gap: 4,
  },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  typePill: {
    fontSize: 8.5,
    fontWeight: '600',
    color: gray[800],
    backgroundColor: gray[100],
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
    overflow: 'hidden',
    flexShrink: 1,
  },
  vacancyPill: {
    fontSize: 8.5,
    fontWeight: '600',
    color: gray.white,
    backgroundColor: gray[900],
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
    overflow: 'hidden',
  },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  price: { fontSize: 11.5, fontWeight: '700', color: gray[900] },
});