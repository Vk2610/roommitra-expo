import { useEffect } from 'react';
import { router } from 'expo-router';
import { create } from 'zustand';
import { isMessListingId } from '@/src/features/mess/types';
import { clearGraphqlCache, isGraphQLApiError } from '@/src/lib/graphqlClient';
import { registerSensitiveDraftClear } from '@/src/lib/mediaPickers';
import { invalidateRoomResources } from '@/src/features/rooms/useRoomResource';
import { useAuthStore } from '@/src/store/authStore';
import { useFilterStore } from '@/src/store/filterStore';
import {
  reviewApi,
  type ReviewRecord,
  type ReviewSummaryResult,
  type SubmitReviewInput,
} from './reviewApi';
import type { ReviewListItem, ReviewTargetType } from './types';

type Owner = NonNullable<ReturnType<typeof useAuthStore.getState>['user']>;

export interface ReviewEntryState {
  data: ReviewSummaryResult | null;
  loaded: boolean;
  loading: boolean;
  error: string | null;
}

const emptyEntry = (): ReviewEntryState => ({
  data: null,
  loaded: false,
  loading: false,
  error: null,
});

export const useReviewResource = create<{
  owner: Owner | null;
  entries: Record<string, ReviewEntryState>;
  submittingByTarget: Record<string, boolean>;
  confirmedSubmittedByTarget: Record<string, boolean>;
  uncertainSubmissionByTarget: Record<string, boolean>;
  submissionErrorByTarget: Record<string, string | null>;
  revision: number;
}>(() => ({
  owner: null,
  entries: {},
  submittingByTarget: {},
  confirmedSubmittedByTarget: {},
  uncertainSubmissionByTarget: {},
  submissionErrorByTarget: {},
  revision: 0,
}));

let sessionEpoch = 0;
const requestSeq = new Map<string, number>();
const submitInFlight = new Map<string, number>();

function keyFor(targetType: ReviewTargetType, targetId: string): string {
  return `${targetType}:${targetId}`;
}

function eligible(): Owner | null {
  const s = useAuthStore.getState();
  return s.isHydrated && s.isAuthenticated && !s.isGuest ? s.user : null;
}

function current(owner: Owner, epoch: number): boolean {
  return (
    sessionEpoch === epoch &&
    eligible() === owner &&
    useReviewResource.getState().owner === owner
  );
}

function reset(owner: Owner | null = null): void {
  sessionEpoch++;
  requestSeq.clear();
  submitInFlight.clear();
  useReviewResource.setState({
    owner,
    entries: {},
    submittingByTarget: {},
    confirmedSubmittedByTarget: {},
    uncertainSubmissionByTarget: {},
    submissionErrorByTarget: {},
    revision: 0,
  });
}

function setEntry(key: string, patch: Partial<ReviewEntryState>): void {
  useReviewResource.setState((state) => ({
    entries: {
      ...state.entries,
      [key]: {
        ...(state.entries[key] ?? emptyEntry()),
        ...patch,
      },
    },
  }));
}

function handleAuthFailure(error: unknown, owner: Owner, epoch: number): boolean {
  if (
    !isGraphQLApiError(error) ||
    !(
      error.errorCode === 'UNAUTHENTICATED' ||
      error.errorCode === 'UNAUTHORIZED' ||
      error.httpStatus === 401
    )
  ) {
    return false;
  }
  if (current(owner, epoch)) {
    void useAuthStore
      .getState()
      .clearSessionLocal()
      .finally(() => {
        if (!useAuthStore.getState().isAuthenticated) {
          router.replace('/login');
        }
      });
  }
  return true;
}

