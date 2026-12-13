import * as Location from 'expo-location';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LocateFixed, MapPin, X } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';
import { validateIndiaCoordinates } from '../postRoomValidation';
import { INDIA_DEFAULT_REGION, type MapRegionValue } from './mapCanvasTypes';
import { RoomMapCanvas } from './RoomMapCanvas';

interface Props {
  visible: boolean;
  city: string;
  initialLatitude?: number | null;
  initialLongitude?: number | null;
  onConfirm: (latitude: number, longitude: number) => void;
  onCancel: () => void;
}

export const MapLocationPicker: React.FC<Props> = ({
  visible,
  city,
  initialLatitude,
  initialLongitude,
  onConfirm,
  onCancel,
}) => {
  const hasInitial =
    typeof initialLatitude === 'number' &&
    typeof initialLongitude === 'number' &&
    Number.isFinite(initialLatitude) &&
    Number.isFinite(initialLongitude);

  const [selectedCoord, setSelectedCoord] = useState<{
    latitude: number;
    longitude: number;
  } | null>(
    hasInitial ? { latitude: initialLatitude, longitude: initialLongitude } : null
  );
  const [region, setRegion] = useState<MapRegionValue>(() =>
    hasInitial
      ? {
          latitude: initialLatitude,
          longitude: initialLongitude,
          latitudeDelta: 0.035,
          longitudeDelta: 0.035,
        }
      : INDIA_DEFAULT_REGION
  );

  const [showManualFallback, setShowManualFallback] = useState(Platform.OS === 'web');
  const [manualLat, setManualLat] = useState(hasInitial ? String(initialLatitude) : '');
  const [manualLng, setManualLng] = useState(hasInitial ? String(initialLongitude) : '');
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    const validInitial =
      typeof initialLatitude === 'number' &&
      typeof initialLongitude === 'number' &&
      Number.isFinite(initialLatitude) &&
      Number.isFinite(initialLongitude);

    if (validInitial) {
      setSelectedCoord({ latitude: initialLatitude, longitude: initialLongitude });
      setManualLat(initialLatitude.toFixed(5));
      setManualLng(initialLongitude.toFixed(5));
      setRegion({
        latitude: initialLatitude,
        longitude: initialLongitude,
        latitudeDelta: 0.035,
        longitudeDelta: 0.035,
      });
    } else {
      setSelectedCoord(null);
      setManualLat('');
      setManualLng('');
      setRegion(INDIA_DEFAULT_REGION);
    }
    setError(null);
  }, [visible, city, initialLatitude, initialLongitude]);

  const applyCoordinate = (latitude: number, longitude: number) => {
    const coordError = validateIndiaCoordinates(latitude, longitude);
    if (coordError) {
      setError(coordError);
      return;
    }
    const roundedLat = Number(latitude.toFixed(5));
    const roundedLng = Number(longitude.toFixed(5));
    setError(null);
    setSelectedCoord({ latitude: roundedLat, longitude: roundedLng });
    setManualLat(String(roundedLat));
    setManualLng(String(roundedLng));
    setRegion({
      latitude: roundedLat,
      longitude: roundedLng,
      latitudeDelta: 0.03,
      longitudeDelta: 0.03,
    });
  };

  const handleUseCurrentLocation = async () => {
    if (locating) return;
    setLocating(true);
    setError(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setError('Location permission denied. Tap the map or enter coordinates manually.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      applyCoordinate(pos.coords.latitude, pos.coords.longitude);
    } catch {
      setError('Unable to fetch current location. Tap the map to select manually.');
    } finally {
      setLocating(false);
    }
  };

  const handleApplyManual = () => {
    const lat = Number(manualLat.trim());
    const lng = Number(manualLng.trim());
    if (!manualLat.trim() || !manualLng.trim()) {
      setError('Enter both latitude and longitude.');
      return;
    }
    applyCoordinate(lat, lng);
  };

  const handleConfirm = () => {
    if (!selectedCoord) {
      setError('Tap the map to select an approximate location first.');
      return;
    }
    const coordError = validateIndiaCoordinates(
      selectedCoord.latitude,
      selectedCoord.longitude
    );
    if (coordError) {
      setError(coordError);
      return;
    }
    onConfirm(selectedCoord.latitude, selectedCoord.longitude);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <Pressable
            onPress={onCancel}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Cancel location selection"
          >
            <X size={18} color={gray[900]} />
          </Pressable>
          <View style={styles.headerTextCol}>
            <Text style={styles.title}>Select Approximate Location</Text>
            <Text style={styles.subtitle}>
              Only an approximate property location is required.
            </Text>
          </View>
        </View>

        <View style={styles.mapContainer}>
          <RoomMapCanvas
            region={region}
            pickerCoordinate={selectedCoord}
            onMapPressCoordinate={applyCoordinate}
            onDragPickerCoordinate={applyCoordinate}
          />

          <Pressable
            onPress={() => void handleUseCurrentLocation()}
            disabled={locating}
            style={styles.locateBtn}
            accessibilityRole="button"
            accessibilityLabel="Use current location"
          >
            {locating ? (
              <ActivityIndicator size="small" color={gray[900]} />
            ) : (
              <LocateFixed size={18} color={gray[900]} />
            )}
            <Text style={styles.locateBtnText}>Current location</Text>
          </Pressable>
        </View>

        <View style={styles.bottomSheet}>
          <View style={styles.previewRow}>
            <MapPin size={16} color={gray[900]} />
            <Text style={styles.previewText}>
              {selectedCoord
                ? `Lat ${selectedCoord.latitude.toFixed(5)} · Lng ${selectedCoord.longitude.toFixed(5)}`
                : `Tap anywhere in ${city} on the map to drop a pin`}
            </Text>
          </View>

          <Pressable
            onPress={() => setShowManualFallback(prev => !prev)}
            style={styles.fallbackToggle}
            accessibilityRole="button"
          >
            <Text style={styles.fallbackToggleText}>
              {showManualFallback
                ? 'Hide manual coordinate fallback'
                : 'Manual coordinate fallback'}
            </Text>
          </Pressable>

          {showManualFallback ? (
            <View style={styles.manualBox}>
              <View style={styles.manualRow}>
                <TextInput
                  value={manualLat}
                  onChangeText={setManualLat}
                  placeholder="Lat (6–38)"
                  placeholderTextColor={gray[400]}
                  keyboardType="decimal-pad"
                  style={styles.manualInput}
                />
                <TextInput
                  value={manualLng}
                  onChangeText={setManualLng}
                  placeholder="Lng (68–98)"
                  placeholderTextColor={gray[400]}
                  keyboardType="decimal-pad"
                  style={styles.manualInput}
                />
                <Pressable onPress={handleApplyManual} style={styles.applyBtn}>
                  <Text style={styles.applyBtnText}>Set</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={styles.actions}>
            <Pressable
              onPress={onCancel}
              style={styles.cancelBtn}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleConfirm}
              disabled={!selectedCoord}
              style={[styles.confirmBtn, !selectedCoord && styles.confirmBtnDisabled]}
              accessibilityRole="button"
            >
              <Text
                style={[styles.confirmText, !selectedCoord && styles.confirmTextDisabled]}
              >
                Confirm Location
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray.white },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '800', color: gray[900] },
  subtitle: { fontSize: 12, color: gray[600] },
  mapContainer: { flex: 1, position: 'relative' },
  locateBtn: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  locateBtnText: { fontSize: 12.5, fontWeight: '700', color: gray[900] },
  bottomSheet: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: gray[200],
    backgroundColor: gray.white,
    gap: 10,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  previewText: { flex: 1, fontSize: 13, fontWeight: '600', color: gray[900] },
  fallbackToggle: { alignSelf: 'flex-start' },
  fallbackToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[700],
    textDecorationLine: 'underline',
  },
  manualBox: { gap: 6 },
  manualRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  manualInput: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 12,
    fontSize: 13,
    color: gray[900],
  },
  applyBtn: {
    height: 42,
    borderRadius: 12,
    backgroundColor: gray[900],
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: { fontSize: 12.5, fontWeight: '700', color: gray.white },
  errorText: { fontSize: 12.5, fontWeight: '600', color: gray[900] },
  actions: { flexDirection: 'row', gap: 10, marginTop: 2 },
  cancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontSize: 14, fontWeight: '700', color: gray[900] },
  confirmBtn: {
    flex: 1.4,
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnDisabled: { backgroundColor: gray[300] },
  confirmText: { fontSize: 14, fontWeight: '700', color: gray.white },
  confirmTextDisabled: { color: gray[500] },
});
