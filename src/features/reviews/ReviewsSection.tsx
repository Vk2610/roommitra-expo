import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AlertCircle, Star } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';
import { ReviewCard } from './ReviewCard';
import { ReviewSummaryCard } from './ReviewSummaryCard';
import type { RatingDistributionItem, ReviewListItem } from './types';

export interface ReviewsSectionProps {
  heading?: string;
  averageRating: number | null;
  reviewCount: number;
  distribution?: RatingDistributionItem[] | null;
  reviews: ReviewListItem[];
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  onRetry?: () => void;
  onReportReview?: (review: ReviewListItem) => void;
  reportDisabled?: boolean;
  canCompose?: boolean;
  composeLabel?: string;
  onPressCompose?: () => void;
}

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({
  heading = 'Reviews & Ratings',
  averageRating,
  reviewCount,
  distribution = null,
  reviews,
  loading = false,
  error = null,
  emptyMessage = 'No reviews yet.',
  onRetry,
  onReportReview,
  reportDisabled = false,
  canCompose = false,
  composeLabel = 'Write a Review',
  onPressCompose,
}) => {
  const isInitialLoading = loading && reviews.length === 0;
  const hasBlockingError = Boolean(error) && reviews.length === 0;

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>{heading}</Text>

        {canCompose && onPressCompose ? (
          <Pressable
            onPress={onPressCompose}
            style={styles.composeBtn}
            accessibilityRole="button"
            accessibilityLabel={composeLabel}
          >
            <View style={styles.composeBtnInner}>
              <Star size={12} color={gray.white} fill={gray.white} />
              <Text style={styles.composeBtnText}>{composeLabel}</Text>
            </View>
          </Pressable>
        ) : null}
      </View>

      <ReviewSummaryCard
        averageRating={averageRating}
        reviewCount={reviewCount}
        distribution={distribution}
      />

      {isInitialLoading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="small" color={gray[900]} />
          <Text style={styles.stateText}>Loading reviews…</Text>
        </View>
      ) : hasBlockingError ? (
        <View style={styles.stateBox}>
          <AlertCircle size={18} color={gray[900]} />
          <Text style={styles.stateText}>{error}</Text>
          {onRetry ? (
            <Pressable
              onPress={onRetry}
              style={styles.retryBtn}
              accessibilityRole="button"
            >
              <View style={styles.retryBtnInner}>
                <Text style={styles.retryBtnText}>Retry</Text>
              </View>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <>
          {error ? (
            <View style={styles.inlineErrorBox}>
              <AlertCircle size={14} color={gray[900]} />
              <Text style={styles.inlineErrorText}>{error}</Text>
              {onRetry ? (
                <Pressable onPress={onRetry} accessibilityRole="button">
                  <Text style={styles.retryLink}>Retry</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {reviews.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>{emptyMessage}</Text>
            </View>
          ) : (
            <View style={styles.list}>
              {reviews.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  onReport={onReportReview}
                  reportDisabled={reportDisabled}
                />
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heading: {
    fontSize: 15,
    fontWeight: '700',
    color: gray[900],
  },
  composeBtn: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: gray[900],
    justifyContent: 'center',
  },
  composeBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  composeBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: gray.white,
  },
  stateBox: {
    padding: 18,
    borderRadius: radii.md,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    gap: 8,
  },
  stateText: {
    fontSize: 12.5,
    color: gray[600],
    textAlign: 'center',
  },
  retryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: gray[900],
  },
  retryBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray.white,
  },
  inlineErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radii.sm,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[900],
  },
  inlineErrorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: gray[900],
  },
  retryLink: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[900],
    textDecorationLine: 'underline',
  },
  emptyBox: {
    padding: 14,
    borderRadius: radii.md,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  emptyText: {
    fontSize: 12.5,
    color: gray[500],
    textAlign: 'center',
  },
  list: {
    gap: 10,
  },
});

export default ReviewsSection;
