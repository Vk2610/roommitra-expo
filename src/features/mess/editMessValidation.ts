import type { MessDetailListing, UpdateMessInput } from './types';
import {
  MAX_MESS_MENU_HIGHLIGHT_LENGTH,
  MAX_MESS_TIMINGS_LENGTH,
  parsePositiveInteger,
} from './postMessValidation';

export interface EditMessFormState {
  timings: string;
  dailyRate: string;
  monthlyTiffinRate: string;
  menuHighlight: string;
}

export type EditMessFieldKey = keyof EditMessFormState;
export type EditMessFieldErrors = Partial<Record<EditMessFieldKey, string>>;

export type EditMessValidationResult =
  | {
      valid: true;
      errors: EditMessFieldErrors;
      normalized: {
        timings: string;
        dailyRate: number;
        monthlyTiffinRate: number;
        menuHighlight: string;
      };
    }
  | {
      valid: false;
      errors: EditMessFieldErrors;
      firstError: string;
    };

export type BuildUpdateMessResult =
  | { error: string; fieldErrors: EditMessFieldErrors }
  | { noChanges: true }
  | { input: UpdateMessInput };

export function createEditMessForm(
  listing: Pick<MessDetailListing, 'timings' | 'dailyRate' | 'monthlyTiffinRate' | 'menuHighlight'>
): EditMessFormState {
  return {
    timings: listing.timings ?? '',
    dailyRate: String(listing.dailyRate ?? ''),
    monthlyTiffinRate: String(listing.monthlyTiffinRate ?? ''),
    menuHighlight: listing.menuHighlight ?? '',
  };
}

export function areEditMessFormsEqual(a: EditMessFormState, b: EditMessFormState): boolean {
  return (
    a.timings.trim() === b.timings.trim() &&
    a.dailyRate.trim() === b.dailyRate.trim() &&
    a.monthlyTiffinRate.trim() === b.monthlyTiffinRate.trim() &&
    a.menuHighlight.trim() === b.menuHighlight.trim()
  );
}

export function validateEditMessForm(form: EditMessFormState): EditMessValidationResult {
  const errors: EditMessFieldErrors = {};

  const timings = form.timings.trim();
  if (!timings) {
    errors.timings = 'Enter meal timings.';
  } else if (timings.length > MAX_MESS_TIMINGS_LENGTH) {
    errors.timings = `Meal timings cannot exceed ${MAX_MESS_TIMINGS_LENGTH} characters.`;
  }

  const dailyRate = parsePositiveInteger(form.dailyRate);
  if (dailyRate === null) {
    errors.dailyRate = 'Enter a valid daily meal rate greater than ₹0.';
  }

  const monthlyTiffinRate = parsePositiveInteger(form.monthlyTiffinRate);
  if (monthlyTiffinRate === null) {
    errors.monthlyTiffinRate = 'Enter a valid monthly tiffin rate greater than ₹0.';
  }

  const menuHighlight = form.menuHighlight.trim();
  if (!menuHighlight) {
    errors.menuHighlight = 'Enter menu highlights.';
  } else if (menuHighlight.length > MAX_MESS_MENU_HIGHLIGHT_LENGTH) {
    errors.menuHighlight = `Menu highlights cannot exceed ${MAX_MESS_MENU_HIGHLIGHT_LENGTH} characters.`;
  }

  const firstError =
    errors.timings || errors.dailyRate || errors.monthlyTiffinRate || errors.menuHighlight;

  if (firstError || dailyRate === null || monthlyTiffinRate === null) {
    return {
      valid: false,
      errors,
      firstError: firstError ?? 'Review highlighted fields before saving.',
    };
  }

  return {
    valid: true,
    errors,
    normalized: {
      timings,
      dailyRate,
      monthlyTiffinRate,
      menuHighlight,
    },
  };
}

export function buildUpdateMessInput(
  form: EditMessFormState,
  initialForm: EditMessFormState
): BuildUpdateMessResult {
  const validation = validateEditMessForm(form);
  if (!validation.valid) {
    return {
      error: validation.firstError,
      fieldErrors: validation.errors,
    };
  }

  const { normalized } = validation;
  const input: UpdateMessInput = {};

  if (normalized.timings !== initialForm.timings.trim()) {
    input.timings = normalized.timings;
  }
  if (normalized.dailyRate !== parsePositiveInteger(initialForm.dailyRate)) {
    input.dailyRate = normalized.dailyRate;
  }
  if (normalized.monthlyTiffinRate !== parsePositiveInteger(initialForm.monthlyTiffinRate)) {
    input.monthlyTiffinRate = normalized.monthlyTiffinRate;
  }
  if (normalized.menuHighlight !== initialForm.menuHighlight.trim()) {
    input.menuHighlight = normalized.menuHighlight;
  }

  if (Object.keys(input).length === 0) {
    return { noChanges: true };
  }

  return { input };
}
