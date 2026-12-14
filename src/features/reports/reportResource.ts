import { useEffect } from 'react';
import { router } from 'expo-router';
import { create } from 'zustand';
import { isMessListingId } from '@/src/features/mess/types';
import { reviewController } from '@/src/features/reviews/reviewResource';
import { invalidateRoomResources } from '@/src/features/rooms/useRoomResource';
import { clearGraphqlCache, isGraphQLApiError } from '@/src/lib/graphqlClient';
import { registerSensitiveDraftClear } from '@/src/lib/mediaPickers';
import { useAuthStore } from '@/src/store/authStore';
import { useFilterStore } from '@/src/store/filterStore';
import { reportApi } from './reportApi';
import type {
  ReportReason,
  ReportRecord,
  ReportReviewContext,
  ReportTargetType,
} from './types';

type Owner = NonNullable<ReturnType<typeof useAuthStore.getState>['user']>;

export type ReportSubmitOutcome =
  | { ok: true; outcome: 'submitted'; report: ReportRecord; message: string }
  | {
      ok: false;
      outcome: 'duplicate' | 'validation_error' | 'not_found' | 'auth_error' | 'error';
      message: string;
      stale?: boolean;
    };

export const useReportResource = create<{
  owner: Owner | null;
  submittingByTarget: Record<string, boolean>;
  submissionErrorByTarget: Record<string, string | null>;
}>(() => ({
  owner: null,
  submittingByTarget: {},
  submissionErrorByTarget: {},
}));

let sessionEpoch = 0;
const submitInFlight = new Map<string, number>();

function keyFor(targetType: ReportTargetType, targetId: string): string {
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
    useReportResource.getState().owner === owner
  );
}

