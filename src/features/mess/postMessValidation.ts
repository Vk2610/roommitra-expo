import type {
  MessPhotoUploadState,
  MessUploadedPhoto,
} from '@/src/components/media/MessPhotoSection';
import type { CreateMessInput, CreateMessPhotoInput, PostingDietType, MessPosterRole } from './types';
import { GRAPHQL_INT_MAX, isHostedMessPhoto } from './messPublication';
import { isMockMode } from '@/src/mocks/mockConfig';

export type MessDietType = PostingDietType;

// Existing UI limits, not numeric limits specified by API 3.
export const MAX_MESS_TIMINGS_LENGTH = 140;
export const MAX_MESS_MENU_HIGHLIGHT_LENGTH = 500;
export const MAX_MESS_MEAL_PLANS_LENGTH = 500;
export const MAX_MESS_SUBSCRIPTION_DETAILS_LENGTH = 500;
export const MAX_MESS_PHOTO_LABEL_LENGTH = 80;
export const MIN_MESS_PHOTOS = 1;
export const MAX_MESS_PHOTOS = 4;

export const POST_MESS_ROLE_OPTIONS: Array<{
  value: MessPosterRole;
  label: string;
  description: string;
}> = [
  {
    value: 'MESS_OWNER',
    label: 'Mess Owner',
    description: 'You manage or own this mess',
  },
  {
    value: 'CUSTOMER',
    label: 'Customer',
    description: 'You eat here and recommend it',
  },
];

export const MESS_DIET_OPTIONS: Array<{ value: MessDietType; label: string }> = [
  { value: 'VEG', label: 'Veg' },
  { value: 'NON_VEG', label: 'Non-Veg' },
  { value: 'VEG_AND_NON_VEG', label: 'Veg & Non-Veg' },
];

export interface PostMessFormState {
  postedByRole: MessPosterRole;
  name: string;
  city: string;
  locality: string;
  dietType: MessDietType;
  timings: string;
  dailyRate: string;
  monthlyTiffinRate: string;
  menuHighlight: string;
  mealPlans: string;
  subscriptionDetails: string;
  contactPhone: string;
}

export type PostMessFieldKey = keyof PostMessFormState | 'photos';

export type PostMessFieldErrors = Partial<Record<PostMessFieldKey, string>>;

export type PostMessPhotoInput = CreateMessPhotoInput;
export type PostMessValidatedInput = Omit<CreateMessInput, 'idempotencyKey'>;

export type PostMessValidationResult =
  | { valid: true; input: PostMessValidatedInput; errors: PostMessFieldErrors }
  | { valid: false; errors: PostMessFieldErrors; firstError: string };

export function createInitialPostMessForm(initialCity = ''): PostMessFormState {
  return {
    postedByRole: 'MESS_OWNER',
    name: '',
    city: initialCity.trim(),
    locality: '',
    dietType: 'VEG',
    timings: '',
    dailyRate: '',
    monthlyTiffinRate: '',
    menuHighlight: '',
    mealPlans: '',
    subscriptionDetails: '',
    contactPhone: '',
  };
}

export function parsePositiveInteger(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > GRAPHQL_INT_MAX) return null;
  return parsed;
}

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

export function normalizeIndianPhoneDigits(raw: string): string {
  const stripped = raw.replace(/[\s-]/g, '');
  return stripped.startsWith('+91') ? stripped.slice(3) : stripped;
}

