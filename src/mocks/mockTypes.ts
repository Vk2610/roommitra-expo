import type { VisitRequest } from '../features/rooms/visitTypes';
import type { UserProfile, CityInfoItem } from '../features/auth/types';
import type { ApiRoom } from '../features/rooms/roomApi';
import type { MessDetailListing } from '../features/mess/types';

// Communication records are fixtures only; these are not invented GraphQL types.
export interface MockConversation {
  id: string;
  participantIds: string[];
  listingId: string;
  createdAt?: string;
  hasVisitRequest?: boolean;
  visitStatus?: VisitRequest['status'];
}
export interface MockMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  read: boolean;
  readByUserIds?: string[];
  createdAt: string;
  clientMessageId?: string;
  senderType?: 'USER' | 'SYSTEM';
  visitCard?: VisitRequest;
}
export interface MockSeed {
  visits: VisitRequest[];
  users: UserProfile[];
  cities: CityInfoItem[];
  rooms: ApiRoom[];
  messes: MessDetailListing[];
  roomOwners: Record<string, string>;
  messOwners: Record<string, string>;
  messStatuses: Record<string, 'AVAILABLE' | 'SUSPENDED' | 'UNAVAILABLE'>;
  savedRoomIds: string[];
  recentSearches: string[];
  conversations: MockConversation[];
  messages: MockMessage[];
  notifications: (import('../features/notifications/notificationApi').Notification & { userId: string })[];
  enquiries: {
    id: string;
    messId: string;
    userId: string;
    enquiryType: 'TRIAL_MEAL' | 'MONTHLY_TIFFIN';
    message: string | null;
    createdAt: string;
  }[];
  roomEnquiries: { id: string; listingId: string; userId: string; message: string }[];
  credentials: { email: string; password: string; otp: string };
  mockAccessToken: string;
  mockRefreshToken: string;
}
