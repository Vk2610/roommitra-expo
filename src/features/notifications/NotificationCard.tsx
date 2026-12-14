import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';
import type { Notification } from './notificationApi';

export type NotificationAudience = Notification['audience'];

export interface NotificationItem extends Notification {
  /** Optional pre-formatted display timestamp supplied by container */
  createdAtLabel?: string | null;
}

export interface NotificationCardProps {
  notification: NotificationItem;
  onPress?: (notification: NotificationItem) => void;
  onOpenConversation?: (notification: NotificationItem) => void;
  onOpenListing?: (notification: NotificationItem) => void;
  disabled?: boolean;
}

const AUDIENCE_LABELS: Record<NotificationAudience, string> = {
  LISTER: 'For Lister / Owner',
  TENANT: 'For Tenant',
};

export const NotificationCard: React.FC<NotificationCardProps> = ({
  notification,
  onPress,
  onOpenConversation,
  onOpenListing,
  disabled = false,
}) => {
  const isUnread = !notification.isRead;
  const isLister = notification.audience === 'LISTER';
  const audienceLabel =
    AUDIENCE_LABELS[notification.audience] ?? String(notification.audience);
  const timeText = notification.createdAtLabel ?? notification.createdAt;

  const showConversationAction = Boolean(
    notification.conversationId && onOpenConversation
  );
  const showListingAction = Boolean(notification.listingId && onOpenListing);
  const hasActions = showConversationAction || showListingAction;

  const cardInner = (
    <View style={styles.cardBody}>
      {/* Audience Badge + Timestamp */}
      <View style={styles.topRow}>
        <View
          style={[
            styles.audiencePill,
            isLister ? styles.audiencePillDark : styles.audiencePillLight,
          ]}
        >
          <Text
            style={[
              styles.audienceText,
              isLister ? styles.audienceTextDark : styles.audienceTextLight,
            ]}
          >
            {audienceLabel}
          </Text>
        </View>

        <View style={styles.topRight}>
          {isUnread ? <View style={styles.unreadDot} /> : null}
          {timeText ? (
            <Text style={styles.timeText} numberOfLines={1}>
              {timeText}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Title & Body */}
      <Text style={[styles.title, isUnread && styles.titleUnread]}>
        {notification.title}
      </Text>
      <Text style={styles.body}>{notification.body}</Text>

      {/* Contextual Actions */}
      {hasActions ? (
        <View style={styles.actionsRow}>
          {showConversationAction && onOpenConversation ? (
            <Pressable
              disabled={disabled}
              onPress={() => onOpenConversation(notification)}
              style={[styles.primaryActionBtn, disabled && styles.actionDisabled]}
              accessibilityRole="button"
              accessibilityLabel={`Open in Inbox for ${notification.title}`}
              accessibilityState={{ disabled }}
            >
              <View style={styles.actionInner}>
                <Text style={styles.primaryActionText}>Open in Inbox</Text>
              </View>
            </Pressable>
          ) : null}

          {showListingAction && onOpenListing ? (
            <Pressable
              disabled={disabled}
              onPress={() => onOpenListing(notification)}
              style={[styles.secondaryActionBtn, disabled && styles.actionDisabled]}
              accessibilityRole="button"
              accessibilityLabel={`View Room for ${notification.title}`}
              accessibilityState={{ disabled }}
            >
              <View style={styles.actionInner}>
                <Text style={styles.secondaryActionText}>View Room</Text>
              </View>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        disabled={disabled}
        onPress={() => onPress(notification)}
        style={[
          styles.card,
          isUnread && styles.cardUnread,
          disabled && styles.cardDisabled,
        ]}
        accessibilityRole="button"
        accessibilityLabel={notification.title}
        accessibilityState={{ disabled }}
      >
        {cardInner}
      </Pressable>
    );
  }

  return (
    <View
      style={[
        styles.card,
        isUnread && styles.cardUnread,
        disabled && styles.cardDisabled,
      ]}
    >
      {cardInner}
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
  },
  cardUnread: {
    borderColor: gray[900],
  },
  cardDisabled: {
    opacity: 0.55,
  },
  cardBody: {
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  audiencePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  audiencePillDark: {
    backgroundColor: gray[900],
  },
  audiencePillLight: {
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
  },
  audienceText: {
    fontSize: 10,
    fontWeight: '700',
  },
  audienceTextDark: {
    color: gray.white,
  },
  audienceTextLight: {
    color: gray[700],
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: gray[900],
  },
  timeText: {
    fontSize: 10.5,
    fontWeight: '500',
    color: gray[500],
  },
  title: {
    fontSize: 13.5,
    fontWeight: '600',
    color: gray[900],
    lineHeight: 19,
  },
  titleUnread: {
    fontWeight: '700',
  },
  body: {
    fontSize: 12,
    fontWeight: '400',
    color: gray[600],
    lineHeight: 17,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
  },
  primaryActionBtn: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: gray[900],
    justifyContent: 'center',
  },
  secondaryActionBtn: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    justifyContent: 'center',
  },
  actionDisabled: {
    opacity: 0.45,
  },
  actionInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    fontSize: 11,
    fontWeight: '600',
    color: gray.white,
  },
  secondaryActionText: {
    fontSize: 11,
    fontWeight: '600',
    color: gray[800],
  },
});

export default NotificationCard;
