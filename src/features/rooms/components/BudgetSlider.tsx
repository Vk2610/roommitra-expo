import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { formatINR } from '../../../lib/currency';
import { BUDGET_STEP, MIN_BUDGET, UNRESTRICTED_BUDGET } from '../../../store/filterStore';

const THUMB_SIZE = 26;
const TICK_COUNT = 7;

interface Props {
  value: number;
  onChange: (nextBudget: number) => void;
}

function clampToStep(raw: number): number {
  const clamped = Math.min(UNRESTRICTED_BUDGET, Math.max(MIN_BUDGET, raw));
  const steps = Math.round((clamped - MIN_BUDGET) / BUDGET_STEP);
  return Math.min(UNRESTRICTED_BUDGET, MIN_BUDGET + steps * BUDGET_STEP);
}

export const BudgetSlider: React.FC<Props> = ({ value, onChange }) => {
  const effectiveValue = value >= UNRESTRICTED_BUDGET ? UNRESTRICTED_BUDGET : clampToStep(value);
  const [trackWidth, setTrackWidth] = useState(0);

  const trackWidthRef = useRef(0);
  const grantXRef = useRef(0);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const updateFromX = (x: number) => {
    const width = trackWidthRef.current;
    if (width <= 0) return;
    const usableWidth = Math.max(width - THUMB_SIZE, 1);
    const adjustedX = Math.min(Math.max(x - THUMB_SIZE / 2, 0), usableWidth);
    const ratio = adjustedX / usableWidth;
    const nextValue = clampToStep(MIN_BUDGET + ratio * (UNRESTRICTED_BUDGET - MIN_BUDGET));
    onChangeRef.current(nextValue);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: evt => {
          grantXRef.current = evt.nativeEvent.locationX;
          updateFromX(grantXRef.current);
        },
        onPanResponderMove: (_evt, gestureState) => {
          updateFromX(grantXRef.current + gestureState.dx);
        },
      }),
    []
  );

  const ratio = (effectiveValue - MIN_BUDGET) / (UNRESTRICTED_BUDGET - MIN_BUDGET);
  const usableWidth = Math.max(trackWidth - THUMB_SIZE, 0);
  const thumbLeft = ratio * usableWidth;
  const activeFillWidth = thumbLeft + THUMB_SIZE / 2;

  const budgetDisplay =
    effectiveValue >= UNRESTRICTED_BUDGET ? 'Any budget' : `Up to ${formatINR(effectiveValue)}`;

  return (
    <View style={styles.container}>
      <Text style={styles.selectedValue}>{budgetDisplay}</Text>

      <View
        style={styles.sliderWrap}
        onLayout={evt => {
          const width = evt.nativeEvent.layout.width;
          trackWidthRef.current = width;
          setTrackWidth(width);
        }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Monthly budget"
        accessibilityValue={{
          min: MIN_BUDGET,
          max: UNRESTRICTED_BUDGET,
          now: effectiveValue,
          text: budgetDisplay,
        }}
      >
        <View pointerEvents="none" style={styles.visualLayer}>
          <View style={styles.trackBg}>
            <View style={[styles.trackFill, { width: activeFillWidth }]} />
          </View>

          <View style={[styles.thumbOuter, { left: thumbLeft }]}>
            <View style={styles.thumbInner} />
          </View>
        </View>

        <View pointerEvents="box-only" style={styles.touchLayer} {...panResponder.panHandlers} />
      </View>

      <View style={styles.ticksRow}>
        {Array.from({ length: TICK_COUNT }, (_, idx) => (
          <View key={idx} style={styles.tick} />
        ))}
      </View>

      <View style={styles.boundsRow}>
        <Text style={styles.boundText}>{formatINR(MIN_BUDGET)}</Text>
        <Text style={styles.boundText}>{formatINR(UNRESTRICTED_BUDGET)}+</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  selectedValue: {
    fontSize: 27,
    fontWeight: '700',
    color: '#171717',
    letterSpacing: -0.5,
  },
  sliderWrap: {
    height: 36,
    justifyContent: 'center',
    position: 'relative',
  },
  visualLayer: {
    height: 36,
    justifyContent: 'center',
  },
  touchLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  trackBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E5E5E5',
    overflow: 'hidden',
  },
  trackFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#171717',
  },
  thumbOuter: {
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#171717',
    padding: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbInner: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#171717',
  },
  ticksRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: THUMB_SIZE / 2 - 1,
    marginTop: -2,
  },
  tick: {
    width: 1,
    height: 6,
    backgroundColor: '#C4C4C4',
  },
  boundsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  boundText: {
    fontSize: 12,
    color: '#737373',
    fontWeight: '500',
  },
});
