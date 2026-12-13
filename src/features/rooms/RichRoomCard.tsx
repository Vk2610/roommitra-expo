import { PublicImage } from '@/src/components/media/PublicImage';
import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { gray } from '../../theme/colors';
import { RoomListing } from '../../data/sataraData';
import { formatINR, formatVacancy } from '../../lib/currency';
import { CameraIcon, HeartIcon, PinIcon, StarIcon, VerifiedIcon } from '../../components/common/Icons';
import { RoomSchematic } from '../../components/common/RoomSchematic';

interface Props {
  item: RoomListing;
  city: string;
  isLiked: boolean;
  onPress: () => void;
  onToggleSave: () => void;
}

export const RichRoomCard: React.FC<Props> = ({ item, city, isLiked, onPress, onToggleSave }) => (
  <Pressable style={styles.card} onPress={onPress}>
    <View style={styles.media}>
      <PublicImage uri={item.photos[0]?.url} width="100%" height="100%" />

      <View style={styles.topLeftTags}>
        <Text style={styles.lightPill}>{item.roomType}</Text>
        <Text style={styles.darkPill}>{formatVacancy(item.vacancy)}</Text>
        <Text style={styles.mutedPill}>{item.gender}</Text>
      </View>

      <Pressable style={styles.heartBtn} onPress={onToggleSave} hitSlop={8}>
        <HeartIcon size={15} color={isLiked ? gray[900] : gray[500]} filled={isLiked} />
      </Pressable>

      <View style={styles.bottomLeftTags}>
        {item.verified && (
          <View style={styles.trustPill}>
            <VerifiedIcon size={11} color={gray[900]} />
            <Text style={styles.trustText}>Verified</Text>
          </View>
        )}
        <View style={styles.trustPill}>
          <StarIcon size={10} color={gray[900]} />
          <Text style={styles.trustText}>
            {item.rating} ({item.reviews})
          </Text>
        </View>
      </View>

      <View style={styles.photoCountPill}>
        <CameraIcon size={11} color={gray.white} />
        <Text style={styles.photoCountText}>{item.photos.length} Photos</Text>
      </View>
    </View>

    <View style={styles.body}>
      <View style={styles.headerRow}>
        <View style={styles.titleCol}>
          <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
          <View style={styles.locRow}>
            <PinIcon size={12} color={gray[500]} />
            <Text style={styles.locText} numberOfLines={1}>
              {item.locality}, {city} · {item.distance} km
            </Text>
          </View>
        </View>

        <View style={styles.priceCol}>
          <Text style={styles.price}>
            {formatINR(item.price)}
            <Text style={styles.perMo}>/mo</Text>
          </Text>
          <Text style={styles.brokerage}>
            {item.brokerage === 0 ? 'Zero brokerage' : `+ ${formatINR(item.brokerage)} brokerage`}
          </Text>
        </View>
      </View>

      <View style={styles.amenities}>
        {item.amenities.slice(0, 4).map(am => (
          <Text key={am} style={styles.amenityChip}>{am}</Text>
        ))}
      </View>
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[200],
    overflow: 'hidden',
  },
  media: { width: '100%', aspectRatio: 16 / 10, backgroundColor: gray[200], borderBottomWidth: 1, borderColor: gray[200] },
  topLeftTags: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 6, maxWidth: '78%' },
  lightPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    fontSize: 10.5,
    fontWeight: '600',
    color: gray[900],
    overflow: 'hidden',
  },
  darkPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: gray[900],
    fontSize: 10.5,
    fontWeight: '600',
    color: gray.white,
    overflow: 'hidden',
  },
  mutedPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: gray[100],
    fontSize: 10,
    fontWeight: '600',
    color: gray[800],
    overflow: 'hidden',
  },
  heartBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomLeftTags: { position: 'absolute', bottom: 10, left: 10, flexDirection: 'row', gap: 6 },
  trustPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: gray[200],
  },
  trustText: { fontSize: 10.5, fontWeight: '600', color: gray[900] },
  photoCountPill: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(24,24,27,0.9)',
  },
  photoCountText: { fontSize: 10.5, fontWeight: '600', color: gray.white },
  body: { padding: 14 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  titleCol: { flex: 1 },
  title: { fontSize: 14.5, fontWeight: '700', color: gray[900] },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  locText: { fontSize: 12, color: gray[500], flex: 1 },
  priceCol: { alignItems: 'flex-end' },
  price: { fontSize: 15, fontWeight: '700', color: gray[900] },
  perMo: { fontSize: 11, fontWeight: '400', color: gray[500] },
  brokerage: { fontSize: 10, color: gray[500], marginTop: 2 },
  amenities: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: gray[100] },
  amenityChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    fontSize: 10.5,
    fontWeight: '500',
    color: gray[700],
    overflow: 'hidden',
  },
});