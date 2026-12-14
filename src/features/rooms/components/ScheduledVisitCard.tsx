import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  AlertCircle,
  Calendar,
  Clock,
  MapPin,
  MessageCircle,
  User,
} from 'lucide-react-native';
import { PublicImage } from '@/src/components/media/PublicImage';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';
import type { VisitRequest, VisitStatus } from '../visitTypes';
import { visitDateLabel } from '../visitValidation';

export interface ScheduledVisitCardItem extends VisitRequest {
  propertyImageUrl?: string | null;
  city?: string | null;
  participantLabel?: string | null;
  conversationId?: string | null;
}

export interface VisitCardActionsVisibility {
  showAccept?: boolean;
  showRequestReschedule?: boolean;
  showCancel?: boolean;
  showOpenChat?: boolean;
}

export interface VisitCardDisabledActions {
  accept?: boolean;
  reschedule?: boolean;
  cancel?: boolean;
  openChat?: boolean;
}

export type VisitCardLoadingAction = 'accept' | 'reschedule' | 'cancel' | 'openChat' | null;

export interface ScheduledVisitCardProps {
  visit: ScheduledVisitCardItem;
  actions?: VisitCardActionsVisibility;
  disabledActions?: VisitCardDisabledActions;
  loadingAction?: VisitCardLoadingAction;
  actionError?: string | null;
  onAccept?: (visit: ScheduledVisitCardItem) => void;
  onRequestReschedule?: (visit: ScheduledVisitCardItem) => void;
  onCancel?: (visit: ScheduledVisitCardItem) => void;
  onOpenChat?: (visit: ScheduledVisitCardItem) => void;
  onPressProperty?: (visit: ScheduledVisitCardItem) => void;
}

const STATUS_LABELS: Record<VisitStatus, string> = {
  PENDING: 'Pending Response',
  CONFIRMED: 'Confirmed',
  ACCEPTED: 'Accepted',
  RESCHEDULE_REQUESTED: 'Reschedule Requested',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
};

function formatStatusLabel(status: VisitStatus): string {
  return STATUS_LABELS[status] ?? String(status).replace(/_/g, ' ');
}

function formatVisitDate(rawDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) return rawDate;
  return visitDateLabel(rawDate);
}

