import type { VisitStatus } from '../rooms/visitTypes';
export interface Conversation {
  id: string;
  listingId: string;
  propertyTitle: string;
  locality: string;
  counterpartName: string;
  hasVisitRequest: boolean;
  visitStatus: VisitStatus | null;
  unreadCount: number;
  lastMessagePreview: string | null;
  lastMessageAt: string;
}

export interface HistoryMessage { id:string; conversationId:string; senderUserId:string|null; senderType:'USER'|'SYSTEM'; body:string|null; visitCard:import('../rooms/visitTypes').VisitRequest|null; isRead:boolean; createdAt:string }
