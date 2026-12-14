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
      <View>
        <Text style={styles.heading}>Are you the owner?</Text>
        <Text style={styles.subheading}>
          Sets your role tag (Owner or Tenant) for this specific post only.
        </Text>
      </View>

      <View style={styles.optionsRow}>
        <Pressable
          onPress={() => handleSelectChoice('owner')}
          style={[styles.optionCard, choice === 'owner' && styles.optionCardSelected]}
          accessibilityRole="radio"
          accessibilityState={{ selected: choice === 'owner' }}
        >
          <View style={styles.optionInner}>
            <Text style={[styles.optionTitle, choice === 'owner' && styles.optionTitleSelected]}>
              Yes
            </Text>
            <Text style={[styles.optionSub, choice === 'owner' && styles.optionSubSelected]}>
              Owner
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => handleSelectChoice('non_owner')}
          style={[styles.optionCard, choice === 'non_owner' && styles.optionCardSelected]}
          accessibilityRole="radio"
          accessibilityState={{ selected: choice === 'non_owner' }}
        >
          <View style={styles.optionInner}>
            <Text style={[styles.optionTitle, choice === 'non_owner' && styles.optionTitleSelected]}>
              No
            </Text>
            <Text style={[styles.optionSub, choice === 'non_owner' && styles.optionSubSelected]}>
              Tenant
            </Text>
          </View>
        </Pressable>
      </View>

      {choice === 'owner' ? (
        <ElectricityBillPicker
          onVerificationChange={verification =>
            onOwnershipStateChange?.({ isOwner: true, verification })
          }
        />
      ) : (
        <Text style={styles.noBillNote}>No bill needed — you can post directly.</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  heading: {
    fontSize: 19,
    fontWeight: '700',
    color: gray[900],
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 12,
    color: gray[500],
    marginTop: 3,
    lineHeight: 17,
  },
  optionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  optionCard: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: gray[200],
    backgroundColor: gray[50],
    paddingVertical: 18,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCardSelected: {
    borderColor: gray[900],
    backgroundColor: gray[900],
  },
  optionInner: {
    alignItems: 'center',
    gap: 2,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: gray[900],
  },
  optionTitleSelected: {
    color: gray.white,
  },
  optionSub: {
    fontSize: 12,
    fontWeight: '500',
    color: gray[500],
  },
  optionSubSelected: {
    color: gray[300],
  },
  noBillNote: {
    fontSize: 12.5,
    fontWeight: '500',
    color: gray[600],
  },
});