export const ScheduledVisitCard: React.FC<ScheduledVisitCardProps> = ({
  visit,
  actions,
  disabledActions,
  loadingAction = null,
  actionError = null,
  onAccept,
  onRequestReschedule,
  onCancel,
  onOpenChat,
  onPressProperty,
}) => {
  const locationText = [visit.locality, visit.city].filter(Boolean).join(', ');
  const participantText =
    visit.participantLabel !== undefined
      ? visit.participantLabel
      : visit.visitorName
        ? `Visitor: ${visit.visitorName}`
        : null;

  const isPositiveConfirmed = visit.status === 'CONFIRMED' || visit.status === 'ACCEPTED';
  const isReschedule = visit.status === 'RESCHEDULE_REQUESTED';
  const isMutedStatus = visit.status === 'CANCELLED' || visit.status === 'COMPLETED';
  const anyActionLoading = Boolean(loadingAction);

  const showAccept = Boolean(actions?.showAccept && onAccept);
  const showReschedule = Boolean(actions?.showRequestReschedule && onRequestReschedule);
  const showCancel = Boolean(actions?.showCancel && onCancel);
  const showChat = Boolean(actions?.showOpenChat && onOpenChat);
  const hasActions = showAccept || showReschedule || showCancel || showChat;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        {visit.propertyImageUrl ? (
          <PublicImage
            uri={visit.propertyImageUrl}
            width={64}
            height={64}
            borderRadius={radii.sm}
            resizeMode="cover"
            accessibilityLabel={`${visit.propertyTitle} photo`}
          />
        ) : null}

        <View style={styles.metaCol}>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusBadge,
                isPositiveConfirmed && styles.statusBadgeDark,
                isReschedule && styles.statusBadgeOutlined,
                isMutedStatus && styles.statusBadgeMuted,
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  isPositiveConfirmed && styles.statusBadgeTextDark,
                  isMutedStatus && styles.statusBadgeTextMuted,
                ]}
              >
                {formatStatusLabel(visit.status)}
              </Text>
            </View>
          </View>

          {onPressProperty ? (
            <Pressable
              onPress={() => onPressProperty(visit)}
              accessibilityRole="button"
              accessibilityLabel={`View ${visit.propertyTitle}`}
            >
              <Text style={styles.propertyTitle} numberOfLines={2}>
                {visit.propertyTitle}
              </Text>
            </Pressable>
          ) : (
            <Text style={styles.propertyTitle} numberOfLines={2}>
              {visit.propertyTitle}
            </Text>
          )}

          {locationText ? (
            <View style={styles.infoRow}>
              <MapPin size={12} color={gray[500]} />
              <Text style={styles.infoText} numberOfLines={1}>
                {locationText}
              </Text>
            </View>
          ) : null}

          {participantText ? (
            <View style={styles.infoRow}>
              <User size={12} color={gray[500]} />
              <Text style={styles.infoText} numberOfLines={1}>
                {participantText}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Date & Time Slot Row */}
      <View style={styles.scheduleRow}>
        <View style={styles.schedulePill}>
          <Calendar size={13} color={gray[800]} />
          <Text style={styles.scheduleText} numberOfLines={1}>
            {formatVisitDate(visit.visitDate)}
          </Text>
        </View>
        <View style={styles.schedulePill}>
          <Clock size={13} color={gray[800]} />
          <Text style={styles.scheduleText} numberOfLines={1}>
            {visit.visitTimeSlot}
          </Text>
        </View>
      </View>

      {/* Inline Action Error */}
      {actionError ? (
        <View style={styles.errorBanner} accessibilityLiveRegion="polite">
          <AlertCircle size={14} color={gray[900]} />
          <Text style={styles.errorText}>{actionError}</Text>
        </View>
      ) : null}

      {/* Actions */}
      {hasActions ? (
        <View style={styles.actionsRow}>
          {showAccept && onAccept ? (
            <Pressable
              disabled={anyActionLoading || Boolean(disabledActions?.accept)}
              onPress={() => onAccept(visit)}
              style={({ pressed }) => [
                styles.actionBtn,
                styles.primaryBtn,
                (anyActionLoading || disabledActions?.accept) && styles.btnDisabled,
                pressed && !anyActionLoading && !disabledActions?.accept && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Accept visit for ${visit.propertyTitle}`}
              accessibilityState={{
                disabled: anyActionLoading || Boolean(disabledActions?.accept),
                busy: loadingAction === 'accept',
              }}
            >
              {loadingAction === 'accept' ? (
                <ActivityIndicator size="small" color={gray.white} />
              ) : (
                <Text style={styles.primaryBtnText}>Accept Visit</Text>
              )}
            </Pressable>
          ) : null}

          {showReschedule && onRequestReschedule ? (
            <Pressable
              disabled={anyActionLoading || Boolean(disabledActions?.reschedule)}
              onPress={() => onRequestReschedule(visit)}
              style={({ pressed }) => [
                styles.actionBtn,
                styles.outlineBtn,
                (anyActionLoading || disabledActions?.reschedule) && styles.btnDisabled,
                pressed && !anyActionLoading && !disabledActions?.reschedule && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Request reschedule for ${visit.propertyTitle}`}
              accessibilityState={{
                disabled: anyActionLoading || Boolean(disabledActions?.reschedule),
                busy: loadingAction === 'reschedule',
              }}
            >
              {loadingAction === 'reschedule' ? (
                <ActivityIndicator size="small" color={gray[900]} />
              ) : (
                <Text style={styles.outlineBtnText}>Request Reschedule</Text>
              )}
            </Pressable>
          ) : null}

          {showCancel && onCancel ? (
            <Pressable
              disabled={anyActionLoading || Boolean(disabledActions?.cancel)}
              onPress={() => onCancel(visit)}
              style={({ pressed }) => [
                styles.actionBtn,
                styles.subtleBtn,
                (anyActionLoading || disabledActions?.cancel) && styles.btnDisabled,
                pressed && !anyActionLoading && !disabledActions?.cancel && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Cancel visit for ${visit.propertyTitle}`}
              accessibilityState={{
                disabled: anyActionLoading || Boolean(disabledActions?.cancel),
                busy: loadingAction === 'cancel',
              }}
            >
              {loadingAction === 'cancel' ? (
                <ActivityIndicator size="small" color={gray[900]} />
              ) : (
                <Text style={styles.subtleBtnText}>Cancel Visit</Text>
              )}
            </Pressable>
          ) : null}

          {showChat && onOpenChat ? (
            <Pressable
              disabled={anyActionLoading || Boolean(disabledActions?.openChat)}
              onPress={() => onOpenChat(visit)}
              style={({ pressed }) => [
                styles.actionBtn,
                styles.subtleBtn,
                (anyActionLoading || disabledActions?.openChat) && styles.btnDisabled,
                pressed && !anyActionLoading && !disabledActions?.openChat && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Open chat for ${visit.propertyTitle}`}
              accessibilityState={{
                disabled: anyActionLoading || Boolean(disabledActions?.openChat),
                busy: loadingAction === 'openChat',
              }}
            >
              {loadingAction === 'openChat' ? (
                <ActivityIndicator size="small" color={gray[900]} />
              ) : (
                <View style={styles.chatBtnContent}>
                  <MessageCircle size={13} color={gray[900]} />
                  <Text style={styles.subtleBtnText}>Open Chat</Text>
                </View>
              )}
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: gray.white,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 14,
    gap: 11,
  },
  topRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  metaCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[300],
  },
  statusBadgeDark: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  statusBadgeOutlined: {
    backgroundColor: gray.white,
    borderColor: gray[900],
  },
  statusBadgeMuted: {
    backgroundColor: gray[100],
    borderColor: gray[200],
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: gray[900],
  },
  statusBadgeTextDark: {
    color: gray.white,
  },
  statusBadgeTextMuted: {
    color: gray[500],
  },
  propertyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: gray[900],
    lineHeight: 20,
    marginTop: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: gray[500],
  },
  scheduleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  schedulePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.sm,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  scheduleText: {
    fontSize: 12,
    fontWeight: '600',
    color: gray[900],
  },
  errorBanner: {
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
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: gray[100],
  },
  actionBtn: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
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
  chatBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.8,
  },
});

export default ScheduledVisitCard;
