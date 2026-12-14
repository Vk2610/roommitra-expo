import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AlertCircle, Lock } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';
import {
  MAX_REVIEW_NOTE_LENGTH,
  MAX_REVIEW_TAGS,
  MAX_REVIEW_TAG_LENGTH,
  type ReviewTargetType,
} from './types';

export interface ReviewComposerProps {
  targetType: ReviewTargetType;
  stars: number;
  onChangeStars: (stars: number) => void;
  availableTags: string[];
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
  note: string;
  onChangeNote: (note: string) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  submitting?: boolean;
  submitDisabled?: boolean;
  eligible?: boolean;
  ineligibleReason?: string | null;
  isOwner?: boolean;
  ownerMessage?: string | null;
  hasExistingReview?: boolean;
  existingReviewMessage?: string | null;
  validationError?: string | null;
  submissionError?: string | null;
}

const STAR_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

export const ReviewComposer: React.FC<ReviewComposerProps> = ({
  targetType,
  stars,
  onChangeStars,
  availableTags,
  selectedTags,
  onToggleTag,
  note,
  onChangeNote,
  onSubmit,
  onCancel,
  submitting = false,
  submitDisabled = false,
  eligible = true,
  ineligibleReason = 'You are not eligible to submit a review for this listing right now.',
  isOwner = false,
  ownerMessage = 'You cannot review your own listing.',
  hasExistingReview = false,
  existingReviewMessage = 'You have already submitted a review for this listing.',
  validationError = null,
  submissionError = null,
}) => {
  const blockedMessage = isOwner
    ? ownerMessage
    : hasExistingReview
      ? existingReviewMessage
      : !eligible
        ? ineligibleReason
        : null;

  if (blockedMessage) {
    return (
      <View style={styles.blockedBox}>
        <Lock size={15} color={gray[700]} />
        <Text style={styles.blockedText}>{blockedMessage}</Text>
      </View>
    );
  }

  const normalizedTags = availableTags
    .map((tag) => tag.trim())
    .filter((tag, idx, arr) => tag.length > 0 && tag.length <= MAX_REVIEW_TAG_LENGTH && arr.indexOf(tag) === idx);

  const uniqueSelected = Array.from(new Set(selectedTags)).slice(0, MAX_REVIEW_TAGS);
  const maxTagsReached = uniqueSelected.length >= MAX_REVIEW_TAGS;
  const isSubmitDisabled =
    submitting || submitDisabled || stars < 1 || stars > 5;
  const displayError = submissionError || validationError;
  const promptText =
    targetType === 'MESS'
      ? 'How was your experience with this mess?'
      : 'How was your experience with this room?';

  return (
    <View style={styles.container}>
      {/* Interactive 5 Stars */}
      <View style={styles.starSection}>
        <Text style={styles.prompt}>{promptText}</Text>
        <View style={styles.starRow}>
          {[1, 2, 3, 4, 5].map((star) => {
            const filled = star <= stars;
            return (
              <Pressable
                key={star}
                disabled={submitting}
                onPress={() => onChangeStars(star)}
                style={[
                  styles.starBtn,
                  filled && styles.starBtnActive,
                  submitting && styles.disabledOpacity,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`${star} ${star === 1 ? 'star' : 'stars'}`}
                accessibilityState={{ selected: filled, disabled: submitting }}
              >
                <Text style={[styles.starChar, filled && styles.starCharActive]}>
                  {filled ? '★' : '☆'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.starLabel}>
          {stars > 0 && stars <= 5 ? STAR_LABELS[stars] : 'Tap a star to rate'}
        </Text>
      </View>

      {/* Feedback Tags */}
      {normalizedTags.length > 0 ? (
        <View style={styles.tagsSection}>
          <View style={styles.tagsHeader}>
            <Text style={styles.sectionLabel}>Feedback tags (optional)</Text>
            <Text style={styles.counterText}>
              {uniqueSelected.length}/{MAX_REVIEW_TAGS}
            </Text>
          </View>

          <View style={styles.tagsWrap}>
            {normalizedTags.map((tag) => {
              const active = uniqueSelected.includes(tag);
              const tagDisabled = submitting || (!active && maxTagsReached);

              return (
                <Pressable
                  key={tag}
                  disabled={tagDisabled}
                  onPress={() => onToggleTag(tag)}
                  style={[
                    styles.tagChip,
                    active && styles.tagChipActive,
                    tagDisabled && styles.disabledOpacity,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active, disabled: tagDisabled }}
                >
                  <Text style={[styles.tagText, active && styles.tagTextActive]}>
                    {tag}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Optional Note */}
      <View style={styles.noteSection}>
        <View style={styles.tagsHeader}>
          <Text style={styles.sectionLabel}>Review note (optional)</Text>
          <Text style={styles.counterText}>
            {note.length}/{MAX_REVIEW_NOTE_LENGTH}
          </Text>
        </View>
        <TextInput
          value={note}
          onChangeText={onChangeNote}
          placeholder="Share helpful details for other students or tenants…"
          placeholderTextColor={gray[400]}
          multiline
          maxLength={MAX_REVIEW_NOTE_LENGTH}
          editable={!submitting}
          textAlignVertical="top"
          style={styles.input}
          accessibilityLabel="Review note"
        />
      </View>

      {/* Inline Error */}
      {displayError ? (
        <View style={styles.errorBox} accessibilityLiveRegion="polite">
          <AlertCircle size={14} color={gray[900]} />
          <Text style={styles.errorText}>{displayError}</Text>
        </View>
      ) : null}

      {/* Submit & Optional Cancel */}
      <View style={styles.actionsRow}>
        {onCancel ? (
          <Pressable
            disabled={submitting}
            onPress={onCancel}
            style={[styles.cancelBtn, submitting && styles.disabledOpacity]}
            accessibilityRole="button"
            accessibilityState={{ disabled: submitting }}
          >
            <View style={styles.btnInner}>
              <Text style={styles.cancelText}>Cancel</Text>
            </View>
          </Pressable>
        ) : null}

        <Pressable
          disabled={isSubmitDisabled}
          onPress={onSubmit}
          style={[
            styles.submitBtn,
            onCancel && styles.submitBtnFlex,
            isSubmitDisabled && styles.submitDisabled,
          ]}
          accessibilityRole="button"
          accessibilityState={{ disabled: isSubmitDisabled, busy: submitting }}
        >
          <View style={styles.btnInner}>
            {submitting ? (
              <>
                <ActivityIndicator size="small" color={gray.white} />
                <Text style={styles.submitText}>Submitting…</Text>
              </>
            ) : (
              <Text style={styles.submitText}>
                {stars > 0 ? `Submit ${stars}★ Review` : 'Submit Review'}
              </Text>
            )}
          </View>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  blockedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 13,
    borderRadius: radii.md,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  blockedText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: gray[700],
  },
  starSection: {
    alignItems: 'center',
    gap: 8,
  },
  prompt: {
    fontSize: 13,
    fontWeight: '600',
    color: gray[900],
    textAlign: 'center',
  },
  starRow: {
    flexDirection: 'row',
    gap: 8,
  },
  starBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  starBtnActive: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  starChar: {
    fontSize: 20,
    color: gray[600],
  },
  starCharActive: {
    color: gray.white,
  },
  starLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: gray[700],
  },
  tagsSection: {
    gap: 8,
  },
  tagsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[800],
  },
  counterText: {
    fontSize: 11,
    fontWeight: '600',
    color: gray[500],
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  tagChipActive: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  tagText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: gray[700],
  },
  tagTextActive: {
    color: gray.white,
    fontWeight: '600',
  },
  noteSection: {
    gap: 6,
  },
  input: {
    minHeight: 84,
    maxHeight: 140,
    borderRadius: radii.md,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[300],
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 12.5,
    lineHeight: 18,
    color: gray[900],
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    padding: 10,
    borderRadius: radii.sm,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[900],
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: gray[900],
    lineHeight: 17,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: gray[300],
    backgroundColor: gray.white,
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: gray[900],
  },
  submitBtn: {
    width: '100%',
    height: 46,
    borderRadius: radii.pill,
    backgroundColor: gray[900],
    justifyContent: 'center',
  },
  submitBtnFlex: {
    flex: 1.5,
    width: undefined,
  },
  submitDisabled: {
    backgroundColor: gray[300],
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: gray.white,
  },
  disabledOpacity: {
    opacity: 0.45,
  },
});

export default ReviewComposer;
