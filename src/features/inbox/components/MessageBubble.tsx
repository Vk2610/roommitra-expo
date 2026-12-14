import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertCircle, RotateCcw } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';

export type ChatMessageDeliveryStatus =
  'SENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | 'UNCERTAIN';

export interface MessageBubbleProps {
  id: string;
  direction: 'INCOMING' | 'OUTGOING';
  content: string;
  timestamp: string;
  status?: ChatMessageDeliveryStatus | null;
  consecutive?: boolean;
  onRetry?: () => void;
}

const STATUS_TEXT: Record<Exclude<ChatMessageDeliveryStatus, 'FAILED'>, string> = {
  SENDING: 'Sending…',
  SENT: 'Sent',
  UNCERTAIN: 'Unconfirmed',
  DELIVERED: 'Delivered',
  READ: 'Read',
};

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  direction,
  content,
  timestamp,
  status = null,
  consecutive = false,
  onRetry,
}) => {
  const isOutgoing = direction === 'OUTGOING';
  const isFailed = status === 'FAILED' || status === 'UNCERTAIN';
  const statusLabel = status && status !== 'FAILED' ? STATUS_TEXT[status] : null;

  return (
    <View
      style={[
        styles.wrapper,
        isOutgoing ? styles.wrapperOutgoing : styles.wrapperIncoming,
        consecutive && styles.wrapperConsecutive,
      ]}>
      <View
        style={[
          styles.bubble,
          isOutgoing ? styles.bubbleOutgoing : styles.bubbleIncoming,
          isFailed && styles.bubbleFailed,
        ]}>
        <Text
          style={[
            styles.contentText,
            isOutgoing ? styles.contentOutgoing : styles.contentIncoming,
          ]}>
          {content}
        </Text>
      </View>

      <View style={[styles.metaRow, isOutgoing ? styles.metaOutgoing : styles.metaIncoming]}>
        {timestamp ? <Text style={styles.timestamp}>{timestamp}</Text> : null}

        {isOutgoing && statusLabel && !isFailed ? (
          <Text style={styles.statusText}>· {statusLabel}</Text>
        ) : null}

        {isFailed ? (
          <View style={styles.failedRow}>
            <AlertCircle size={11} color={gray[900]} />
            <Text style={styles.failedText}>
              {status === 'UNCERTAIN' ? 'Unconfirmed' : 'Failed'}
            </Text>
            {onRetry ? (
              <Pressable
                onPress={onRetry}
                hitSlop={6}
                style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Retry sending message">
                <RotateCcw size={11} color={gray[900]} />
                <Text style={styles.retryText}>
                  {status === 'UNCERTAIN' ? 'Retry (may duplicate)' : 'Retry'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    marginTop: 10,
  },
  wrapperConsecutive: {
    marginTop: 4,
  },
  wrapperIncoming: {
    alignItems: 'flex-start',
  },
  wrapperOutgoing: {
    alignItems: 'flex-end',
  },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    flexShrink: 1,
  },
  bubbleIncoming: {
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[200],
    borderBottomLeftRadius: 4,
  },
  bubbleOutgoing: {
    backgroundColor: gray[900],
    borderBottomRightRadius: 4,
  },
  bubbleFailed: {
    borderWidth: 1.5,
    borderColor: gray[700],
  },
  contentText: {
    fontSize: 13,
    lineHeight: 19,
  },
  contentIncoming: {
    color: gray[900],
  },
  contentOutgoing: {
    color: gray.white,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 4,
    paddingHorizontal: 2,
  },
  metaIncoming: {
    justifyContent: 'flex-start',
  },
  metaOutgoing: {
    justifyContent: 'flex-end',
  },
  timestamp: {
    fontSize: 10,
    fontWeight: '500',
    color: gray[400],
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
    color: gray[500],
  },
  failedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  failedText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: gray[900],
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: gray[200],
  },
  retryText: {
    fontSize: 10,
    fontWeight: '700',
    color: gray[900],
  },
  pressed: {
    opacity: 0.75,
  },
});

export default MessageBubble;
