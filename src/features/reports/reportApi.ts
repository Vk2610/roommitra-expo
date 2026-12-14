import { isMessListingId } from '@/src/features/mess/types';
import { GraphQLApiError, graphqlRequest } from '@/src/lib/graphqlClient';
import {
  MAX_REPORT_DETAILS_LENGTH,
  type ReportReason,
  type ReportRecord,
  type ReportStatus,
  type ReportTargetType,
  type SubmitReportInput,
} from './types';

const VALID_TARGET_TYPES = new Set<ReportTargetType>([
  'ROOM_LISTING',
  'MESS_LISTING',
  'REVIEW',
]);

const VALID_REASONS = new Set<ReportReason>([
  'FAKE_LISTING',
  'INCORRECT_INFO',
  'NO_LONGER_AVAILABLE',
  'ABUSIVE_REVIEW',
  'MISLEADING',
]);

const VALID_STATUSES = new Set<ReportStatus>(['OPEN', 'REVIEWED', 'ACTIONED']);

export const REPORT_CONTENT_MUTATION = `
  mutation ReportContent(
    $targetType: ReportTargetType!
    $targetId: ID!
    $reason: ReportReason!
    $details: String
  ) {
    reportContent(
      targetType: $targetType
      targetId: $targetId
      reason: $reason
      details: $details
    ) {
      id
      targetType
      targetId
      reason
      status
      createdAt
    }
  }
`;

export interface NormalizedReportContentVariables {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details?: string;
}

export function validateReportContentInput(
  input: SubmitReportInput
): NormalizedReportContentVariables {
  if (!VALID_TARGET_TYPES.has(input.targetType)) {
    throw new GraphQLApiError('Invalid report target type.', {
      errorCode: 'VALIDATION_ERROR',
    });
  }
  if (!isMessListingId(input.targetId)) {
    throw new GraphQLApiError('Invalid target identifier.', {
      errorCode: 'VALIDATION_ERROR',
    });
  }
  if (!VALID_REASONS.has(input.reason)) {
    throw new GraphQLApiError('Please select a valid report reason.', {
      errorCode: 'VALIDATION_ERROR',
    });
  }

  let normalizedDetails: string | undefined;
  if (input.details !== undefined && input.details !== null) {
    if (typeof input.details !== 'string') {
      throw new GraphQLApiError('Report details must be text.', {
        errorCode: 'VALIDATION_ERROR',
      });
    }
    const trimmed = input.details.trim();
    if (trimmed.length > MAX_REPORT_DETAILS_LENGTH) {
      throw new GraphQLApiError(
        `Report details cannot exceed ${MAX_REPORT_DETAILS_LENGTH} characters.`,
        { errorCode: 'VALIDATION_ERROR' }
      );
    }
    if (trimmed.length > 0) {
      normalizedDetails = trimmed;
    }
  }

  return {
    targetType: input.targetType,
    targetId: input.targetId,
    reason: input.reason,
    ...(normalizedDetails !== undefined ? { details: normalizedDetails } : {}),
  };
}

function invalidReport(): never {
  throw new GraphQLApiError('Invalid report response. Please try again.');
}

export function readReportRecord(
  value: unknown,
  expectedTargetType: ReportTargetType,
  expectedTargetId: string,
  expectedReason: ReportReason
): ReportRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return invalidReport();
  }
  const r = value as Record<string, unknown>;
  if (
    !isMessListingId(r.id as string) ||
    r.targetType !== expectedTargetType ||
    r.targetId !== expectedTargetId ||
    r.reason !== expectedReason ||
    typeof r.status !== 'string' ||
    !VALID_STATUSES.has(r.status as ReportStatus) ||
    typeof r.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(r.createdAt))
  ) {
    return invalidReport();
  }

  return {
    id: r.id as string,
    targetType: r.targetType as ReportTargetType,
    targetId: r.targetId,
    reason: r.reason as ReportReason,
    status: r.status as ReportStatus,
    createdAt: r.createdAt,
  };
}

const requestOptions = { requiresAuth: true, skipUnauthenticatedHandler: true };

export const reportApi = {
  async submit(input: SubmitReportInput): Promise<ReportRecord> {
    const variables = validateReportContentInput(input);
    const data = await graphqlRequest<
      { reportContent: unknown },
      NormalizedReportContentVariables
    >(
      REPORT_CONTENT_MUTATION,
      variables,
      requestOptions
    );
    return readReportRecord(
      data?.reportContent,
      variables.targetType,
      variables.targetId,
      variables.reason
    );
  },
};
