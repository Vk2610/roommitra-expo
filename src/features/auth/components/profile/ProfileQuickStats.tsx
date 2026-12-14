import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { gray } from '@/src/theme/colors';

export interface ProfileStatItem {
  key: string;
  value: string;
  label: string;
  onPress: () => void;
}

interface Props {
  items: ProfileStatItem[];
}

export const ProfileQuickStats: React.FC<Props> = ({ items }) => {
  return (
    <View style={styles.grid}>
      {items.map(item => (
        <Pressable
          key={item.key}
          style={[styles.card]}
          onPress={item.onPress}
          accessibilityRole="button"
          accessibilityLabel={`${item.label}: ${item.value}`}
        >
          <View style={styles.cardInner}>
            <Text style={styles.value} numberOfLines={1}>
              {item.value}
            </Text>
            <Text style={styles.label} numberOfLines={1}>
              {item.label}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    gap: 9,
  },
  card: {
    flex: 1,
    backgroundColor: gray.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[200],
    paddingVertical: 14,
    paddingHorizontal: 6,
  },
  cardInner: {
    alignItems: 'center',
    gap: 3,
  },
  value: {
    fontSize: 20,
    fontWeight: '800',
    color: gray[900],
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: gray[600],
  },
});
