import type { MapRoomPin } from '../roomApi';

export interface MapRegionValue {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

export const INDIA_DEFAULT_REGION: MapRegionValue = {
  latitude: 20.5937,
  longitude: 78.9629,
  latitudeDelta: 12,
  longitudeDelta: 12,
};

export interface RoomMapCanvasProps {
  region: MapRegionValue;
  pins?: MapRoomPin[];
  selectedPinId?: string | null;
  radiusKm?: number;
  circleCenter?: { latitude: number; longitude: number } | null;
  pickerCoordinate?: { latitude: number; longitude: number } | null;
  onSelectPin?: (pin: MapRoomPin) => void;
  onMapPressCoordinate?: (latitude: number, longitude: number) => void;
  onDragPickerCoordinate?: (latitude: number, longitude: number) => void;
  onMapError?: () => void;
}
