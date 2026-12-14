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
  phone: string | null;
  profilePictureUrl: string | null;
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
  profilePictureUrl?: string;
}

export interface UpdateProfileInput {
  name?: string;
  profilePictureUrl?: string;
}
