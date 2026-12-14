import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertCircle, Clock } from 'lucide-react-native';
import type { VisitStatus } from '@/src/features/rooms/visitTypes';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';

export interface SystemVisitCardActionsVisibility {
  showAccept?: boolean;
  showRequestReschedule?: boolean;
  showCancel?: boolean;
}

export interface SystemVisitCardDisabledActions {
  accept?: boolean;
  reschedule?: boolean;
  cancel?: boolean;
}

export type SystemVisitCardLoadingAction = 'accept' | 'reschedule' | 'cancel' | null;

export interface SystemVisitEventData {
  heading: string;
  propertyTitle?: string | null;
  locality?: string | null;
  visitDateLabel?: string | null;
  visitTimeSlot?: string | null;
  status: VisitStatus;
  statusLabel?: string | null;
  participantLabel?: string | null;
  actions?: SystemVisitCardActionsVisibility;
  disabledActions?: SystemVisitCardDisabledActions;
  loadingAction?: SystemVisitCardLoadingAction;
  actionError?: string | null;
}

export interface SystemVisitCardProps {
  event: SystemVisitEventData;
  timestamp?: string;
  onAcceptVisit?: () => void;
  onRequestReschedule?: () => void;
  onCancelVisit?: () => void;
}

const DEFAULT_STATUS_LABELS: Record<VisitStatus, string> = {
  PENDING: 'Pending Response',
  CONFIRMED: 'Confirmed',
  ACCEPTED: 'Accepted',
  RESCHEDULE_REQUESTED: 'Reschedule Requested',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
};

