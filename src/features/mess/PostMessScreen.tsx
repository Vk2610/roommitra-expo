import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { AlertCircle, ArrowLeft, Check } from 'lucide-react-native';
import {
  MessPhotoSection,
  type MessPhotoUploadState,
  type MessUploadedPhoto,
} from '@/src/components/media/MessPhotoSection';
import { useAuthStore } from '@/src/store/authStore';
import { useCityStore } from '@/src/store/cityStore';
import { gray } from '@/src/theme/colors';
import {
  MessPublishedConfirmation,
  type MessPublishedSummary,
} from './MessPublishedConfirmation';
import {
  MAX_MESS_MEAL_PLANS_LENGTH,
  MAX_MESS_MENU_HIGHLIGHT_LENGTH,
  MAX_MESS_SUBSCRIPTION_DETAILS_LENGTH,
  MAX_MESS_TIMINGS_LENGTH,
  MESS_DIET_OPTIONS,
  POST_MESS_ROLE_OPTIONS,
  createInitialPostMessForm,
  validatePostMessForm,
  type PostMessFieldKey,
  type PostMessFormState,
  type PostMessValidatedInput,
} from './postMessValidation';

export interface PostMessSubmitPayload {
  form: PostMessFormState;
  photos: MessUploadedPhoto[];
  input: PostMessValidatedInput;
}

export interface PostMessScreenProps {
  onSubmit?: (payload: PostMessSubmitPayload) => Promise<MessPublishedSummary | void>;
  onSuccess?: (summary: MessPublishedSummary) => void;
  submitting?: boolean;
  submissionError?: string | null;
  disabled?: boolean;
}

