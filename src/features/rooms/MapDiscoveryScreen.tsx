import * as Location from 'expo-location';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, ChevronDown, LocateFixed, RefreshCw, X } from 'lucide-react-native';
import { SlidersIcon } from '@/src/components/common/Icons';
import { PublicImage } from '@/src/components/media/PublicImage';
import { formatINR, formatVacancyShort } from '@/src/lib/currency';
import { useCityStore } from '@/src/store/cityStore';
import { useFilterStore } from '@/src/store/filterStore';
import { gray } from '@/src/theme/colors';
import { INDIA_DEFAULT_REGION, type MapRegionValue } from './components/mapCanvasTypes';
import { RoomMapCanvas } from './components/RoomMapCanvas';
import { type MapRoomPin, roomApi, searchInput } from './roomApi';
import { useRoomResource } from './useRoomResource';

const RADIUS_OPTIONS = [1, 3, 5, 10] as const;

function deltaForRadius(radiusKm: number): number {
  return Math.max(0.025, radiusKm * 0.018);
}

function computePinsCentroid(pins: MapRoomPin[]): { latitude: number; longitude: number } | null {
  if (pins.length === 0) return null;
  const totals = pins.reduce(
    (acc, pin) => ({
      lat: acc.lat + pin.approxLat,
      lng: acc.lng + pin.approxLng,
    }),
    { lat: 0, lng: 0 }
  );
  return {
    latitude: totals.lat / pins.length,
    longitude: totals.lng / pins.length,
  };
}

export interface MapRoomsFetchParams {
  city: string;
  radiusKm: number;
  filters: ReturnType<typeof searchInput>;
}

interface Props {
  onFetchMapRooms?: (params: MapRoomsFetchParams) => Promise<MapRoomPin[]>;
}

