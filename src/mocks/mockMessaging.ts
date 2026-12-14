import { mockConfig, requireMockMode } from './mockConfig';
import { mockData } from './mockData';
import type { MockMessage, MockConversation } from './mockTypes';
import type { Notification } from '../features/notifications/notificationApi';
interface MessagingRecords {
  messages: () => MockMessage[];
  conversations: () => MockConversation[];
  nextId: () => string;
  session: () => { userId: string; epoch: number };
}
let records: MessagingRecords | undefined;
let generation = 0;
const messageListeners = new Set<(message: MockMessage) => void>();
const notificationListeners = new Set<(notification: Notification) => void>();
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
// Adapter accessors reference mockApi's database; no second mutable message collection.
export function bindMockMessaging(value: MessagingRecords): void {
  records = value;
}
export function resetMockMessages(): void {
  requireMockMode();
  generation++;
  if (records) {
    const rows = records.messages();
    rows.splice(0, rows.length, ...clone(mockData.messages));
  }
}
export function mockMessages(): MockMessage[] {
  requireMockMode();
  return clone(records ? records.messages() : mockData.messages);
}
export function isMockMessageRead(message: MockMessage, userId: string): boolean {
  return message.senderType === 'SYSTEM'
    ? (message.readByUserIds?.includes(userId) ?? false)
    : message.read;
}
export function subscribeMockMessages(receive: (message: MockMessage) => void): () => void {
  requireMockMode();
  messageListeners.add(receive);
  return () => {
    messageListeners.delete(receive);
  };
}
export function subscribeMockNotifications(receive: (notification: Notification) => void): () => void {
  requireMockMode();
  notificationListeners.add(receive);
  return () => {
    notificationListeners.delete(receive);
  };
}
export function emitMockNotification(notification: Notification & { userId: string }): void {
  requireMockMode();
  if (!records) return;
  const session = records.session();
  if (session.userId !== notification.userId) return;
  const { userId: _owner, ...publicPayload } = notification;
  for (const listener of [...notificationListeners]) {
    try {
      listener(clone(publicPayload));
    } catch {
      /* Local observer errors cannot duplicate mutations. */
    }
  }
}
export function recordMockSystemMessage(message: MockMessage, emit = true): void {
  requireMockMode();
  if (!records) throw new Error('Mock message database is not initialized.');
  const rows = records.messages();
  if (rows.some((m) => m.id === message.id)) return;
  rows.push(clone(message));
  if (emit) {
    const session = records.session(),
      conversation = records.conversations().find((c) => c.id === message.conversationId);
    if (conversation?.participantIds.includes(session.userId))
      for (const listener of [...messageListeners]) {
        try {
          listener(clone(message));
        } catch {
          /* Local observer errors cannot duplicate mutations. */
        }
      }
  }
}
export function markMockMessagesRead(ids: string[], readerId?: string): void {
  requireMockMode();
  if (!records) return;
  const reader = readerId ?? records.session().userId,
    selected = new Set(ids);
  for (const message of records.messages()) {
    if (!selected.has(message.id)) continue;
    const conversation = records.conversations().find((c) => c.id === message.conversationId);
    if (!conversation?.participantIds.includes(reader)) continue;
    if (message.senderType === 'SYSTEM')
      message.readByUserIds = [...new Set([...(message.readByUserIds ?? []), reader])];
    else if (message.senderId !== reader) message.read = true;
  }
}
export async function simulateMockMessage(
  conversationId: string,
  senderId: string,
  text: string
): Promise<MockMessage> {
  requireMockMode();
  if (!records) await import('./mockApi');
  if (!records) throw new Error('Mock message database unavailable.');
  const source = records,
    session = source.session(),
    requestGeneration = generation,
    conversation = source.conversations().find((c) => c.id === conversationId);
  if (
    !conversation?.participantIds.includes(session.userId) ||
    !conversation.participantIds.includes(senderId) ||
    !text.trim() ||
    text.length > 1000
  )
    throw new Error('Invalid mock conversation, participant or message.');
  await new Promise((resolve) => setTimeout(resolve, mockConfig.delayMs));
  requireMockMode();
  if (
    requestGeneration !== generation ||
    source.session().epoch !== session.epoch ||
    source.session().userId !== session.userId
  )
    throw new Error('Mock session or data changed. Retry.');
  const message: MockMessage = {
    id: source.nextId(),
    conversationId,
    senderId,
    senderType: 'USER',
    text: text.trim(),
    read: false,
    createdAt: new Date().toISOString(),
  };
  recordMockSystemMessage(message);
  return clone(message);
}
