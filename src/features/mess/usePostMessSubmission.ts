import { useEffect, useRef } from 'react';
import { useAuthStore } from '@/src/store/authStore';
import { useFilterStore } from '@/src/store/filterStore';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import type { PostMessSubmitPayload } from './PostMessScreen';
import type { MessPublishedSummary } from './MessPublishedConfirmation';
import type { CreateMessInput } from './types';
import { messApi } from './messApi';
import { validatePostMessForm } from './postMessValidation';
import { generateMessIdempotencyKey } from './messPublication';

export function usePostMessSubmission() {
  const lifecycle = useRef({ mounted: true, generation: 0 });
  const busy = useRef(false);
  const published = useRef(false);
  const attempt = useRef<{ owner: object; signature: string; input: CreateMessInput } | null>(null);
  useEffect(() => {
    lifecycle.current.mounted = true;
    lifecycle.current.generation++;
    return () => {
      lifecycle.current.mounted = false;
      lifecycle.current.generation++;
    };
  }, []);

  return async (payload: PostMessSubmitPayload): Promise<MessPublishedSummary | void> => {
    if (busy.current || published.current) return;
    const session = useAuthStore.getState();
    const owner = session.user;
    if (!session.isAuthenticated || !owner) throw new Error('Please log in before posting a mess.');
    const validation = validatePostMessForm({ form: payload.form, photos: payload.photos });
    if (!validation.valid) throw new Error(validation.firstError);
    const signature = JSON.stringify(validation.input);
    if (attempt.current?.signature !== signature || attempt.current.owner !== owner) {
      attempt.current = {
        owner,
        signature,
        input: { ...validation.input, idempotencyKey: generateMessIdempotencyKey() },
      };
    }
    const input = attempt.current.input;
    const generation = lifecycle.current.generation;
    const isCurrent = () =>
      lifecycle.current.mounted &&
      lifecycle.current.generation === generation &&
      useAuthStore.getState().isAuthenticated &&
      useAuthStore.getState().user === owner;
    busy.current = true;
    try {
      const listing = await messApi.create(input);
      if (!isCurrent()) return;
      published.current = true;
      useFilterStore.getState().refreshMessDiscovery('Mess listing published');
      return {
        id: listing.id,
        name: listing.name,
        city: listing.city,
        locality: listing.locality,
        postedByRole: listing.postedByRole,
        dietType: listing.dietType,
        dailyRate: listing.dailyRate,
        monthlyTiffinRate: listing.monthlyTiffinRate,
      };
    } catch (error) {
      if (!isCurrent()) return;
      if (isGraphQLApiError(error)) {
        switch (error.errorCode) {
          case 'DUPLICATE_REQUEST':
            // API 3 supplies no lookup by idempotency key. Do not guess a listing or silently re-post.
            throw new Error(
              'This publication may already exist. Check Mess Discovery before starting another post. Your draft and submission key were kept.'
            );
          case 'INTERNAL_ERROR':
            throw new Error('Unable to publish right now. Retry will use the same submission key.');
          case 'VALIDATION_ERROR':
          case 'FORBIDDEN':
            throw new Error(error.message);
        }
        if (error.isNetworkError || (error.httpStatus ?? 0) >= 500) {
          throw new Error(
            'Publication could not be confirmed. Retry with this unchanged form to reuse the same submission key.'
          );
        }
      }
      throw error;
    } finally {
      busy.current = false;
    }
  };
}
