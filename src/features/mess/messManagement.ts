import {
  isMessListingId,
  type MyMessListing,
  type MessPhoto,
  type UpdatedMessListing,
  type UpdateMessInput,
} from './types';
import { GRAPHQL_INT_MAX } from './messPublication';

export class MessManagementResponseError extends Error {}

const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string';
const nonBlank = (value: unknown) => text(value) && Boolean(value.trim());
const role = (value: unknown) => value === 'MESS_OWNER' || value === 'CUSTOMER';
const integer = (value: unknown, minimum: number): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= minimum &&
  value <= GRAPHQL_INT_MAX;

export function normalizeUpdateMessInput(input: UpdateMessInput): UpdateMessInput {
  if (!record(input)) throw new Error('Enter mess updates.');
  const allowed = ['timings', 'dailyRate', 'monthlyTiffinRate', 'menuHighlight'];
  if (Object.keys(input).some((key) => !allowed.includes(key)))
    throw new Error(
      'Only timings, daily rate, monthly tiffin rate and menu highlights can be edited.'
    );
  const patch: UpdateMessInput = {};
  for (const field of ['timings', 'menuHighlight'] as const) {
    const value = input[field];
    if (value === undefined) continue;
    if (!text(value) || !value.trim()) throw new Error(`${field} must not be blank.`);
    const limit = field === 'timings' ? 140 : 500; // Preserve the existing editor's UI limits.
    if (value.trim().length > limit) throw new Error(`${field} cannot exceed ${limit} characters.`);
    patch[field] = value.trim();
  }
  for (const field of ['dailyRate', 'monthlyTiffinRate'] as const) {
    const value = input[field];
    if (value === undefined) continue;
    if (!integer(value, 1)) throw new Error(`${field} must be a positive GraphQL Int.`);
    patch[field] = value;
  }
  if (!Object.keys(patch).length) throw new Error('No mess changes were provided.');
  return patch;
}

export function readUpdatedMessListing(
  value: unknown,
  expectedId?: string,
  patch?: UpdateMessInput
): UpdatedMessListing {
  if (
    !record(value) ||
    !isMessListingId(value.id as string) ||
    (expectedId !== undefined && value.id !== expectedId) ||
    !['name', 'city', 'locality', 'timings', 'menuHighlight'].every((key) =>
      nonBlank(value[key])
    ) ||
    !role(value.postedByRole) ||
    !['VEG', 'NON_VEG', 'VEG_AND_NON_VEG'].includes(value.dietType as string) ||
    !integer(value.dailyRate, 1) ||
    !integer(value.monthlyTiffinRate, 1) ||
    typeof value.avgRating !== 'number' ||
    !Number.isFinite(value.avgRating) ||
    value.avgRating < 0 ||
    value.avgRating > 5 ||
    !integer(value.reviewCount, 0) ||
    !text(value.createdAt) ||
    !Number.isFinite(Date.parse(value.createdAt)) ||
    (patch && Object.entries(patch).some(([key, expected]) => value[key] !== expected))
  ) {
    throw new MessManagementResponseError(
      'The server returned an invalid mess listing. Changes could not be confirmed.'
    );
  }
  // Whitelist the documented selection; never spread untrusted ownership or unrelated fields.
  return {
    id: value.id as string,
    name: value.name as string,
    city: value.city as string,
    locality: value.locality as string,
    postedByRole: value.postedByRole as UpdatedMessListing['postedByRole'],
    dietType: value.dietType as UpdatedMessListing['dietType'],
    timings: value.timings as string,
    dailyRate: value.dailyRate as number,
    monthlyTiffinRate: value.monthlyTiffinRate as number,
    menuHighlight: value.menuHighlight as string,
    avgRating: value.avgRating as number,
    reviewCount: value.reviewCount as number,
    createdAt: value.createdAt as string,
  };
}

export function readMyMessListing(value: unknown): MyMessListing {
  if (!record(value) || typeof value.isOwnedByCurrentUser !== 'boolean')
    throw new MessManagementResponseError(
      'My Mess ownership data is missing. Backend support for isOwnedByCurrentUser is required; editing is disabled.'
    );
  const base = readUpdatedMessListing(value);
  if (
    !['mealPlans', 'subscriptionDetails', 'contactPhone'].every(
      (key) => value[key] === null || text(value[key])
    ) ||
    !Array.isArray(value.photos) ||
    !value.photos.every(
      (photo) =>
        record(photo) &&
        isMessListingId(photo.id as string) &&
        text(photo.imageUrl) &&
        Boolean(photo.imageUrl.trim()) &&
        text(photo.label) &&
        role(photo.uploadedBy) &&
        integer(photo.displayOrder, 0)
    )
  )
    throw new MessManagementResponseError(
      'The server returned incomplete My Mess listing details. Editing is disabled.'
    );
  const photos = value.photos as MessPhoto[];
  return {
    ...base,
    mealPlans: value.mealPlans as string | null,
    subscriptionDetails: value.subscriptionDetails as string | null,
    contactPhone: value.contactPhone as string | null,
    photos: photos
      .map((photo) => ({
        id: photo.id,
        imageUrl: photo.imageUrl,
        label: photo.label,
        uploadedBy: photo.uploadedBy,
        displayOrder: photo.displayOrder,
      }))
      .sort((a, b) => a.displayOrder - b.displayOrder),
    isOwnedByCurrentUser: value.isOwnedByCurrentUser,
  };
}