export function validatePostMessForm(params: {
  form: PostMessFormState;
  photos: MessUploadedPhoto[];
  uploadState?: MessPhotoUploadState;
}): PostMessValidationResult {
  const { form, photos, uploadState } = params;
  const errors: PostMessFieldErrors = {};

  if (form.postedByRole !== 'MESS_OWNER' && form.postedByRole !== 'CUSTOMER') {
    errors.postedByRole = 'Select whether you are posting as a Mess Owner or Customer.';
  }

  const name = form.name.trim();
  if (!name) {
    errors.name = 'Enter the mess name.';
  }

  const city = form.city.trim();
  if (!city) {
    errors.city = 'Enter the city.';
  }

  const locality = form.locality.trim();
  if (!locality) {
    errors.locality = 'Enter the locality or area.';
  }

  if (
    form.dietType !== 'VEG' &&
    form.dietType !== 'NON_VEG' &&
    form.dietType !== 'VEG_AND_NON_VEG'
  ) {
    errors.dietType = 'Select a diet type.';
  }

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

  const mealPlans = form.mealPlans.trim();
  if (mealPlans.length > MAX_MESS_MEAL_PLANS_LENGTH) {
    errors.mealPlans = `Meal plans cannot exceed ${MAX_MESS_MEAL_PLANS_LENGTH} characters.`;
  }

  const subscriptionDetails = form.subscriptionDetails.trim();
  if (subscriptionDetails.length > MAX_MESS_SUBSCRIPTION_DETAILS_LENGTH) {
    errors.subscriptionDetails = `Subscription details cannot exceed ${MAX_MESS_SUBSCRIPTION_DETAILS_LENGTH} characters.`;
  }

  const rawPhone = form.contactPhone.trim();
  const normalizedPhone = rawPhone ? normalizeIndianPhoneDigits(rawPhone) : '';
  if (rawPhone && !INDIAN_MOBILE_REGEX.test(normalizedPhone)) {
    errors.contactPhone =
      'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9.';
  }

  if (uploadState?.uploading) {
    errors.photos = 'Wait for meal photos to finish uploading.';
  } else if (photos.length < MIN_MESS_PHOTOS || photos.length > MAX_MESS_PHOTOS) {
    errors.photos = uploadState?.hasPendingOrFailed
      ? `Upload your selected meal photos before posting (${MIN_MESS_PHOTOS}–${MAX_MESS_PHOTOS} photos).`
      : `Add and upload between ${MIN_MESS_PHOTOS} and ${MAX_MESS_PHOTOS} meal photos.`;
  } else if (uploadState?.hasPendingOrFailed) {
    errors.photos = 'Upload or remove pending meal photos before posting.';
  } else if (uploadState && (uploadState.selectedCount !== photos.length || uploadState.uploadedCount !== photos.length)) {
    errors.photos = 'Finish uploading all selected meal photos.';
  } else if (photos.some(photo => !photo.mediaId || !photo.localId || !isHostedMessPhoto(photo.imageUrl, isMockMode()))) {
    errors.photos = 'Use successfully uploaded meal photos with hosted image URLs.';
  } else if (
    photos.some(photo => {
      const label = (photo.label ?? '').trim();
      return !label || label.length > MAX_MESS_PHOTO_LABEL_LENGTH;
    })
  ) {
    errors.photos = `Each meal photo requires a label of 1–${MAX_MESS_PHOTO_LABEL_LENGTH} characters.`;
  } else if (photos.filter(photo => photo.isCover).length !== 1) {
    errors.photos = 'Select exactly one cover photo.';
  }

  const firstError = Object.values(errors).find(Boolean);
  if (firstError) {
    return { valid: false, errors, firstError };
  }

  return {
    valid: true,
    errors: {},
    input: {
      postedByRole: form.postedByRole,
      name,
      city,
      locality,
      dietType: form.dietType,
      timings,
      dailyRate: dailyRate as number,
      monthlyTiffinRate: monthlyTiffinRate as number,
      menuHighlight,
      ...(mealPlans ? { mealPlans } : {}),
      ...(subscriptionDetails ? { subscriptionDetails } : {}),
      ...(normalizedPhone ? { contactPhone: `+91${normalizedPhone}` } : {}),
      photos: photos.map(photo => ({
        imageUrl: photo.imageUrl,
        label: (photo.label ?? '').trim(),
        isCover: Boolean(photo.isCover),
      })),
    },
  };
}
