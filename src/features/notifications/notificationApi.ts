import { GraphQLApiError, graphqlRequest } from '@/src/lib/graphqlClient';
import { isMessListingId } from '@/src/features/mess/types';

export const NOTIFICATION_AUDIENCES = ['ALL', 'TENANT', 'LISTER'] as const;
export type NotificationAudience = typeof NOTIFICATION_AUDIENCES[number];
export const NOTIFICATION_TYPES = [
  'VISIT_REQUEST', 'VISIT_CONFIRMED', 'VISIT_RESPONSE', 'NEW_MESSAGE',
  'LISTING_UPDATED', 'REPORT_REVIEWED', 'NEW_LISTING_ALERT', 'VISIT_FOLLOWUP',
] as const;
export type NotificationType = typeof NOTIFICATION_TYPES[number];
export interface Notification {
  id: string;
  audience: Exclude<NotificationAudience, 'ALL'>;
  type: NotificationType;
  title: string;
  body: string;
  listingId: string | null;
  conversationId: string | null;
  visitId: string | null;
  isRead: boolean;
  createdAt: string;
}
export function normalizeAudience(value: unknown): NotificationAudience {
  return NOTIFICATION_AUDIENCES.includes(value as NotificationAudience)
    ? value as NotificationAudience : 'ALL';
}
export const NOTIFICATIONS_QUERY = `
  query Notifications($audience: NotificationAudience) {
    notifications(audience: $audience) {
      id audience type title body listingId conversationId visitId isRead createdAt
    }
  }
`;
export const MARK_ALL_NOTIFICATIONS_READ_MUTATION = `
  mutation MarkAllNotificationsRead { markAllNotificationsRead }
`;
export const NOTIFICATION_PREFERENCES_QUERY = `
  query NotificationPreferences {
    notificationPreferences {
      inquiryAlertsEnabled
      listingChangeAlertsEnabled
      newListingAlertsEnabled
    }
  }
`;
export const UPDATE_NOTIFICATION_PREFERENCES_MUTATION = `
  mutation UpdateNotificationPreferences($input: NotificationPrefInput!) {
    updateNotificationPreferences(input: $input) {
      inquiryAlertsEnabled
      listingChangeAlertsEnabled
      newListingAlertsEnabled
    }
  }
`;
export interface NotificationPreferences {
  inquiryAlertsEnabled: boolean;
  listingChangeAlertsEnabled: boolean;
  newListingAlertsEnabled: boolean;
}
function invalid(): never {
  throw new GraphQLApiError('Invalid notification response. Please retry.');
}
function invalidPreferences(): never {
  throw new GraphQLApiError('Invalid notification preferences response. Please retry.');
}
export function readPreferences(value: unknown): NotificationPreferences {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalidPreferences();
  const p = value as Record<string, unknown>;
  if (
    typeof p.inquiryAlertsEnabled !== 'boolean' ||
    typeof p.listingChangeAlertsEnabled !== 'boolean' ||
    typeof p.newListingAlertsEnabled !== 'boolean'
  ) {
    return invalidPreferences();
  }
  return {
    inquiryAlertsEnabled: p.inquiryAlertsEnabled,
    listingChangeAlertsEnabled: p.listingChangeAlertsEnabled,
    newListingAlertsEnabled: p.newListingAlertsEnabled,
  };
}
export function readNotifications(value: unknown, audience: NotificationAudience): Notification[] {
  if (!Array.isArray(value) || value.length > 50) return invalid();
  const ids = new Set<string>();
  let previous = Infinity;
  return value.map((item: unknown) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return invalid();
    const n = item as Record<string, unknown>;
    if (!isMessListingId(n.id as string) || ids.has(n.id as string) ||
      !['TENANT', 'LISTER'].includes(n.audience as string) ||
      (audience !== 'ALL' && n.audience !== audience) ||
      !NOTIFICATION_TYPES.includes(n.type as NotificationType) ||
      typeof n.title !== 'string' || n.title.length > 160 || typeof n.body !== 'string' ||
      (n.listingId !== null && !isMessListingId(n.listingId as string)) ||
      (n.conversationId !== null && !isMessListingId(n.conversationId as string)) ||
      (n.visitId !== null && !isMessListingId(n.visitId as string)) ||
      typeof n.isRead !== 'boolean' || typeof n.createdAt !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T.*Z$/.test(n.createdAt) ||
      !Number.isFinite(Date.parse(n.createdAt)) || Date.parse(n.createdAt) > previous)
      return invalid();
    ids.add(n.id as string);
    previous = Date.parse(n.createdAt as string);
    return { id: n.id, audience: n.audience, type: n.type, title: n.title, body: n.body,
      listingId: n.listingId, conversationId: n.conversationId, visitId: n.visitId, isRead: n.isRead,
      createdAt: n.createdAt } as Notification;
  });
}
// The resource handles auth failure only after checking the requesting session is still current.
const options = { requiresAuth: true, skipUnauthenticatedHandler: true };
export const notificationApi = {
  async list(audience: NotificationAudience): Promise<Notification[]> {
    const data = await graphqlRequest<{ notifications: unknown }>(
      NOTIFICATIONS_QUERY, { audience }, options);
    return readNotifications(data?.notifications, audience);
  },
  async markAllRead(): Promise<void> {
    const data = await graphqlRequest<{ markAllNotificationsRead: unknown }>(
      MARK_ALL_NOTIFICATIONS_READ_MUTATION, undefined, options);
    if (data?.markAllNotificationsRead !== true) invalid();
  },
  async preferences(): Promise<NotificationPreferences> {
    const data = await graphqlRequest<{ notificationPreferences: unknown }>(
      NOTIFICATION_PREFERENCES_QUERY, undefined, options);
    return readPreferences(data?.notificationPreferences);
  },
  async updatePreferences(input: NotificationPreferences): Promise<NotificationPreferences> {
    const payload = readPreferences(input);
    const data = await graphqlRequest<{ updateNotificationPreferences: unknown }>(
      UPDATE_NOTIFICATION_PREFERENCES_MUTATION, { input: payload }, options);
    return readPreferences(data?.updateNotificationPreferences);
  },
};
