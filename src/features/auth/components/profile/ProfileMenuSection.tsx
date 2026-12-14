import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';

export interface ProfileMenuItemData {
  key: string;
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  onPress: () => void;
  danger?: boolean;
}

interface Props {
  title?: string;
  items: ProfileMenuItemData[];
}

export const ProfileMenuSection: React.FC<Props> = ({ title, items }) => {
  return (
    <View style={styles.sectionWrap}>
      {title ? <Text style={styles.sectionLabel}>{title}</Text> : null}
      <View style={styles.card}>
        {items.map((item, idx) => (
          <Pressable
            key={item.key}
            style={[styles.row, idx < items.length - 1 && styles.rowBorder]}
            onPress={item.onPress}
            accessibilityRole="button"
            accessibilityLabel={item.label}
          >
            <View style={styles.rowInner}>
              <View style={styles.iconBox}>{item.icon}</View>
              <View style={styles.textCol}>
                <Text style={[styles.label, item.danger && styles.dangerLabel]}>
                  {item.label}
                </Text>
                {item.subtitle ? <Text style={styles.subtitle}>{item.subtitle}</Text> : null}
              </View>
              <ChevronRight size={18} color={gray[400]} />
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sectionWrap: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: gray[500],
    paddingHorizontal: 4,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: gray.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    paddingHorizontal: 14,
  },
  row: {
    paddingVertical: 14,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: gray[100],
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: gray[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: gray[900],
  },
  dangerLabel: {
    color: '#B91C1C',
  },
  subtitle: {
    fontSize: 11.5,
    color: gray[500],
  },
});
