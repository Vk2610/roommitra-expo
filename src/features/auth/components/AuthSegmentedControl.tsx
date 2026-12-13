import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { gray } from '@/src/theme/colors';

export type AuthTab = 'login' | 'register';

interface Props {
  activeTab: AuthTab;
  onSelect: (tab: AuthTab) => void;
}

export const AuthSegmentedControl: React.FC<Props> = ({ activeTab, onSelect }) => (
  <View style={styles.track} accessibilityRole="tablist">
    <Pressable
      onPress={() => onSelect('login')}
      accessibilityRole="tab"
      accessibilityState={{ selected: activeTab === 'login' }}
      style={[styles.segment, activeTab === 'login' && styles.segmentActive]}
    >
      <Text style={[styles.label, activeTab === 'login' && styles.labelActive]}>Log In</Text>
    </Pressable>

    <Pressable
      onPress={() => onSelect('register')}
      accessibilityRole="tab"
      accessibilityState={{ selected: activeTab === 'register' }}
      style={[styles.segment, activeTab === 'register' && styles.segmentActive]}
    >
      <Text style={[styles.label, activeTab === 'register' && styles.labelActive]}>Sign Up</Text>
    </Pressable>
  </View>
);

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: gray.white,
    borderRadius: 999,
    padding: 4,
    borderWidth: 1,
    borderColor: gray[200],
    marginTop: 20,
  },
  segment: {
    flex: 1,
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: gray[900],
  },
  label: {
    fontSize: 13.5,
    fontWeight: '600',
    color: gray[700],
  },
  labelActive: {
    color: gray.white,
    fontWeight: '700',
  },
});