function reset(owner: Owner | null = null): void {
  sessionEpoch++;
  submitInFlight.clear();
  useReportResource.setState({
    owner,
    submittingByTarget: {},
    submissionErrorByTarget: {},
  });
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

function refreshAffectedTarget(
  targetType: ReportTargetType,
  reviewContext?: ReportReviewContext | null
): void {
  clearGraphqlCache();
  if (targetType === 'ROOM_LISTING') {
    invalidateRoomResources();
    useFilterStore.getState().bumpListingsRevision();
    return;
  }
  if (targetType === 'MESS_LISTING') {
    useFilterStore.getState().refreshMessDiscovery('Mess listing unavailable.');
    return;
  }
  if (targetType === 'REVIEW' && reviewContext) {
    reviewController.invalidateTarget(reviewContext.targetType, reviewContext.targetId);
    void reviewController.fetchReviews(
      reviewContext.targetType,
      reviewContext.targetId,
      true
    );
  }
}

export const reportController = {
  resetSession(): void {
    reset(null);
  },

  clearError(targetType: ReportTargetType, targetId: string): void {
    const key = keyFor(targetType, targetId);
    useReportResource.setState((state) => ({
      submissionErrorByTarget: {
        ...state.submissionErrorByTarget,
        [key]: null,
      },
    }));
  },

  async submitReport(params: {
    targetType: ReportTargetType;
    targetId: string;
    reason: ReportReason;
    details?: string | null;
    reviewContext?: ReportReviewContext | null;
  }): Promise<ReportSubmitOutcome> {
    const owner = eligible();
    if (!owner) {
      return {
        ok: false,
        outcome: 'auth_error',
        message: 'Please log in to submit a report.',
      };
    }
    if (useReportResource.getState().owner !== owner) {
      reset(owner);
    }
    if (!isMessListingId(params.targetId)) {
      const key = keyFor(params.targetType, params.targetId);
      const message = 'Invalid target identifier.';
      useReportResource.setState((state) => ({
        submissionErrorByTarget: { ...state.submissionErrorByTarget, [key]: message },
      }));
      return { ok: false, outcome: 'validation_error', message };
    }

    const key = keyFor(params.targetType, params.targetId);
    const currentState = useReportResource.getState();
    if (submitInFlight.has(key) || currentState.submittingByTarget[key]) {
      return {
        ok: false,
        outcome: 'error',
        message: 'Submitting your report…',
      };
    }

    const epoch = sessionEpoch;
    submitInFlight.set(key, epoch);
    useReportResource.setState((state) => ({
      submittingByTarget: { ...state.submittingByTarget, [key]: true },
      submissionErrorByTarget: { ...state.submissionErrorByTarget, [key]: null },
    }));

    try {
      const report = await reportApi.submit({
        targetType: params.targetType,
        targetId: params.targetId,
        reason: params.reason,
        details: params.details,
      });

      if (!current(owner, epoch)) {
        return {
          ok: false,
          outcome: 'auth_error',
          stale: true,
          message: 'Session changed.',
        };
      }

      useReportResource.setState((state) => ({
        submittingByTarget: { ...state.submittingByTarget, [key]: false },
        submissionErrorByTarget: { ...state.submissionErrorByTarget, [key]: null },
      }));

      return {
        ok: true,
        outcome: 'submitted',
        report,
        message: 'Report submitted. Our team will review it shortly.',
      };
    } catch (error) {
      const authFailed = handleAuthFailure(error, owner, epoch);
      if (!current(owner, epoch) || authFailed) {
        return {
          ok: false,
          outcome: 'auth_error',
          stale: !current(owner, epoch) || authFailed,
          message: 'Your session has expired. Please log in again.',
        };
      }

      const apiErr = isGraphQLApiError(error) ? error : null;
      const isDuplicate =
        apiErr?.errorCode === 'DUPLICATE_REQUEST' ||
        (typeof apiErr?.message === 'string' &&
          /already.*open report|duplicate/i.test(apiErr.message));
      const isNotFound = apiErr?.errorCode === 'NOT_FOUND';
      const isValidation = apiErr?.errorCode === 'VALIDATION_ERROR';
      const isUncertainNetwork =
        Boolean(apiErr?.isNetworkError) ||
        ['NETWORK_ERROR', 'TIMEOUT', 'INTERNAL_ERROR'].includes(apiErr?.errorCode ?? '');

      if (isDuplicate) {
        useReportResource.setState((state) => ({
          submittingByTarget: { ...state.submittingByTarget, [key]: false },
          submissionErrorByTarget: { ...state.submissionErrorByTarget, [key]: null },
        }));
        return {
          ok: false,
          outcome: 'duplicate',
          message:
            apiErr?.message ||
            'You already have an open report for this item.',
        };
      }

      if (isNotFound) {
        useReportResource.setState((state) => ({
          submittingByTarget: { ...state.submittingByTarget, [key]: false },
          submissionErrorByTarget: { ...state.submissionErrorByTarget, [key]: null },
        }));
        refreshAffectedTarget(params.targetType, params.reviewContext);
        return {
          ok: false,
          outcome: 'not_found',
          message:
            apiErr?.message ||
            'This item is no longer available. Refreshing the latest details.',
        };
      }

      const message = isUncertainNetwork
        ? 'Could not confirm whether your report was submitted. Your draft is preserved; please verify before retrying.'
        : error instanceof Error
          ? error.message
          : 'Could not submit report. Please try again.';

      useReportResource.setState((state) => ({
        submittingByTarget: { ...state.submittingByTarget, [key]: false },
        submissionErrorByTarget: { ...state.submissionErrorByTarget, [key]: message },
      }));

      return {
        ok: false,
        outcome: isValidation ? 'validation_error' : 'error',
        message,
      };
    } finally {
      if (submitInFlight.get(key) === epoch) {
        submitInFlight.delete(key);
      }
    }
  },
};

registerSensitiveDraftClear(() => reset(null));

export function useReportSubmission(
  targetType: ReportTargetType | null,
  targetId: string | null
) {
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isGuest = useAuthStore((s) => s.isGuest);
  const currentUser = useAuthStore((s) => s.user);
  const owner = useReportResource((s) => s.owner);

  const key = targetType && targetId ? keyFor(targetType, targetId) : null;
  const submitting = useReportResource((s) =>
    key ? Boolean(s.submittingByTarget[key]) : false
  );
  const submissionError = useReportResource((s) =>
    key ? (s.submissionErrorByTarget[key] ?? null) : null
  );

  useEffect(() => {
    const activeOwner = isHydrated && isAuthenticated && !isGuest ? currentUser : null;
    if (owner !== activeOwner) {
      reset(activeOwner);
    }
  }, [isHydrated, isAuthenticated, isGuest, currentUser, owner]);

  const canReport = Boolean(isHydrated && isAuthenticated && !isGuest && currentUser);

  return {
    eligible: canReport,
    ineligibleReason: canReport ? null : 'Log in to report content.',
    submitting,
    submissionError,
    clearError: () => {
      if (targetType && targetId) {
        reportController.clearError(targetType, targetId);
      }
    },
    submit: reportController.submitReport,
  };
}
