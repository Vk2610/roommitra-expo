import React from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertCircle } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';

export type VisitActionConfirmationMode = 'cancel' | 'reschedule';

export interface VisitActionConfirmationSummary {
  propertyTitle: string;
  locality?: string | null;
  visitDateLabel?: string | null;
  visitTimeSlot?: string | null;
}

export interface VisitActionConfirmationProps {
  visible: boolean;
  mode: VisitActionConfirmationMode;
  summary?: VisitActionConfirmationSummary | null;
  heading?: string;
  description?: string;
  dismissLabel?: string;
  confirmLabel?: string;
  loading?: boolean;
  confirmDisabled?: boolean;
  errorMessage?: string | null;
  onDismiss: () => void;
  onConfirm: () => void;
  useModal?: boolean;
}

const DEFAULT_COPY: Record<
  VisitActionConfirmationMode,
  {
    heading: string;
    description: string;
    dismissLabel: string;
    confirmLabel: string;
    loadingLabel: string;
  }
> = {
  cancel: {
    heading: 'Cancel this visit?',
    description:
      'Cancelling will notify the other party and mark this visit request as cancelled.',
    dismissLabel: 'Keep Visit',
    confirmLabel: 'Confirm Cancellation',
    loadingLabel: 'Cancelling…',
  },
  reschedule: {
    heading: 'Request reschedule?',
    description:
      'This notifies the other party that you want to reschedule. Coordinate a new time in Chat without automatically changing this booking.',
    dismissLabel: 'Keep Current Time',
    confirmLabel: 'Request Reschedule',
    loadingLabel: 'Sending…',
  },
};

export const VisitActionConfirmation: React.FC<VisitActionConfirmationProps> = ({
  visible,
  mode,
  summary,
  heading,
  description,
  dismissLabel,
  confirmLabel,
  loading = false,
  confirmDisabled = false,
  errorMessage = null,
  onDismiss,
  onConfirm,
  useModal = true,
}) => {
  if (!visible) return null;

  const defaults = DEFAULT_COPY[mode];
  const isConfirmDisabled = loading || confirmDisabled;
  const scheduleSummary = [summary?.visitDateLabel, summary?.visitTimeSlot]
    .filter(Boolean)
    .join(' · ');

  const dialog = (
    <Pressable
      style={styles.backdrop}
      onPress={() => {
        if (!loading) onDismiss();
      }}
    >
      <Pressable style={styles.card} onPress={() => {}}>
        <Text style={styles.title}>{heading ?? defaults.heading}</Text>
        <Text style={styles.body}>{description ?? defaults.description}</Text>

        {summary ? (
          <View style={styles.summaryBox}>
            <Text style={styles.summaryTitle} numberOfLines={2}>
              {summary.propertyTitle}
            </Text>
            {summary.locality ? (
              <Text style={styles.summaryMeta} numberOfLines={1}>
                {summary.locality}
              </Text>
            ) : null}
            {scheduleSummary ? (
              <Text style={styles.summarySchedule} numberOfLines={1}>
                {scheduleSummary}
              </Text>
            ) : null}
          </View>
        ) : null}

        {errorMessage ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite">
            <AlertCircle size={14} color={gray[900]} />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            disabled={loading}
            onPress={onDismiss}
            style={({ pressed }) => [
              styles.dismissBtn,
              loading && styles.btnDisabled,
              pressed && !loading && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: loading }}
          >
            <Text style={styles.dismissText}>{dismissLabel ?? defaults.dismissLabel}</Text>
          </Pressable>

          <Pressable
            disabled={isConfirmDisabled}
            onPress={onConfirm}
            style={({ pressed }) => [
              styles.confirmBtn,
              isConfirmDisabled && styles.btnDisabled,
              pressed && !isConfirmDisabled && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: isConfirmDisabled, busy: loading }}
          >
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={gray.white} />
                <Text style={styles.confirmText}>{defaults.loadingLabel}</Text>
              </View>
            ) : (
              <Text style={styles.confirmText}>{confirmLabel ?? defaults.confirmLabel}</Text>
            )}
          </Pressable>
        </View>
      </Pressable>
    </Pressable>
  );

  if (!useModal) return dialog;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!loading) onDismiss();
      }}
    >
      {dialog}
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: gray.white,
    borderRadius: radii.lg,
    padding: 20,
    gap: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: gray[900],
  },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
    color: gray[600],
  },
  summaryBox: {
    padding: 12,
    borderRadius: radii.sm,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    gap: 3,
  },
  summaryTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: gray[900],
  },
  summaryMeta: {
    fontSize: 12,
    color: gray[500],
  },
  summarySchedule: {
    fontSize: 12,
    fontWeight: '600',
    color: gray[800],
    marginTop: 2,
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
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  dismissBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: gray.white,
  },
  dismissText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: gray[900],
    textAlign: 'center',
  },
  confirmBtn: {
    flex: 1.2,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: gray.white,
    textAlign: 'center',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.82,
  },
});

export default VisitActionConfirmation;