export const PostMessScreen: React.FC<PostMessScreenProps> = ({
  onSubmit,
  onSuccess,
  submitting: externalSubmitting = false,
  submissionError: externalSubmissionError = null,
  disabled = false,
}) => {
  const { width } = useWindowDimensions();
  const stackTwoCol = width < 360;

  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const storeCity = useCityStore(s => s.city);

  const [form, setForm] = useState<PostMessFormState>(() =>
    createInitialPostMessForm(storeCity)
  );
  const cityEditedRef = useRef(false);

  const [photos, setPhotos] = useState<MessUploadedPhoto[]>([]);
  const [photoUploadState, setPhotoUploadState] = useState<MessPhotoUploadState>({
    selectedCount: 0,
    uploadedCount: 0,
    uploading: false,
    hasPendingOrFailed: false,
  });

  const [touched, setTouched] = useState<Partial<Record<PostMessFieldKey, boolean>>>({});
  const [showAllErrors, setShowAllErrors] = useState(false);
  const [localSubmissionError, setLocalSubmissionError] = useState<string | null>(null);
  const [internalSubmitting, setInternalSubmitting] = useState(false);
  const [publishedSummary, setPublishedSummary] = useState<MessPublishedSummary | null>(null);

  const isSubmittingRef = useRef(false);
  const publishedRef = useRef(false);
  const lifecycleRef = useRef({ mounted: true, generation: 0 });
  useEffect(() => {
    lifecycleRef.current.mounted = true;
    lifecycleRef.current.generation++;
    return () => { lifecycleRef.current.mounted = false; lifecycleRef.current.generation++; };
  }, []);

  useEffect(() => {
    if (!cityEditedRef.current && storeCity.trim()) {
      setForm(prev => (prev.city === storeCity ? prev : { ...prev, city: storeCity }));
    }
  }, [storeCity]);

  const validation = useMemo(
    () =>
      validatePostMessForm({
        form,
        photos,
        uploadState: photoUploadState,
      }),
    [form, photos, photoUploadState]
  );

  const markTouched = (key: PostMessFieldKey) => {
    setTouched(prev => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const updateField = <K extends keyof PostMessFormState>(
    key: K,
    value: PostMessFormState[K]
  ) => {
    if (key === 'city') {
      cityEditedRef.current = true;
    }
    setForm(prev => ({ ...prev, [key]: value }));
    markTouched(key);
    if (localSubmissionError) setLocalSubmissionError(null);
  };

  const visibleError = (key: PostMessFieldKey): string | undefined => {
    if (!showAllErrors && !touched[key]) return undefined;
    return validation.errors[key];
  };

  const effectiveSubmitting = externalSubmitting || internalSubmitting;
  const isBusy = effectiveSubmitting || photoUploadState.uploading;
  const isSubmitDisabled = disabled || isBusy || !validation.valid;
  const activeSubmissionError = localSubmissionError ?? externalSubmissionError;

  const handleSubmit = async () => {
    if (isSubmitDisabled || isSubmittingRef.current || publishedRef.current) return;
    const user = useAuthStore.getState().user;
    const generation = lifecycleRef.current.generation;
    const isCurrent = () => lifecycleRef.current.mounted && lifecycleRef.current.generation === generation &&
      useAuthStore.getState().user === user && useAuthStore.getState().isAuthenticated;

    const currentValidation = validatePostMessForm({
      form,
      photos,
      uploadState: photoUploadState,
    });

    if (!currentValidation.valid) {
      setShowAllErrors(true);
      setLocalSubmissionError(currentValidation.firstError);
      return;
    }

    setLocalSubmissionError(null);

    if (!onSubmit) {
      setLocalSubmissionError('Mess publication API integration is pending.');
      return;
    }

    isSubmittingRef.current = true;
    setInternalSubmitting(true);

    try {
      const result = await onSubmit({
        form,
        photos,
        input: currentValidation.input,
      });

      if (result && isCurrent()) {
        publishedRef.current = true;
        setForm(createInitialPostMessForm(storeCity));
        setPhotos([]);
        setTouched({});
        setShowAllErrors(false);
        setPublishedSummary(result);
        onSuccess?.(result);
      }
    } catch (error) {
      if (!isCurrent()) return;
      const rawMessage =
        error instanceof Error
          ? error.message
          : typeof error === 'object' &&
              error !== null &&
              'message' in error &&
              typeof (error as { message?: unknown }).message === 'string'
            ? (error as { message: string }).message
            : '';
      const message = rawMessage.trim()
        ? rawMessage
        : 'Unable to post mess listing right now. Please try again.';
      setLocalSubmissionError(message);
    } finally {
      isSubmittingRef.current = false;
      if (isCurrent()) setInternalSubmitting(false);
    }
  };

  if (publishedSummary) {
    return <MessPublishedConfirmation mess={publishedSummary} />;
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          style={[styles.backBtn, isBusy && styles.disabledControl]}
          onPress={() => router.back()}
          disabled={isBusy}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={20} color={gray[900]} />
        </Pressable>
        <Text style={styles.topTitle}>Post a Mess</Text>
        <View style={styles.topSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {!isAuthenticated ? (
            <View style={styles.authNoticeCard}>
              <Text style={styles.authNoticeTitle}>Login required to publish</Text>
              <Text style={styles.authNoticeSub}>
                Sign in with your RoomMitra account to upload meal photos and post a mess
                listing.
              </Text>
              <Pressable
                style={styles.authNoticeBtn}
                onPress={() => router.push('/login')}
                accessibilityRole="button"
              >
                <Text style={styles.authNoticeBtnText}>Log in</Text>
              </Pressable>
            </View>
          ) : null}

          <Text style={styles.requiredLegend}>Fields marked with * are required.</Text>

          {/* Section A: Posting as */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Posting as *</Text>
              <Text style={styles.sectionSub}>
                Per-listing selection — does not change your account role.
              </Text>
            </View>

            <View style={[styles.roleGrid, stackTwoCol && styles.stackCol]}>
              {POST_MESS_ROLE_OPTIONS.map(option => {
                const selected = form.postedByRole === option.value;
                return (
                  <Pressable
                    key={option.value}
                    style={[
                      styles.roleCard,
                      !stackTwoCol && styles.flex,
                      selected && styles.roleCardSelected,
                      isBusy && styles.disabledControl,
                    ]}
                    onPress={() => updateField('postedByRole', option.value)}
                    disabled={isBusy}
                    accessibilityRole="radio"
                    accessibilityState={{ selected, disabled: isBusy }}
                  >
                    <View style={styles.roleCardTop}>
                      <Text
                        style={[
                          styles.roleCardTitle,
                          selected && styles.roleCardTitleSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                      <View
                        style={[
                          styles.radioCircle,
                          selected && styles.radioCircleSelected,
                        ]}
                      >
                        {selected ? <Check size={11} color={gray[900]} strokeWidth={3} /> : null}
                      </View>
                    </View>
                    <Text
                      style={[
                        styles.roleCardSub,
                        selected && styles.roleCardSubSelected,
                      ]}
                    >
                      {option.description}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {visibleError('postedByRole') ? (
              <Text style={styles.fieldError}>{visibleError('postedByRole')}</Text>
            ) : null}
          </View>

          <View style={styles.divider} />

          {/* Section B: Basic information */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Basic information</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Mess name *</Text>
              <TextInput
                value={form.name}
                onChangeText={val => updateField('name', val)}
                onBlur={() => markTouched('name')}
                placeholder="e.g. Annapurna Gharghuti Mess"
                placeholderTextColor={gray[400]}
                editable={!isBusy}
                autoCapitalize="words"
                returnKeyType="next"
                style={[styles.input, Boolean(visibleError('name')) && styles.inputError]}
              />
              {visibleError('name') ? (
                <Text style={styles.fieldError}>{visibleError('name')}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>City *</Text>
              <TextInput
                value={form.city}
                onChangeText={val => updateField('city', val)}
                onBlur={() => markTouched('city')}
                placeholder="e.g. Satara"
                placeholderTextColor={gray[400]}
                editable={!isBusy}
                autoCapitalize="words"
                returnKeyType="next"
                style={[styles.input, Boolean(visibleError('city')) && styles.inputError]}
              />
              <Text style={styles.helperNote}>
                Prefilled from your selected city. Edit if this mess is in another city.
              </Text>
              {visibleError('city') ? (
                <Text style={styles.fieldError}>{visibleError('city')}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Locality *</Text>
              <TextInput
                value={form.locality}
                onChangeText={val => updateField('locality', val)}
                onBlur={() => markTouched('locality')}
                placeholder="e.g. Sadar Bazar"
                placeholderTextColor={gray[400]}
                editable={!isBusy}
                autoCapitalize="words"
                returnKeyType="next"
                style={[styles.input, Boolean(visibleError('locality')) && styles.inputError]}
              />
              {visibleError('locality') ? (
                <Text style={styles.fieldError}>{visibleError('locality')}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Diet type *</Text>
              <View style={styles.pillsWrap}>
                {MESS_DIET_OPTIONS.map(option => {
                  const selected = form.dietType === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      style={[
                        styles.pill,
                        selected && styles.pillSelected,
                        isBusy && styles.disabledControl,
                      ]}
                      onPress={() => updateField('dietType', option.value)}
                      disabled={isBusy}
                      accessibilityRole="radio"
                      accessibilityState={{ selected, disabled: isBusy }}
                    >
                      <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {visibleError('dietType') ? (
                <Text style={styles.fieldError}>{visibleError('dietType')}</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.divider} />

          {/* Section C: Meal timings and pricing */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Meal timings and pricing</Text>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Meal timings *</Text>
                <Text style={styles.counterText}>
                  {form.timings.length}/{MAX_MESS_TIMINGS_LENGTH}
                </Text>
              </View>
              <TextInput
                value={form.timings}
                onChangeText={val => updateField('timings', val)}
                onBlur={() => markTouched('timings')}
                placeholder="e.g. 12:00 PM – 3:00 PM · 7:30 PM – 10:00 PM"
                placeholderTextColor={gray[400]}
                editable={!isBusy}
                maxLength={MAX_MESS_TIMINGS_LENGTH}
                returnKeyType="next"
                style={[styles.input, Boolean(visibleError('timings')) && styles.inputError]}
              />
              {visibleError('timings') ? (
                <Text style={styles.fieldError}>{visibleError('timings')}</Text>
              ) : null}
            </View>

            <View style={[styles.rowTwoCol, stackTwoCol && styles.stackCol]}>
              <View style={[styles.fieldGroup, !stackTwoCol && styles.flex]}>
                <Text style={styles.label}>Daily meal rate (₹) *</Text>
                <TextInput
                  value={form.dailyRate}
                  onChangeText={val => updateField('dailyRate', val)}
                  onBlur={() => markTouched('dailyRate')}
                  placeholder="e.g. 85"
                  placeholderTextColor={gray[400]}
                  editable={!isBusy}
                  keyboardType="number-pad"
                  returnKeyType="next"
                  style={[styles.input, Boolean(visibleError('dailyRate')) && styles.inputError]}
                />
                {visibleError('dailyRate') ? (
                  <Text style={styles.fieldError}>{visibleError('dailyRate')}</Text>
                ) : null}
              </View>

              <View style={[styles.fieldGroup, !stackTwoCol && styles.flex]}>
                <Text style={styles.label}>Monthly tiffin rate (₹) *</Text>
                <TextInput
                  value={form.monthlyTiffinRate}
                  onChangeText={val => updateField('monthlyTiffinRate', val)}
                  onBlur={() => markTouched('monthlyTiffinRate')}
                  placeholder="e.g. 2600"
                  placeholderTextColor={gray[400]}
                  editable={!isBusy}
                  keyboardType="number-pad"
                  returnKeyType="next"
                  style={[
                    styles.input,
                    Boolean(visibleError('monthlyTiffinRate')) && styles.inputError,
                  ]}
                />
                {visibleError('monthlyTiffinRate') ? (
                  <Text style={styles.fieldError}>{visibleError('monthlyTiffinRate')}</Text>
                ) : null}
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Section D: Menu and additional information */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Menu and additional information</Text>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Menu highlights *</Text>
                <Text style={styles.counterText}>
                  {form.menuHighlight.length}/{MAX_MESS_MENU_HIGHLIGHT_LENGTH}
                </Text>
              </View>
              <TextInput
                value={form.menuHighlight}
                onChangeText={val => updateField('menuHighlight', val)}
                onBlur={() => markTouched('menuHighlight')}
                placeholder="e.g. 3 Chapati, 2 Bhaji, Varan-Bhat, Papad, Salad"
                placeholderTextColor={gray[400]}
                editable={!isBusy}
                multiline
                maxLength={MAX_MESS_MENU_HIGHLIGHT_LENGTH}
                style={[
                  styles.input,
                  styles.multilineInput,
                  Boolean(visibleError('menuHighlight')) && styles.inputError,
                ]}
              />
              {visibleError('menuHighlight') ? (
                <Text style={styles.fieldError}>{visibleError('menuHighlight')}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Meal plans (optional)</Text>
                <Text style={styles.counterText}>
                  {form.mealPlans.length}/{MAX_MESS_MEAL_PLANS_LENGTH}
                </Text>
              </View>
              <TextInput
                value={form.mealPlans}
                onChangeText={val => updateField('mealPlans', val)}
                onBlur={() => markTouched('mealPlans')}
                placeholder="e.g. Lunch only, Dinner only, or Full day 2-time tiffin"
                placeholderTextColor={gray[400]}
                editable={!isBusy}
                multiline
                maxLength={MAX_MESS_MEAL_PLANS_LENGTH}
                style={[
                  styles.input,
                  styles.multilineInput,
                  Boolean(visibleError('mealPlans')) && styles.inputError,
                ]}
              />
              {visibleError('mealPlans') ? (
                <Text style={styles.fieldError}>{visibleError('mealPlans')}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Subscription details (optional)</Text>
                <Text style={styles.counterText}>
                  {form.subscriptionDetails.length}/{MAX_MESS_SUBSCRIPTION_DETAILS_LENGTH}
                </Text>
              </View>
              <TextInput
                value={form.subscriptionDetails}
                onChangeText={val => updateField('subscriptionDetails', val)}
                onBlur={() => markTouched('subscriptionDetails')}
                placeholder="e.g. Monthly advance, Sunday special sweet, leave pause available"
                placeholderTextColor={gray[400]}
                editable={!isBusy}
                multiline
                maxLength={MAX_MESS_SUBSCRIPTION_DETAILS_LENGTH}
                style={[
                  styles.input,
                  styles.multilineInput,
                  Boolean(visibleError('subscriptionDetails')) && styles.inputError,
                ]}
              />
              {visibleError('subscriptionDetails') ? (
                <Text style={styles.fieldError}>{visibleError('subscriptionDetails')}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Contact phone (optional)</Text>
              <TextInput
                value={form.contactPhone}
                onChangeText={val => updateField('contactPhone', val)}
                onBlur={() => markTouched('contactPhone')}
                placeholder="e.g. 9876543210"
                placeholderTextColor={gray[400]}
                editable={!isBusy}
                keyboardType="number-pad"
                returnKeyType="done"
                style={[
                  styles.input,
                  Boolean(visibleError('contactPhone')) && styles.inputError,
                ]}
              />
              <Text style={styles.helperNote}>
                10-digit Indian mobile number starting with 6, 7, 8 or 9.
              </Text>
              {visibleError('contactPhone') ? (
                <Text style={styles.fieldError}>{visibleError('contactPhone')}</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.divider} />

          {/* Section E: Meal photo upload */}
          <View style={styles.section}>
            <MessPhotoSection
              onPhotosChange={nextPhotos => {
                setPhotos(nextPhotos);
                markTouched('photos');
                if (localSubmissionError) setLocalSubmissionError(null);
              }}
              onUploadStateChange={nextState => {
                setPhotoUploadState(nextState);
                if (nextState.selectedCount > 0) {
                  markTouched('photos');
                }
              }}
            />
            {visibleError('photos') ? (
              <Text style={styles.fieldError}>{visibleError('photos')}</Text>
            ) : null}
          </View>

          {activeSubmissionError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <AlertCircle size={16} color={gray[900]} />
              <Text style={styles.errorBannerText}>{activeSubmissionError}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          {!validation.valid && !isBusy ? (
            <Text style={styles.footerHint}>
              {validation.firstError}
            </Text>
          ) : null}
          <Pressable
            onPress={() => void handleSubmit()}
            disabled={isSubmitDisabled}
            style={[
              styles.submitBtn,
              isSubmitDisabled && styles.submitBtnDisabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Post Mess Directly"
            accessibilityState={{ disabled: isSubmitDisabled, busy: isBusy }}
          >
            {isBusy ? <ActivityIndicator size="small" color={gray.white} /> : null}
            <Text style={styles.submitBtnText}>
              {effectiveSubmitting
                ? 'Posting mess…'
                : photoUploadState.uploading
                  ? 'Uploading photos…'
                  : 'Post Mess Directly'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: gray.white,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
    backgroundColor: gray.white,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: gray[900],
  },
  topSpacer: {
    width: 38,
  },
  body: {
    padding: 18,
    gap: 20,
    paddingBottom: 32,
  },
  authNoticeCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[900],
    backgroundColor: gray[50],
    padding: 14,
    gap: 8,
  },
  authNoticeTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: gray[900],
  },
  authNoticeSub: {
    fontSize: 12.5,
    lineHeight: 18,
    color: gray[600],
  },
  authNoticeBtn: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  authNoticeBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: gray.white,
  },
  requiredLegend: {
    fontSize: 12,
    fontWeight: '500',
    color: gray[500],
  },
  section: {
    gap: 14,
  },
  sectionHeader: {
    gap: 3,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: gray[900],
  },
  sectionSub: {
    fontSize: 12,
    lineHeight: 17,
    color: gray[500],
  },
  roleGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  stackCol: {
    flexDirection: 'column',
  },
  roleCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    padding: 14,
    gap: 6,
  },
  roleCardSelected: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  roleCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  roleCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: gray[900],
  },
  roleCardTitleSelected: {
    color: gray.white,
  },
  roleCardSub: {
    fontSize: 12,
    lineHeight: 16,
    color: gray[600],
  },
  roleCardSubSelected: {
    color: gray[300],
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: gray[400],
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    borderColor: gray.white,
    backgroundColor: gray.white,
  },
  fieldGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: gray[700],
  },
  counterText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: gray[500],
  },
  input: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: gray[900],
  },
  inputError: {
    borderColor: gray[900],
    borderWidth: 1.5,
    backgroundColor: gray.white,
  },
  multilineInput: {
    minHeight: 78,
    textAlignVertical: 'top',
  },
  helperNote: {
    fontSize: 11.5,
    lineHeight: 16,
    color: gray[500],
  },
  fieldError: {
    fontSize: 12,
    fontWeight: '600',
    color: gray[900],
    lineHeight: 17,
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 16,
    paddingVertical: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillSelected: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
    color: gray[800],
  },
  pillTextSelected: {
    color: gray.white,
  },
  rowTwoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  divider: {
    height: 1,
    backgroundColor: gray[200],
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[900],
    backgroundColor: gray[100],
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[900],
    lineHeight: 18,
  },
  disabledControl: {
    opacity: 0.55,
  },
  footer: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: gray[200],
    backgroundColor: gray.white,
  },
  footerHint: {
    fontSize: 11.5,
    color: gray[600],
    textAlign: 'center',
  },
  submitBtn: {
    height: 52,
    borderRadius: 999,
    backgroundColor: gray[900],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnDisabled: {
    opacity: 0.45,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: gray.white,
  },
});
