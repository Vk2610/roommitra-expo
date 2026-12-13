import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { formatINR } from '@/src/lib/currency';
import { gray } from '@/src/theme/colors';
import type { RoomMapCanvasProps } from './mapCanvasTypes';
import { isMockMode } from '@/src/mocks/mockConfig';

// Web fallback canvas; Android and iOS resolve RoomMapCanvas.native.tsx using react-native-maps.
export const RoomMapCanvas: React.FC<RoomMapCanvasProps> = props => {
  if (isMockMode()) {
    const { MockMapCanvas } = require('../../../mocks/MockMapCanvas');
    return <MockMapCanvas {...props} />;
  }
  return <FallbackRoomMapCanvas {...props} />;
};

const FallbackRoomMapCanvas: React.FC<RoomMapCanvasProps> = ({
  pins = [],
  selectedPinId,
  pickerCoordinate,
  onSelectPin,
}) => (
  <View style={styles.fallback}>
    <View style={styles.iconCircle}>
      <MapPin size={22} color={gray[900]} />
    </View>
    <Text style={styles.title}>Interactive map is available on Android & iOS</Text>
    <Text style={styles.subtitle}>
      {pickerCoordinate
        ? `Selected: ${pickerCoordinate.latitude.toFixed(5)}, ${pickerCoordinate.longitude.toFixed(5)}`
        : 'Use the manual coordinate fallback below on web, or open on an Android/iOS device.'}
    </Text>

    {pins.length > 0 && onSelectPin ? (
      <View style={styles.pinsWrap}>
        {pins.map(pin => {
          const selected = pin.id === selectedPinId;
          return (
            <Pressable
              key={pin.id}
              onPress={() => onSelectPin(pin)}
              style={[styles.pinPill, selected && styles.pinPillSelected]}
            >
              <Text style={[styles.pinText, selected && styles.pinTextSelected]}>
                {pin.locality} · {formatINR(pin.perHeadRent)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  fallback: {
    flex: 1,
    backgroundColor: gray[100],
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: gray[900],
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    color: gray[600],
    textAlign: 'center',
    maxWidth: 300,
  },
  pinsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  pinPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pinPillSelected: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  pinText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[900],
  },
  pinTextSelected: {
    color: gray.white,
  },
});
