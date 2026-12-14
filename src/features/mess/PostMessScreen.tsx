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
import { type Href, router } from 'expo-router';
import { AlertCircle, Camera, Check, Clock, MapPin, ShieldCheck, X } from 'lucide-react-native';
import {
  MessPhotoSection,
  type MessPhotoUploadState,
  type MessUploadedPhoto,
} from '@/src/components/media/MessPhotoSection';
import { PublicImage } from '@/src/components/media/PublicImage';
import { formatINR } from '@/src/lib/currency';
import { useAuthStore } from '@/src/store/authStore';
import { useCityStore } from '@/src/store/cityStore';
import { gray } from '@/src/theme/colors';
import { canAccessMessPosting } from './messAuthorization';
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
  createInitialPostMessForm,
  validatePostMessForm,
  type PostMessFieldKey,
  type PostMessFormState,
  type PostMessValidatedInput,
} from './postMessValidation';
import { DIET_LABELS } from './types';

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
  authorizedMessOwner?: boolean;
}

type MessWizardStep = 1 | 2 | 3 | 4 | 5;

const STEP_LABELS: Record<MessWizardStep, string> = {
  1: 'Basic Info',
  2: 'Timings & Pricing',
  3: 'Menu & Contact',
  4: 'Meal Photos',
  5: 'Review',
};

const STEP_FIELDS: Record<MessWizardStep, PostMessFieldKey[]> = {
  1: ['postedByRole', 'name', 'city', 'locality', 'dietType'],
  2: ['timings', 'dailyRate', 'monthlyTiffinRate'],
  3: ['menuHighlight', 'mealPlans', 'subscriptionDetails', 'contactPhone'],
  4: ['photos'],
  5: [],
};

