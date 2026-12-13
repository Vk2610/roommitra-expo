import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { gray } from '@/src/theme/colors';

type Variant = 'primary' | 'secondary' | 'outline';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  leftAccessory?: ReactNode;
  rightAccessory?: ReactNode;
  disabled?: boolean;
}

export const AuthButton: React.FC<Props> = ({
  label,
  onPress,
  variant = 'primary',
  leftAccessory,
  rightAccessory,
  disabled = false,
}) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityState={{ disabled }}
    style={[
      styles.button,
      variant === 'primary' && styles.primary,
      variant === 'secondary' && styles.secondary,
      variant === 'outline' && styles.outline,
      disabled && (variant === 'primary' ? styles.primaryDisabled : styles.disabled),
    ]}
  >
    <View style={styles.content}>
      {leftAccessory}
      <Text
        style={[
          styles.label,
          variant === 'primary' && styles.primaryLabel,
          variant === 'secondary' && styles.secondaryLabel,
          variant === 'outline' && styles.outlineLabel,
          disabled && variant === 'primary' && styles.primaryDisabledLabel,
        ]}
      >
        {label}
      </Text>
      {rightAccessory}
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primary: { backgroundColor: gray[900] },
  primaryDisabled: { backgroundColor: gray[300] },
  secondary: { backgroundColor: gray[100], borderWidth: 1, borderColor: gray[200] },
  outline: { backgroundColor: gray.white, borderWidth: 1, borderColor: gray[300] },
  disabled: { opacity: 0.55 },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  label: { fontSize: 15, fontWeight: '700' },
  primaryLabel: { color: gray.white },
  primaryDisabledLabel: { color: gray[500] },
  secondaryLabel: { color: gray[900] },
  outlineLabel: { color: gray[900] },
});
