import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertCircle, Flag, Lock } from 'lucide-react-native';
import { CloseIcon } from '@/src/components/common/Icons';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';
import {
  MAX_REPORT_DETAILS_LENGTH,
  REPORT_REASON_OPTIONS,
  type ReportReason,
  type ReportReasonOption,
  type ReportTargetType,
} from './types';

export interface ReportContentModalProps {
  visible: boolean;
  targetType: ReportTargetType | null;
  targetId: string | null;
  targetLabel?: string | null;
  selectedReason: ReportReason | null;
  availableReasons?: ReportReasonOption[];
  details: string;
  onSelectReason: (reason: ReportReason) => void;
  onChangeDetails: (details: string) => void;
  onSubmit: () => void;
  onDismiss: () => void;
  eligible?: boolean;
  ineligibleReason?: string | null;
  submitting?: boolean;
  submitDisabled?: boolean;
  validationError?: string | null;
  submissionError?: string | null;
  useModal?: boolean;
}

const TARGET_HEADINGS: Record<ReportTargetType, string> = {
  ROOM_LISTING: 'Report Room Listing',
  MESS_LISTING: 'Report Mess Listing',
  REVIEW: 'Report Review',
};

export const ReportContentModal: React.FC<ReportContentModalProps> = ({
  visible,
  targetType,
  targetId,
  targetLabel = null,
  selectedReason,
  availableReasons = REPORT_REASON_OPTIONS,
  details,
  onSelectReason,
  onChangeDetails,
  onSubmit,
  onDismiss,
  eligible = true,
  ineligibleReason = 'Reporting is currently unavailable.',
  submitting = false,
  submitDisabled = false,
  validationError = null,
  submissionError = null,
  useModal = true,
}) => {
  if (!visible || !targetType || !targetId) return null;

  const heading = TARGET_HEADINGS[targetType];
  const displayError = submissionError || validationError;
  const isSubmitDisabled =
    !eligible || submitting || submitDisabled || !selectedReason;

  const content = (
    <Pressable
      style={styles.backdrop}
      onPress={() => {
        if (!submitting) onDismiss();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardWrap}
      >
        <Pressable style={styles.sheet} onPress={() => {}}>
          <SafeAreaView edges={['bottom']} style={styles.safeInner}>
            <View style={styles.handle} />

            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerTextCol}>
                <View style={styles.kickerRow}>
                  <Flag size={11} color={gray[600]} />
                  <Text style={styles.kicker}>CONTENT REPORT</Text>
                </View>
                <Text style={styles.title}>{heading}</Text>
                {targetLabel ? (
                  <Text style={styles.targetLabel} numberOfLines={1}>
                    {targetLabel}
                  </Text>
                ) : null}
              </View>

              <Pressable
                disabled={submitting}
                onPress={onDismiss}
                hitSlop={8}
                style={[styles.closeBtn, submitting && styles.disabledOpacity]}
                accessibilityRole="button"
                accessibilityLabel="Close report modal"
              >
                <CloseIcon size={15} color={gray[900]} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {!eligible && ineligibleReason ? (
                <View style={styles.ineligibleBox}>
                  <Lock size={14} color={gray[700]} />
                  <Text style={styles.ineligibleText}>{ineligibleReason}</Text>
                </View>
              ) : null}

              {/* Single-Selection Reasons */}
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Select a reason *</Text>
                <View style={styles.reasonsList}>
                  {availableReasons.map((option) => {
                    const isSelected = selectedReason === option.value;
                    const rowDisabled = submitting;

                    return (
                      <Pressable
                        key={option.value}
                        disabled={rowDisabled}
                        onPress={() => onSelectReason(option.value)}
                        style={[
                          styles.reasonCard,
                          isSelected && styles.reasonCardSelected,
                          rowDisabled && styles.disabledOpacity,
                        ]}
                        accessibilityRole="radio"
                        accessibilityLabel={option.label}
                        accessibilityState={{
                          selected: isSelected,
                          disabled: rowDisabled,
                        }}
                      >
                        <View style={styles.reasonInner}>
                          <View
                            style={[
                              styles.radioOuter,
                              isSelected && styles.radioOuterSelected,
                            ]}
                          >
                            {isSelected ? <View style={styles.radioInner} /> : null}
                          </View>

                          <View style={styles.reasonTextCol}>
                            <Text
                              style={[
                                styles.reasonTitle,
                                isSelected && styles.reasonTitleSelected,
                              ]}
                            >
                              {option.label}
                            </Text>
                            {option.description ? (
                              <Text
                                style={[
                                  styles.reasonDesc,
                                  isSelected && styles.reasonDescSelected,
                                ]}
                              >
                                {option.description}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Optional Details */}
              <View style={styles.section}>
                <View style={styles.detailsHeader}>
                  <Text style={styles.sectionLabel}>Additional details (optional)</Text>
                  <Text style={styles.counterText}>
                    {details.length}/{MAX_REPORT_DETAILS_LENGTH}
                  </Text>
                </View>
                <TextInput
                  value={details}
                  onChangeText={onChangeDetails}
                  placeholder="Share specific details to help our team review this report…"
                  placeholderTextColor={gray[400]}
                  multiline
                  maxLength={MAX_REPORT_DETAILS_LENGTH}
                  editable={!submitting}
                  textAlignVertical="top"
                  style={styles.input}
                  accessibilityLabel="Report details"
                />
              </View>

              {/* Inline Error */}
              {displayError ? (
                <View style={styles.errorBox} accessibilityLiveRegion="polite">
                  <AlertCircle size={14} color={gray[900]} />
                  <Text style={styles.errorText}>{displayError}</Text>
                </View>
              ) : null}
            </ScrollView>

            {/* Footer Actions */}
            <View style={styles.footer}>
              <Pressable
                disabled={submitting}
                onPress={onDismiss}
                style={[styles.cancelBtn, submitting && styles.disabledOpacity]}
                accessibilityRole="button"
                accessibilityState={{ disabled: submitting }}
              >
                <View style={styles.btnInner}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </View>
              </Pressable>

              <Pressable
                disabled={isSubmitDisabled}
                onPress={onSubmit}
                style={[
                  styles.submitBtn,
                  isSubmitDisabled && styles.submitDisabled,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Submit Report"
                accessibilityState={{
                  disabled: isSubmitDisabled,
                  busy: submitting,
                }}
              >
                <View style={styles.btnInner}>
                  {submitting ? (
                    <>
                      <ActivityIndicator size="small" color={gray.white} />
                      <Text style={styles.submitText}>Submitting…</Text>
                    </>
                  ) : (
                    <Text style={styles.submitText}>Submit Report</Text>
                  )}
                </View>
              </Pressable>
            </View>
          </SafeAreaView>
        </Pressable>
      </KeyboardAvoidingView>
    </Pressable>
  );

  if (!useModal) return content;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!submitting) onDismiss();
      }}
    >
      {content}
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.48)',
    justifyContent: 'flex-end',
  },
  keyboardWrap: {
    width: '100%',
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
    minWidth: 0,
    gap: 3,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: gray[500],
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: gray[900],
  },
  targetLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: gray[500],
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 14,
  },
  ineligibleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: radii.md,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  ineligibleText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: gray[700],
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: gray[800],
  },
  reasonsList: {
    gap: 8,
  },
  reasonCard: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 12,
  },
  reasonCardSelected: {
    borderColor: gray[900],
    backgroundColor: gray[900],
  },
  reasonInner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: gray[400],
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  radioOuterSelected: {
    borderColor: gray.white,
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: gray.white,
  },
  reasonTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  reasonTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: gray[900],
  },
  reasonTitleSelected: {
    color: gray.white,
  },
  reasonDesc: {
    fontSize: 11.5,
    lineHeight: 16,
    color: gray[500],
  },
  reasonDescSelected: {
    color: gray[300],
  },
  detailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  counterText: {
    fontSize: 11,
    fontWeight: '600',
    color: gray[500],
  },
  input: {
    minHeight: 88,
    maxHeight: 140,
    borderRadius: radii.md,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[300],
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 12.5,
    lineHeight: 18,
    color: gray[900],
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    padding: 10,
    borderRadius: radii.sm,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[900],
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: gray[900],
    lineHeight: 17,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: gray[200],
    backgroundColor: gray.white,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: gray[300],
    backgroundColor: gray.white,
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: gray[900],
  },
  submitBtn: {
    flex: 1.4,
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: gray[900],
    justifyContent: 'center',
  },
  submitDisabled: {
    backgroundColor: gray[300],
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitText: {
    fontSize: 14,
    fontWeight: '700',
    color: gray.white,
  },
  disabledOpacity: {
    opacity: 0.45,
  },
});

export default ReportContentModal;
