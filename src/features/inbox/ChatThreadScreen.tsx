import React, { type ReactNode } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertCircle, ArrowLeft, Home, MessageCircle } from 'lucide-react-native';
import { PublicImage } from '@/src/components/media/PublicImage';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';
import { MessageBubble, type ChatMessageDeliveryStatus } from './components/MessageBubble';
import { MessageComposer } from './components/MessageComposer';
import { SystemVisitCard, type SystemVisitEventData } from './components/SystemVisitCard';

export interface ChatThreadHeaderData {
  conversationId: string;
  participantName: string;
  participantImageUrl?: string | null;
  participantInfo?: string | null;
  conversationStatus?: string | null;
  propertyTitle: string;
  locality: string;
  city?: string | null;
  propertyImageUrl?: string | null;
  propertyInfo?: string | null;
}

export interface ChatThreadMessageItem {
  itemType?: 'MESSAGE';
  id: string;
  kind: 'INCOMING' | 'OUTGOING' | 'SYSTEM';
  senderId?: string;
  content: string;
  timestamp: string;
  status?: ChatMessageDeliveryStatus | null;
  consecutive?: boolean;
  visitEvent?: SystemVisitEventData | null;
}

export interface ChatThreadDateSeparatorItem {
  itemType: 'DATE_SEPARATOR';
  id: string;
  label: string;
}

export type ChatThreadDisplayItem = ChatThreadMessageItem | ChatThreadDateSeparatorItem;

