import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { gray } from '@/src/theme/colors';

export const AuthDivider: React.FC = () => (
  <View style={styles.row}>
    <View style={styles.line} />
    <Text style={styles.label}>or</Text>
    <View style={styles.line} />
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  line: { flex: 1, height: 1.5, backgroundColor: gray[200] },
  label: { color: gray[500], fontSize: 12 },
});
