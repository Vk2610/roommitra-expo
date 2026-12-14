import { isMessListingId } from '@/src/features/mess/types';
import { GraphQLApiError, graphqlRequest } from '@/src/lib/graphqlClient';
import {
  MAX_REVIEW_NOTE_LENGTH,
  MAX_REVIEW_TAGS,
  MAX_REVIEW_TAG_LENGTH,
  type RatingDistributionItem,
  type ReviewTargetType,
} from './types';

export interface ReviewRecord {
  id: string;
  targetType: ReviewTargetType;
  targetId: string;
  reviewerName: string;
  stars: number;
  feedbackTags: string[];
  note: string | null;
  isVerifiedStay: boolean;
  createdAt: string;
}

export interface ReviewSummaryResult {
  avgRating: number;
  totalCount: number;
  distribution: RatingDistributionItem[];
  reviews: ReviewRecord[];
}

export const ROOM_REVIEWS_QUERY = `
  query RoomReviews($listingId: ID!) {
    roomReviews(listingId: $listingId) {
      avgRating
      totalCount
      distribution {
        stars
        count
        percentage
      }
      reviews {
        id
        targetType
        targetId
        reviewerName
        stars
        feedbackTags
        note
        isVerifiedStay
        createdAt
      }
    }
  }
`;

export const MESS_REVIEWS_QUERY = `
  query MessReviews($messId: ID!) {
    messReviews(messId: $messId) {
      avgRating
      totalCount
      distribution {
        stars
        count
        percentage
      }
      reviews {
        id
        targetType
        targetId
        reviewerName
        stars
        feedbackTags
        note
        isVerifiedStay
        createdAt
      }
    }
  }
`;

export const SUBMIT_REVIEW_MUTATION = `
  mutation SubmitReview(
    $targetType: ReviewTargetType!
    $targetId: ID!
    $stars: Int!
    $feedbackTags: [String!]
    $note: String
  ) {
    submitReview(
      targetType: $targetType
      targetId: $targetId
      stars: $stars
      feedbackTags: $feedbackTags
      note: $note
    ) {
      id
      targetType
      targetId
      reviewerName
      stars
      feedbackTags
      note
      isVerifiedStay
      createdAt
    }
  }
`;

export interface SubmitReviewInput {
  targetType: ReviewTargetType;
  targetId: string;
  stars: number;
  feedbackTags?: string[];
  note?: string | null;
}

export interface NormalizedSubmitReviewVariables {
  targetType: ReviewTargetType;
  targetId: string;
  stars: number;
  feedbackTags?: string[];
  note?: string | null;
}

function invalidReviews(): never {
  throw new GraphQLApiError('Invalid reviews response. Please retry.');
}

function readDistribution(value: unknown): RatingDistributionItem[] {
  if (!Array.isArray(value) || value.length !== 5) return invalidReviews();
  const seenStars = new Set<number>();
  const mapped = value.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return invalidReviews();
    const d = item as Record<string, unknown>;
    if (
      typeof d.stars !== 'number' ||
      !Number.isInteger(d.stars) ||
      d.stars < 1 ||
      d.stars > 5 ||
      seenStars.has(d.stars) ||
      typeof d.count !== 'number' ||
      !Number.isInteger(d.count) ||
      d.count < 0 ||
      typeof d.percentage !== 'number' ||
      !Number.isFinite(d.percentage) ||
      d.percentage < 0 ||
      d.percentage > 100
    ) {
      return invalidReviews();
    }
    seenStars.add(d.stars);
    return {
      stars: d.stars as 1 | 2 | 3 | 4 | 5,
      count: d.count,
      percentage: d.percentage,
    };
  });
  if (seenStars.size !== 5) return invalidReviews();
  return mapped;
}

export function readReviewRecord(
  item: unknown,
  expectedTargetType: ReviewTargetType,
  expectedTargetId: string
): ReviewRecord {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return invalidReviews();
  const r = item as Record<string, unknown>;
  if (
    !isMessListingId(r.id as string) ||
    r.targetType !== expectedTargetType ||
    r.targetId !== expectedTargetId ||
    typeof r.reviewerName !== 'string' ||
    !r.reviewerName.trim() ||
    typeof r.stars !== 'number' ||
    !Number.isInteger(r.stars) ||
    r.stars < 1 ||
    r.stars > 5 ||
    !Array.isArray(r.feedbackTags) ||
    r.feedbackTags.length > MAX_REVIEW_TAGS ||
    (r.note !== null &&
      (typeof r.note !== 'string' || r.note.length > MAX_REVIEW_NOTE_LENGTH)) ||
    typeof r.isVerifiedStay !== 'boolean' ||
    (expectedTargetType === 'MESS' && r.isVerifiedStay !== false) ||
    typeof r.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(r.createdAt))
  ) {
    return invalidReviews();
  }
  const tagsSeen = new Set<string>();
  const feedbackTags: string[] = [];
  for (const rawTag of r.feedbackTags) {
    if (
      typeof rawTag !== 'string' ||
      !rawTag.trim() ||
      rawTag.length > MAX_REVIEW_TAG_LENGTH ||
      tagsSeen.has(rawTag)
    ) {
      return invalidReviews();
    }
    tagsSeen.add(rawTag);
    feedbackTags.push(rawTag);
  }
  return {
    id: r.id as string,
    targetType: expectedTargetType,
    targetId: expectedTargetId,
    reviewerName: r.reviewerName.trim(),
    stars: r.stars,
    feedbackTags,
    note: r.note,
    isVerifiedStay: r.isVerifiedStay,
    createdAt: r.createdAt,
  };
}

