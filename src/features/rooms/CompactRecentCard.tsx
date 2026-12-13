import { PublicImage } from '@/src/components/media/PublicImage';
import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { gray } from '../../theme/colors';
import { RoomListing } from '../../data/sataraData';
import { formatINR, formatVacancyShort } from '../../lib/currency';
import { RoomSchematic } from '../../components/common/RoomSchematic';

interface Props {
  item: RoomListing;
  onPress: () => void;
}

export const CompactRecentCard: React.FC<Props> = ({ item, onPress }) => (
  <Pressable style={styles.card} onPress={onPress}>
    <View style={styles.thumb}>
      <PublicImage uri={item.photos[0]?.url} width="100%" height="100%" />
    </View>
    <View style={styles.content}>
      <View style={styles.topRow}>
        <Text style={styles.typeChip}>{item.roomType}</Text>
        <Text style={styles.time}>{item.addedLabel}</Text>
      </View>
      <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
      <View style={styles.bottomRow}>
        <Text style={styles.meta} numberOfLines={1}>
          {item.locality} · {formatVacancyShort(item.vacancy)}
        </Text>
        <Text style={styles.price}>{formatINR(item.price)}/mo</Text>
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
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: { width: 72, height: 66, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: gray[300] },
  content: { flex: 1, gap: 4 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  typeChip: {
    fontSize: 10,
    fontWeight: '600',
    color: gray[800],
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  time: { fontSize: 10.5, color: gray[500] },
  title: { fontSize: 13.5, fontWeight: '600', color: gray[900] },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  meta: { fontSize: 11.5, color: gray[500], flex: 1 },
  price: { fontSize: 13, fontWeight: '700', color: gray[900] },
});