import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { gray } from '../../theme/colors';

interface StubScreenProps {
  title: string;
  showBack?: boolean;
}

export const StubScreen: React.FC<StubScreenProps> = ({ title, showBack = true }) => (
  <View style={styles.stub}>
    <Text style={styles.stubTitle}>{title}</Text>
    {showBack && (
      <Pressable style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>Go Back</Text>
      </Pressable>
    )}
  </View>
);

const styles = StyleSheet.create({
  stub: {
    flex: 1,
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  stubTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: gray[900],
  },
  backBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: gray[900],
  },
  backText: {
    color: gray.white,
    fontSize: 13,
    fontWeight: '600',
  },
});
