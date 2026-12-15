import { useVisitsRevision } from './visitsResource';
import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { useAuthStore } from '@/src/store/authStore';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { generateMessIdempotencyKey } from '../mess/messPublication';
import { roomOwnerId, type ApiRoom } from './roomApi';
import type { BookVisitVariables, VisitBookingPayload } from './visitTypes';
import { visitApi } from './visitApi';
import { validateBooking } from './visitValidation';
type Attempt = {
  input: BookVisitVariables;
  pending?: Promise<VisitBookingPayload>;
  result?: VisitBookingPayload;
};
const sessions = new WeakMap<object, Map<string, Attempt>>();
export function useVisitBooking(listing: ApiRoom | undefined, routeId: string) {
  const session = useAuthStore((s) => s.user);
  const [visible, setVisible] = useState(false),
    [date, setDate] = useState<string | null>(null),
    [slot, setSlot] = useState<string | null>(null),
    [submitting, setSubmitting] = useState(false),
    [error, setError] = useState<string | null>(null),
    [confirmation, setConfirmation] = useState<VisitBookingPayload | null>(null);
  const confirmationOwner = useRef<object | null>(null);
  const life = useRef(0),
    busy = useRef(false),
    current = useRef({ session, routeId });
  current.current = { session, routeId };
  useEffect(() => {
    life.current++;
    busy.current = false;
    setVisible(false);
    setSubmitting(false);
    setConfirmation(null);
    setDate(null);
    setSlot(null);
    setError(null);
    return () => {
      life.current++;
    };
  }, [session, routeId]);
  const open = () => {
    if (!useAuthStore.getState().isAuthenticated) {
      router.push('/login');
      return;
    }
    if (!listing || !session || !roomOwnerId(listing) || roomOwnerId(listing) === session.id) return;
    setError(null);
    setVisible(true);
  };
  const submit = async () => {
    if (busy.current || !listing || !session || !visible) return;
    if (!useAuthStore.getState().isAuthenticated || useAuthStore.getState().user !== session) {
      router.push('/login');
      return;
    }
    const listingOwnerId = roomOwnerId(listing);
    if (!listingOwnerId) {
      setError('Listing ownership could not be verified. Please reload the listing.');
      return;
    }
    if (listingOwnerId === session.id) {
      setError('You cannot book your own listing.');
      return;
    }
    if (listing.status !== 'AVAILABLE' || listing.availableOccupancy <= 0) {
      setError('This room is not available for visits.');
      return;
    }
    const input = {
      listingId: listing.id,
      visitDate: date ?? '',
      visitTimeSlot: slot ?? '',
      idempotencyKey: generateMessIdempotencyKey(),
    };
    try {
      validateBooking(input);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Choose a date and slot.');
      return;
    }
    let attempts = sessions.get(session);
    if (!attempts) {
      attempts = new Map();
      sessions.set(session, attempts);
    }
    const signature = JSON.stringify([listing.id, date, slot]);
    let attempt = attempts.get(signature);
    if (!attempt) {
      attempt = { input };
      attempts.set(signature, attempt);
    }
    const generation = life.current;
    const active = () =>
      generation === life.current &&
      current.current.session === session &&
      current.current.routeId === routeId &&
      useAuthStore.getState().user === session &&
      useAuthStore.getState().isAuthenticated;
    busy.current = true;
    setSubmitting(true);
    setError(null);
    try {
      if (!attempt.result) {
        if (!attempt.pending) {
          const target = attempt;
          target.pending = visitApi
            .book(target.input)
            .then((result) => {
              target.result = result;
              return result;
            })
            .finally(() => {
              target.pending = undefined;
            });
        }
        await attempt.pending;
      }
      if (!active()) return;
      useVisitsRevision.getState().invalidate();
      confirmationOwner.current = session;
      setConfirmation(attempt.result!);
      setVisible(false);
    } catch (e) {
      if (!active()) return;
      setError(
        isGraphQLApiError(e) && e.errorCode === 'DUPLICATE_REQUEST'
          ? 'An active booking may already exist for this slot. Do not create another booking to retry.'
          : isGraphQLApiError(e) && (e.isNetworkError || e.errorCode === 'INTERNAL_ERROR')
            ? 'Booking could not be confirmed. Retry with the same date and slot to reuse its booking key.'
            : e instanceof Error
              ? e.message
              : 'Unable to book. Please retry.'
      );
    } finally {
      if (active()) {
        busy.current = false;
        setSubmitting(false);
      }
    }
  };
  return {
    visible,
    date,
    slot,
    submitting,
    error,
    confirmation:
      confirmationOwner.current === session && confirmation?.visit.listingId === routeId
        ? confirmation
        : null,
    open,
    submit,
    selectDate: (value: string) => {
      if (!busy.current) {
        setDate(value);
        setError(null);
      }
    },
    selectSlot: (value: string) => {
      if (!busy.current) {
        setSlot(value);
        setError(null);
      }
    },
    close: () => {
      if (!busy.current) setVisible(false);
    },
    closeConfirmation: () => {
      // A consumed success ends this logical attempt. Uncertain/stale attempts stay cached.
      if (session && confirmationOwner.current === session && confirmation) {
        const signature = JSON.stringify([
          confirmation.visit.listingId,
          confirmation.visit.visitDate,
          confirmation.visit.visitTimeSlot,
        ]);
        const attempts = sessions.get(session);
        if (attempts?.get(signature)?.result === confirmation) attempts.delete(signature);
      }
      setConfirmation(null);
    },
  };
}
