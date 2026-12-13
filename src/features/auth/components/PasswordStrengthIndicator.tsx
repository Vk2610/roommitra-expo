import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { gray } from '@/src/theme/colors';

interface Props {
  password: string;
}

function getPasswordStrength(password: string): { score: number; label: string } {
  if (!password) {
    return { score: 0, label: '' };
  }

  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  const effectiveScore = Math.max(1, score);
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  return { score: effectiveScore, label: labels[effectiveScore] };
}

const ACTIVE_BAR_COLORS = [gray[200], gray[400], gray[600], gray[800], gray[900]];

export const PasswordStrengthIndicator: React.FC<Props> = ({ password }) => {
  const { score, label } = getPasswordStrength(password);

  return (
    <View style={styles.container}>
      <View style={styles.barsRow}>
        {[1, 2, 3, 4].map(segment => {
          const filled = segment <= score;
          return (
            <View
              key={segment}
              style={[
                styles.bar,
                { backgroundColor: filled ? ACTIVE_BAR_COLORS[score] : gray[200] },
              ]}
            />
          );
        })}
      </View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 5,
    marginTop: 2,
  },
  barsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  bar: {
    flex: 1,
    height: 3.5,
    borderRadius: 2,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '600',
    color: gray[600],
    alignSelf: 'flex-end',
  },
});
