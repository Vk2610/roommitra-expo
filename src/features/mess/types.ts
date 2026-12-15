export type DietType = 'ALL' | 'VEG' | 'NON_VEG' | 'VEG_AND_NON_VEG';
export type MessPosterRole = 'MESS_OWNER' | 'CUSTOMER';
export type MessDietFilter = 'All' | 'Veg' | 'Non-Veg' | 'Veg & Non-Veg';

export const DIET_FILTER_VALUES: Record<MessDietFilter, DietType> = {
  All: 'ALL',
  Veg: 'VEG',
  'Non-Veg': 'NON_VEG',
  'Veg & Non-Veg': 'VEG_AND_NON_VEG',
};

export const DIET_LABELS: Record<DietType, MessDietFilter> = {
  ALL: 'All',
  VEG: 'Veg',
  NON_VEG: 'Non-Veg',
  VEG_AND_NON_VEG: 'Veg & Non-Veg',
};

export const POSTER_ROLE_LABELS: Record<MessPosterRole, string> = {
  MESS_OWNER: 'Mess Owner',
  CUSTOMER: 'Customer',
};

export interface MessPhoto {
  id: string;
  imageUrl: string;
  label: string;
  uploadedBy: MessPosterRole;
  displayOrder: number;
}

// Only the fields selected by API 1; detail-only fields are intentionally absent.
export interface MessSearchListing {
  id: string;
  name: string;
  city: string;
  locality: string;
  postedByRole: MessPosterRole;
  dietType: DietType;
  timings: string;
  dailyRate: number;
  monthlyTiffinRate: number;
  menuHighlight: string;
  avgRating: number;
  reviewCount: number;
  photos: MessPhoto[];
  createdAt: string;
}

export interface SearchMessesVariables {
  city?: string | null;
  query?: string | null;
  dietType?: DietType | null;
}

export interface MessDetailListing extends MessSearchListing {
  mealPlans: string | null;
  subscriptionDetails: string | null;
  contactPhone: string | null;
}

export type PostingDietType = Exclude<DietType, 'ALL'>;
export interface CreateMessPhotoInput {
  imageUrl: string;
  label: string;
  isCover: boolean;
}
export interface CreateMessInput {
  postedByRole: MessPosterRole;
  name: string;
  city: string;
  locality: string;
  dietType: PostingDietType;
  timings: string;
  dailyRate: number;
  monthlyTiffinRate: number;
  menuHighlight: string;
  mealPlans?: string;
  subscriptionDetails?: string;
  contactPhone?: string;
  photos: CreateMessPhotoInput[];
  idempotencyKey: string;
}
// The backend assigns MESS_OWNER; the posting role is not a CreateMessInput field.
export type CreateMessRequestInput = Omit<CreateMessInput, 'postedByRole'>;
export type CreatedMessListing = Omit<MessDetailListing, 'dietType'> & {
  dietType: PostingDietType;
};

export function isMessListingId(id: string | null | undefined): id is string {
  return (
    typeof id === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  );
}

export function messPhoneUri(phone: string | null): string | null {
  return phone && /^\+91[6-9]\d{9}$/.test(phone) ? `tel:${phone}` : null;
}
export type MessEnquiryType = 'TRIAL_MEAL' | 'MONTHLY_TIFFIN';
export interface MessEnquirySubmitPayload {
  messId: string;
  enquiryType: MessEnquiryType;
  message?: string;
}
export interface MessEnquiryVariables extends Omit<MessEnquirySubmitPayload, 'message'> {
  message?: string | null;
  idempotencyKey: string;
}
export interface MessEnquiry {
  id: string;
  messId: string;
  enquiryType: MessEnquiryType;
  message: string | null;
  createdAt: string;
}

export interface MyMessListing extends MessDetailListing {
  isOwnedByCurrentUser: boolean;
}

export type MessListing = MyMessListing;

export interface UpdateMessInput {
  timings?: string;
  dailyRate?: number;
  monthlyTiffinRate?: number;
  menuHighlight?: string;
}

// API 4's documented response selection does not include photos or detail-only fields.
export type UpdatedMessListing = Omit<MessSearchListing, 'photos'>;
export interface UpdateMessVariables extends UpdateMessInput {
  id: string;
}
