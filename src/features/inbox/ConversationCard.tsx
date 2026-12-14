import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Clock } from 'lucide-react-native';
import { PublicImage } from '@/src/components/media/PublicImage';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';

export interface InboxConversationItem {
  conversationId: string;
  participantName: string;
  participantImageUrl?: string | null;
  propertyTitle: string;
  locality: string;
  lastMessagePreview: string;
  lastMessageTime: string;
  unreadCount: number;
  hasVisitRequest: boolean;
  visitPreview?: string | null;
}

export interface ConversationCardProps {
  conversation: InboxConversationItem;
  onPress: (conversation: InboxConversationItem) => void;
  disabled?: boolean;
}

function getParticipantInitials(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'RM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const ConversationCard: React.FC<ConversationCardProps> = ({
  conversation,
  onPress,
  disabled = false,
}) => {
  const hasUnread = conversation.unreadCount > 0;
  const unreadLabel =
    conversation.unreadCount > 99 ? '99+' : String(conversation.unreadCount);
  const subtitle = [conversation.propertyTitle, conversation.locality]
    .filter(Boolean)
    .join(' · ');
  const previewText =
    conversation.hasVisitRequest && conversation.visitPreview
      ? conversation.visitPreview
      : conversation.lastMessagePreview;

  return (
    <Pressable
      disabled={disabled}
      onPress={() => onPress(conversation)}
      style={[
        styles.card,
        hasUnread && styles.cardUnread,
        disabled && styles.cardDisabled,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Conversation with ${conversation.participantName} about ${conversation.propertyTitle}`}
      accessibilityState={{ disabled }}
    >
      <View style={styles.cardRow}>
        {/* Avatar */}
        <View style={styles.avatarWrap}>
          {conversation.hasVisitRequest ? (
            <View style={[styles.avatar, styles.avatarDark]}>
              <Clock size={18} color={gray.white} strokeWidth={2.1} />
            </View>
          ) : conversation.participantImageUrl ? (
            <PublicImage
              uri={conversation.participantImageUrl}
              width={44}
              height={44}
              borderRadius={22}
              variant="avatar"
              resizeMode="cover"
              accessibilityLabel={conversation.participantName}
            />
          ) : (
            <View style={[styles.avatar, styles.avatarNeutral]}>
              <Text style={styles.avatarInitials}>
                {getParticipantInitials(conversation.participantName)}
              </Text>
            </View>
          )}
        </View>

        {/* Conversation Info */}
        <View style={styles.content}>
          <View style={styles.topRow}>
            <Text style={[styles.name, hasUnread && styles.nameUnread]} numberOfLines={1}>
              {conversation.participantName}
            </Text>
            {conversation.lastMessageTime ? (
              <Text style={styles.time} numberOfLines={1}>
                {conversation.lastMessageTime}
              </Text>
            ) : null}
          </View>

          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}

          {previewText || hasUnread ? (
            <View style={styles.previewRow}>
              <Text
                style={[styles.preview, hasUnread && styles.previewUnread]}
                numberOfLines={1}
              >
                {previewText}
              </Text>

              {hasUnread ? (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadBadgeText}>{unreadLabel}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 14,
    borderRadius: radii.lg,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[200],
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardUnread: {
    borderColor: gray[900],
  },
  cardDisabled: {
    opacity: 0.5,
  },
  avatarWrap: {
    width: 44,
    height: 44,
    flexShrink: 0,
    flexGrow: 0,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarDark: {
    backgroundColor: gray[900],
  },
  avatarNeutral: {
    backgroundColor: gray[200],
  },
  avatarInitials: {
    fontSize: 14,
    fontWeight: '700',
    color: gray[900],
  },
  content: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    fontWeight: '600',
    color: gray[900],
  },
  nameUnread: {
    fontWeight: '700',
  },
  time: {
    fontSize: 10.5,
    fontWeight: '500',
    color: gray[500],
    flexShrink: 0,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: gray[500],
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  preview: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    fontWeight: '400',
    color: gray[700],
  },
  previewUnread: {
    fontWeight: '600',
    color: gray[900],
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    flexGrow: 0,
    alignSelf: 'center',
  },
  unreadBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: gray.white,
    textAlign: 'center',
  },
});

export default ConversationCard;