export const PostMessScreen: React.FC<PostMessScreenProps> = ({
  onSubmit,
  onSuccess,
  submitting: externalSubmitting = false,
  submissionError: externalSubmissionError = null,
  disabled = false,
  authorizedMessOwner,
}) => {
  const { width } = useWindowDimensions();
  const stackTwoCol = width < 360;

  const isHydrated = useAuthStore(s => s.isHydrated);
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const isGuest = useAuthStore(s => s.isGuest);
  const storeCity = useCityStore(s => s.city);

  const access = canAccessMessPosting({
    isHydrated,
    isAuthenticated,
    isGuest,
    explicitOverride: authorizedMessOwner,
  });

  const [step, setStep] = useState<MessWizardStep>(1);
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

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const isSubmittingRef = useRef(false);
  const publishedRef = useRef(false);
  const lifecycleRef = useRef({ mounted: true, generation: 0 });
  useEffect(() => {
    lifecycleRef.current.mounted = true;
    lifecycleRef.current.generation++;
    return () => {
      lifecycleRef.current.mounted = false;
      lifecycleRef.current.generation++;
    };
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
  const isSubmitDisabled =
    disabled ||
    isBusy ||
    !access.allowed ||
    form.postedByRole !== 'MESS_OWNER' ||
    !validation.valid;
  const activeSubmissionError = localSubmissionError ?? externalSubmissionError;

  const scrollToTop = () => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const handleNextStep = () => {
    if (isBusy) return;
    const fields = STEP_FIELDS[step];
    const stepErrors = fields.map(f => validation.errors[f]).filter(Boolean);
    if (stepErrors.length > 0) {
      setTouched(prev => {
        const next = { ...prev };
        fields.forEach(f => {
          next[f] = true;
        });
        return next;
      });
      setLocalSubmissionError(stepErrors[0] ?? 'Please complete the required fields.');
      return;
    }
    setLocalSubmissionError(null);
    if (step < 5) {
      setStep(prev => (prev + 1) as MessWizardStep);
      scrollToTop();
    }
  };

  const handlePrevStep = () => {
    if (isBusy) return;
    setLocalSubmissionError(null);
    if (step > 1) {
      setStep(prev => (prev - 1) as MessWizardStep);
      scrollToTop();
    }
  };

  const handleSubmit = async () => {
    if (isSubmitDisabled || isSubmittingRef.current || publishedRef.current) return;

    if (!access.allowed || form.postedByRole !== 'MESS_OWNER') {
      setLocalSubmissionError('Only authorized Mess Owners can publish mess listings.');
      return;
    }

    const user = useAuthStore.getState().user;
    const generation = lifecycleRef.current.generation;
    const isCurrent = () =>
      lifecycleRef.current.mounted &&
      lifecycleRef.current.generation === generation &&
      useAuthStore.getState().user === user &&
      useAuthStore.getState().isAuthenticated;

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

  if (isHydrated && !access.allowed) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            <Pressable
              style={[styles.closeBtn]}
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <View>
                <X size={16} color={gray[900]} />
              </View>
            </Pressable>
            <Text style={styles.topTitle}>Post a Mess</Text>
          </View>
        </View>
        <View style={styles.blockedWrap}>
          <View style={styles.blockedCard}>
            <ShieldCheck size={28} color={gray[900]} />
            <Text style={styles.blockedTitle}>Mess Owner access required</Text>
            <Text style={styles.blockedBody}>
              {access.reason ?? 'Only authorized Mess Owners can post mess listings.'}
            </Text>
            <Pressable
              style={[styles.publishBtn]}
              onPress={() => router.replace((access.redirectTo ?? '/mess') as Href)}
              accessibilityRole="button"
            >
              <View>
                <Text style={styles.publishBtnText}>
                  {access.redirectTo === '/login' ? 'Go to Login' : 'Browse Mess'}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const coverPhoto = photos.find(p => p.isCover) ?? photos[0] ?? null;
  const dailyRateNum = Number.parseInt(form.dailyRate.trim(), 10) || 0;
  const monthlyRateNum = Number.parseInt(form.monthlyTiffinRate.trim(), 10) || 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Top Bar matching PostRoomScreen */}
      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          <Pressable
            style={[styles.closeBtn, isBusy && styles.disabledControl]}
            onPress={() => router.back()}
            disabled={isBusy}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <View>
              <X size={16} color={gray[900]} />
            </View>
          </Pressable>
          <View>
            <Text style={styles.topTitle}>Post a Mess</Text>
            <Text style={styles.topSubtitle}>
              Step {step} of 5 · {STEP_LABELS[step]}
            </Text>
          </View>
        </View>

        <View style={styles.cityBadge}>
          <Text style={styles.cityBadgeText}>{form.city.trim() || storeCity}</Text>
        </View>
      </View>

      {/* 5-Segment Progress Bar */}
      <View style={styles.progressRow}>
        {([1, 2, 3, 4, 5] as const).map(s => (
          <View key={s} style={[styles.progressSeg, step >= s && styles.progressSegActive]} />
        ))}
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* STEP 1 — BASIC INFORMATION & MESS OWNER ROLE */}
          <View style={[styles.stepWrap, step !== 1 && styles.hiddenStep]}>
            <View style={styles.ownerBadgeCard}>
              <View style={styles.ownerBadgeRow}>
                <ShieldCheck size={16} color={gray[900]} />
                <Text style={styles.ownerBadgeTitle}>Posting as Mess Owner</Text>
              </View>
              <Text style={styles.ownerBadgeSub}>
                Mess creation is restricted to authorized Mess Owners.
              </Text>
            </View>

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
                returnKeyType="done"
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

          {/* STEP 2 — MEAL TIMINGS & PRICING */}
          <View style={[styles.stepWrap, step !== 2 && styles.hiddenStep]}>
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
                  returnKeyType="done"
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

          {/* STEP 3 — MENU, PLANS & CONTACT */}
          <View style={[styles.stepWrap, step !== 3 && styles.hiddenStep]}>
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

          {/* STEP 4 — MEAL PHOTOS */}
          <View style={[styles.stepWrap, step !== 4 && styles.hiddenStep]}>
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

          {/* STEP 5 — REVIEW & PUBLISH */}
          <View style={[styles.stepWrap, step !== 5 && styles.hiddenStep]}>
            <View style={styles.previewBanner}>
              <View style={styles.previewBannerRow}>
                <Check size={15} color={gray[900]} />
                <Text style={styles.previewBannerTitle}>Mess Owner Listing Preview</Text>
              </View>
              <Text style={styles.previewBannerSub}>
                {photos.length} meal {photos.length === 1 ? 'photo' : 'photos'} ·{' '}
                {DIET_LABELS[form.dietType]} · Review details before publishing
              </Text>
            </View>

            <View style={styles.cardPreview}>
              <View style={styles.cardPreviewHero}>
                <PublicImage
                  uri={coverPhoto?.imageUrl ?? null}
                  width="100%"
                  height="100%"
                  borderRadius={0}
                  fallbackText="Meal Photo"
                />
                <View style={styles.cardTagsTop}>
                  <View style={styles.cardPillDark}>
                    <Text style={styles.cardPillDarkText}>{DIET_LABELS[form.dietType]}</Text>
                  </View>
                  <View style={styles.cardPillWhite}>
                    <Text style={styles.cardPillWhiteText}>Posted by Mess Owner</Text>
                  </View>
                </View>

                <View style={styles.cardTagsBottom}>
                  <View style={styles.cardPhotoPill}>
                    <Camera size={11} color={gray.white} />
                    <Text style={styles.cardPhotoPillText}>
                      {photos.length} Meal {photos.length === 1 ? 'Photo' : 'Photos'}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.cardPreviewBody}>
                <Text style={styles.cardPreviewTitle}>{form.name.trim() || 'Mess Name'}</Text>
                <View style={styles.metaRow}>
                  <MapPin size={12} color={gray[500]} />
                  <Text style={styles.metaText}>
                    {form.locality.trim() || 'Locality'}, {form.city.trim() || storeCity}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Clock size={12} color={gray[600]} />
                  <Text style={styles.timingText}>{form.timings.trim() || 'Timings'}</Text>
                </View>

                <View style={styles.ratesRow}>
                  <View style={styles.rateBox}>
                    <Text style={styles.rateLabel}>DAILY RATE</Text>
                    <Text style={styles.rateValue}>{formatINR(dailyRateNum)}/meal</Text>
                  </View>
                  <View style={styles.rateBox}>
                    <Text style={styles.rateLabel}>TIFFIN RATE</Text>
                    <Text style={styles.rateValue}>{formatINR(monthlyRateNum)}/mo</Text>
                  </View>
                </View>

                <View style={styles.reviewDetails}>
                  <Text style={styles.reviewText}>
                    <Text style={styles.reviewLabel}>Menu: </Text>
                    {form.menuHighlight.trim()}
                  </Text>
                  {form.mealPlans.trim() ? (
                    <Text style={styles.reviewText}>
                      <Text style={styles.reviewLabel}>Meal Plans: </Text>
                      {form.mealPlans.trim()}
                    </Text>
                  ) : null}
                  {form.subscriptionDetails.trim() ? (
                    <Text style={styles.reviewText}>
                      <Text style={styles.reviewLabel}>Subscription: </Text>
                      {form.subscriptionDetails.trim()}
                    </Text>
                  ) : null}
                  {form.contactPhone.trim() ? (
                    <Text style={styles.reviewText}>
                      <Text style={styles.reviewLabel}>Contact: </Text>
                      {form.contactPhone.trim()}
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>
          </View>

          {activeSubmissionError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <AlertCircle size={16} color={gray[900]} />
              <Text style={styles.errorBannerText}>{activeSubmissionError}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          {step > 1 ? (
            <Pressable
              onPress={handlePrevStep}
              disabled={isBusy}
              style={[styles.backStepBtn, isBusy && styles.disabledControl]}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <View>
                <Text style={styles.backStepText}>Back</Text>
              </View>
            </Pressable>
          ) : null}

          {step < 5 ? (
            <Pressable
              onPress={handleNextStep}
              disabled={isBusy}
              style={[styles.publishBtn, styles.flex, isBusy && styles.publishBtnDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Continue"
            >
              <View>
                <Text style={styles.publishBtnText}>Continue</Text>
              </View>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => void handleSubmit()}
              disabled={isSubmitDisabled}
              style={[
                styles.publishBtn,
                styles.flex,
                isSubmitDisabled && styles.publishBtnDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Post Mess Directly"
            >
              {effectiveSubmitting ? <ActivityIndicator size="small" color={gray.white} /> : null}
              <Text style={styles.publishBtnText}>
                {effectiveSubmitting
                  ? 'Posting Mess…'
                  : photoUploadState.uploading
                    ? 'Uploading Photos…'
                    : 'Post Mess Directly'}
              </Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray.white },
  flex: { flex: 1 },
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
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { fontSize: 17, fontWeight: '700', color: gray[900], lineHeight: 20 },
  topSubtitle: { fontSize: 11, color: gray[500], marginTop: 2 },
  cityBadge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[100],
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  cityBadgeText: { fontSize: 11, fontWeight: '600', color: gray[800] },
  progressRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
    backgroundColor: gray.white,
  },
  progressSeg: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    backgroundColor: gray[200],
  },
  progressSegActive: { backgroundColor: gray[900] },
  body: { padding: 16, gap: 18, paddingBottom: 32 },
  stepWrap: { gap: 16 },
  hiddenStep: { display: 'none' },
  ownerBadgeCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 14,
    gap: 4,
  },
  ownerBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ownerBadgeTitle: { fontSize: 13.5, fontWeight: '700', color: gray[900] },
  ownerBadgeSub: { fontSize: 11.5, color: gray[500] },
  blockedWrap: { flex: 1, padding: 20, justifyContent: 'center' },
  blockedCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  blockedTitle: { fontSize: 17, fontWeight: '700', color: gray[900], textAlign: 'center' },
  blockedBody: { fontSize: 13, color: gray[600], textAlign: 'center', lineHeight: 19 },
  fieldGroup: { gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  label: { fontSize: 13, fontWeight: '600', color: gray[900] },
  counterText: { fontSize: 11, fontWeight: '600', color: gray[500] },
  input: {
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 13.5,
    color: gray[900],
  },
  multilineInput: {
    minHeight: 82,
    borderRadius: 18,
    textAlignVertical: 'top',
  },
  inputError: { borderColor: gray[900] },
  helperNote: { fontSize: 11.5, color: gray[500], lineHeight: 16 },
  fieldError: { fontSize: 12, fontWeight: '600', color: gray[900] },
  pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillSelected: { backgroundColor: gray[900], borderColor: gray[900] },
  pillText: { fontSize: 12.5, fontWeight: '600', color: gray[700] },
  pillTextSelected: { color: gray.white },
  rowTwoCol: { flexDirection: 'row', gap: 10 },
  stackCol: { flexDirection: 'column' },
  disabledControl: { opacity: 0.6 },
  previewBanner: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 14,
    gap: 4,
  },
  previewBannerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  previewBannerTitle: { fontSize: 13.5, fontWeight: '700', color: gray[900] },
  previewBannerSub: { fontSize: 11.5, color: gray[500] },
  cardPreview: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    overflow: 'hidden',
  },
  cardPreviewHero: {
    width: '100%',
    aspectRatio: 16 / 10,
    backgroundColor: gray[200],
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
    position: 'relative',
  },
  cardTagsTop: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  cardPillDark: {
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cardPillDarkText: { fontSize: 10.5, fontWeight: '600', color: gray.white },
  cardPillWhite: {
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: gray[200],
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cardPillWhiteText: { fontSize: 10.5, fontWeight: '600', color: gray[900] },
  cardTagsBottom: {
    position: 'absolute',
    bottom: 10,
    right: 10,
  },
  cardPhotoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(24,24,27,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  cardPhotoPillText: { fontSize: 10.5, fontWeight: '600', color: gray.white },
  cardPreviewBody: { padding: 14, gap: 8 },
  cardPreviewTitle: { fontSize: 15, fontWeight: '700', color: gray[900] },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12, color: gray[500] },
  timingText: { fontSize: 12, fontWeight: '600', color: gray[700], flex: 1 },
  ratesRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  rateBox: {
    flex: 1,
    padding: 10,
    borderRadius: 14,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  rateLabel: { fontSize: 9.5, fontWeight: '700', color: gray[500] },
  rateValue: { fontSize: 14.5, fontWeight: '700', color: gray[900], marginTop: 2 },
  reviewDetails: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: gray[100],
    gap: 5,
  },
  reviewLabel: { fontWeight: '700', color: gray[900] },
  reviewText: { fontSize: 12, color: gray[700], lineHeight: 17 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[900],
    backgroundColor: gray[100],
    padding: 12,
  },
  errorBannerText: { flex: 1, fontSize: 12.5, fontWeight: '600', color: gray[900], lineHeight: 18 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: gray[200],
    backgroundColor: gray.white,
  },
  backStepBtn: {
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backStepText: { fontSize: 13.5, fontWeight: '600', color: gray[800] },
  publishBtn: {
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: gray[900],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  publishBtnDisabled: { opacity: 0.5 },
  publishBtnText: { fontSize: 14, fontWeight: '600', color: gray.white },
});
