import type { Conversation } from './types';
import type { InboxConversationItem } from './ConversationCard';
export function toInboxItem(c: Conversation): InboxConversationItem {
  return {
    conversationId: c.id,
    participantName: c.counterpartName,
    propertyTitle: c.propertyTitle,
    locality: c.locality,
    lastMessagePreview: c.lastMessagePreview ?? '',
    lastMessageTime: new Date(c.lastMessageAt).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }),
    unreadCount: c.unreadCount,
    hasVisitRequest: c.hasVisitRequest,
    visitPreview: c.visitStatus ? c.visitStatus.replace(/_/g, ' ') : null,
  };
}
