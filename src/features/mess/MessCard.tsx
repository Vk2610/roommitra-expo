import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { gray } from '../../theme/colors';
import { DIET_LABELS, POSTER_ROLE_LABELS, type MessSearchListing } from './types';
import { formatINR } from '../../lib/currency';
import { CameraIcon, ClockIcon, PinIcon, StarIcon } from '../../components/common/Icons';
import { PublicImage } from '../../components/media/PublicImage';

interface Props {
  mess: MessSearchListing;
  onPress: () => void;
}

export const MessCard: React.FC<Props> = ({ mess, onPress }) => (
  <Pressable style={styles.card} onPress={onPress}>
    <View style={styles.media}>
      <PublicImage
        uri={mess.photos[0]?.imageUrl}
        width="100%"
        height="100%"
        borderRadius={0}
        accessibilityLabel={mess.photos[0]?.label || mess.name}
      />

      <View style={styles.topTags}>
        <Text style={styles.darkTag}>{DIET_LABELS[mess.dietType]}</Text>
        <Text style={styles.lightTag}>Posted by {POSTER_ROLE_LABELS[mess.postedByRole]}</Text>
      </View>

      <View style={styles.ratingTag}>
        <StarIcon size={10} color={gray[900]} />
        <Text style={styles.ratingText}>
          {mess.avgRating} ({mess.reviewCount})
        </Text>
      </View>

      <View style={styles.photoTag}>
        <CameraIcon size={11} color={gray.white} />
        <Text style={styles.photoText}>{mess.photos.length} Meal Photos</Text>
      </View>
    </View>

    <View style={styles.body}>
      <Text style={styles.name} numberOfLines={1}>{mess.name}</Text>
      <View style={styles.metaRow}>
        <PinIcon size={12} color={gray[500]} />
        <Text style={styles.metaText} numberOfLines={1}>
          {mess.locality}, {mess.city}
        </Text>
      </View>
      <View style={styles.metaRow}>
        <ClockIcon size={12} color={gray[700]} />
        <Text style={styles.timingText} numberOfLines={1}>{mess.timings}</Text>
      </View>

      <View style={styles.ratesGrid}>
        <View style={styles.rateBox}>
          <Text style={styles.rateLabel}>DAILY RATE</Text>
          <Text style={styles.rateVal}>
            {formatINR(mess.dailyRate)}
            <Text style={styles.rateUnit}>/meal</Text>
          </Text>
        </View>
        <View style={styles.rateBox}>
          <Text style={styles.rateLabel}>TIFFIN RATE</Text>
          <Text style={styles.rateVal}>
            {formatINR(mess.monthlyTiffinRate)}
            <Text style={styles.rateUnit}>/mo</Text>
          </Text>
        </View>
      </View>

      <Text style={styles.menu} numberOfLines={1}>
        <Text style={styles.menuBold}>Menu: </Text>
        {mess.menuHighlight}
      </Text>
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  card: { borderRadius: 20, backgroundColor: gray.white, borderWidth: 1, borderColor: gray[200], overflow: 'hidden' },
  media: { width: '100%', aspectRatio: 16 / 10, backgroundColor: gray[200], borderBottomWidth: 1, borderColor: gray[200] },
  topTags: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 6 },
  darkTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: gray[900], color: gray.white, fontSize: 10.5, fontWeight: '600', overflow: 'hidden' },
  lightTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.95)', color: gray[900], fontSize: 10.5, fontWeight: '600', overflow: 'hidden' },
  ratingTag: { position: 'absolute', bottom: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.95)' },
  ratingText: { fontSize: 10.5, fontWeight: '600', color: gray[900] },
  photoTag: { position: 'absolute', bottom: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(24,24,27,0.9)' },
  photoText: { fontSize: 10.5, fontWeight: '600', color: gray.white },
  body: { padding: 14, gap: 6 },
  name: { fontSize: 15, fontWeight: '700', color: gray[900] },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12, color: gray[500], flex: 1 },
  timingText: { fontSize: 11.5, fontWeight: '500', color: gray[700], flex: 1 },
  ratesGrid: { flexDirection: 'row', gap: 8, marginTop: 4 },
  rateBox: { flex: 1, padding: 10, borderRadius: 14, backgroundColor: gray[50], borderWidth: 1, borderColor: gray[200] },
  rateLabel: { fontSize: 9.5, fontWeight: '700', color: gray[500] },
  rateVal: { fontSize: 14, fontWeight: '700', color: gray[900], marginTop: 2 },
  rateUnit: { fontSize: 11, fontWeight: '400', color: gray[500] },
  menu: { fontSize: 11.5, color: gray[600], paddingTop: 8, marginTop: 2, borderTopWidth: 1, borderColor: gray[100] },
  menuBold: { fontWeight: '700', color: gray[800] },
});
