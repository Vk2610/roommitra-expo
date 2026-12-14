import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertCircle,
  BadgeCheck,
  Calendar,
  Clock,
  Home,
  MapPin,
} from 'lucide-react-native';
import { CloseIcon } from '@/src/components/common/Icons';
import { PublicImage } from '@/src/components/media/PublicImage';
import { formatINR, formatVacancy } from '@/src/lib/currency';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';

export interface ScheduleVisitPropertySummary {
  id: string;
  title: string;
  locality: string;
  city?: string | null;
  imageUrl?: string | null;
  roomType?: string | null;
  monthlyRent?: number | null;
  availableOccupancy?: number | null;
  verified?: boolean;
}

export interface VisitDateOption {
  /** Canonical date string (YYYY-MM-DD) supplied by parent */
  date: string;
  /** Primary display label, e.g. "Today, 14 Dec" or "Mon, 15 Dec" */
  label: string;
  /** Optional secondary label, e.g. "14 Dec" */
  subLabel?: string;
  isToday?: boolean;
  disabled?: boolean;
  disabledReason?: string;
}

export interface VisitTimeSlotOption {
  /** Canonical slot identifier supplied by parent, e.g. "10:00 AM" */
  value: string;
  /** Display label shown inside the chip */
  label: string;
  disabled?: boolean;
  disabledReason?: string;
}

export interface ScheduleVisitSheetProps {
  visible: boolean;
  property: ScheduleVisitPropertySummary | null;
  availableDates: VisitDateOption[];
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
  availableTimeSlots: VisitTimeSlotOption[];
  selectedTimeSlot: string | null;
  onSelectTimeSlot: (slot: string) => void;
  onConfirmVisit: () => void;
  onClose: () => void;
  submitting?: boolean;
  confirmDisabled?: boolean;
  validationError?: string | null;
  submissionError?: string | null;
  emptyDatesMessage?: string;
  emptyTimeSlotsMessage?: string;
  bookingWindowNote?: string;
  useModal?: boolean;
}

