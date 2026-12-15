import { isMessListingId, type CreateMessInput, type CreateMessRequestInput } from './types';

export const GRAPHQL_INT_MAX = 2147483647;
export class MessPublicationValidationError extends Error {}

export function isHostedMessPhoto(value: string, allowMock: boolean): boolean {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return false;
    if (url.hostname.endsWith('.mock.invalid')) {
      return (
        allowMock &&
        url.origin === 'https://roommitra.mock.invalid' &&
        url.pathname.startsWith('/uploads/')
      );
    }
    return true;
  } catch {
    return false;
  }
}

// API 3 documents nonblank text, but no numeric character limits. UI limits remain in the form.
export function normalizeCreateMessInput(input: CreateMessInput, allowMock: true): CreateMessInput;
export function normalizeCreateMessInput(input: CreateMessInput, allowMock: false): CreateMessRequestInput;
export function normalizeCreateMessInput(
  input: CreateMessInput,
  allowMock: boolean
): CreateMessInput | CreateMessRequestInput {
  const requireValue = (condition: unknown, message: string) => {
    if (!condition) throw new MessPublicationValidationError(message);
  };
  requireValue(input && typeof input === 'object', 'Enter mess listing details.');
  const text = (value: unknown, label: string) => {
    requireValue(typeof value === 'string' && Boolean(value.trim()), `${label} is required.`);
    return (value as string).trim();
  };
  const optional = (value: unknown, label: string) => {
    requireValue(value == null || typeof value === 'string', `${label} must be text.`);
    return typeof value === 'string' ? value.trim() : '';
  };
  requireValue(
    ['MESS_OWNER', 'CUSTOMER'].includes(input.postedByRole),
    'Select a valid posting role.'
  );
  requireValue(
    allowMock || input.postedByRole === 'MESS_OWNER',
    'Only Mess Owners can publish mess listings.'
  );
  requireValue(
    ['VEG', 'NON_VEG', 'VEG_AND_NON_VEG'].includes(input.dietType),
    'Select a diet type other than All.'
  );
  for (const rate of [input.dailyRate, input.monthlyTiffinRate]) {
    requireValue(
      Number.isInteger(rate) && rate > 0 && rate <= GRAPHQL_INT_MAX,
      'Meal and monthly rates must be positive GraphQL Int values.'
    );
  }
  requireValue(isMessListingId(input.idempotencyKey), 'A UUID submission key is required.');
  requireValue(
    Array.isArray(input.photos) && input.photos.length >= 1 && input.photos.length <= 4,
    'Upload between 1 and 4 meal photos.'
  );
  const photos = input.photos.map((photo) => {
    requireValue(photo && typeof photo === 'object', 'Invalid meal photo.');
    const imageUrl = text(photo.imageUrl, 'Uploaded photo URL');
    requireValue(
      isHostedMessPhoto(imageUrl, allowMock),
      'Use hosted meal photo uploads; local paths and real-mode mock URLs are not allowed.'
    );
    requireValue(typeof photo.isCover === 'boolean', 'Select a cover photo.');
    return { imageUrl, label: text(photo.label, 'Photo label'), isCover: photo.isCover };
  });
  requireValue(
    photos.filter((photo) => photo.isCover).length === 1,
    'Select exactly one cover photo.'
  );
  const mealPlans = optional(input.mealPlans, 'Meal plans');
  const subscriptionDetails = optional(input.subscriptionDetails, 'Subscription details');
  const phone = optional(input.contactPhone, 'Contact phone')
    .replace(/[\s-]/g, '')
    .replace(/^\+91/, '');
  requireValue(
    !phone || /^[6-9]\d{9}$/.test(phone),
    'Enter a valid 10-digit Indian mobile number.'
  );
  const request: CreateMessRequestInput = {
    name: text(input.name, 'Mess name'),
    city: text(input.city, 'City'),
    locality: text(input.locality, 'Locality'),
    dietType: input.dietType,
    timings: text(input.timings, 'Meal timings'),
    dailyRate: input.dailyRate,
    monthlyTiffinRate: input.monthlyTiffinRate,
    menuHighlight: text(input.menuHighlight, 'Menu highlights'),
    ...(mealPlans ? { mealPlans } : {}),
    ...(subscriptionDetails ? { subscriptionDetails } : {}),
    ...(phone ? { contactPhone: `+91${phone}` } : {}),
    photos,
    idempotencyKey: input.idempotencyKey,
  };
  return allowMock ? { ...request, postedByRole: input.postedByRole } : request;
}

export function generateMessIdempotencyKey(): string {
  // Identifiers only; not authentication credentials. Works on Hermes without a crypto polyfill.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 3) | 8).toString(16);
  });
}
