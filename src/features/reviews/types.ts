export type ReviewTargetType = 'ROOM' | 'MESS';

export const MAX_REVIEW_TAGS = 8;
export const MAX_REVIEW_TAG_LENGTH = 40;
export const MAX_REVIEW_NOTE_LENGTH = 1000;

export interface RatingDistributionItem {
  stars: 1 | 2 | 3 | 4 | 5;
  count: number;
  percentage: number;
}

export interface ReviewListItem {
  id: string;
  reviewerName: string;
  rating: number;
  tags: string[];
  note?: string | null;
  createdAt: string;
  createdAtLabel?: string | null;
  verifiedStay?: boolean;
  isOwnReview?: boolean;
}
