import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BadgeCheck, Flag, Star } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';
import type { ReviewListItem } from './types';

export interface ReviewCardProps {
  review: ReviewListItem;
  onReport?: (review: ReviewListItem) => void;
  reportDisabled?: boolean;
}

export const ReviewCard: React.FC<ReviewCardProps> = ({
  review,
  onReport,
  reportDisabled = false,
}) => {
  const dateText = review.createdAtLabel ?? review.createdAt;
  const clampedStars = Math.max(0, Math.min(5, Math.round(review.rating)));

  return (
    <View style={styles.card}>
      {/* Header Row: Reviewer + Badges + Date */}
      <View style={styles.headerRow}>
        <View style={styles.reviewerCol}>
          <View style={styles.nameRow}>
            <Text style={styles.reviewerName} numberOfLines={1}>
              {review.reviewerName}
            </Text>
            {review.isOwnReview ? (
              <View style={styles.ownPill}>
                <Text style={styles.ownPillText}>You</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.metaRow}>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  size={11}
                  color={star <= clampedStars ? gray[900] : gray[300]}
                  fill={star <= clampedStars ? gray[900] : 'transparent'}
                />
              ))}
            </View>
            {dateText ? (
              <Text style={styles.dateText} numberOfLines={1}>
                · {dateText}
              </Text>
            ) : null}
          </View>
        </View>

        {review.verifiedStay ? (
          <View style={styles.verifiedPill}>
            <BadgeCheck size={11} color={gray[900]} />
            <Text style={styles.verifiedText}>Verified Stay</Text>
          </View>
        ) : null}
      </View>

      {/* Feedback Tags */}
      {review.tags.length > 0 ? (
        <View style={styles.tagsWrap}>
          {review.tags.map((tag) => (
            <View key={tag} style={styles.tagPill}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Note */}
      {review.note?.trim() ? (
        <Text style={styles.noteText}>{review.note.trim()}</Text>
      ) : null}

      {/* Report Action */}
      {onReport ? (
        <View style={styles.footerRow}>
          <Pressable
            disabled={reportDisabled}
            onPress={() => onReport(review)}
            hitSlop={6}
            style={[styles.reportBtn, reportDisabled && styles.reportBtnDisabled]}
            accessibilityRole="button"
            accessibilityLabel={`Report review by ${review.reviewerName}`}
            accessibilityState={{ disabled: reportDisabled }}
          >
            <View style={styles.reportBtnInner}>
              <Flag size={11} color={gray[600]} />
              <Text style={styles.reportText}>Report review</Text>
            </View>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: gray.white,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 13,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  reviewerCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reviewerName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: gray[900],
    flexShrink: 1,
  },
  ownPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radii.pill,
    backgroundColor: gray[900],
  },
  ownPillText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: gray.white,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  dateText: {
    fontSize: 11,
    fontWeight: '500',
    color: gray[500],
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    flexShrink: 0,
  },
  verifiedText: {
    fontSize: 10,
    fontWeight: '700',
    color: gray[800],
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  tagText: {
    fontSize: 11,
    fontWeight: '500',
    color: gray[700],
  },
  noteText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: gray[700],
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingTop: 2,
  },
  reportBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  reportBtnDisabled: {
    opacity: 0.45,
  },
  reportBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reportText: {
    fontSize: 11,
    fontWeight: '600',
    color: gray[600],
  },
});

export default ReviewCard;
