export type SignupRole = 'TENANT' | 'OWNER' | 'MESS_PROVIDER';

export type GraphQLErrorCode =
  | 'UNAUTHENTICATED'
  | 'VALIDATION_ERROR'
  | 'DUPLICATE_REQUEST'
  | 'RATE_LIMITED'
  | 'FORBIDDEN'
  | 'INTERNAL_ERROR';

export interface CityInfoItem {
  name: string;
  isActive: boolean;
  note: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  profilePictureUrl: string | null;
  role: SignupRole;
  preferredCity: string | null;
  phoneVerified: boolean;
  createdAt: string;
}

export interface AuthPayload {
  accessToken: string;
  refreshToken: string;
  user: UserProfile;
}

export interface RegisterInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: SignupRole;
  preferredCity?: string;
  profilePictureUrl?: string;
}

export interface UpdateProfileInput {
  name?: string;
  preferredCity?: string;
  profilePictureUrl?: string;
}
