import { useEffect } from 'react';
import { router } from 'expo-router';
import { create } from 'zustand';
import { isMessListingId } from '@/src/features/mess/types';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { registerSensitiveDraftClear } from '@/src/lib/mediaPickers';
import { useAuthStore } from '@/src/store/authStore';
import { reviewApi, type ReviewSummaryResult } from './reviewApi';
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
  revision: number;
}>(() => ({
  owner: null,
  entries: {},
  revision: 0,
}));

let sessionEpoch = 0;
const requestSeq = new Map<string, number>();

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
  useReviewResource.setState({
    owner,
    entries: {},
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