export const MapDiscoveryScreen: React.FC<Props> = ({ onFetchMapRooms }) => {
  const insets = useSafeAreaInsets();
  const city = useCityStore(s => s.city);
  const setCityModalVisible = useCityStore(s => s.setCityModalVisible);
  const {
    searchQuery,
    resultsCategory,
    sortBy,
    filters,
    listingsRevision,
    activeFilterCount,
    resetFilters,
  } = useFilterStore();

  const [radiusKm, setRadiusKm] = useState<number>(3);
  const [selectedPin, setSelectedPin] = useState<MapRoomPin | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [userCenter, setUserCenter] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [region, setRegion] = useState<MapRegionValue>(INDIA_DEFAULT_REGION);

  const input = useMemo(
    () => searchInput(city, searchQuery, resultsCategory, filters, sortBy),
    [city, searchQuery, resultsCategory, filters, sortBy]
  );

  const resourceKey = useMemo(
    () => `map-rooms:${city}:${radiusKm}:${listingsRevision}:${JSON.stringify(input)}`,
    [city, radiusKm, listingsRevision, input]
  );

  const resource = useRoomResource<MapRoomPin[]>(resourceKey, () =>
    onFetchMapRooms
      ? onFetchMapRooms({ city, radiusKm, filters: input })
      : roomApi.mapRooms(city, radiusKm, input).then(res => res.mapRooms)
  );

  const pins = useMemo(() => resource.data ?? [], [resource.data]);

  // Clear previously selected marker/preview when city or results change.
  useEffect(() => {
    setSelectedPin(prev => (prev ? pins.find(p => p.id === prev.id) ?? null : null));
  }, [city, pins]);

  const pinsCenter = useMemo(() => computePinsCentroid(pins), [pins]);
  const circleCenter = userCenter ?? pinsCenter;

  useEffect(() => {
    if (pinsCenter) {
      const delta = deltaForRadius(radiusKm);
      setRegion({
        latitude: pinsCenter.latitude,
        longitude: pinsCenter.longitude,
        latitudeDelta: delta,
        longitudeDelta: delta,
      });
    } else if (userCenter) {
      const delta = deltaForRadius(radiusKm);
      setRegion({
        latitude: userCenter.latitude,
        longitude: userCenter.longitude,
        latitudeDelta: delta,
        longitudeDelta: delta,
      });
    }
  }, [pinsCenter, userCenter, radiusKm]);

  const handleLocateMe = async () => {
    if (locating) return;
    setLocating(true);
    setNotice(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setNotice('Location permission denied. Showing available city listings.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      setUserCenter(coords);
      const delta = deltaForRadius(radiusKm);
      setRegion({
        latitude: coords.latitude,
        longitude: coords.longitude,
        latitudeDelta: delta,
        longitudeDelta: delta,
      });
    } catch {
      setNotice('Could not get current location.');
    } finally {
      setLocating(false);
    }
  };

  const handleViewDetails = () => {
    if (!selectedPin || selectedPin.id.startsWith('mock-')) return;
    router.push({ pathname: '/room/[id]', params: { id: selectedPin.id } });
  };

  const filterCount = activeFilterCount();

  return (
    <View style={styles.root}>
      <RoomMapCanvas
        region={region}
        pins={pins}
        selectedPinId={selectedPin?.id ?? null}
        radiusKm={radiusKm}
        circleCenter={circleCenter}
        onSelectPin={pin => {
          setSelectedPin(pin);
          setNotice(null);
        }}
      />

      {/* Top Overlay Controls */}
      <View
        style={[styles.topOverlay, { paddingTop: Math.max(insets.top, 12) + 6 }]}
        pointerEvents="box-none"
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={styles.circleBtn}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={18} color={gray[900]} />
          </Pressable>

          <Pressable
            onPress={() => setCityModalVisible(true)}
            style={styles.cityPill}
            accessibilityRole="button"
            accessibilityLabel="Change city"
          >
            <Text style={styles.cityPillText} numberOfLines={1}>
              {city}
            </Text>
            <ChevronDown size={14} color={gray[700]} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/filter')}
            style={styles.filterBtn}
            accessibilityRole="button"
            accessibilityLabel="Open filters"
          >
            <SlidersIcon size={16} color={gray[900]} />
            {filterCount > 0 ? (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>{filterCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        <View style={styles.radiusRow}>
          {RADIUS_OPTIONS.map(km => {
            const active = radiusKm === km;
            return (
              <Pressable
                key={km}
                onPress={() => setRadiusKm(km)}
                style={[styles.radiusPill, active && styles.radiusPillActive]}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.radiusText, active && styles.radiusTextActive]}>
                  {km} km
                </Text>
              </Pressable>
            );
          })}
        </View>

        {resource.loading ? (
          <View style={styles.statusPill}>
            <ActivityIndicator size="small" color={gray[900]} />
            <Text style={styles.statusPillText}>Loading nearby rooms…</Text>
          </View>
        ) : null}

        {resource.error ? (
          <View style={styles.bannerCard}>
            <Text style={styles.bannerText}>{resource.error}</Text>
            <Pressable onPress={resource.refresh} style={styles.bannerActionBtn}>
              <RefreshCw size={13} color={gray.white} />
              <Text style={styles.bannerActionText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {!resource.loading && !resource.error && pins.length === 0 ? (
          <View style={styles.bannerCard}>
            <Text style={styles.bannerText}>
              No rooms found within {radiusKm} km in {city}.
            </Text>
            <View style={styles.emptyActions}>
              {radiusKm < 10 ? (
                <Pressable onPress={() => setRadiusKm(10)} style={styles.bannerActionBtn}>
                  <Text style={styles.bannerActionText}>Expand to 10 km</Text>
                </Pressable>
              ) : null}
              {filterCount > 0 ? (
                <Pressable onPress={resetFilters} style={styles.bannerSecondaryBtn}>
                  <Text style={styles.bannerSecondaryText}>Reset filters</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        {notice ? (
          <View style={styles.noticePill}>
            <Text style={styles.noticeText}>{notice}</Text>
            <Pressable onPress={() => setNotice(null)} hitSlop={8}>
              <X size={13} color={gray[700]} />
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Current Location Button */}
      <View
        style={[
          styles.locateWrap,
          { bottom: (selectedPin ? 186 : 24) + Math.max(insets.bottom, 12) },
        ]}
      >
        <Pressable
          onPress={() => void handleLocateMe()}
          disabled={locating}
          style={styles.locateBtn}
          accessibilityRole="button"
          accessibilityLabel="Use current location"
        >
          {locating ? (
            <ActivityIndicator size="small" color={gray[900]} />
          ) : (
            <LocateFixed size={19} color={gray[900]} />
          )}
        </Pressable>
      </View>

      {/* Selected Property Preview Card */}
      {selectedPin ? (
        <View
          style={[
            styles.previewWrap,
            { paddingBottom: Math.max(insets.bottom, 14) + 8 },
          ]}
        >
          <View style={styles.previewCard}>
            <View style={styles.previewTop}>
              <PublicImage
                uri={selectedPin.coverPhotoUrl || null}
                width={74}
                height={74}
                borderRadius={14}
                fallbackText="Room"
                accessibilityLabel={selectedPin.title}
              />

              <View style={styles.previewInfo}>
                <View style={styles.previewHeaderRow}>
                  <Text style={styles.typeChip}>
                    {selectedPin.roomType.replaceAll('_', ' ')}
                  </Text>
                  <Pressable
                    onPress={() => setSelectedPin(null)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Close property preview"
                  >
                    <X size={16} color={gray[600]} />
                  </Pressable>
                </View>

                <Text style={styles.previewTitle} numberOfLines={1}>
                  {selectedPin.title}
                </Text>

                <Text style={styles.previewMeta} numberOfLines={1}>
                  {selectedPin.locality} · {formatVacancyShort(selectedPin.availableOccupancy)}
                </Text>

                <View style={styles.previewFooter}>
                  <Text style={styles.previewRent}>
                    {formatINR(selectedPin.perHeadRent)}
                    <Text style={styles.previewRentUnit}>/mo</Text>
                  </Text>

                  <Pressable
                    onPress={handleViewDetails}
                    style={styles.detailsBtn}
                    accessibilityRole="button"
                  >
                    <Text style={styles.detailsBtnText}>View Details</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: gray[100] },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    gap: 8,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityPill: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  cityPillText: { fontSize: 14, fontWeight: '700', color: gray[900] },
  filterBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: { fontSize: 9.5, fontWeight: '700', color: gray.white },
  radiusRow: { flexDirection: 'row', gap: 8 },
  radiusPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  radiusPillActive: { backgroundColor: gray[900], borderColor: gray[900] },
  radiusText: { fontSize: 12, fontWeight: '600', color: gray[800] },
  radiusTextActive: { color: gray.white, fontWeight: '700' },
  statusPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  statusPillText: { fontSize: 12, fontWeight: '600', color: gray[800] },
  bannerCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    padding: 12,
    gap: 8,
  },
  bannerText: { fontSize: 12.5, fontWeight: '600', color: gray[900] },
  emptyActions: { flexDirection: 'row', gap: 8 },
  bannerActionBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  bannerActionText: { fontSize: 12, fontWeight: '700', color: gray.white },
  bannerSecondaryBtn: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  bannerSecondaryText: { fontSize: 12, fontWeight: '700', color: gray[900] },
  noticePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  noticeText: { flex: 1, fontSize: 12, fontWeight: '600', color: gray[800] },
  locateWrap: { position: 'absolute', right: 14 },
  locateBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 0,
  },
  previewCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    padding: 12,
  },
  previewTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  previewInfo: { flex: 1, gap: 4 },
  previewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeChip: {
    fontSize: 10.5,
    fontWeight: '700',
    color: gray[800],
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  previewTitle: { fontSize: 14.5, fontWeight: '800', color: gray[900] },
  previewMeta: { fontSize: 12, color: gray[600] },
  previewFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  previewRent: { fontSize: 15, fontWeight: '800', color: gray[900] },
  previewRentUnit: { fontSize: 11.5, fontWeight: '500', color: gray[500] },
  detailsBtn: {
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  detailsBtnText: { fontSize: 12, fontWeight: '700', color: gray.white },
});
