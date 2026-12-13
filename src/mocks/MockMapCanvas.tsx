import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { RoomMapCanvasProps } from '../features/rooms/components/mapCanvasTypes';
import { formatINR } from '../lib/currency';
import { mockData } from './mockData';
import { requireMockMode } from './mockConfig';

// No native map provider is mounted in Mock Mode, so no remote tile requests are needed.
export function MockMapCanvas({
  pins = [],
  selectedPinId,
  onSelectPin,
  pickerCoordinate,
  onMapPressCoordinate,
}: RoomMapCanvasProps) {
  requireMockMode();
  const location = mockData.rooms[0];
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#f3f4f6',
        padding: 20,
        gap: 12,
        justifyContent: 'center',
      }}>
      <Text style={{ fontSize: 15, fontWeight: '700', color: '#111' }}>Local mock map</Text>
      <Text style={{ fontSize: 12, color: '#555' }}>
        Select a listing below. No map service is connected.
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {pins.map((pin) => (
          <Pressable
            key={pin.id}
            onPress={() => onSelectPin?.(pin)}
            accessibilityRole="button"
            style={{
              padding: 10,
              borderRadius: 16,
              backgroundColor: pin.id === selectedPinId ? '#111' : '#fff',
            }}>
            <Text style={{ color: pin.id === selectedPinId ? '#fff' : '#111' }}>
              {pin.locality} · {formatINR(pin.perHeadRent)}
            </Text>
          </Pressable>
        ))}
      </View>
      {onMapPressCoordinate ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => onMapPressCoordinate(location.approxLat!, location.approxLng!)}>
          <Text style={{ fontWeight: '600', color: '#111' }}>Select demo coordinates</Text>
        </Pressable>
      ) : null}
      {pickerCoordinate ? (
        <Text>
          {pickerCoordinate.latitude.toFixed(5)}, {pickerCoordinate.longitude.toFixed(5)}
        </Text>
      ) : null}
    </View>
  );
}
