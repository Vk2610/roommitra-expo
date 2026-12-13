import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { gray } from '../../theme/colors';
import { VerifiedIcon } from '../../components/common/Icons';

export const VerificationBadgeNote: React.FC<{ verified: boolean; note: string }> = ({
  verified,
  note,
}) => (
  <View style={styles.box}>
    <View style={styles.titleRow}>
      {verified && <VerifiedIcon size={13} color={gray[900]} />}
      <Text style={styles.title}>{verified ? 'What was checked' : 'Unverified listing'}</Text>
    </View>
    <Text style={styles.body}>
      {note}. Phone or bill submission does not independently guarantee legal property ownership—always inspect in person.
    </Text>
  </View>
);

const styles = StyleSheet.create({
  box: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    gap: 4,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontSize: 12, fontWeight: '700', color: gray[900] },
  body: { fontSize: 11, color: gray[600], lineHeight: 16 },
});