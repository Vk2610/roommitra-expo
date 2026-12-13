import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { formatINR } from '@/src/lib/currency';
import { gray } from '@/src/theme/colors';
import type { ApiRoom } from '../roomApi';

interface Props {
  visible: boolean;
  listing: ApiRoom | null;
  saving?: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onSave: (listingId: string, nextAvailable: number, nextMax: number) => void;
}

export const ManageOccupancySheet: React.FC<Props> = ({
  visible,
  listing,
  saving = false,
  errorMessage = null,
  onCancel,
  onSave,
}) => {
  const [maxOccupancy, setMaxOccupancy] = useState(1);
  const [availableOccupancy, setAvailableOccupancy] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (visible && listing) {
      setMaxOccupancy(Math.max(1, Math.round(listing.maxOccupancy)));
      setAvailableOccupancy(
        Math.min(Math.max(0, Math.round(listing.availableOccupancy)), Math.max(1, Math.round(listing.maxOccupancy)))
      );
      setValidationError(null);
    }
  }, [visible, listing]);

  if (!listing) return null;

  const adjustMax = (delta: number) => {
    const nextMax = Math.max(1, maxOccupancy + delta);
    setMaxOccupancy(nextMax);
    if (availableOccupancy > nextMax) {
      setAvailableOccupancy(nextMax);
    }
    setValidationError(null);
  };

  const adjustAvailable = (delta: number) => {
    const nextAvailable = Math.min(maxOccupancy, Math.max(0, availableOccupancy + delta));
    setAvailableOccupancy(nextAvailable);
    setValidationError(null);
  };

  const isTotalUnit = listing.pricingMode === 'TOTAL_UNIT';
  const previewPerHead = isTotalUnit
    ? Math.round(listing.totalMonthlyRent / maxOccupancy)
    : listing.perHeadRent;
  const previewTotal = isTotalUnit
    ? listing.totalMonthlyRent
    : listing.perHeadRent * maxOccupancy;

  const handleSave = () => {
    if (saving) return;
    if (!Number.isInteger(maxOccupancy) || maxOccupancy < 1) {
      setValidationError('Maximum occupancy must be an integer of at least 1.');
      return;
    }
    if (!Number.isInteger(availableOccupancy) || availableOccupancy < 0) {
      setValidationError('Available occupancy must be 0 or more.');
      return;
    }
    if (availableOccupancy > maxOccupancy) {
      setValidationError('Available occupancy cannot exceed maximum occupancy.');
      return;
    }
    onSave(listing.id, availableOccupancy, maxOccupancy);
  };

  const displayError = validationError || errorMessage;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!saving) onCancel();
      }}
    >
      <Pressable
        style={styles.backdrop}
        onPress={() => {
          if (!saving) onCancel();
        }}
      >
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.kicker}>MANAGE OCCUPANCY</Text>
            <Text style={styles.title} numberOfLines={2}>
              {listing.title}
            </Text>
          </View>

          <View style={styles.steppersCard}>
            <View style={styles.stepperRow}>
              <View style={styles.stepperTextCol}>
                <Text style={styles.stepperLabel}>Maximum occupancy</Text>
                <Text style={styles.stepperSub}>Total beds or tenant capacity</Text>
              </View>
              <View style={styles.stepperControls}>
                <Pressable
                  style={[styles.stepBtn, maxOccupancy <= 1 && styles.stepBtnDisabled]}
                  disabled={maxOccupancy <= 1 || saving}
                  onPress={() => adjustMax(-1)}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease maximum occupancy"
                >
                  <Minus size={15} color={gray[900]} />
                </Pressable>
                <Text style={styles.stepValue}>{maxOccupancy}</Text>
                <Pressable
                  style={styles.stepBtn}
                  disabled={saving}
                  onPress={() => adjustMax(1)}
                  accessibilityRole="button"
                  accessibilityLabel="Increase maximum occupancy"
                >
                  <Plus size={15} color={gray[900]} />
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.stepperRow}>
              <View style={styles.stepperTextCol}>
                <Text style={styles.stepperLabel}>Available occupancy</Text>
                <Text style={styles.stepperSub}>Currently vacant spots (0–{maxOccupancy})</Text>
              </View>
              <View style={styles.stepperControls}>
                <Pressable
                  style={[styles.stepBtn, availableOccupancy <= 0 && styles.stepBtnDisabled]}
                  disabled={availableOccupancy <= 0 || saving}
                  onPress={() => adjustAvailable(-1)}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease available occupancy"
                >
                  <Minus size={15} color={gray[900]} />
                </Pressable>
                <Text style={styles.stepValue}>{availableOccupancy}</Text>
                <Pressable
                  style={[
                    styles.stepBtn,
                    availableOccupancy >= maxOccupancy && styles.stepBtnDisabled,
                  ]}
                  disabled={availableOccupancy >= maxOccupancy || saving}
                  onPress={() => adjustAvailable(1)}
                  accessibilityRole="button"
                  accessibilityLabel="Increase available occupancy"
                >
                  <Plus size={15} color={gray[900]} />
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.previewCard}>
            <Text style={styles.previewKicker}>
              {isTotalUnit ? 'TOTAL UNIT RENT SPLIT' : 'PER-HEAD RENT TOTAL'}
            </Text>
            <View style={styles.previewRow}>
              <Text style={styles.previewLabel}>Per-head rent</Text>
              <Text style={styles.previewValue}>{formatINR(previewPerHead)}/mo</Text>
            </View>
            <View style={styles.previewRow}>
              <Text style={styles.previewLabel}>Total monthly rent</Text>
              <Text style={styles.previewValue}>{formatINR(previewTotal)}/mo</Text>
            </View>
          </View>

          {availableOccupancy === 0 ? (
            <View style={styles.bookedNotice}>
              <Text style={styles.bookedNoticeText}>
                With 0 available spots, listing status previews as{' '}
                <Text style={styles.bookedNoticeBold}>Booked</Text>.
              </Text>
            </View>
          ) : null}

          {displayError ? <Text style={styles.errorText}>{displayError}</Text> : null}

          <View style={styles.actions}>
            <Pressable
              style={styles.cancelBtn}
              onPress={onCancel}
              disabled={saving}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.saveBtn, saving && styles.stepBtnDisabled]}
              onPress={handleSave}
              disabled={saving}
              accessibilityRole="button"
            >
              <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save Changes'}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.48)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: gray.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 28,
    gap: 14,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: gray[300],
    alignSelf: 'center',
  },
  header: { gap: 4 },
  kicker: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1, color: gray[500] },
  title: { fontSize: 17, fontWeight: '800', color: gray[900] },
  steppersCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 14,
    gap: 12,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stepperTextCol: { flex: 1, gap: 2 },
  stepperLabel: { fontSize: 14, fontWeight: '700', color: gray[900] },
  stepperSub: { fontSize: 11.5, color: gray[500] },
  stepperControls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: { opacity: 0.45 },
  stepValue: {
    minWidth: 24,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: gray[900],
  },
  divider: { height: 1, backgroundColor: gray[200] },
  previewCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    padding: 14,
    gap: 8,
  },
  previewKicker: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.8, color: gray[500] },
  previewRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  previewLabel: { fontSize: 13, color: gray[600], fontWeight: '500' },
  previewValue: { fontSize: 14, color: gray[900], fontWeight: '700' },
  bookedNotice: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[100],
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  bookedNoticeText: { fontSize: 12, color: gray[700] },
  bookedNoticeBold: { fontWeight: '700', color: gray[900] },
  errorText: { fontSize: 12.5, fontWeight: '600', color: gray[900] },
  actions: { flexDirection: 'row', gap: 10, marginTop: 2 },
  cancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontSize: 14, fontWeight: '700', color: gray[900] },
  saveBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontSize: 14, fontWeight: '700', color: gray.white },
});
