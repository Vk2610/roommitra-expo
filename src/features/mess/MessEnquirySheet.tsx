import React, { useEffect, useRef, useState } from 'react';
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
import { CloseIcon } from '@/src/components/common/Icons';
import { formatINR } from '@/src/lib/currency';
import { gray } from '@/src/theme/colors';
import { isMessListingId, type MessEnquiryType, type MessEnquirySubmitPayload } from './types';
import { MessEnquiryCancelledError, MAX_MESS_ENQUIRY_MESSAGE_LENGTH } from './messEnquiry';
export type { MessEnquiryType, MessEnquirySubmitPayload } from './types';
export { MAX_MESS_ENQUIRY_MESSAGE_LENGTH } from './messEnquiry';

export interface MessEnquiryTarget {
  id: string;
  name: string;
  locality: string;
  city: string;
  dailyRate: number;
  monthlyTiffinRate: number;
}

export interface MessEnquirySheetProps {
  visible: boolean;
  mess: MessEnquiryTarget | null;
  onSubmit?: (payload: MessEnquirySubmitPayload) => Promise<void> | void;
  onClose: () => void;
  onSuccess?: (payload: MessEnquirySubmitPayload) => void;
  onSubmittingChange?: (submitting: boolean) => void;
  submitting?: boolean;
  submissionError?: string | null;
  initialEnquiryType?: MessEnquiryType | null;
  useModal?: boolean;
}

interface EnquiryOptionConfig {
  type: MessEnquiryType;
  title: string;
  description: string;
  formatRate: (mess: MessEnquiryTarget) => string;
}

export const MESS_ENQUIRY_OPTIONS: EnquiryOptionConfig[] = [
  {
    type: 'TRIAL_MEAL',
    title: 'Trial Meal',
    description: 'Try a meal before choosing a monthly plan.',
    formatRate: mess => `${formatINR(mess.dailyRate)}/meal`,
  },
  {
    type: 'MONTHLY_TIFFIN',
    title: 'Monthly Tiffin',
    description: 'Enquire about monthly tiffin availability.',
    formatRate: mess => `${formatINR(mess.monthlyTiffinRate)}/mo`,
  },
];

export type MessEnquiryValidationResult =
  | { valid: true; payload: MessEnquirySubmitPayload }
  | { valid: false; error: string };

export function validateMessEnquiry(params: {
  messId: string;
  enquiryType: MessEnquiryType | null;
  message: string;
}): MessEnquiryValidationResult {
  const messId = params.messId.trim();
  if (!isMessListingId(messId)) {
    return { valid: false, error: 'Select a mess listing before sending an enquiry.' };
  }

  if (params.enquiryType !== 'TRIAL_MEAL' && params.enquiryType !== 'MONTHLY_TIFFIN') {
    return { valid: false, error: 'Select Trial Meal or Monthly Tiffin to continue.' };
  }

  if (params.message.trim().length > MAX_MESS_ENQUIRY_MESSAGE_LENGTH) {
    return {
      valid: false,
      error: `Message cannot exceed ${MAX_MESS_ENQUIRY_MESSAGE_LENGTH} characters.`,
    };
  }

  const trimmed = params.message.trim();
  return {
    valid: true,
    payload: {
      messId,
      enquiryType: params.enquiryType,
      ...(trimmed ? { message: trimmed } : {}),
    },
  };
}

function readErrorMessage(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'object' &&
          error !== null &&
          'message' in error &&
          typeof (error as { message?: unknown }).message === 'string'
        ? (error as { message: string }).message
        : '';
  return raw.trim() ? raw : 'Unable to send enquiry right now. Please try again.';
}

