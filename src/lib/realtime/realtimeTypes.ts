import type { HistoryMessage } from '@/src/features/inbox/types';
import type { Notification } from '@/src/features/notifications/notificationApi';
export type ConnectionState =
  'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'ERROR';
export type NotificationEvent = Notification;
export interface MessageEvent extends Omit<HistoryMessage, 'visitCard'> {
  visitCard?: HistoryMessage['visitCard'];
  clientMessageId?: string | null;
}
export interface ReadReceiptEvent {
  conversationId: string;
  readByUserId: string;
  upToMessageId: string | null;
  readCount: number;
  readAt: string;
}
export interface RealtimeErrorEvent {
  errorCode:
    | 'VALIDATION_ERROR'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'DUPLICATE_REQUEST'
    | 'UNAUTHENTICATED'
    | 'INTERNAL_ERROR';
  message: string;
  timestamp: string;
  errorId?: string;
}
export interface RealtimeEvents {
  messages: MessageEvent;
  receipts: ReadReceiptEvent;
  notifications: NotificationEvent;
  errors: RealtimeErrorEvent;
}
