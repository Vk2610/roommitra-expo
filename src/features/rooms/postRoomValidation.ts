import type { ElectricityBillResult } from '@/src/components/media/ElectricityBillPicker';
import type { RoomUploadedPhoto } from '@/src/components/media/RoomPhotoSection';
import type {
  CreateRoomCategory,
  CreateRoomFurnishing,
  CreateRoomInput,
  CreateRoomPreferredFor,
  CreateRoomPricingMode,
  CreateRoomType,
} from './roomApi';

export const CATEGORY_OPTIONS: Array<{ value: CreateRoomCategory; label: string }> = [
  { value: 'ROOMS', label: 'Rooms' },
  { value: 'FLAT', label: 'Flat' },
  { value: 'PG', label: 'PG' },
  { value: 'HOSTEL', label: 'Hostel' },
];

export const ROOM_TYPE_OPTIONS: Array<{ value: CreateRoomType; label: string }> = [
  { value: 'ONE_RK', label: '1 RK' },
  { value: 'SINGLE_ROOM', label: 'Single Room' },
  { value: 'ONE_BHK', label: '1 BHK' },
  { value: 'TWO_BHK', label: '2 BHK' },
  { value: 'SINGLE_PG', label: 'Single PG' },
  { value: 'DOUBLE_SHARING', label: 'Double Sharing' },
  { value: 'TRIPLE_SHARING', label: 'Triple Sharing' },
  { value: 'HOSTEL_BED', label: 'Hostel Bed' },
];

export const PREFERRED_FOR_OPTIONS: Array<{ value: CreateRoomPreferredFor; label: string }> = [
  { value: 'ANY', label: 'Any' },
  { value: 'BOYS', label: 'Boys' },
  { value: 'GIRLS', label: 'Girls' },
  { value: 'CO_LIVING', label: 'Co-living' },
  { value: 'FAMILY', label: 'Family' },
];

export const FURNISHING_OPTIONS: Array<{ value: CreateRoomFurnishing; label: string }> = [
  { value: 'FULLY_FURNISHED', label: 'Fully Furnished' },
  { value: 'SEMI_FURNISHED', label: 'Semi-Furnished' },
  { value: 'UNFURNISHED', label: 'Unfurnished' },
];

export const PRICING_MODE_OPTIONS: Array<{ value: CreateRoomPricingMode; label: string }> = [
  { value: 'PER_HEAD', label: 'Per Head' },
  { value: 'TOTAL_UNIT', label: 'Total Unit' },
];

export const POST_ROOM_AMENITIES: Array<{ label: string; value: string }> = [
  { label: 'Wi-Fi', value: 'Wi-Fi' },
  { label: 'Attached Bath', value: 'Attached Bath' },
  { label: 'Tiffin / Mess', value: 'Tiffin / Mess' },
  { label: '24×7 Water', value: '24x7 Water' },
  { label: 'Parking', value: 'Parking' },
  { label: 'Power Backup', value: 'Power Backup' },
];

export interface PostRoomFormState {
  title: string;
  category: CreateRoomCategory;
  roomType: CreateRoomType;
  preferredFor: CreateRoomPreferredFor;
  furnishing: CreateRoomFurnishing;
  locality: string;
  exactAddress: string;
  nearCollege: string;
  landmarksText: string;
  approxLatText: string;
  approxLngText: string;
  pricingMode: CreateRoomPricingMode;
  rentText: string;
  securityDepositText: string;
  brokerageChargeText: string;
  maintenanceChargeText: string;
  otherChargesText: string;
  maxOccupancyText: string;
  availableOccupancyText: string;
  amenities: string[];
  houseRulesText: string;
  availableFrom: string;
  minRentalMonthsText: string;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialPostRoomForm(): PostRoomFormState {
  return {
    title: '',
    category: 'ROOMS',
    roomType: 'ONE_RK',
    preferredFor: 'ANY',
    furnishing: 'SEMI_FURNISHED',
    locality: '',
    exactAddress: '',
    nearCollege: '',
    landmarksText: '',
    approxLatText: '',
    approxLngText: '',
    pricingMode: 'PER_HEAD',
    rentText: '',
    securityDepositText: '0',
    brokerageChargeText: '0',
    maintenanceChargeText: '0',
    otherChargesText: '0',
    maxOccupancyText: '1',
    availableOccupancyText: '1',
    amenities: [],
    houseRulesText: '',
    availableFrom: getTodayIsoDate(),
    minRentalMonthsText: '',
  };
}

export function generateUuidV4(): string {
  const maybeCrypto = globalThis.crypto as { randomUUID?: () => string } | undefined;
  if (maybeCrypto?.randomUUID) {
    return maybeCrypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
    const rand = Math.floor(Math.random() * 16);
    const val = ch === 'x' ? rand : (rand & 0x3) | 0x8;
    return val.toString(16);
  });
}

