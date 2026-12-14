import { mockConfig, requireMockMode } from './mockConfig';
import { mockData } from './mockData';
import type { MockMessage } from './mockTypes';

// Local simulator only. Inbox/STOMP production integration is still a placeholder.
// No sockets, subscriptions or timers are created by importing this module.
let messages: MockMessage[] = mockData.messages.map((message) => ({ ...message }));
let generation = 0;
export function resetMockMessages(): void {
  requireMockMode();
  generation++;
  messages = mockData.messages.map((message) => ({ ...message }));
}
export function mockMessages(): MockMessage[] {
  requireMockMode();
  return messages.map((message) => ({ ...message }));
}
export async function simulateMockMessage(
  conversationId: string,
  senderId: string,
  text: string
): Promise<MockMessage> {
  requireMockMode();
  const requestGeneration = generation;
  const conversation = mockData.conversations.find((item) => item.id === conversationId);
  if (!conversation?.participantIds.includes(senderId) || !text.trim() || text.length > 1000)
    throw new Error('Invalid mock conversation, sender or message.');
  await new Promise((resolve) => setTimeout(resolve, mockConfig.delayMs));
  requireMockMode();
  if (requestGeneration !== generation) throw new Error('Mock messages were reset. Retry.');
  const message: MockMessage = {
    id: `80000000-0000-4000-8000-${String(messages.length + 1).padStart(12, '0')}`,
    conversationId,
    senderId,
    text: text.trim(),
    read: senderId === mockData.users[0].id,
    createdAt: new Date().toISOString(),
  };
  messages.push(message);
  return { ...message };
}

// Booking adapter mirrors the backend-created SYSTEM card; no socket or manual send.
export function recordMockSystemMessage(message: MockMessage): void {
 requireMockMode(); messages.push({...message});
}