function readReviewItems(
  value: unknown,
  expectedTargetType: ReviewTargetType,
  expectedTargetId: string
): ReviewRecord[] {
  if (!Array.isArray(value)) return invalidReviews();
  const seenIds = new Set<string>();
  return value.map((item) => {
    const parsed = readReviewRecord(item, expectedTargetType, expectedTargetId);
    if (seenIds.has(parsed.id)) return invalidReviews();
    seenIds.add(parsed.id);
    return parsed;
  });
}

export function validateSubmitReviewInput(
  input: SubmitReviewInput
): NormalizedSubmitReviewVariables {
  if (input.targetType !== 'ROOM' && input.targetType !== 'MESS') {
    throw new GraphQLApiError('Invalid review target type.', {
      errorCode: 'VALIDATION_ERROR',
    });
  }
  if (!isMessListingId(input.targetId)) {
    throw new GraphQLApiError('Invalid listing identifier.', {
      errorCode: 'VALIDATION_ERROR',
    });
  }
  if (!Number.isInteger(input.stars) || input.stars < 1 || input.stars > 5) {
    throw new GraphQLApiError('Select a rating from 1 to 5 stars.', {
      errorCode: 'VALIDATION_ERROR',
    });
  }
  const seenTags = new Set<string>();
  const feedbackTags: string[] = [];
  if (input.feedbackTags !== undefined) {
    if (!Array.isArray(input.feedbackTags)) {
      throw new GraphQLApiError('Feedback tags must be a list.', {
        errorCode: 'VALIDATION_ERROR',
      });
    }
    for (const rawTag of input.feedbackTags) {
      if (typeof rawTag !== 'string' || !rawTag.trim()) {
        throw new GraphQLApiError('Feedback tags cannot be blank.', {
          errorCode: 'VALIDATION_ERROR',
        });
      }
      const trimmedTag = rawTag.trim();
      if (trimmedTag.length > MAX_REVIEW_TAG_LENGTH) {
        throw new GraphQLApiError(
          `Each feedback tag cannot exceed ${MAX_REVIEW_TAG_LENGTH} characters.`,
          { errorCode: 'VALIDATION_ERROR' }
        );
      }
      if (!seenTags.has(trimmedTag)) {
        seenTags.add(trimmedTag);
        feedbackTags.push(trimmedTag);
      }
    }
    if (feedbackTags.length > MAX_REVIEW_TAGS) {
      throw new GraphQLApiError(
        `Select at most ${MAX_REVIEW_TAGS} feedback tags.`,
        { errorCode: 'VALIDATION_ERROR' }
      );
    }
  }
  let normalizedNote: string | null = null;
  if (input.note !== undefined && input.note !== null) {
    if (typeof input.note !== 'string') {
      throw new GraphQLApiError('Review note must be text.', {
        errorCode: 'VALIDATION_ERROR',
      });
    }
    const trimmedNote = input.note.trim();
    if (trimmedNote.length > MAX_REVIEW_NOTE_LENGTH) {
      throw new GraphQLApiError(
        `Review note cannot exceed ${MAX_REVIEW_NOTE_LENGTH} characters.`,
        { errorCode: 'VALIDATION_ERROR' }
      );
    }
    normalizedNote = trimmedNote.length > 0 ? trimmedNote : null;
  }

  return {
    targetType: input.targetType,
    targetId: input.targetId,
    stars: input.stars,
    ...(feedbackTags.length > 0 ? { feedbackTags } : {}),
    ...(normalizedNote !== null ? { note: normalizedNote } : {}),
  };
}

export function readReviewSummary(
  value: unknown,
  expectedTargetType: ReviewTargetType,
  expectedTargetId: string
): ReviewSummaryResult {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalidReviews();
  const s = value as Record<string, unknown>;
  if (
    typeof s.avgRating !== 'number' ||
    !Number.isFinite(s.avgRating) ||
    s.avgRating < 0 ||
    s.avgRating > 5 ||
    typeof s.totalCount !== 'number' ||
    !Number.isInteger(s.totalCount) ||
    s.totalCount < 0
  ) {
    return invalidReviews();
  }
  return {
    avgRating: s.avgRating,
    totalCount: s.totalCount,
    distribution: readDistribution(s.distribution),
    reviews: readReviewItems(s.reviews, expectedTargetType, expectedTargetId),
  };
}

const requestOptions = { requiresAuth: true, skipUnauthenticatedHandler: true };

export const reviewApi = {
  async roomReviews(listingId: string): Promise<ReviewSummaryResult> {
    if (!isMessListingId(listingId)) {
      throw new GraphQLApiError('Invalid room listing identifier.', {
        errorCode: 'VALIDATION_ERROR',
      });
    }
    const data = await graphqlRequest<{ roomReviews: unknown }>(
      ROOM_REVIEWS_QUERY,
      { listingId },
      requestOptions
    );
    return readReviewSummary(data?.roomReviews, 'ROOM', listingId);
  },

  async messReviews(messId: string): Promise<ReviewSummaryResult> {
    if (!isMessListingId(messId)) {
      throw new GraphQLApiError('Invalid mess listing identifier.', {
        errorCode: 'VALIDATION_ERROR',
      });
    }
    const data = await graphqlRequest<{ messReviews: unknown }>(
      MESS_REVIEWS_QUERY,
      { messId },
      requestOptions
    );
    return readReviewSummary(data?.messReviews, 'MESS', messId);
  },

  async submit(input: SubmitReviewInput): Promise<ReviewRecord> {
    const variables = validateSubmitReviewInput(input);
    const data = await graphqlRequest<{ submitReview: unknown }>(
      SUBMIT_REVIEW_MUTATION,
      variables,
      requestOptions
    );
    return readReviewRecord(data?.submitReview, variables.targetType, variables.targetId);
  },
};
