import React from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { gray } from '@/src/theme/colors';

interface Props {
  title: string;
  subtitle: string;
  titleStyle?: TextStyle;
  topLeft?: React.ReactNode;
  topRight?: React.ReactNode;
  centerBadge?: React.ReactNode;
  centered?: boolean;
  children?: React.ReactNode;
}

export const AuthHeader: React.FC<Props> = ({
  title,
  subtitle,
  titleStyle,
  topLeft,
  topRight,
  centerBadge,
  centered = false,
  children,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.topRow}>
        {topLeft ?? <Text style={styles.brand}>RoomMitra</Text>}
        {topRight ?? null}
      </View>

      {centerBadge ? <View style={styles.centerBadge}>{centerBadge}</View> : null}

      <Text style={[styles.title, centered && styles.centeredText, titleStyle]}>{title}</Text>
      <Text style={[styles.subtitle, centered && styles.centeredText]}>{subtitle}</Text>

      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: gray[100],
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
    paddingHorizontal: 22,
    paddingBottom: 22,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 34,
  },
  brand: {
    color: gray[900],
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  centerBadge: {
    alignItems: 'center',
    marginTop: 14,
  },
  title: {
    color: gray[900],
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.7,
    marginTop: 18,
  },
  subtitle: {
    color: gray[500],
    fontSize: 13.5,
    lineHeight: 19,
    marginTop: 6,
  },
  centeredText: {
    textAlign: 'center',
  },
});
