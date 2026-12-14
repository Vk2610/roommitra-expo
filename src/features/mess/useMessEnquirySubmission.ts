import { useEffect, useRef } from 'react';
import { useAuthStore } from '@/src/store/authStore';
import { useFilterStore } from '@/src/store/filterStore';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { messApi } from './messApi';
import { generateMessIdempotencyKey } from './messPublication';
import { MessEnquiryCancelledError, normalizeMessEnquiry } from './messEnquiry';
import type { MessEnquiry, MessEnquirySubmitPayload, MessEnquiryVariables } from './types';

type Attempt = {
  variables: MessEnquiryVariables;
  pending?: Promise<MessEnquiry>;
  receipt?: MessEnquiry;
};
// Survives closing/remounting a sheet; isolated by authenticated session object.
// Uncertain attempts retain their exact payload and key for the lifetime of that session.
const attemptsBySession = new WeakMap<object, Map<string, Attempt>>();

function signatureOf(payload: MessEnquirySubmitPayload) {
  const message = payload.message?.trim();
  return JSON.stringify({
    messId: payload.messId,
    enquiryType: payload.enquiryType,
    ...(message ? { message } : {}),
  });
}

// Called only when the still-current sheet consumes the success and clears its draft.
export function acknowledgeMessEnquiry(payload: MessEnquirySubmitPayload) {
  const owner = useAuthStore.getState().user;
  const attempts = owner && attemptsBySession.get(owner);
  const signature = signatureOf(payload);
  if (attempts?.get(signature)?.receipt) attempts.delete(signature);
}

export function useMessEnquirySubmission(id: string | null, visible: boolean) {
  const view = useRef({ id, visible });
  view.current = { id, visible };
  const lifecycle = useRef({ active: true, generation: 0 });
  const busy = useRef(false);
  useEffect(() => {
    lifecycle.current.active = true;
    lifecycle.current.generation++;
    return () => {
      lifecycle.current.active = false;
      lifecycle.current.generation++;
    };
  }, [id, visible]);

  return async (payload: MessEnquirySubmitPayload): Promise<void> => {
    if (busy.current || !visible || payload.messId !== id) throw new MessEnquiryCancelledError();
    const session = useAuthStore.getState();
    const owner = session.user;
    if (!owner || !session.isAuthenticated)
      throw new Error('Please log in before sending an enquiry.');
    const normalized = normalizeMessEnquiry({
      ...payload,
      idempotencyKey: generateMessIdempotencyKey(),
    });
    const signature = signatureOf(normalized);
    let attempts = attemptsBySession.get(owner);
    if (!attempts) {
      attempts = new Map();
      attemptsBySession.set(owner, attempts);
    }
    let attempt = attempts.get(signature);
    if (!attempt) {
      attempt = { variables: normalized };
      attempts.set(signature, attempt);
    }
    const generation = lifecycle.current.generation;
    const isCurrent = () =>
      view.current.id === id &&
      view.current.visible &&
      lifecycle.current.active &&
      lifecycle.current.generation === generation &&
      useAuthStore.getState().isAuthenticated &&
      useAuthStore.getState().user === owner &&
      useFilterStore.getState().selectedMessId === id;
    busy.current = true;
    try {
      if (!attempt.receipt) {
        if (!attempt.pending) {
          const currentAttempt = attempt;
          currentAttempt.pending = messApi
            .enquire(currentAttempt.variables)
            .then((receipt) => {
              currentAttempt.receipt = receipt;
              return receipt;
            })
            .finally(() => {
              currentAttempt.pending = undefined;
            });
        }
        await attempt.pending;
      }
      if (!isCurrent()) throw new MessEnquiryCancelledError();
    } catch (error) {
      if (!isCurrent()) throw new MessEnquiryCancelledError();
      if (isGraphQLApiError(error)) {
        if (error.errorCode === 'NOT_FOUND') {
          const store = useFilterStore.getState();
          store.openMessDetail(null);
          store.refreshMessDiscovery('Mess listing unavailable');
          throw new MessEnquiryCancelledError();
        }
        if (error.errorCode === 'DUPLICATE_REQUEST')
          throw new Error(
            'This enquiry may already have been sent. Its submission key was kept. Please do not start another enquiry to retry it.'
          );
        if (
          error.isNetworkError ||
          error.errorCode === 'INTERNAL_ERROR' ||
          (error.httpStatus ?? 0) >= 500
        )
          throw new Error(
            'Enquiry could not be confirmed. Retry with the same type and message to reuse the submission key.'
          );
      }
      throw error;
    } finally {
      busy.current = false;
    }
  };
}
