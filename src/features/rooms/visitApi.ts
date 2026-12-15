import { useInboxResource } from '../inbox/inboxResource';
import { graphqlRequest, GraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { isMessListingId } from '../mess/types';
import { validateBooking } from './visitValidation';
import type { BookVisitVariables, VisitBookingPayload, VisitRequest } from './visitTypes';
export const BOOK_VISIT_MUTATION = `mutation BookVisit($listingId: ID!, $visitDate: String!, $visitTimeSlot: String!, $idempotencyKey: String!) {
 bookVisit(listingId: $listingId, visitDate: $visitDate, visitTimeSlot: $visitTimeSlot, idempotencyKey: $idempotencyKey) {
 conversationId nextStepsMessage visit { id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt outcome }
 } }`;
export const VISIT_FIELDS =
  'id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt outcome';
export const MY_SCHEDULED_VISITS_QUERY = `query MyScheduledVisits { myScheduledVisits { ${VISIT_FIELDS} } }`;
export const RESPOND_TO_VISIT_MUTATION = `mutation RespondToVisit($visitId: ID!, $action: VisitAction!) { respondToVisit(visitId: $visitId, action: $action) { ${VISIT_FIELDS} } }`;
export const CANCEL_VISIT_MUTATION = `mutation CancelVisit($visitId: ID!) { cancelVisit(visitId: $visitId) { ${VISIT_FIELDS} } }`;
export const CONFIRM_VISIT_OUTCOME_MUTATION = `mutation ConfirmVisitOutcome($visitId: ID!, $joined: Boolean!, $markListingCompleted: Boolean = false) { confirmVisitOutcome(visitId: $visitId, joined: $joined, markListingCompleted: $markListingCompleted) { ${VISIT_FIELDS} } }`;
export function readVisit(value: unknown): VisitRequest {
  const v = value as VisitRequest;
  if (
    !v ||
    !['id', 'listingId', 'visitorUserId', 'listerUserId'].every((k) =>
      isMessListingId(v[k as keyof VisitRequest] as string)
    ) ||
    ![
      'propertyTitle',
      'locality',
      'visitorName',
      'visitTimeSlot',
      'visitDate',
      'createdAt',
      'updatedAt',
    ].every((k) => typeof v[k as keyof VisitRequest] === 'string') ||
    !/^\d{4}-\d{2}-\d{2}$/.test(v.visitDate) ||
    !Number.isFinite(Date.parse(v.visitDate + 'T00:00:00Z')) ||
    new Date(v.visitDate + 'T00:00:00Z').toISOString().slice(0, 10) !== v.visitDate ||
    !v.visitTimeSlot.trim() ||
    v.visitTimeSlot.length > 30 ||
    ![
      'PENDING',
      'CONFIRMED',
      'ACCEPTED',
      'RESCHEDULE_REQUESTED',
      'CANCELLED',
      'COMPLETED',
    ].includes(v.status) ||
    !['PENDING', 'JOINED', 'NOT_JOINED'].includes(v.outcome) ||
    !Number.isFinite(Date.parse(v.createdAt)) ||
    !Number.isFinite(Date.parse(v.updatedAt))
  )
    throw new GraphQLApiError('Invalid visit response.', { errorCode: 'INTERNAL_ERROR' });
  return v;
}
async function visitRequest<T>(query: string, variables: object): Promise<T> {
  const owner = useAuthStore.getState().user;
  if (!owner || !useAuthStore.getState().isAuthenticated)
    throw new GraphQLApiError('Please log in.', { errorCode: 'UNAUTHENTICATED' });
  return graphqlRequest<T, object>(query, variables, { requiresAuth: true });
}
function ownVisit(value: unknown, id?: string): VisitRequest {
  const visit = readVisit(value),
    user = useAuthStore.getState().user;
  if (
    (id && visit.id !== id) ||
    !user ||
    ![visit.visitorUserId, visit.listerUserId].includes(user.id)
  )
    throw new GraphQLApiError('Invalid or unrelated visit response.', {
      errorCode: 'INTERNAL_ERROR',
    });
  return visit;
}
export const visitApi = {
  async myScheduled(): Promise<VisitRequest[]> {
    const data = await visitRequest<{ myScheduledVisits: unknown }>(MY_SCHEDULED_VISITS_QUERY, {});
    if (!Array.isArray(data?.myScheduledVisits))
      throw new GraphQLApiError('Invalid visits response.', { errorCode: 'INTERNAL_ERROR' });
    const rows = data.myScheduledVisits.map((v) => ownVisit(v));
    if (new Set(rows.map((v) => v.id)).size !== rows.length)
      throw new Error('Duplicate visit IDs.');
    return rows.sort(
      (a, b) =>
        b.visitDate.localeCompare(a.visitDate) ||
        Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
        a.id.localeCompare(b.id)
    );
  },
  async respond(visitId: string, action: 'ACCEPT' | 'RESCHEDULE'): Promise<VisitRequest> {
    if (!isMessListingId(visitId) || !['ACCEPT', 'RESCHEDULE'].includes(action))
      throw new Error('Invalid visit action.');
    const data = await visitRequest<{ respondToVisit: unknown }>(RESPOND_TO_VISIT_MUTATION, {
      visitId,
      action,
    });
    const updated = ownVisit(data?.respondToVisit, visitId);
    useInboxResource.getState().invalidate();
    return updated;
  },
  async cancel(visitId: string): Promise<VisitRequest> {
    if (!isMessListingId(visitId)) throw new Error('Invalid visit ID.');
    const data = await visitRequest<{ cancelVisit: unknown }>(CANCEL_VISIT_MUTATION, { visitId });
    const updated = ownVisit(data?.cancelVisit, visitId);
    useInboxResource.getState().invalidate();
    return updated;
  },
  async confirmVisitOutcome(
    visitId: string,
    joined: boolean,
    markListingCompleted = false
  ): Promise<VisitRequest> {
    if (!isMessListingId(visitId) || typeof joined !== 'boolean' || typeof markListingCompleted !== 'boolean')
      throw new Error('Invalid visit outcome request.');
    const data = await visitRequest<{ confirmVisitOutcome: unknown }>(
      CONFIRM_VISIT_OUTCOME_MUTATION,
      { visitId, joined, markListingCompleted }
    );
    const updated = ownVisit(data?.confirmVisitOutcome, visitId);
    useInboxResource.getState().invalidate();
    return updated;
  },
  async book(input: BookVisitVariables): Promise<VisitBookingPayload> {
    validateBooking(input);
    const owner = useAuthStore.getState().user;
    const data = await visitRequest<{ bookVisit: VisitBookingPayload }>(
      BOOK_VISIT_MUTATION,
      input
    );
    const result = data?.bookVisit,
      visit = result?.visit;
    if (
      !result ||
      !visit ||
      !isMessListingId(result.conversationId) ||
      typeof result.nextStepsMessage !== 'string' ||
      !result.nextStepsMessage.trim() ||
      !isMessListingId(visit.id) ||
      visit.listingId !== input.listingId ||
      visit.visitDate !== input.visitDate ||
      visit.visitTimeSlot !== input.visitTimeSlot ||
      visit.visitorUserId !== owner?.id ||
      !isMessListingId(visit.listerUserId) ||
      ![
        'PENDING',
        'CONFIRMED',
        'ACCEPTED',
        'RESCHEDULE_REQUESTED',
        'CANCELLED',
        'COMPLETED',
      ].includes(visit.status) ||
      !['PENDING', 'JOINED', 'NOT_JOINED'].includes(visit.outcome) ||
      !['propertyTitle', 'locality', 'visitorName'].every(
        (key) => typeof visit[key as keyof typeof visit] === 'string'
      ) ||
      !Number.isFinite(Date.parse(visit.createdAt)) ||
      !Number.isFinite(Date.parse(visit.updatedAt))
    )
      throw new GraphQLApiError(
        'Booking could not be confirmed. Retry with the same selection.',
        { errorCode: 'INTERNAL_ERROR' }
      );
    return result;
  },
};
