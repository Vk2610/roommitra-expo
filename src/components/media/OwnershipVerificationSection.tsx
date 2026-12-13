import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { gray } from '@/src/theme/colors';
import { ElectricityBillPicker, type ElectricityBillResult } from './ElectricityBillPicker';

export type OwnershipRoleChoice = 'owner' | 'non_owner';

interface Props {
  onOwnershipStateChange?: (state: {
    isOwner: boolean;
    verification: ElectricityBillResult | null;
  }) => void;
}

export const OwnershipVerificationSection: React.FC<Props> = ({ onOwnershipStateChange }) => {
  const [choice, setChoice] = useState<OwnershipRoleChoice>('non_owner');

  const handleSelectChoice = (nextChoice: OwnershipRoleChoice) => {
    if (nextChoice === choice) return;
    setChoice(nextChoice);
    if (nextChoice === 'non_owner') {
      onOwnershipStateChange?.({ isOwner: false, verification: null });
    } else {
      onOwnershipStateChange?.({ isOwner: true, verification: null });
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Property Ownership</Text>

      <View style={styles.optionsCol}>
        <Pressable
          onPress={() => handleSelectChoice('owner')}
          style={[styles.optionCard, choice === 'owner' && styles.optionCardSelected]}
          accessibilityRole="radio"
          accessibilityState={{ selected: choice === 'owner' }}
        >
          <View style={[styles.radioOuter, choice === 'owner' && styles.radioOuterSelected]}>
            {choice === 'owner' ? <View style={styles.radioInner} /> : null}
          </View>
          <Text style={[styles.optionText, choice === 'owner' && styles.optionTextSelected]}>
            I am the property owner.
          </Text>
        </Pressable>

        <Pressable
          onPress={() => handleSelectChoice('non_owner')}
          style={[styles.optionCard, choice === 'non_owner' && styles.optionCardSelected]}
          accessibilityRole="radio"
          accessibilityState={{ selected: choice === 'non_owner' }}
        >
          <View style={[styles.radioOuter, choice === 'non_owner' && styles.radioOuterSelected]}>
            {choice === 'non_owner' ? <View style={styles.radioInner} /> : null}
          </View>
          <Text style={[styles.optionText, choice === 'non_owner' && styles.optionTextSelected]}>
            I am not the property owner.
          </Text>
        </Pressable>
      </View>

      {choice === 'owner' ? (
        <ElectricityBillPicker
          onVerificationChange={verification =>
            onOwnershipStateChange?.({ isOwner: true, verification })
          }
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  heading: {
    fontSize: 16,
    fontWeight: '700',
    color: gray[900],
  },
  optionsCol: {
    gap: 8,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  optionCardSelected: {
    borderColor: gray[900],
    backgroundColor: gray.white,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: gray[400],
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: gray[900],
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: gray[900],
  },
  optionText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: gray[700],
  },
  optionTextSelected: {
    color: gray[900],
    fontWeight: '700',
  },
});
