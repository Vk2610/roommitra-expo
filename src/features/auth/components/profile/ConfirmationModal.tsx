import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { brand } from '@/src/theme/brandVariables';
import { gray } from '@/src/theme/colors';

interface Props {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmationModal: React.FC<Props> = ({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!loading) onCancel();
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          <View style={styles.actions}>
            <Pressable
              style={[styles.cancelBtn, loading && styles.disabled]}
              disabled={loading}
              onPress={onCancel}
              accessibilityRole="button"
            >
              <View>
                <Text style={styles.cancelText}>{cancelLabel}</Text>
              </View>
            </Pressable>
            <Pressable
              style={[styles.confirmBtn, loading && styles.disabled]}
              disabled={loading}
              onPress={onConfirm}
              accessibilityRole="button"
            >
              <View>
                <Text style={styles.confirmText}>{confirmLabel}</Text>
              </View>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.48)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: gray.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 20,
    gap: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: gray[900],
  },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
    color: gray[600],
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: gray[800],
  },
  confirmBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: brand.onPrimary,
  },
  disabled: {
    opacity: 0.55,
  },
});