export const reviewController = {
  async fetchReviews(
    targetType: ReviewTargetType,
    targetId: string,
    force = false
  ): Promise<void> {
    const owner = eligible();
    if (!owner || !isMessListingId(targetId)) return;

    if (useReviewResource.getState().owner !== owner) {
      reset(owner);
    }

    const key = keyFor(targetType, targetId);
    const existing = useReviewResource.getState().entries[key];
    if (!force && existing?.loading) return;

    const epoch = sessionEpoch;
    const seq = (requestSeq.get(key) ?? 0) + 1;
    requestSeq.set(key, seq);
    setEntry(key, { loading: true, error: null });

    try {
      const result =
        targetType === 'ROOM'
          ? await reviewApi.roomReviews(targetId)
          : await reviewApi.messReviews(targetId);

      if (!current(owner, epoch) || requestSeq.get(key) !== seq) return;
      setEntry(key, {
        data: result,
        loaded: true,
        loading: false,
        error: null,
      });
    } catch (error) {
      if (
        !current(owner, epoch) ||
        requestSeq.get(key) !== seq ||
        handleAuthFailure(error, owner, epoch)
      ) {
        return;
      }
      setEntry(key, {
        loading: false,
        error:
          error instanceof Error
            ? error.message
            : 'Unable to load reviews. Please retry.',
      });
    }
  },

  invalidateTarget(targetType: ReviewTargetType, targetId: string): void {
    const key = keyFor(targetType, targetId);
    requestSeq.delete(key);
    useReviewResource.setState((state) => {
      const nextEntries = { ...state.entries };
      delete nextEntries[key];
      return {
        entries: nextEntries,
        revision: state.revision + 1,
      };
    });
  },

  invalidateAll(): void {
    requestSeq.clear();
    useReviewResource.setState((state) => ({
      entries: {},
      revision: state.revision + 1,
    }));
  },

  clearSubmissionError(targetType: ReviewTargetType, targetId: string): void {
    const key = keyFor(targetType, targetId);
    useReviewResource.setState((state) => ({
      submissionErrorByTarget: {
        ...state.submissionErrorByTarget,
        [key]: null,
      },
    }));
  },

  async submitReview(params: {
    targetType: ReviewTargetType;
    targetId: string;
    stars: number;
    feedbackTags?: string[];
    note?: string | null;
    isOwner?: boolean | null;
  }): Promise<
    | { ok: true; review: ReviewRecord }
    | { ok: false; duplicate?: boolean; error: string }
  > {
    const owner = eligible();
    if (!owner) {
      return { ok: false, error: 'Please log in to submit a review.' };
    }
    if (useReviewResource.getState().owner !== owner) {
      reset(owner);
    }
    if (!isMessListingId(params.targetId)) {
      return { ok: false, error: 'Invalid listing identifier.' };
    }
    if (params.isOwner === true) {
      return { ok: false, error: 'You cannot review your own listing.' };
    }
    if (params.isOwner === null || params.isOwner === undefined) {
      return {
        ok: false,
        error: 'Listing ownership could not be verified.',
      };
    }

    const key = keyFor(params.targetType, params.targetId);
    const currentState = useReviewResource.getState();
    if (submitInFlight.has(key) || currentState.submittingByTarget[key]) {
      return { ok: false, error: 'Submitting your review…' };
    }
    if (currentState.confirmedSubmittedByTarget[key]) {
      return {
        ok: false,
        duplicate: true,
        error: 'You have already submitted a review for this listing.',
      };
    }
    if (currentState.uncertainSubmissionByTarget[key]) {
      return {
        ok: false,
        error:
          'Your previous review submission may have succeeded. Review the refreshed list before trying again.',
      };
    }

    const epoch = sessionEpoch;
    submitInFlight.set(key, epoch);
    useReviewResource.setState((state) => ({
      submittingByTarget: { ...state.submittingByTarget, [key]: true },
      submissionErrorByTarget: { ...state.submissionErrorByTarget, [key]: null },
    }));

    const input: SubmitReviewInput = {
      targetType: params.targetType,
      targetId: params.targetId,
      stars: params.stars,
      feedbackTags: params.feedbackTags,
      note: params.note,
    };

    try {
      const review = await reviewApi.submit(input);
      if (!current(owner, epoch)) {
        return { ok: false, error: 'Session changed.' };
      }
      useReviewResource.setState((state) => ({
        submittingByTarget: { ...state.submittingByTarget, [key]: false },
        confirmedSubmittedByTarget: { ...state.confirmedSubmittedByTarget, [key]: true },
        uncertainSubmissionByTarget: { ...state.uncertainSubmissionByTarget, [key]: false },
        submissionErrorByTarget: { ...state.submissionErrorByTarget, [key]: null },
      }));
      this.invalidateTarget(params.targetType, params.targetId);
      clearGraphqlCache();
      if (params.targetType === 'ROOM') {
        invalidateRoomResources();
        useFilterStore.getState().bumpListingsRevision();
      } else {
        useFilterStore.getState().refreshMessDiscovery('Review submitted.');
      }
      return { ok: true, review };
    } catch (error) {
      if (!current(owner, epoch) || handleAuthFailure(error, owner, epoch)) {
        return { ok: false, error: 'Session expired. Please log in again.' };
      }

      const apiErr = isGraphQLApiError(error) ? error : null;
      const isDuplicate =
        apiErr?.errorCode === 'DUPLICATE_REQUEST' ||
        (typeof apiErr?.message === 'string' &&
          /already reviewed|duplicate/i.test(apiErr.message));
      const isUncertain =
        Boolean(apiErr?.isNetworkError) ||
        ['NETWORK_ERROR', 'TIMEOUT', 'INTERNAL_ERROR'].includes(apiErr?.errorCode ?? '');

      if (isDuplicate) {
        useReviewResource.setState((state) => ({
          submittingByTarget: { ...state.submittingByTarget, [key]: false },
          confirmedSubmittedByTarget: { ...state.confirmedSubmittedByTarget, [key]: true },
          uncertainSubmissionByTarget: { ...state.uncertainSubmissionByTarget, [key]: false },
          submissionErrorByTarget: {
            ...state.submissionErrorByTarget,
            [key]: null,
          },
        }));
        this.invalidateTarget(params.targetType, params.targetId);
        void this.fetchReviews(params.targetType, params.targetId, true);
        return {
          ok: false,
          duplicate: true,
          error: apiErr?.message || 'You have already submitted a review for this listing.',
        };
      }

      if (isUncertain) {
        await this.fetchReviews(params.targetType, params.targetId, true);
        if (!current(owner, epoch)) {
          return { ok: false, error: 'Session changed.' };
        }
        const uncertainMsg =
          'Your previous review submission may have succeeded, and current-user review identity cannot be confirmed automatically. Check the refreshed reviews before trying again.';
        useReviewResource.setState((state) => ({
          submittingByTarget: { ...state.submittingByTarget, [key]: false },
          uncertainSubmissionByTarget: { ...state.uncertainSubmissionByTarget, [key]: true },
          submissionErrorByTarget: { ...state.submissionErrorByTarget, [key]: uncertainMsg },
        }));
        return { ok: false, error: uncertainMsg };
      }

      const message =
        error instanceof Error
          ? error.message
          : 'Could not submit review. Please try again.';
      useReviewResource.setState((state) => ({
        submittingByTarget: { ...state.submittingByTarget, [key]: false },
        submissionErrorByTarget: { ...state.submissionErrorByTarget, [key]: message },
      }));
      return { ok: false, error: message };
    } finally {
      if (submitInFlight.get(key) === epoch) {
        submitInFlight.delete(key);
      }
    }
  },

  start(): () => void {
    const sync = () => {
      const owner = eligible();
      if (owner !== useReviewResource.getState().owner) {
        reset(owner);
      }
    };
    const unsubscribe = useAuthStore.subscribe(sync);
    sync();
    return () => {
      unsubscribe();
      reset();
    };
  },
};