export function parseStrictInteger(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^-?\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function parseOptionalNonNegativeInteger(raw: string, fallback = 0): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const parsed = parseStrictInteger(trimmed);
  if (parsed === null || parsed < 0) return null;
  return parsed;
}

export function isValidIsoDate(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [yStr, mStr, dStr] = trimmed.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export function parseStringList(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map(item => item.trim())
    .filter(Boolean);
}

export const INDIA_MIN_LAT = 6;
export const INDIA_MAX_LAT = 38;
export const INDIA_MIN_LNG = 68;
export const INDIA_MAX_LNG = 98;

export function validateIndiaCoordinates(lat: number, lng: number): string | null {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < INDIA_MIN_LAT ||
    lat > INDIA_MAX_LAT ||
    lng < INDIA_MIN_LNG ||
    lng > INDIA_MAX_LNG
  ) {
    return 'Coordinates must fall within India bounds (latitude 6–38, longitude 68–98).';
  }
  return null;
}

export interface RentPreview {
  valid: boolean;
  perHeadRent: number | null;
  totalMonthlyRent: number | null;
}

export function calculateRentPreview(
  pricingMode: CreateRoomPricingMode,
  rentText: string,
  maxOccupancyText: string
): RentPreview {
  const rent = parseStrictInteger(rentText);
  const maxOccupancy = parseStrictInteger(maxOccupancyText);
  if (rent === null || rent <= 0 || maxOccupancy === null || maxOccupancy < 1) {
    return { valid: false, perHeadRent: null, totalMonthlyRent: null };
  }

  if (pricingMode === 'PER_HEAD') {
    return {
      valid: true,
      perHeadRent: rent,
      totalMonthlyRent: rent * maxOccupancy,
    };
  }

  return {
    valid: true,
    perHeadRent: Math.round(rent / maxOccupancy),
    totalMonthlyRent: rent,
  };
}