export interface ChatThreadScreenProps {
  conversation: ChatThreadHeaderData | null;
  items: ChatThreadDisplayItem[];
  loading?: boolean;
  loadingOlder?: boolean;
  hasOlderMessages?: boolean;
  error?: string | null;
  unavailable?: boolean;
  unavailableMessage?: string;
  emptyTitle?: string;
  emptyMessage?: string;
  composerValue: string;
  onComposerChange: (text: string) => void;
  onSendMessage: () => void;
  sendingMessage?: boolean;
  composerDisabled?: boolean;
  composerError?: string | null;
  composerMaxLength?: number;
  onBack: () => void;
  onPressProperty?: () => void;
  headerActionLabel?: string;
  onHeaderAction?: () => void;
  headerAccessory?: ReactNode;
  onRetry?: () => void;
  onLoadOlder?: () => void;
  onRetryMessage?: (message: ChatThreadMessageItem) => void;
  onAcceptVisit?: (message: ChatThreadMessageItem) => void;
  onRequestReschedule?: (message: ChatThreadMessageItem) => void;
  onCancelVisit?: (message: ChatThreadMessageItem) => void;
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

export const ChatThreadScreen: React.FC<ChatThreadScreenProps> = ({
  conversation,
  items,
  loading = false,
  loadingOlder = false,
  hasOlderMessages = false,
  error = null,
  unavailable = false,
  unavailableMessage = 'This conversation is unavailable or could not be loaded.',
  emptyTitle = 'No messages yet',
  emptyMessage = 'Send a message below to start the conversation.',
  composerValue,
  onComposerChange,
  onSendMessage,
  sendingMessage = false,
  composerDisabled = false,
  composerError = null,
  composerMaxLength,
  onBack,
  onPressProperty,
  headerActionLabel,
  onHeaderAction,
  headerAccessory,
  onRetry,
  onLoadOlder,
  onRetryMessage,
  onAcceptVisit,
  onRequestReschedule,
  onCancelVisit,
}) => {
  if (unavailable || (!conversation && !loading)) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <Pressable
              onPress={onBack}
              hitSlop={8}
              style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Go back">
              <ArrowLeft size={18} color={gray[900]} />
            </Pressable>
            <Text style={styles.headerFallbackTitle}>Chat</Text>
            <View style={styles.headerSpacer} />
          </View>
        </View>

        <View style={styles.centerFallback}>
          <View style={styles.fallbackIcon}>
            <AlertCircle size={22} color={gray[900]} />
          </View>
          <Text style={styles.fallbackTitle}>Conversation unavailable</Text>
          <Text style={styles.fallbackBody}>{error || unavailableMessage}</Text>
          {onRetry ? (
            <Pressable
              style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
              onPress={onRetry}
              accessibilityRole="button">
              <Text style={styles.retryBtnText}>Retry</Text>
            </Pressable>
          ) : null}
        </View>
      </SafeAreaView>
    );
  }

  const isInitialLoading = loading && items.length === 0;
  const hasBlockingError = Boolean(error) && items.length === 0;
  const locationText = conversation
    ? [conversation.locality, conversation.city].filter(Boolean).join(', ')
    : '';
  const propertySubline = conversation
    ? [locationText, conversation.propertyInfo].filter(Boolean).join(' · ')
    : '';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Header + Property Info */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Pressable
            onPress={onBack}
            hitSlop={8}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Go back">
            <ArrowLeft size={18} color={gray[900]} />
          </Pressable>

          {conversation ? (
            <View style={styles.participantWrap}>
              {conversation.participantImageUrl ? (
                <PublicImage
                  uri={conversation.participantImageUrl}
                  width={36}
                  height={36}
                  borderRadius={18}
                  variant="avatar"
                  resizeMode="cover"
                  accessibilityLabel={conversation.participantName}
                />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarInitials}>
                    {getParticipantInitials(conversation.participantName)}
                  </Text>
                </View>
              )}

              <View style={styles.participantTextCol}>
                <View style={styles.nameRow}>
                  <Text style={styles.participantName} numberOfLines={1}>
                    {conversation.participantName}
                  </Text>
                  {conversation.conversationStatus ? (
                    <View style={styles.statusChip}>
                      <Text style={styles.statusChipText}>{conversation.conversationStatus}</Text>
                    </View>
                  ) : null}
                </View>
                {conversation.participantInfo ? (
                  <Text style={styles.participantInfo} numberOfLines={1}>
                    {conversation.participantInfo}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : (
            <View style={styles.participantWrap}>
              <Text style={styles.headerFallbackTitle}>Loading chat…</Text>
            </View>
          )}

          {headerAccessory}

          {headerActionLabel && onHeaderAction ? (
            <Pressable
              onPress={onHeaderAction}
              style={({ pressed }) => [styles.headerActionBtn, pressed && styles.pressed]}
              accessibilityRole="button">
              <Text style={styles.headerActionText}>{headerActionLabel}</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Property Context Bar */}
        {conversation ? (
          <View style={styles.propertyBar}>
            {conversation.propertyImageUrl ? (
              <PublicImage
                uri={conversation.propertyImageUrl}
                width={38}
                height={38}
                borderRadius={10}
                resizeMode="cover"
                accessibilityLabel={conversation.propertyTitle}
              />
            ) : (
              <View style={styles.propertyThumbFallback}>
                <Home size={15} color={gray[500]} />
              </View>
            )}

            <View style={styles.propertyTextCol}>
              <Text style={styles.propertyTitle} numberOfLines={1}>
                {conversation.propertyTitle}
              </Text>
              {propertySubline ? (
                <Text style={styles.propertySubline} numberOfLines={1}>
                  {propertySubline}
                </Text>
              ) : null}
            </View>

            {onPressProperty ? (
              <Pressable
                onPress={onPressProperty}
                style={({ pressed }) => [styles.viewBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`View ${conversation.propertyTitle}`}>
                <Text style={styles.viewBtnText}>View</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Keyboard-Safe Thread + Composer */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          data={!isInitialLoading && !hasBlockingError ? items : []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View style={styles.listHeaderBlock}>
              {loadingOlder ? (
                <View style={styles.loadingOlderRow}>
                  <ActivityIndicator size="small" color={gray[600]} />
                  <Text style={styles.loadingOlderText}>Loading older messages…</Text>
                </View>
              ) : hasOlderMessages && onLoadOlder ? (
                <Pressable
                  onPress={onLoadOlder}
                  style={({ pressed }) => [styles.loadOlderBtn, pressed && styles.pressed]}
                  accessibilityRole="button">
                  <Text style={styles.loadOlderText}>Load older messages</Text>
                </Pressable>
              ) : null}

              {error && items.length > 0 ? (
                <View style={styles.inlineErrorCard}>
                  <AlertCircle size={14} color={gray[900]} />
                  <Text style={styles.inlineErrorText}>{error}</Text>
                  {onRetry ? (
                    <Pressable onPress={onRetry} accessibilityRole="button">
                      <Text style={styles.retryLink}>Retry</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          }
          renderItem={({ item }) => {
            if (item.itemType === 'DATE_SEPARATOR') {
              return (
                <View style={styles.dateSeparatorWrap}>
                  <View style={styles.dateSeparatorPill}>
                    <Text style={styles.dateSeparatorText}>{item.label}</Text>
                  </View>
                </View>
              );
            }

            if (item.kind === 'SYSTEM' && !item.visitEvent)
              return (
                <View style={{ padding: 12, alignItems: 'center' }}>
                  <Text>{item.content}</Text>
                  <Text>{item.timestamp}</Text>
                </View>
              );
            if (item.kind === 'SYSTEM' && item.visitEvent) {
              return (
                <SystemVisitCard
                  event={item.visitEvent}
                  timestamp={item.timestamp}
                  onAcceptVisit={onAcceptVisit ? () => onAcceptVisit(item) : undefined}
                  onRequestReschedule={
                    onRequestReschedule ? () => onRequestReschedule(item) : undefined
                  }
                  onCancelVisit={onCancelVisit ? () => onCancelVisit(item) : undefined}
                />
              );
            }

            return (
              <MessageBubble
                id={item.id}
                direction={item.kind === 'OUTGOING' ? 'OUTGOING' : 'INCOMING'}
                content={item.content}
                timestamp={item.timestamp}
                status={item.status ?? null}
                consecutive={Boolean(item.consecutive)}
                onRetry={onRetryMessage ? () => onRetryMessage(item) : undefined}
              />
            );
          }}
          ListEmptyComponent={
            isInitialLoading ? (
              <View style={styles.centerFallback}>
                <ActivityIndicator size="small" color={gray[900]} />
                <Text style={styles.fallbackBody}>Loading messages…</Text>
              </View>
            ) : hasBlockingError ? (
              <View style={styles.centerFallback}>
                <View style={styles.fallbackIcon}>
                  <AlertCircle size={22} color={gray[900]} />
                </View>
                <Text style={styles.fallbackTitle}>Could not load messages</Text>
                <Text style={styles.fallbackBody}>{error}</Text>
                {onRetry ? (
                  <Pressable
                    style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
                    onPress={onRetry}
                    accessibilityRole="button">
                    <Text style={styles.retryBtnText}>Retry</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <View style={styles.centerFallback}>
                <View style={styles.fallbackIcon}>
                  <MessageCircle size={22} color={gray[500]} />
                </View>
                <Text style={styles.fallbackTitle}>{emptyTitle}</Text>
                <Text style={styles.fallbackBody}>{emptyMessage}</Text>
              </View>
            )
          }
        />

        <MessageComposer
          value={composerValue}
          onChangeText={onComposerChange}
          onSend={onSendMessage}
          sending={sendingMessage}
          disabled={composerDisabled || isInitialLoading || hasBlockingError}
          errorMessage={composerError}
          maxLength={composerMaxLength}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: gray[50],
  },
  flex: {
    flex: 1,
  },
  header: {
    backgroundColor: gray.white,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerSpacer: {
    width: 36,
  },
  headerFallbackTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: gray[900],
  },
  participantWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarFallback: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarInitials: {
    fontSize: 12.5,
    fontWeight: '700',
    color: gray[900],
  },
  participantTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  participantName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: gray[900],
    flexShrink: 1,
  },
  statusChip: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: radii.pill,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
  },
  statusChipText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: gray[700],
  },
  participantInfo: {
    fontSize: 11,
    fontWeight: '500',
    color: gray[500],
  },
  headerActionBtn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerActionText: {
    fontSize: 11,
    fontWeight: '600',
    color: gray[800],
  },
  propertyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 9,
    borderRadius: radii.md,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  propertyThumbFallback: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  propertyTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  propertyTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: gray[900],
  },
  propertySubline: {
    fontSize: 11,
    fontWeight: '500',
    color: gray[500],
  },
  viewBtn: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  viewBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: gray[800],
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 18,
    flexGrow: 1,
  },
  listHeaderBlock: {
    gap: 8,
  },
  loadingOlderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  loadingOlderText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: gray[500],
  },
  loadOlderBtn: {
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[200],
    marginBottom: 6,
  },
  loadOlderText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: gray[700],
  },
  inlineErrorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: gray.white,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: gray[300],
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 6,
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
  dateSeparatorWrap: {
    alignItems: 'center',
    marginVertical: 10,
  },
  dateSeparatorPill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: gray[200],
  },
  dateSeparatorText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: gray[700],
  },
  centerFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  fallbackIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: gray[900],
    textAlign: 'center',
  },
  fallbackBody: {
    fontSize: 13,
    lineHeight: 19,
    color: gray[500],
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: gray[900],
  },
  retryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: gray.white,
  },
  pressed: {
    opacity: 0.8,
  },
});

export default ChatThreadScreen;