export const ScheduleVisitSheet: React.FC<ScheduleVisitSheetProps> = ({
  visible,
  property,
  availableDates,
  selectedDate,
  onSelectDate,
  availableTimeSlots,
  selectedTimeSlot,
  onSelectTimeSlot,
  onConfirmVisit,
  onClose,
  submitting = false,
  confirmDisabled = false,
  validationError = null,
  submissionError = null,
  emptyDatesMessage = 'No visit dates are currently available for this property.',
  emptyTimeSlotsMessage = 'No time slots are available for the selected date.',
  bookingWindowNote = 'Select a date within the next 30 days (IST) and a preferred time slot.',
  useModal = true,
}) => {
  if (!visible || !property) return null;

  const selectedDateOption = availableDates.find((d) => d.date === selectedDate) ?? null;
  const selectedSlotOption =
    availableTimeSlots.find((s) => s.value === selectedTimeSlot) ?? null;

  const hasValidSelection =
    Boolean(selectedDateOption && !selectedDateOption.disabled) &&
    Boolean(selectedSlotOption && !selectedSlotOption.disabled);

  const isConfirmDisabled =
    submitting ||
    confirmDisabled ||
    availableDates.length === 0 ||
    availableTimeSlots.length === 0 ||
    !hasValidSelection;

  const displayError = submissionError || validationError;
  const locationLine = [property.locality, property.city].filter(Boolean).join(', ');

  const sheetContent = (
    <Pressable
      style={styles.backdrop}
      onPress={() => {
        if (!submitting) onClose();
      }}
    >
      <Pressable style={styles.sheet} onPress={() => {}}>
        <SafeAreaView edges={['bottom']} style={styles.safeInner}>
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTextCol}>
              <Text style={styles.title}>Schedule a Visit</Text>
              <Text style={styles.subtitle}>{bookingWindowNote}</Text>
            </View>
            <Pressable
              onPress={onClose}
              disabled={submitting}
              hitSlop={8}
              style={[styles.closeBtn, submitting && styles.closeBtnDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Close schedule visit sheet"
            >
              <CloseIcon size={16} color={gray[900]} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Property Summary Card */}
            <View style={styles.propertyCard}>
              {property.imageUrl ? (
                <PublicImage
                  uri={property.imageUrl}
                  width={68}
                  height={68}
                  borderRadius={radii.sm}
                  resizeMode="cover"
                  accessibilityLabel={`${property.title} photo`}
                />
              ) : (
                <View style={styles.propertyThumbFallback}>
                  <Home size={20} color={gray[500]} strokeWidth={1.8} />
                </View>
              )}

              <View style={styles.propertyMeta}>
                <View style={styles.propertyTitleRow}>
                  <Text style={styles.propertyTitle} numberOfLines={2}>
                    {property.title}
                  </Text>
                  {property.verified ? (
                    <BadgeCheck size={15} color={gray[900]} />
                  ) : null}
                </View>

                <View style={styles.locationRow}>
                  <MapPin size={12} color={gray[500]} />
                  <Text style={styles.locationText} numberOfLines={1}>
                    {locationLine}
                  </Text>
                </View>

                <View style={styles.propertyChipsRow}>
                  {property.roomType ? (
                    <View style={styles.metaPill}>
                      <Text style={styles.metaPillText}>{property.roomType}</Text>
                    </View>
                  ) : null}
                  {typeof property.monthlyRent === 'number' && property.monthlyRent > 0 ? (
                    <View style={styles.metaPill}>
                      <Text style={styles.metaPillText}>
                        {formatINR(property.monthlyRent)}/mo
                      </Text>
                    </View>
                  ) : null}
                  {typeof property.availableOccupancy === 'number' ? (
                    <View style={styles.metaPillDark}>
                      <Text style={styles.metaPillDarkText}>
                        {formatVacancy(property.availableOccupancy)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            {/* Date Selection */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Calendar size={14} color={gray[900]} />
                <Text style={styles.sectionTitle}>Choose Date</Text>
              </View>

              {availableDates.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>{emptyDatesMessage}</Text>
                </View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.dateList}
                >
                  {availableDates.map((item) => {
                    const isSelected = item.date === selectedDate;
                    const isDisabled = Boolean(item.disabled) || submitting;

                    return (
                      <Pressable
                        key={item.date}
                        disabled={isDisabled}
                        onPress={() => onSelectDate(item.date)}
                        style={({ pressed }) => [
                          styles.dateCard,
                          isSelected && styles.dateCardSelected,
                          item.disabled && styles.chipDisabled,
                          pressed && !isDisabled && styles.pressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`${item.label}${item.isToday ? ' (Today)' : ''}`}
                        accessibilityState={{
                          selected: isSelected,
                          disabled: Boolean(item.disabled),
                        }}
                      >
                        <View style={styles.dateTopRow}>
                          <Text
                            style={[
                              styles.dateLabel,
                              isSelected && styles.dateLabelSelected,
                              item.disabled && styles.chipTextDisabled,
                            ]}
                            numberOfLines={1}
                          >
                            {item.label}
                          </Text>
                          {item.isToday ? (
                            <View
                              style={[
                                styles.todayBadge,
                                isSelected && styles.todayBadgeSelected,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.todayBadgeText,
                                  isSelected && styles.todayBadgeTextSelected,
                                ]}
                              >
                                Today
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        {item.subLabel ? (
                          <Text
                            style={[
                              styles.dateSubLabel,
                              isSelected && styles.dateSubLabelSelected,
                              item.disabled && styles.chipTextDisabled,
                            ]}
                            numberOfLines={1}
                          >
                            {item.subLabel}
                          </Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>

            {/* Time Slot Selection */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Clock size={14} color={gray[900]} />
                <Text style={styles.sectionTitle}>Choose Time Slot</Text>
              </View>

              {availableTimeSlots.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>{emptyTimeSlotsMessage}</Text>
                </View>
              ) : (
                <View style={styles.slotsWrap}>
                  {availableTimeSlots.map((slot) => {
                    const isSelected = slot.value === selectedTimeSlot;
                    const isDisabled = Boolean(slot.disabled) || submitting;

                    return (
                      <Pressable
                        key={slot.value}
                        disabled={isDisabled}
                        onPress={() => onSelectTimeSlot(slot.value)}
                        style={({ pressed }) => [
                          styles.slotChip,
                          isSelected && styles.slotChipSelected,
                          slot.disabled && styles.chipDisabled,
                          pressed && !isDisabled && styles.pressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={slot.label}
                        accessibilityState={{
                          selected: isSelected,
                          disabled: Boolean(slot.disabled),
                        }}
                      >
                        <Text
                          style={[
                            styles.slotChipText,
                            isSelected && styles.slotChipTextSelected,
                            slot.disabled && styles.chipTextDisabled,
                          ]}
                        >
                          {slot.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Selected Date & Time Summary */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryKicker}>VISIT SUMMARY</Text>
              <View style={styles.summaryRow}>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Date</Text>
                  <Text style={styles.summaryValue} numberOfLines={1}>
                    {selectedDateOption ? selectedDateOption.label : 'Select a date'}
                  </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Time Slot</Text>
                  <Text style={styles.summaryValue} numberOfLines={1}>
                    {selectedSlotOption ? selectedSlotOption.label : 'Select a time'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Inline Validation or Submission Error */}
            {displayError ? (
              <View style={styles.errorBox} accessibilityLiveRegion="polite">
                <AlertCircle size={15} color={gray[900]} />
                <Text style={styles.errorText}>{displayError}</Text>
              </View>
            ) : null}
          </ScrollView>

          {/* Footer Primary CTA */}
          <View style={styles.footer}>
            <Pressable
              disabled={isConfirmDisabled}
              onPress={onConfirmVisit}
              style={({ pressed }) => [
                styles.confirmBtn,
                isConfirmDisabled && styles.confirmBtnDisabled,
                pressed && !isConfirmDisabled && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Confirm Visit"
              accessibilityState={{
                disabled: isConfirmDisabled,
                busy: submitting,
              }}
            >
              {submitting ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={gray.white} />
                  <Text style={styles.confirmBtnText}>Confirming Visit…</Text>
                </View>
              ) : (
                <Text style={styles.confirmBtnText}>Confirm Visit</Text>
              )}
            </Pressable>
          </View>
        </SafeAreaView>
      </Pressable>
    </Pressable>
  );

  if (!useModal) return sheetContent;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!submitting) onClose();
      }}
    >
      {sheetContent}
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
    maxHeight: '90%',
  },
  safeInner: {
    paddingTop: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: gray[300],
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
  },
  headerTextCol: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: gray[900],
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: gray[500],
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnDisabled: {
    opacity: 0.45,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 16,
  },
  propertyCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: radii.md,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
  },
  propertyThumbFallback: {
    width: 68,
    height: 68,
    borderRadius: radii.sm,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  propertyMeta: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  propertyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  propertyTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
    color: gray[900],
    lineHeight: 19,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    flex: 1,
    fontSize: 12,
    color: gray[500],
  },
  propertyChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  metaPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[200],
  },
  metaPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: gray[800],
  },
  metaPillDark: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: gray[900],
  },
  metaPillDarkText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: gray.white,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: gray[900],
  },
  dateList: {
    gap: 8,
    paddingRight: 4,
  },
  dateCard: {
    minWidth: 104,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    gap: 3,
  },
  dateCardSelected: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  dateTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  dateLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: gray[900],
  },
  dateLabelSelected: {
    color: gray.white,
  },
  dateSubLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: gray[500],
  },
  dateSubLabelSelected: {
    color: gray[300],
  },
  todayBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radii.pill,
    backgroundColor: gray[200],
  },
  todayBadgeSelected: {
    backgroundColor: gray[700],
  },
  todayBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: gray[800],
  },
  todayBadgeTextSelected: {
    color: gray.white,
  },
  slotsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.pill,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotChipSelected: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  slotChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[800],
  },
  slotChipTextSelected: {
    color: gray.white,
    fontWeight: '700',
  },
  chipDisabled: {
    backgroundColor: gray[100],
    borderColor: gray[200],
    opacity: 0.45,
  },
  chipTextDisabled: {
    color: gray[400],
  },
  emptyBox: {
    padding: 14,
    borderRadius: radii.sm,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  emptyText: {
    fontSize: 12.5,
    color: gray[600],
    lineHeight: 18,
  },
  summaryCard: {
    padding: 13,
    borderRadius: radii.md,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    gap: 8,
  },
  summaryKicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: gray[500],
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  summaryItem: {
    flex: 1,
    gap: 2,
  },
  summaryLabel: {
    fontSize: 11,
    color: gray[500],
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '700',
    color: gray[900],
  },
  summaryDivider: {
    width: 1,
    height: 28,
    backgroundColor: gray[200],
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: radii.sm,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[900],
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[900],
    lineHeight: 18,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: gray[200],
    backgroundColor: gray.white,
  },
  confirmBtn: {
    height: 50,
    borderRadius: radii.pill,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnDisabled: {
    backgroundColor: gray[300],
  },
  confirmBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: gray.white,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pressed: {
    opacity: 0.82,
  },
});

export default ScheduleVisitSheet;
