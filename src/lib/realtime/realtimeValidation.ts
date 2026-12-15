import { isMessListingId as uuid } from '@/src/features/mess/types';
import {
  NOTIFICATION_TYPES,
  type NotificationType,
} from '@/src/features/notifications/notificationApi';
import { readVisit } from '@/src/features/rooms/visitApi';
import type { RealtimeEvents } from './realtimeTypes';
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const timestamp = (v: unknown) => typeof v === 'string' && Number.isFinite(Date.parse(v));
export function parseEvent<K extends keyof RealtimeEvents>(
  channel: K,
  body: string
): RealtimeEvents[K] | null {
  try {
    const v: unknown = JSON.parse(body);
    if (!object(v)) return null;
    if (channel === 'messages') {
      if (
        !uuid(v.id as string) ||
        !uuid(v.conversationId as string) ||
        !['USER', 'SYSTEM'].includes(v.senderType as string) ||
        (v.body !== null && typeof v.body !== 'string') ||
        typeof v.isRead !== 'boolean' ||
        !timestamp(v.createdAt)
      )
        return null;
      if (v.senderType === 'SYSTEM' ? v.senderUserId !== null : !uuid(v.senderUserId as string))
        return null;
      if (
        v.clientMessageId !== undefined &&
        v.clientMessageId !== null &&
        (typeof v.clientMessageId !== 'string' || v.clientMessageId.length > 80)
      )
        return null;
      if (v.visitCard != null) readVisit(v.visitCard);
    } else if (channel === 'receipts') {
      if (
        !uuid(v.conversationId as string) ||
        !uuid(v.readByUserId as string) ||
        (v.upToMessageId !== null && !uuid(v.upToMessageId as string)) ||
        typeof v.readCount !== 'number' ||
        !Number.isInteger(v.readCount) ||
        Number(v.readCount) < 0 ||
        !timestamp(v.readAt)
      )
        return null;
    } else if (channel === 'notifications') {
      if (
        !uuid(v.id as string) ||
        !['TENANT', 'LISTER'].includes(v.audience as string) ||
        !NOTIFICATION_TYPES.includes(v.type as NotificationType) ||
        typeof v.title !== 'string' ||
        !v.title.trim() ||
        v.title.length > 160 ||
        typeof v.body !== 'string' ||
        (v.listingId !== null && !uuid(v.listingId as string)) ||
        (v.conversationId !== null && !uuid(v.conversationId as string)) ||
        (v.visitId !== null && !uuid(v.visitId as string)) ||
        typeof v.isRead !== 'boolean' ||
        typeof v.createdAt !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}T.*Z$/.test(v.createdAt) ||
        !timestamp(v.createdAt)
      )
        return null;
    } else if (
      ![
        'VALIDATION_ERROR',
        'FORBIDDEN',
        'NOT_FOUND',
        'DUPLICATE_REQUEST',
        'UNAUTHENTICATED',
        'INTERNAL_ERROR',
      ].includes(v.errorCode as string) ||
      typeof v.message !== 'string' ||
      !timestamp(v.timestamp) ||
      (v.errorId !== undefined && typeof v.errorId !== 'string')
    )
      return null;
    return v as unknown as RealtimeEvents[K];
  } catch {
    return null;
  }
}