export const SystemVisitCard: React.FC<SystemVisitCardProps> = ({
  event,
  timestamp,
  onAcceptVisit,
  onRequestReschedule,
  onCancelVisit,
}) => {
  const statusLabel =
    event.statusLabel ??
    DEFAULT_STATUS_LABELS[event.status] ??
    String(event.status).replace(/_/g, ' ');

  const isPositive = event.status === 'CONFIRMED' || event.status === 'ACCEPTED';
  const isReschedule = event.status === 'RESCHEDULE_REQUESTED';
  const isMuted = event.status === 'CANCELLED' || event.status === 'COMPLETED';

  const propertyContext = [event.propertyTitle, event.locality].filter(Boolean).join(' · ');
  const scheduleLine = [event.visitDateLabel, event.visitTimeSlot].filter(Boolean).join(' · ');

  const anyLoading = Boolean(event.loadingAction);
  const showAccept = Boolean(event.actions?.showAccept && onAcceptVisit);
  const showReschedule = Boolean(event.actions?.showRequestReschedule && onRequestReschedule);
  const showCancel = Boolean(event.actions?.showCancel && onCancelVisit);
  const hasActions = showAccept || showReschedule || showCancel;

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        {/* Header Kicker + Status Badge */}
        <View style={styles.topRow}>
          <Text style={styles.kicker} numberOfLines={1}>
            {event.heading}
          </Text>
          <View
            style={[
              styles.statusPill,
              isPositive && styles.statusPillDark,
              isReschedule && styles.statusPillOutlined,
              isMuted && styles.statusPillMuted,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                isPositive && styles.statusTextDark,
                isMuted && styles.statusTextMuted,
              ]}
            >
              {statusLabel}
            </Text>
          </View>
        </View>

        {propertyContext ? (
          <Text style={styles.propertyTitle} numberOfLines={2}>
            {propertyContext}
          </Text>
        ) : null}

        {event.participantLabel ? (
          <Text style={styles.participantText} numberOfLines={1}>
            {event.participantLabel}
          </Text>
        ) : null}

        {scheduleLine ? (
          <View style={styles.scheduleRow}>
            <Clock size={13} color={gray[900]} />
            <Text style={styles.scheduleText}>{scheduleLine}</Text>
          </View>
        ) : null}

        {event.actionError ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite">
            <AlertCircle size={13} color={gray[900]} />
            <Text style={styles.errorText}>{event.actionError}</Text>
          </View>
        ) : null}

        {hasActions ? (
          <View style={styles.actionsRow}>
            {showAccept && onAcceptVisit ? (
              <Pressable
                disabled={anyLoading || Boolean(event.disabledActions?.accept)}
                onPress={onAcceptVisit}
                style={({ pressed }) => [
                  styles.actionBtn,
                  styles.primaryBtn,
                  (anyLoading || event.disabledActions?.accept) && styles.btnDisabled,
                  pressed && !anyLoading && !event.disabledActions?.accept && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: anyLoading || Boolean(event.disabledActions?.accept),
                  busy: event.loadingAction === 'accept',
                }}
              >
                {event.loadingAction === 'accept' ? (
                  <ActivityIndicator size="small" color={gray.white} />
                ) : (
                  <Text style={styles.primaryBtnText}>Accept Visit</Text>
                )}
              </Pressable>
            ) : null}

            {showReschedule && onRequestReschedule ? (
              <Pressable
                disabled={anyLoading || Boolean(event.disabledActions?.reschedule)}
                onPress={onRequestReschedule}
                style={({ pressed }) => [
                  styles.actionBtn,
                  styles.outlineBtn,
                  (anyLoading || event.disabledActions?.reschedule) && styles.btnDisabled,
                  pressed && !anyLoading && !event.disabledActions?.reschedule && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: anyLoading || Boolean(event.disabledActions?.reschedule),
                  busy: event.loadingAction === 'reschedule',
                }}
              >
                {event.loadingAction === 'reschedule' ? (
                  <ActivityIndicator size="small" color={gray[900]} />
                ) : (
                  <Text style={styles.outlineBtnText}>Request Reschedule</Text>
                )}
              </Pressable>
            ) : null}

            {showCancel && onCancelVisit ? (
              <Pressable
                disabled={anyLoading || Boolean(event.disabledActions?.cancel)}
                onPress={onCancelVisit}
                style={({ pressed }) => [
                  styles.actionBtn,
                  styles.subtleBtn,
                  (anyLoading || event.disabledActions?.cancel) && styles.btnDisabled,
                  pressed && !anyLoading && !event.disabledActions?.cancel && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: anyLoading || Boolean(event.disabledActions?.cancel),
                  busy: event.loadingAction === 'cancel',
                }}
              >
                {event.loadingAction === 'cancel' ? (
                  <ActivityIndicator size="small" color={gray[900]} />
                ) : (
                  <Text style={styles.subtleBtnText}>Cancel Visit</Text>
                )}
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      {timestamp ? <Text style={styles.timestamp}>{timestamp}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginTop: 12,
    gap: 4,
  },
  card: {
    backgroundColor: gray.white,
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: gray[900],
    padding: 14,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kicker: {
    flex: 1,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: gray[500],
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[300],
  },
  statusPillDark: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  statusPillOutlined: {
    backgroundColor: gray.white,
    borderColor: gray[900],
  },
  statusPillMuted: {
    backgroundColor: gray[100],
    borderColor: gray[200],
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    color: gray[900],
  },
  statusTextDark: {
    color: gray.white,
  },
  statusTextMuted: {
    color: gray[500],
  },
  propertyTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: gray[900],
    lineHeight: 19,
  },
  participantText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: gray[500],
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 2,
  },
  scheduleText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[900],
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    padding: 9,
    borderRadius: radii.sm,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[900],
    marginTop: 2,
  },
  errorText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: gray[900],
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 6,
  },
  actionBtn: {
    flex: 1,
    minWidth: 110,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    backgroundColor: gray[900],
  },
  primaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray.white,
  },
  outlineBtn: {
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[900],
  },
  outlineBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[900],
  },
  subtleBtn: {
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
  },
  subtleBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[800],
  },
  btnDisabled: {
    opacity: 0.45,
  },
  timestamp: {
    fontSize: 10,
    fontWeight: '500',
    color: gray[400],
    alignSelf: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
});

export default SystemVisitCard;
