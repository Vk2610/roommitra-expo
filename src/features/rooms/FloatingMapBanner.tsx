import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Svg, { Rect, Path, Circle } from 'react-native-svg';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { PinIcon } from '../../components/common/Icons';

interface Props {
  city: string;
  within3KmCount: number;
  onOpenMap: () => void;
}

export const FloatingMapBanner: React.FC<Props> = ({ city, within3KmCount, onOpenMap }) => (
  <View style={styles.card}>
    <View style={styles.left}>
      <View>
        <View style={styles.pill}>
          <View style={styles.dot} />
          <Text style={styles.pillText}>{within3KmCount} rooms within 3 km</Text>
        </View>
        <Text style={styles.heading}>Rooms around your location</Text>
      </View>

      <Pressable style={styles.cta} onPress={onOpenMap}>
        <PinIcon size={12} color={brand.onPrimary} />
        <Text style={styles.ctaText}>View on map</Text>
      </Pressable>
    </View>

    <Pressable style={styles.mapThumb} onPress={onOpenMap} accessibilityLabel="Open map">
      <Svg width={108} height={108} viewBox="0 0 108 108">
        <Rect width={108} height={108} fill="#E4E4E7" />
        <Path d="M0 34 H108 M0 74 H108 M36 0 V108 M76 0 V108" stroke="#FAFAFA" strokeWidth={5} />
        <Circle cx={54} cy={54} r={30} fill="rgba(24,24,27,0.06)" stroke="#71717A" strokeWidth={1.2} strokeDasharray="3 3" />
        <Circle cx={28} cy={30} r={4} fill="#52525B" stroke="#FFFFFF" strokeWidth={1.5} />
        <Circle cx={80} cy={36} r={4} fill="#52525B" stroke="#FFFFFF" strokeWidth={1.5} />
        <Circle cx={72} cy={78} r={4} fill="#52525B" stroke="#FFFFFF" strokeWidth={1.5} />
        <Circle cx={54} cy={54} r={6} fill="#18181B" stroke="#FFFFFF" strokeWidth={2} />
      </Svg>
      <View style={styles.cityTag}>
        <Text style={styles.cityTagText}>{city}</Text>
      </View>
    </Pressable>
  </View>
);

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginTop: 14,
    padding: 14,
    borderRadius: 24,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[300],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    elevation: 4,
  },
  left: { flex: 1, justifyContent: 'space-between', gap: 12 },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: gray[900] },
  pillText: { fontSize: 10.5, fontWeight: '600', color: gray[800] },
  heading: { fontSize: 15.5, fontWeight: '700', color: gray[900], marginTop: 6, lineHeight: 20 },
  cta: {
    alignSelf: 'flex-start',
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: brand.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ctaText: { color: brand.onPrimary, fontSize: 11.5, fontWeight: '600' },
  mapThumb: {
    width: 108,
    height: 108,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[300],
    overflow: 'hidden',
  },
  cityTag: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
  },
  cityTagText: { fontSize: 9, fontWeight: '600', color: gray[800] },
});