export const MessEnquirySheet: React.FC<MessEnquirySheetProps> = ({
  visible,
  mess,
  onSubmit,
  onClose,
  onSuccess,
  onSubmittingChange,
  submitting: externalSubmitting = false,
  submissionError: externalSubmissionError = null,
  initialEnquiryType = null,
  useModal = true,
}) => {
  const [selectedType, setSelectedType] = useState<MessEnquiryType | null>(
    initialEnquiryType
  );
  const [message, setMessage] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [internalSubmitting, setInternalSubmitting] = useState(false);

  const isSubmittingRef = useRef(false);
  const lifecycle = useRef({ active: true, generation: 0 });
  const view = useRef({ visible, id: mess?.id });
  view.current = { visible, id: mess?.id };
  useEffect(() => {
    lifecycle.current.active = true;
    lifecycle.current.generation++;
    return () => { lifecycle.current.active = false; lifecycle.current.generation++; };
  }, [visible, mess?.id]);
  const previousMessIdRef = useRef<string | null>(null);
  const onSubmittingChangeRef = useRef(onSubmittingChange);
  onSubmittingChangeRef.current = onSubmittingChange;

  useEffect(() => {
    onSubmittingChangeRef.current?.(externalSubmitting || internalSubmitting);
  }, [externalSubmitting, internalSubmitting]);

  useEffect(() => {
    const nextId = mess?.id ?? null;
    if (previousMessIdRef.current !== nextId) {
      previousMessIdRef.current = nextId;
      setSelectedType(initialEnquiryType);
      setMessage('');
      setLocalError(null);
      setInternalSubmitting(false);
      isSubmittingRef.current = false;
    }
  }, [mess?.id, initialEnquiryType]);

  useEffect(() => {
    if (visible) {
      setLocalError(null);
      if (initialEnquiryType !== null) {
        setSelectedType(initialEnquiryType);
      }
    } else {
      isSubmittingRef.current = false;
      setInternalSubmitting(false);
    }
  }, [visible, initialEnquiryType]);

  if (!visible || !mess) {
    return null;
  }

  const isSubmitting = externalSubmitting || internalSubmitting;
  const isSubmitDisabled = !selectedType || isSubmitting;
  const activeError = localError ?? externalSubmissionError;
  const locationText = [mess.locality.trim(), mess.city.trim()].filter(Boolean).join(', ');

  const resetDraft = () => {
    setSelectedType(initialEnquiryType);
    setMessage('');
    setLocalError(null);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetDraft();
    onClose();
  };

  const handleSend = async () => {
    if (isSubmitDisabled || isSubmittingRef.current) return;

    const validation = validateMessEnquiry({
      messId: mess.id,
      enquiryType: selectedType,
      message,
    });

    if (!validation.valid) {
      setLocalError(validation.error);
      return;
    }

    setLocalError(null);

    if (!onSubmit) {
      setLocalError('Mess enquiry API integration is pending.');
      return;
    }

    isSubmittingRef.current = true;
    setInternalSubmitting(true);
    const generation = lifecycle.current.generation;
    const isCurrent = () => view.current.visible && view.current.id === mess.id &&
      lifecycle.current.active && lifecycle.current.generation === generation;

    try {
      await onSubmit(validation.payload);
      if (!isCurrent()) return;
      resetDraft();
      onSuccess?.(validation.payload);
      onClose();
    } catch (error) {
      if (isCurrent() && !(error instanceof MessEnquiryCancelledError)) setLocalError(readErrorMessage(error));
    } finally {
      if (isCurrent()) {
        isSubmittingRef.current = false;
        setInternalSubmitting(false);
      }
    }
  };

  const sheetBody = (
    <KeyboardAvoidingView
      style={styles.keyboardWrap}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Pressable
        style={styles.backdrop}
        onPress={handleClose}
        accessibilityLabel="Close enquiry sheet"
      >
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />

          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.headerRow}>
              <View style={styles.headerTextCol}>
                <Text style={styles.kicker}>MESS ENQUIRY</Text>
                <Text style={styles.heading}>Enquire About Mess</Text>
              </View>
              <Pressable
                style={[styles.closeBtn, isSubmitting && styles.disabledControl]}
                onPress={handleClose}
                disabled={isSubmitting}
                accessibilityRole="button"
                accessibilityLabel="Close enquiry sheet"
              >
                <CloseIcon size={14} color={gray[900]} />
              </Pressable>
            </View>

            <View style={styles.messSummaryCard}>
              <Text style={styles.messName} numberOfLines={2}>
                {mess.name}
              </Text>
              {locationText ? (
                <Text style={styles.messLocation} numberOfLines={1}>
                  {locationText}
                </Text>
              ) : null}
              <View style={styles.summaryDivider} />
              <View style={styles.ratesRow}>
                <View style={styles.rateBox}>
                  <Text style={styles.rateLabel}>DAILY MEAL</Text>
                  <Text style={styles.rateValue}>{formatINR(mess.dailyRate)}/meal</Text>
                </View>
                <View style={styles.rateBox}>
                  <Text style={styles.rateLabel}>MONTHLY TIFFIN</Text>
                  <Text style={styles.rateValue}>{formatINR(mess.monthlyTiffinRate)}/mo</Text>
                </View>
              </View>
            </View>

            <View style={styles.sectionGroup}>
              <Text style={styles.sectionLabel}>Choose enquiry type *</Text>
              <View style={styles.optionsList}>
                {MESS_ENQUIRY_OPTIONS.map(option => {
                  const selected = selectedType === option.type;
                  return (
                    <Pressable
                      key={option.type}
                      style={[
                        styles.optionCard,
                        selected && styles.optionCardSelected,
                        isSubmitting && styles.disabledControl,
                      ]}
                      onPress={() => {
                        setSelectedType(option.type);
                        if (localError) setLocalError(null);
                      }}
                      disabled={isSubmitting}
                      accessibilityRole="radio"
                      accessibilityState={{ selected, disabled: isSubmitting }}
                    >
                      <View style={styles.optionHeader}>
                        <View style={styles.optionTitleRow}>
                          <View
                            style={[
                              styles.radioOuter,
                              selected && styles.radioOuterSelected,
                            ]}
                          >
                            {selected ? <View style={styles.radioInner} /> : null}
                          </View>
                          <Text
                            style={[
                              styles.optionTitle,
                              selected && styles.optionTitleSelected,
                            ]}
                          >
                            {option.title}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.optionRate,
                            selected && styles.optionRateSelected,
                          ]}
                        >
                          {option.formatRate(mess)}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.optionDescription,
                          selected && styles.optionDescriptionSelected,
                        ]}
                      >
                        {option.description}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.enquiryNote}>
                Enquiries only — not a confirmed booking or subscription.
              </Text>
            </View>

            <View style={styles.sectionGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.sectionLabel}>Message (optional)</Text>
                <Text style={styles.counterText}>
                  {message.length}/{MAX_MESS_ENQUIRY_MESSAGE_LENGTH}
                </Text>
              </View>
              <TextInput
                value={message}
                onChangeText={val => {
                  setMessage(val.slice(0, MAX_MESS_ENQUIRY_MESSAGE_LENGTH));
                  if (localError) setLocalError(null);
                }}
                placeholder="Ask about meal availability, timings or delivery..."
                placeholderTextColor={gray[400]}
                editable={!isSubmitting}
                multiline
                maxLength={MAX_MESS_ENQUIRY_MESSAGE_LENGTH}
                textAlignVertical="top"
                style={[styles.messageInput, Boolean(activeError) && styles.messageInputError]}
              />
            </View>

            {activeError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <Text style={styles.errorText}>{activeError}</Text>
              </View>
            ) : null}

            <View style={styles.actions}>
              <Pressable
                style={[styles.cancelBtn, isSubmitting && styles.disabledControl]}
                onPress={handleClose}
                disabled={isSubmitting}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.sendBtn,
                  isSubmitDisabled && styles.sendBtnDisabled,
                ]}
                onPress={handleSend}
                disabled={isSubmitDisabled}
                accessibilityRole="button"
                accessibilityLabel="Send Enquiry"
                accessibilityState={{ disabled: isSubmitDisabled, busy: isSubmitting }}
              >
                {isSubmitting ? <ActivityIndicator size="small" color={gray.white} /> : null}
                <Text style={styles.sendText}>
                  {isSubmitting ? 'Sending enquiry…' : 'Send Enquiry'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </KeyboardAvoidingView>
  );

  if (!useModal) {
    return <View style={styles.overlayContainer}>{sheetBody}</View>;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      {sheetBody}
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlayContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 30,
  },
  keyboardWrap: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.52)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    backgroundColor: gray.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: gray[300],
    alignSelf: 'center',
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: gray[500],
  },
  heading: {
    fontSize: 18,
    fontWeight: '800',
    color: gray[900],
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  messSummaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 14,
    gap: 8,
  },
  messName: {
    fontSize: 15,
    fontWeight: '700',
    color: gray[900],
  },
  messLocation: {
    fontSize: 12,
    color: gray[500],
  },
  summaryDivider: {
    height: 1,
    backgroundColor: gray[200],
    marginVertical: 2,
  },
  ratesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rateBox: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  rateLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: gray[500],
  },
  rateValue: {
    fontSize: 14,
    fontWeight: '700',
    color: gray[900],
  },
  sectionGroup: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: gray[700],
  },
  optionsList: {
    gap: 8,
  },
  optionCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    padding: 13,
    gap: 5,
  },
  optionCardSelected: {
    borderColor: gray[900],
    backgroundColor: gray[900],
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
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
    borderColor: gray.white,
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: gray.white,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: gray[900],
  },
  optionTitleSelected: {
    color: gray.white,
  },
  optionRate: {
    fontSize: 13.5,
    fontWeight: '800',
    color: gray[900],
  },
  optionRateSelected: {
    color: gray.white,
  },
  optionDescription: {
    fontSize: 12,
    lineHeight: 17,
    color: gray[600],
    paddingLeft: 26,
  },
  optionDescriptionSelected: {
    color: gray[300],
  },
  enquiryNote: {
    fontSize: 11.5,
    color: gray[500],
    lineHeight: 16,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  counterText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: gray[500],
  },
  messageInput: {
    minHeight: 92,
    maxHeight: 150,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 13.5,
    color: gray[900],
  },
  messageInputError: {
    borderColor: gray[900],
    borderWidth: 1.5,
    backgroundColor: gray.white,
  },
  errorBanner: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[900],
    backgroundColor: gray[100],
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[900],
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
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
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: gray[900],
  },
  sendBtn: {
    flex: 1.35,
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: gray[900],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
  sendText: {
    fontSize: 14,
    fontWeight: '700',
    color: gray.white,
  },
  disabledControl: {
    opacity: 0.55,
  },
});
