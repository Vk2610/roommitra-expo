import { readVisit } from '../rooms/visitApi';
import type { HistoryMessage } from './types';
import { router } from 'expo-router';
import { graphqlRequest, GraphQLApiError, isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { isMessListingId } from '../mess/types';
import type { Conversation } from './types';
const fields =
  'id listingId propertyTitle locality counterpartName hasVisitRequest visitStatus unreadCount lastMessagePreview lastMessageAt';
export const INBOX_CONVERSATIONS_QUERY = `query InboxConversations($tab: InboxTab) { inboxConversations(tab: $tab) { ${fields} } }`;
export const START_CONVERSATION_MUTATION = `mutation StartConversation($listingId: ID!) { startConversation(listingId: $listingId) { ${fields} } }`;
function read(value: unknown): Conversation {
  const c = value as Conversation;
  if (
    !c ||
    !isMessListingId(c.id) ||
    !isMessListingId(c.listingId) ||
    !['propertyTitle', 'locality', 'counterpartName', 'lastMessageAt'].every(
      (k) => typeof c[k as keyof Conversation] === 'string'
    ) ||
    !Number.isFinite(Date.parse(c.lastMessageAt)) ||
    typeof c.hasVisitRequest !== 'boolean' ||
    !Number.isInteger(c.unreadCount) ||
    c.unreadCount < 0 ||
    !(c.lastMessagePreview === null || typeof c.lastMessagePreview === 'string') ||
    !(
      c.visitStatus === null ||
      [
        'PENDING',
        'CONFIRMED',
        'ACCEPTED',
        'RESCHEDULE_REQUESTED',
        'CANCELLED',
        'COMPLETED',
      ].includes(c.visitStatus)
    )
  )
    throw new GraphQLApiError('Invalid conversation response.', { errorCode: 'INTERNAL_ERROR' });
  return c;
}
async function request<T>(query: string, variables: object): Promise<T> {
  const owner = useAuthStore.getState().user;
  if (!owner || !useAuthStore.getState().isAuthenticated) throw new Error('Please log in.');
  try {
    return await graphqlRequest<T, object>(query, variables, {
      requiresAuth: true,
      skipUnauthenticatedHandler: true,
    });
  } catch (e) {
    if (
      isGraphQLApiError(e) &&
      (e.httpStatus === 401 || ['UNAUTHENTICATED', 'UNAUTHORIZED'].includes(e.errorCode ?? '')) &&
      useAuthStore.getState().user === owner
    ) {
      try {
        await useAuthStore.getState().clearSessionLocal();
      } finally {
        router.replace('/login');
      }
    }
    throw e;
  }
}
export const CONVERSATION_MESSAGES_QUERY = `query ConversationMessages($conversationId: ID!, $limit: Int) { conversationMessages(conversationId: $conversationId, limit: $limit) { id conversationId senderUserId senderType body isRead createdAt visitCard { id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt } } }`;
export const inboxApi = {
  async messages(conversationId: string, limit = 50): Promise<HistoryMessage[]> {
    if (!isMessListingId(conversationId) || !Number.isInteger(limit) || limit < 1 || limit > 100)
      throw new Error('Invalid conversation or history limit.');
    const d = await request<{ conversationMessages: unknown }>(CONVERSATION_MESSAGES_QUERY, {
      conversationId,
      limit,
    });
    if (!Array.isArray(d?.conversationMessages)) throw new Error('Invalid message collection.');
    const rows = d.conversationMessages.map((v: HistoryMessage) => {
      if (
        !v ||
        !isMessListingId(v.id) ||
        v.conversationId !== conversationId ||
        !['USER', 'SYSTEM'].includes(v.senderType) ||
        typeof v.body !== 'string' ||
        typeof v.isRead !== 'boolean' ||
        typeof v.createdAt !== 'string' ||
        !Number.isFinite(Date.parse(v.createdAt)) ||
        (v.senderType === 'USER' ? !isMessListingId(v.senderUserId) : v.senderUserId !== null)
      )
        throw new Error('Invalid message response.');
      let visitCard = null;
      if (v.visitCard != null) {
        try {
          visitCard = readVisit(v.visitCard);
        } catch {
          /* Malformed optional cards remain informational system text. */
        }
      }
      return { ...v, visitCard };
    });
    if (new Set(rows.map((v) => v.id)).size !== rows.length)
      throw new Error('Duplicate message IDs.');
    return rows.sort(
      (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id)
    );
  },
  async list(): Promise<Conversation[]> {
    const d = await request<{ inboxConversations: unknown }>(INBOX_CONVERSATIONS_QUERY, {
      tab: 'ALL',
    });
    if (!Array.isArray(d?.inboxConversations)) throw new Error('Invalid Inbox collection.');
    const rows = d.inboxConversations.map(read);
    if (new Set(rows.map((c) => c.id)).size !== rows.length)
      throw new Error('Duplicate conversation IDs.');
    return rows.sort(
      (a, b) =>
        Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt) || a.id.localeCompare(b.id)
    );
  },
  async start(listingId: string): Promise<Conversation> {
    if (!isMessListingId(listingId)) throw new Error('Invalid listing ID.');
    const d = await request<{ startConversation: unknown }>(START_CONVERSATION_MUTATION, {
      listingId,
    });
    const c = read(d?.startConversation);
    if (c.listingId !== listingId) throw new Error('Unexpected conversation listing.');
    return c;
  },
};