registerSensitiveDraftClear(() => reset());

export function formatReviewDate(isoDate: string): string {
  const parsed = Date.parse(isoDate);
  if (!Number.isFinite(parsed)) return isoDate;
  return new Date(parsed).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function mapReviewListItems(result: ReviewSummaryResult | null): ReviewListItem[] {
  if (!result) return [];
  return result.reviews.map((review) => ({
    id: review.id,
    reviewerName: review.reviewerName,
    rating: review.stars,
    tags: review.feedbackTags,
    note: review.note,
    createdAt: review.createdAt,
    createdAtLabel: formatReviewDate(review.createdAt),
    verifiedStay: review.isVerifiedStay,
  }));
}

export function useReviews(
  targetType: ReviewTargetType,
  targetId: string | null | undefined,
  enabled = true
) {
  const owner = useAuthStore((s) => (s.isHydrated && s.isAuthenticated && !s.isGuest ? s.user : null));
  const resource = useReviewResource();
  const key = targetId ? keyFor(targetType, targetId) : '';
  const isOwnerMatch = owner !== null && resource.owner === owner;
  const entry = isOwnerMatch && key ? resource.entries[key] : undefined;

  useEffect(() => {
    if (!enabled || !owner || !targetId || !isMessListingId(targetId)) return;
    void reviewController.fetchReviews(targetType, targetId);
  }, [enabled, owner, targetType, targetId, resource.revision]);

  return {
    data: entry?.data ?? null,
    reviews: mapReviewListItems(entry?.data ?? null),
    loading: Boolean(entry?.loading),
    error: entry?.error ?? null,
    retry: () => {
      if (enabled && owner && targetId && isMessListingId(targetId)) {
        void reviewController.fetchReviews(targetType, targetId, true);
      }
    },
  };
}

export function useReviewSubmission(
  targetType: ReviewTargetType,
  targetId: string | null | undefined,
  options: { isOwner?: boolean | null } = {}
) {
  const owner = useAuthStore((s) => (s.isHydrated && s.isAuthenticated && !s.isGuest ? s.user : null));
  const resource = useReviewResource();
  const key = targetId ? keyFor(targetType, targetId) : '';
  const isOwnerMatch = owner !== null && resource.owner === owner;

  const submitting = isOwnerMatch && key ? Boolean(resource.submittingByTarget[key]) : false;
  const hasExistingReview =
    isOwnerMatch && key ? Boolean(resource.confirmedSubmittedByTarget[key]) : false;
  const uncertain =
    isOwnerMatch && key ? Boolean(resource.uncertainSubmissionByTarget[key]) : false;
  const submissionError =
    isOwnerMatch && key ? (resource.submissionErrorByTarget[key] ?? null) : null;

  const ownershipResolved = options.isOwner === true || options.isOwner === false;
  const eligible =
    Boolean(owner && targetId && isMessListingId(targetId)) &&
    ownershipResolved &&
    options.isOwner === false &&
    !hasExistingReview &&
    !uncertain;

  const ineligibleReason = !owner
    ? 'Log in to submit a review.'
    : !ownershipResolved
      ? 'Listing ownership could not be verified. Review submission is disabled.'
      : uncertain
        ? 'Your previous review submission may have succeeded. Check the refreshed reviews before trying again.'
        : null;

  return {
    submitting,
    hasExistingReview,
    uncertain,
    submissionError,
    eligible,
    ineligibleReason,
    isOwner: options.isOwner === true,
    clearError: () => {
      if (targetId) reviewController.clearSubmissionError(targetType, targetId);
    },
    submit: (payload: { stars: number; feedbackTags?: string[]; note?: string | null }) => {
      if (!targetId) {
        return Promise.resolve({ ok: false as const, error: 'Missing listing identifier.' });
      }
      return reviewController.submitReview({
        targetType,
        targetId,
        stars: payload.stars,
        feedbackTags: payload.feedbackTags,
        note: payload.note,
        isOwner: options.isOwner,
      });
    },
  };
}
