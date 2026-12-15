import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AlertCircle, Send } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';

export interface MessageComposerProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  sending?: boolean;
  disabled?: boolean;
  errorMessage?: string | null;
  placeholder?: string;
  maxLength?: number;
}

export const MessageComposer: React.FC<MessageComposerProps> = ({
  value,
  onChangeText,
  onSend,
  sending = false,
  disabled = false,
  errorMessage = null,
  placeholder = 'Reply in Inbox…',
  maxLength,
}) => {
  const trimmedEmpty = value.trim().length === 0;
  const isInputDisabled = disabled || sending;
  const isSendDisabled = disabled || sending || trimmedEmpty;
  const showCounter = typeof maxLength === 'number' && value.length > 0;

  return (
    <View style={styles.container}>
      {errorMessage ? (
        <View style={styles.errorRow} accessibilityLiveRegion="polite">
          <AlertCircle size={13} color={gray[900]} />
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      <View style={styles.composerRow}>
        <View style={styles.inputWrap}>
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={gray[400]}
            multiline
            maxLength={maxLength}
            editable={!isInputDisabled}
            style={[styles.input, isInputDisabled && styles.inputDisabled]}
            accessibilityLabel="Message input"
          />
          {showCounter ? (
            <Text style={styles.counterText}>
              {value.length}/{maxLength}
            </Text>
          ) : null}
        </View>

        <Pressable
          disabled={isSendDisabled}
          onPress={onSend}
          style={[styles.sendBtn, isSendDisabled && styles.sendBtnDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Send message"
          accessibilityState={{
            disabled: isSendDisabled,
            busy: sending,
          }}
        >
          <View style={styles.sendBtnInner}>
            {sending ? (
              <ActivityIndicator size="small" color={gray.white} />
            ) : (
              <Send size={16} color={gray.white} />
            )}
          </View>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: gray.white,
    borderTopWidth: 1,
    borderTopColor: gray[200],
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[900],
  },
  errorText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: gray[900],
    lineHeight: 16,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  inputWrap: {
    flex: 1,
    minHeight: 42,
    maxHeight: 112,
    borderRadius: 22,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[300],
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  input: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: gray[900],
    paddingTop: 0,
    paddingBottom: 0,
    maxHeight: 94,
  },
  inputDisabled: {
    color: gray[400],
  },
  counterText: {
    fontSize: 10,
    fontWeight: '600',
    color: gray[400],
    paddingBottom: 1,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sendBtnInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: gray[300],
  },
});

export default MessageComposer;