export function buildCreateRoomPayloadWithoutKey(params: {
  form: PostRoomFormState;
  city: string;
  ownership: { isOwner: boolean; verification: ElectricityBillResult | null };
  photos: RoomUploadedPhoto[];
}): { error: string } | { payload: Omit<CreateRoomInput, 'idempotencyKey'> } {
  const { form, city, ownership, photos } = params;

  const title = form.title.trim();
  if (title.length < 3) {
    return { error: 'Enter a descriptive listing title (at least 3 characters).' };
  }

  if ((form.category as string) === 'ALL') {
    return { error: 'Select a specific property category (Rooms, Flat, PG or Hostel).' };
  }

  const trimmedCity = city.trim();
  if (!trimmedCity) {
    return { error: 'Select a city before publishing.' };
  }

  const locality = form.locality.trim();
  if (!locality) {
    return { error: 'Enter the property locality.' };
  }

  const exactAddress = form.exactAddress.trim();
  if (!exactAddress) {
    return { error: 'Enter the exact property address.' };
  }

  const latText = form.approxLatText.trim();
  const lngText = form.approxLngText.trim();
  if (!latText || !lngText) {
    return {
      error:
        'Approximate latitude and longitude are required. Enter valid coordinates (automatic map/GPS picker is not yet available).',
    };
  }

  const approxLat = Number(latText);
  const approxLng = Number(lngText);
  const coordError = validateIndiaCoordinates(approxLat, approxLng);
  if (coordError) {
    return { error: coordError };
  }

  const maxOccupancy = parseStrictInteger(form.maxOccupancyText);
  if (maxOccupancy === null || maxOccupancy < 1) {
    return { error: 'Maximum occupancy must be a whole number of at least 1.' };
  }

  const availableOccupancy = parseStrictInteger(form.availableOccupancyText);
  if (availableOccupancy === null || availableOccupancy < 0) {
    return { error: 'Available occupancy must be a whole number (0 or more).' };
  }
  if (availableOccupancy > maxOccupancy) {
    return { error: 'Available occupancy cannot exceed maximum occupancy.' };
  }

  const rent = parseStrictInteger(form.rentText);
  if (rent === null || rent <= 0) {
    return {
      error:
        form.pricingMode === 'PER_HEAD'
          ? 'Enter a valid monthly rent per person.'
          : 'Enter a valid total monthly property rent.',
    };
  }

  const securityDeposit = parseOptionalNonNegativeInteger(form.securityDepositText, -1);
  if (securityDeposit === null || securityDeposit < 0) {
    return { error: 'Security deposit must be a whole number (0 or more).' };
  }

  const brokerageCharge = parseOptionalNonNegativeInteger(form.brokerageChargeText, 0);
  const maintenanceCharge = parseOptionalNonNegativeInteger(form.maintenanceChargeText, 0);
  const otherCharges = parseOptionalNonNegativeInteger(form.otherChargesText, 0);
  if (brokerageCharge === null || maintenanceCharge === null || otherCharges === null) {
    return { error: 'Brokerage, maintenance and other charges cannot be negative.' };
  }

  let minRentalMonths: number | undefined;
  if (form.minRentalMonthsText.trim()) {
    const parsedMonths = parseStrictInteger(form.minRentalMonthsText);
    if (parsedMonths === null || parsedMonths < 1) {
      return { error: 'Minimum rental duration must be a whole number of at least 1 month.' };
    }
    minRentalMonths = parsedMonths;
  }

  const availableFrom = form.availableFrom.trim();
  if (!isValidIsoDate(availableFrom)) {
    return { error: 'Available-from date must use YYYY-MM-DD format.' };
  }

  if (photos.length < 1 || photos.length > 4) {
    return { error: 'Upload between 1 and 4 property photos before publishing.' };
  }

  const hasCover = photos.some(p => p.isCover);
  const photoInputs = photos.map((photo, idx) => ({
    imageUrl: photo.imageUrl,
    label: (photo.label || 'Room').trim(),
    isCover: hasCover ? Boolean(photo.isCover) : idx === 0,
  }));

  if (ownership.isOwner && ownership.verification) {
    const expiryMs = Date.parse(ownership.verification.expiresAt);
    if (!Number.isFinite(expiryMs) || Date.now() >= expiryMs) {
      return {
        error:
          'Your electricity bill token has expired (24-hour limit). Re-upload the document or remove it before publishing.',
      };
    }
  }

  const nearCollege = form.nearCollege.trim();
  const landmarks = parseStringList(form.landmarksText);
  const houseRules = parseStringList(form.houseRulesText);

  const payload: Omit<CreateRoomInput, 'idempotencyKey'> = {
    isOwner: ownership.isOwner,
    ...(ownership.isOwner && ownership.verification?.electricityBillToken
      ? { electricityBillToken: ownership.verification.electricityBillToken }
      : {}),
    title,
    category: form.category,
    roomType: form.roomType,
    city: trimmedCity,
    locality,
    ...(nearCollege ? { nearCollege } : {}),
    pricingMode: form.pricingMode,
    ...(form.pricingMode === 'PER_HEAD'
      ? { monthlyRent: rent }
      : { totalMonthlyRent: rent }),
    securityDeposit,
    brokerageCharge,
    maintenanceCharge,
    otherCharges,
    maxOccupancy,
    availableOccupancy,
    preferredFor: form.preferredFor,
    furnishing: form.furnishing,
    amenities: form.amenities,
    ...(landmarks.length > 0 ? { landmarks } : {}),
    ...(houseRules.length > 0 ? { houseRules } : {}),
    availableFrom,
    ...(minRentalMonths !== undefined ? { minRentalMonths } : {}),
    approxLat,
    approxLng,
    exactAddress,
    photos: photoInputs,
  };

  return { payload };
}
