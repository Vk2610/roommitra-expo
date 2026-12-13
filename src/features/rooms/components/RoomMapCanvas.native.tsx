import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { formatINR } from '@/src/lib/currency';
import { gray } from '@/src/theme/colors';
import type { RoomMapCanvasProps } from './mapCanvasTypes';
import { isMockMode } from '@/src/mocks/mockConfig';

export const RoomMapCanvas: React.FC<RoomMapCanvasProps> = props => {
  if (isMockMode()) {
    const { MockMapCanvas } = require('../../../mocks/MockMapCanvas');
    return <MockMapCanvas {...props} />;
  }
  return <NativeRoomMapCanvas {...props} />;
};

const NativeRoomMapCanvas: React.FC<RoomMapCanvasProps> = ({
  region,
  pins = [],
  selectedPinId,
  radiusKm,
  circleCenter,
  pickerCoordinate,
  onSelectPin,
  onMapPressCoordinate,
  onDragPickerCoordinate,
}) => {
  const mapRef = useRef<MapView | null>(null);

  useEffect(() => {
    mapRef.current?.animateToRegion(region, 280);
  }, [region.latitude, region.longitude, region.latitudeDelta, region.longitudeDelta]);

  return (
    <MapView
      ref={mapRef}
      style={styles.map}
      provider={PROVIDER_DEFAULT}
      initialRegion={region}
      showsCompass={false}
      toolbarEnabled={false}
      onPress={evt => {
        if (onMapPressCoordinate) {
          const { latitude, longitude } = evt.nativeEvent.coordinate;
          onMapPressCoordinate(latitude, longitude);
        }
      }}
    >
      {radiusKm && circleCenter ? (
        <Circle
          center={circleCenter}
          radius={radiusKm * 1000}
          strokeWidth={1.5}
          strokeColor="rgba(24, 24, 27, 0.45)"
          fillColor="rgba(24, 24, 27, 0.06)"
        />
      ) : null}

      {pins.map(pin => {
        const selected = pin.id === selectedPinId;
        return (
          <Marker
            key={pin.id}
            coordinate={{ latitude: pin.approxLat, longitude: pin.approxLng }}
            onPress={() => onSelectPin?.(pin)}
            tracksViewChanges={selected}
          >
            <View style={[styles.priceMarker, selected && styles.priceMarkerSelected]}>
              <Text style={[styles.priceMarkerText, selected && styles.priceMarkerTextSelected]}>
                {formatINR(pin.perHeadRent)}
              </Text>
            </View>
          </Marker>
        );
      })}

      {pickerCoordinate ? (
        <Marker
          coordinate={pickerCoordinate}
          draggable
          pinColor={gray[900]}
          onDragEnd={evt => {
            const { latitude, longitude } = evt.nativeEvent.coordinate;
            onDragPickerCoordinate?.(latitude, longitude);
          }}
        />
      ) : null}
    </MapView>
  );
};

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
  priceMarker: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: gray[300],
    backgroundColor: gray.white,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  priceMarkerSelected: {
    backgroundColor: gray[900],
    borderColor: gray.white,
  },
  priceMarkerText: {
    fontSize: 12,
    fontWeight: '800',
    color: gray[900],
  },
  priceMarkerTextSelected: {
    color: gray.white,
  },
});
