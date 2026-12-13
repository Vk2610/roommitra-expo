import {
  isValidIsoDate,
  parseOptionalNonNegativeInteger,
  parseStrictInteger,
  parseStringList,
} from './postRoomValidation';
import type {
  ApiRoom,
  CreateRoomFurnishing,
  CreateRoomPricingMode,
  UpdateRoomInput,
} from './roomApi';

export interface EditListingFormState {
  title: string;
  pricingMode: CreateRoomPricingMode;
  rentText: string;
  securityDepositText: string;
  brokerageChargeText: string;
  maintenanceChargeText: string;
  maxOccupancyText: string;
  availableOccupancyText: string;
  furnishing: CreateRoomFurnishing;
  amenities: string[];
  availableFrom: string;
  houseRulesText: string;
}

function normalizeFurnishing(raw: string): CreateRoomFurnishing {
  if (raw === 'FULLY_FURNISHED' || raw === 'SEMI_FURNISHED' || raw === 'UNFURNISHED') {
    return raw;
  }
  return 'SEMI_FURNISHED';
}

export function createEditFormFromListing(listing: ApiRoom): EditListingFormState {
  const rentValue =
    listing.pricingMode === 'TOTAL_UNIT'
      ? listing.totalMonthlyRent
      : listing.monthlyRent || listing.perHeadRent;

  return {
    title: listing.title,
    pricingMode: listing.pricingMode,
    rentText: String(rentValue),
    securityDepositText: String(listing.securityDeposit ?? 0),
    brokerageChargeText: String(listing.brokerageCharge ?? 0),
    maintenanceChargeText: String(listing.maintenanceCharge ?? 0),
    maxOccupancyText: String(listing.maxOccupancy),
    availableOccupancyText: String(listing.availableOccupancy),
    furnishing: normalizeFurnishing(listing.furnishing),
    amenities: [...(listing.amenities ?? [])],
    availableFrom: listing.availableFrom,
    houseRulesText: (listing.houseRules ?? []).join(', '),
  };
}

function areArraysEqual(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((item, idx) => item === b[idx]);
}

export function areEditFormsEqual(
  a: EditListingFormState,
  b: EditListingFormState
): boolean {
  return (
    a.title === b.title &&
    a.pricingMode === b.pricingMode &&
    a.rentText === b.rentText &&
    a.securityDepositText === b.securityDepositText &&
    a.brokerageChargeText === b.brokerageChargeText &&
    a.maintenanceChargeText === b.maintenanceChargeText &&
    a.maxOccupancyText === b.maxOccupancyText &&
    a.availableOccupancyText === b.availableOccupancyText &&
    a.furnishing === b.furnishing &&
    a.availableFrom === b.availableFrom &&
    a.houseRulesText === b.houseRulesText &&
    areArraysEqual(a.amenities, b.amenities)
  );
}

export function buildUpdateRoomInput(
  form: EditListingFormState,
  initialForm?: EditListingFormState | null
): { error: string } | { noChanges: true } | { input: UpdateRoomInput } {
  const title = form.title.trim();
  if (title.length < 3) {
    return { error: 'Enter a descriptive listing title (at least 3 characters).' };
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
  if (brokerageCharge === null || maintenanceCharge === null) {
    return { error: 'Brokerage and maintenance charges cannot be negative.' };
  }

  const availableFrom = form.availableFrom.trim();
  if (!isValidIsoDate(availableFrom)) {
    return { error: 'Available-from date must use YYYY-MM-DD format.' };
  }

  const houseRules = parseStringList(form.houseRulesText);

  if (!initialForm) {
    return {
      input: {
        title,
        pricingMode: form.pricingMode,
        ...(form.pricingMode === 'PER_HEAD'
          ? { monthlyRent: rent }
          : { totalMonthlyRent: rent }),
        securityDeposit,
        brokerageCharge,
        maintenanceCharge,
        maxOccupancy,
        availableOccupancy,
        furnishing: form.furnishing,
        amenities: form.amenities,
        availableFrom,
        houseRules,
      },
    };
  }

  const changed: UpdateRoomInput = {};

  if (title !== initialForm.title.trim()) {
    changed.title = title;
  }

  const pricingModeChanged = form.pricingMode !== initialForm.pricingMode;
  const initialRent = parseStrictInteger(initialForm.rentText);
  const rentChanged = rent !== initialRent;

  if (pricingModeChanged) {
    changed.pricingMode = form.pricingMode;
  }
  if (pricingModeChanged || rentChanged) {
    if (form.pricingMode === 'PER_HEAD') {
      changed.monthlyRent = rent;
    } else {
      changed.totalMonthlyRent = rent;
    }
  }

  const initialDeposit = parseOptionalNonNegativeInteger(initialForm.securityDepositText, -1);
  if (securityDeposit !== initialDeposit) {
    changed.securityDeposit = securityDeposit;
  }

  const initialBrokerage = parseOptionalNonNegativeInteger(initialForm.brokerageChargeText, 0);
  if (brokerageCharge !== initialBrokerage) {
    changed.brokerageCharge = brokerageCharge;
  }

  const initialMaintenance = parseOptionalNonNegativeInteger(
    initialForm.maintenanceChargeText,
    0
  );
  if (maintenanceCharge !== initialMaintenance) {
    changed.maintenanceCharge = maintenanceCharge;
  }

  const initialMax = parseStrictInteger(initialForm.maxOccupancyText);
  if (maxOccupancy !== initialMax) {
    changed.maxOccupancy = maxOccupancy;
  }

  const initialAvailable = parseStrictInteger(initialForm.availableOccupancyText);
  if (availableOccupancy !== initialAvailable) {
    changed.availableOccupancy = availableOccupancy;
  }

  if (form.furnishing !== initialForm.furnishing) {
    changed.furnishing = form.furnishing;
  }

  if (!areArraysEqual(form.amenities, initialForm.amenities)) {
    changed.amenities = form.amenities;
  }

  if (availableFrom !== initialForm.availableFrom.trim()) {
    changed.availableFrom = availableFrom;
  }

  const initialRules = parseStringList(initialForm.houseRulesText);
  if (!areArraysEqual(houseRules, initialRules)) {
    changed.houseRules = houseRules;
  }

  if (Object.keys(changed).length === 0) {
    return { noChanges: true };
  }

  return { input: changed };
}
