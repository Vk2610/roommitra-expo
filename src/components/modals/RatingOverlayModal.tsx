import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ReviewComposer } from '@/src/features/reviews/ReviewComposer';
import { ReviewSummaryCard } from '@/src/features/reviews/ReviewSummaryCard';
import { ReviewsSection } from '@/src/features/reviews/ReviewsSection';
import { useReviews } from '@/src/features/reviews/reviewResource';
import type {
  RatingDistributionItem,
  ReviewListItem,
  ReviewTargetType,
} from '@/src/features/reviews/types';
import { RATING_TAGS } from '../../data/sataraData';
import { useAuthStore } from '../../store/authStore';
import { useCityStore } from '../../store/cityStore';
import { useFilterStore } from '../../store/filterStore';
import { gray } from '../../theme/colors';
import { CloseIcon } from '../common/Icons';

export interface RatingOverlayModalProps {
  targetType?: ReviewTargetType;
  targetTitle?: string;
  targetSubtitle?: string;
  averageRating?: number | null;
  reviewCount?: number;
  distribution?: RatingDistributionItem[] | null;
  reviews?: ReviewListItem[];
  reviewsLoading?: boolean;
  reviewsError?: string | null;
  onRetryReviews?: () => void;
  onReportReview?: (review: ReviewListItem) => void;
  availableTags?: string[];
  eligible?: boolean;
  ineligibleReason?: string | null;
  isOwner?: boolean;
  hasExistingReview?: boolean;
  submitting?: boolean;
  validationError?: string | null;
  submissionError?: string | null;
  onSubmitReview?: (payload: { stars: number; tags: string[]; note: string }) => void;
  onClose?: () => void;
  visible?: boolean;
}

export const RatingOverlayModal: React.FC<RatingOverlayModalProps> = ({
  targetType = 'ROOM',
  targetTitle,
  targetSubtitle,
  averageRating,
  reviewCount,
  distribution = null,
  reviews,
  reviewsLoading = false,
  reviewsError = null,
  onRetryReviews,
  onReportReview,
  availableTags = RATING_TAGS,
  eligible = true,
  ineligibleReason,
  isOwner = false,
  hasExistingReview = false,
  submitting = false,
  validationError = null,
  submissionError = null,
  onSubmitReview,
  onClose,
  visible: controlledVisible,
}) => {
  const city = useCityStore((s) => s.city);
  const canFetchReviews = useAuthStore((s) => s.isAuthenticated && !s.isGuest);
  const { listings, ratingListingId, openRatingModal } = useFilterStore();
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    setStars(0);
    setTags([]);
    setNote('');
  }, [ratingListingId, controlledVisible]);

  const item = listings.find((x) => x.id === ratingListingId);
  const isVisible =
    typeof controlledVisible === 'boolean' ? controlledVisible : Boolean(item);
  const queriedReviews = useReviews(
    targetType,
    ratingListingId,
    Boolean(isVisible && targetType === 'ROOM' && ratingListingId && canFetchReviews && reviews === undefined)
  );
  if (!isVisible) return null;

  const resolvedTitle = targetTitle ?? item?.title ?? '';
  const resolvedSubtitle =
    targetSubtitle ?? (item ? `${item.locality}, ${city} · ${item.roomType}` : city);
  const resolvedAverage =
    averageRating !== undefined
      ? averageRating
      : (queriedReviews.data ? queriedReviews.data.avgRating : (item?.rating ?? null));
  const resolvedCount =
    typeof reviewCount === 'number'
      ? reviewCount
      : (queriedReviews.data ? queriedReviews.data.totalCount : (item?.reviews ?? 0));
  const resolvedDistribution =
    distribution ?? queriedReviews.data?.distribution ?? null;
  const resolvedReviews = reviews ?? queriedReviews.reviews;
  const resolvedLoading = reviewsLoading || (reviews === undefined && queriedReviews.loading);
  const resolvedError = reviewsError ?? (reviews === undefined ? queriedReviews.error : null);
  const resolvedRetry = onRetryReviews ?? queriedReviews.retry;
  const composerEligible = onSubmitReview ? eligible : false;
  const composerIneligibleReason = onSubmitReview
    ? ineligibleReason
    : 'Review submission will be enabled in Task 6.09.';

  const handleClose = () => {
    if (submitting) return;
    if (onClose) onClose();
    else openRatingModal(null);
  };

  const toggleTag = (t: string) =>
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const handleSubmit = () => {
    if (onSubmitReview) {
      onSubmitReview({ stars, tags, note });
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={handleClose}>
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <View style={styles.headerTextCol}>
                <Text style={styles.kicker}>
                  {targetType === 'MESS' ? 'RATE THIS MESS' : 'RATE THIS ROOM'}
                </Text>
                <Text style={styles.title} numberOfLines={1}>
                  {resolvedTitle}
                </Text>
                <Text style={styles.sub}>{resolvedSubtitle}</Text>
              </View>
              <Pressable
                disabled={submitting}
                style={[styles.closeBtn, submitting && styles.closeBtnDisabled]}
                onPress={handleClose}
                accessibilityRole="button"
                accessibilityLabel="Close rating modal"
              >
                <CloseIcon size={14} color={gray[900]} />
              </Pressable>
            </View>

            <ReviewSummaryCard
              averageRating={resolvedAverage}
              reviewCount={resolvedCount}
              distribution={resolvedDistribution}
            />

            <ReviewComposer
              targetType={targetType}
              stars={stars}
              onChangeStars={setStars}
              availableTags={availableTags}
              selectedTags={tags}
              onToggleTag={toggleTag}
              note={note}
              onChangeNote={setNote}
              onSubmit={handleSubmit}
              submitting={submitting}
              eligible={composerEligible}
              ineligibleReason={composerIneligibleReason}
              isOwner={isOwner}
              hasExistingReview={hasExistingReview}
              validationError={validationError}
              submissionError={submissionError}
            />

            <ReviewsSection
              heading="Recent Reviews"
              averageRating={resolvedAverage}
              reviewCount={resolvedCount}
              distribution={resolvedDistribution}
              reviews={resolvedReviews}
              loading={resolvedLoading}
              error={resolvedError}
              onRetry={resolvedRetry}
              onReportReview={onReportReview}
              canCompose={false}
            />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.56)',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    maxHeight: '88%',
    backgroundColor: gray.white,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: gray[300],
    padding: 18,
  },
  content: {
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    color: gray[500],
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: gray[900],
    marginTop: 2,
  },
  sub: {
    fontSize: 11.5,
    color: gray[500],
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnDisabled: {
    opacity: 0.45,
  },
});

export default RatingOverlayModal;
