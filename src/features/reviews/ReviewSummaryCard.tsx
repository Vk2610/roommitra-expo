import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';
import type { RatingDistributionItem } from './types';

export interface ReviewSummaryCardProps {
  averageRating: number | null;
  reviewCount: number;
  distribution?: RatingDistributionItem[] | null;
}

const STAR_LEVELS: Array<1 | 2 | 3 | 4 | 5> = [5, 4, 3, 2, 1];

export const ReviewSummaryCard: React.FC<ReviewSummaryCardProps> = ({
  averageRating,
  reviewCount,
  distribution = null,
}) => {
  const byStar = new Map<number, RatingDistributionItem>();
  if (Array.isArray(distribution)) {
    for (const item of distribution) {
      byStar.set(item.stars, item);
    }
  }

  const formattedScore =
    typeof averageRating === 'number' && Number.isFinite(averageRating) && reviewCount > 0
      ? averageRating.toFixed(1)
      : '—';

  const countLabel =
    reviewCount === 1 ? '1 rating' : `${Math.max(0, reviewCount)} ratings`;

  return (
    <View style={styles.scoreBox}>
      <View style={styles.scoreLeft}>
        <Text style={styles.scoreNum}>{formattedScore}</Text>
        <Text style={styles.scoreStars}>★★★★★</Text>
        <Text style={styles.scoreCnt}>{countLabel}</Text>
      </View>

      <View style={styles.barsCol}>
        {STAR_LEVELS.map((star) => {
          const entry = byStar.get(star);
          const pct = entry
            ? Math.min(100, Math.max(0, Number(entry.percentage) || 0))
            : 0;

          return (
            <View key={star} style={styles.barRow}>
              <Text style={styles.barLabel}>{star}★</Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${pct}%` }]} />
              </View>
              {entry ? (
                <Text style={styles.barCount}>{entry.count}</Text>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  scoreBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: radii.md,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  scoreLeft: {
    alignItems: 'center',
    paddingRight: 14,
    borderRightWidth: 1,
    borderColor: gray[200],
    minWidth: 74,
  },
  scoreNum: {
    fontSize: 24,
    fontWeight: '800',
    color: gray[900],
  },
  scoreStars: {
    fontSize: 10,
    color: gray[800],
    letterSpacing: 1.5,
    marginTop: 2,
  },
  scoreCnt: {
    fontSize: 10.5,
    color: gray[500],
    marginTop: 2,
  },
  barsCol: {
    flex: 1,
    gap: 4,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  barLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: gray[700],
    width: 22,
  },
  barTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: gray[200],
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: gray[900],
    borderRadius: 3,
  },
  barCount: {
    fontSize: 10,
    fontWeight: '600',
    color: gray[500],
    minWidth: 18,
    textAlign: 'right',
  },
});

export default ReviewSummaryCard;
