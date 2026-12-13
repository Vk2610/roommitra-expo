import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { RefreshCw } from 'lucide-react-native';
import { RoomListing } from '../../data/sataraData';
import { formatINR } from '../../lib/currency';
import { gray } from '../../theme/colors';
import type { Cost } from './roomApi';

interface Props {
  item: RoomListing;
  cost?: Cost;
  pricingMode?: 'PER_HEAD' | 'TOTAL_UNIT';
  perHeadRent?: number;
  maxOccupancy?: number;
  onRefreshEstimate?: () => Promise<Cost | void>;
}

export const MovingInCostCard: React.FC<Props> = ({
  item,
  cost,
  pricingMode,
  perHeadRent,
  maxOccupancy,
  onRefreshEstimate,
}) => {
  const [localCost, setLocalCost] = useState<Cost | undefined>(cost);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);
  const itemIdRef = useRef(item.id);
  itemIdRef.current = item.id;

  useEffect(() => {
    requestSeqRef.current += 1;
    setLocalCost(cost);
    setRefreshing(false);
    setRefreshError(null);
  }, [item.id, cost]);

  if (!localCost) return null;

  const handleRefresh = async () => {
    if (!onRefreshEstimate || refreshing) return;
    const seq = ++requestSeqRef.current;
    const targetId = item.id;
    setRefreshing(true);
    setRefreshError(null);
    try {
      const next = await onRefreshEstimate();
      if (requestSeqRef.current !== seq || itemIdRef.current !== targetId) return;
      if (next) {
        setLocalCost(next);
      }
    } catch (err) {
      if (requestSeqRef.current !== seq || itemIdRef.current !== targetId) return;
      setRefreshError(
        err instanceof Error ? err.message : 'Unable to refresh moving-in estimate.'
      );
    } finally {
      if (requestSeqRef.current === seq && itemIdRef.current === targetId) {
        setRefreshing(false);
      }
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Estimated Moving-In Cost</Text>
        {onRefreshEstimate ? (
          <Pressable
            onPress={() => void handleRefresh()}
            disabled={refreshing}
            style={[styles.refreshBtn, refreshing && styles.refreshBtnDisabled]}
            accessibilityRole="button"
            accessibilityLabel="Refresh estimate"
          >
            {refreshing ? (
              <ActivityIndicator size="small" color={gray[900]} />
            ) : (
              <RefreshCw size={13} color={gray[900]} />
            )}
            <Text style={styles.refreshText}>
              {refreshing ? 'Refreshing…' : 'Refresh Estimate'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>First Month Rent</Text>
        <Text style={styles.val}>{formatINR(localCost.firstMonthRent)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>Security Deposit (Refundable)</Text>
        <Text style={styles.val}>{formatINR(localCost.securityDeposit)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>Brokerage Charges</Text>
        <Text style={styles.val}>
          {localCost.brokerageCharge === 0 ? '₹0 (Direct)' : formatINR(localCost.brokerageCharge)}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>Maintenance</Text>
        <Text style={styles.val}>{formatINR(localCost.maintenanceCharge)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>Other Charges</Text>
        <Text style={styles.val}>{formatINR(localCost.otherCharges)}</Text>
      </View>

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Estimated Upfront Total</Text>
        <Text style={styles.totalVal}>{formatINR(localCost.estimatedTotalUpfront)}</Text>
      </View>

      {pricingMode === 'TOTAL_UNIT' && perHeadRent && maxOccupancy ? (
        <Text style={styles.splitNote}>
          Per-head split: {formatINR(perHeadRent)}/mo across {maxOccupancy} max occupancy.
        </Text>
      ) : null}

      {refreshError ? <Text style={styles.errorText}>{refreshError}</Text> : null}

      <Text style={styles.disclaimer}>{localCost.disclaimer}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 14,
    borderRadius: 18,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  heading: { fontSize: 14, fontWeight: '700', color: gray[900] },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  refreshBtnDisabled: { opacity: 0.6 },
  refreshText: { fontSize: 11.5, fontWeight: '700', color: gray[900] },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 12.5, color: gray[600] },
  val: { fontSize: 12.5, fontWeight: '600', color: gray[900] },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
    borderColor: gray[300],
  },
  totalLabel: { fontSize: 13.5, fontWeight: '700', color: gray[900] },
  totalVal: { fontSize: 16, fontWeight: '800', color: gray[900] },
  splitNote: { fontSize: 11.5, fontWeight: '600', color: gray[700] },
  errorText: { fontSize: 12, fontWeight: '600', color: gray[900] },
  disclaimer: { fontSize: 10.5, color: gray[500], lineHeight: 15, marginTop: 2 },
});
