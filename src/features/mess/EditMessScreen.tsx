import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { router, useLocalSearchParams } from 'expo-router';
import { AlertCircle, ArrowLeft, Lock, MapPin } from 'lucide-react-native';
import { PublicImage } from '@/src/components/media/PublicImage';
import { clearGraphqlCache, isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { useFilterStore } from '@/src/store/filterStore';
import { gray } from '@/src/theme/colors';
import {
  areEditMessFormsEqual,
  buildUpdateMessInput,
  createEditMessForm,
  validateEditMessForm,
  type EditMessFieldErrors,
  type EditMessFieldKey,
  type EditMessFormState,
} from './editMessValidation';
import { useMyMessesStore } from './myMessesStore';
import { MAX_MESS_MENU_HIGHLIGHT_LENGTH, MAX_MESS_TIMINGS_LENGTH } from './postMessValidation';
import {
  DIET_LABELS,
  POSTER_ROLE_LABELS,
  isMessListingId,
  type MyMessListing,
  type UpdateMessInput,
  type UpdatedMessListing,
} from './types';
import { messApi } from './messApi';
import { readMyMessListing, readUpdatedMessListing } from './messManagement';

export type EditMessSubmitHandler = (
  messId: string,
  input: UpdateMessInput
) => Promise<UpdatedMessListing>;

export interface EditMessScreenProps {
  listing?: MyMessListing | null;
  messId?: string;
  onSubmitUpdate?: EditMessSubmitHandler;
  onFetchMess?: (messId: string) => Promise<MyMessListing | null>;
  onSuccess?: (updated: MyMessListing) => void;
  onBack?: () => void;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (isGraphQLApiError(err)) return err.message;
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
}

export function EditMessScreen({
  listing: providedListing,
  messId: providedMessId,
  onSubmitUpdate,
  onFetchMess,
  onSuccess,
  onBack,
}: EditMessScreenProps = {}) {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const rawRouteId = Array.isArray(params.id) ? params.id[0] : params.id;
  const resolvedId = providedMessId ?? providedListing?.id ?? rawRouteId ?? '';
  const session = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const storeMesses = useMyMessesStore((s) => s.messes);
  const ownerSession = useMyMessesStore((s) => s.ownerSession);
  const ownerSessionKey = useMyMessesStore((s) => s.ownerSessionKey);
  const storeListing = useMemo(
    () =>
      isAuthenticated &&
      session &&
      ownerSession === session &&
      ownerSessionKey === session.id &&
      resolvedId
        ? (storeMesses.find((item) => item.id === resolvedId) ?? null)
        : null,
    [isAuthenticated, ownerSession, ownerSessionKey, resolvedId, session, storeMesses]
  );

  const [fetchedListing, setFetchedListing] = useState<{
    session: typeof session;
    data: MyMessListing;
  } | null>(null);
  const [loadingListing, setLoadingListing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadRevision, setLoadRevision] = useState(0);

  const listing =
    isAuthenticated && session && isMessListingId(resolvedId)
      ? (storeListing ??
        (fetchedListing?.session === session && fetchedListing.data.id === resolvedId
          ? fetchedListing.data
          : null))
      : null;

  const initialForm = useMemo(() => (listing ? createEditMessForm(listing) : null), [listing]);

  const [form, setForm] = useState<EditMessFormState | null>(() => initialForm);
  const [touched, setTouched] = useState<Partial<Record<EditMessFieldKey, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [discardModalVisible, setDiscardModalVisible] = useState(false);

  const savingRef = useRef(false);
  const generationRef = useRef(0);
  const initializedIdRef = useRef<{ id: string; session: typeof session } | null>(null);
  const mountedRef = useRef(true);
  const viewRef = useRef({ id: resolvedId, session });
  viewRef.current = { id: resolvedId, session };
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  useEffect(() => {
    generationRef.current++;
    savingRef.current = false;
    setSaving(false);
    return () => {
      generationRef.current++;
    };
  }, [resolvedId, session]);

  useEffect(() => {
    if (
      listing &&
      initialForm &&
      (initializedIdRef.current?.id !== listing.id || initializedIdRef.current?.session !== session)
    ) {
      initializedIdRef.current = { id: listing.id, session };
      setForm(initialForm);
      setTouched({});
      setSubmitAttempted(false);
      setSubmitError(null);
    }
  }, [listing, initialForm, session]);

  useEffect(() => {
    if (listing) return;
    let active = true;
    const isCurrent = () =>
      active &&
      viewRef.current.id === resolvedId &&
      useAuthStore.getState().user === session &&
      useAuthStore.getState().isAuthenticated;
    if (!isAuthenticated || !session || !isMessListingId(resolvedId)) {
      setLoadingListing(false);
      setLoadError(
        !isAuthenticated ? 'Please log in to edit your mess posts.' : 'Invalid mess listing ID.'
      );
      return;
    }

    const load = async () => {
      setLoadingListing(true);
      setLoadError(null);
      try {
        const owned = await messApi.myListings();
        if (!isCurrent()) return;
        const member = owned.find((item) => item.id === resolvedId) ?? null;
        let found: MyMessListing | null = null;
        if (member && onFetchMess) {
          const response = await onFetchMess(resolvedId);
          found = response === null ? null : { ...readMyMessListing(response), isOwnedByCurrentUser: true };
          if (found && found.id !== resolvedId)
            throw new Error('The server returned a different mess listing.');
        } else {
          found = member;
        }
        if (isCurrent()) {
          useMyMessesStore.getState().setMesses(
            found ? owned : owned.filter((item) => item.id !== resolvedId),
            session.id,
            session
          );
          setFetchedListing(found ? { session, data: found } : null);
          if (!found) setLoadError('Mess listing unavailable or not owned by your account.');
        }
      } catch (err) {
        if (isCurrent()) {
          setLoadError(extractErrorMessage(err, 'Could not load mess listing.'));
        }
      } finally {
        if (isCurrent()) {
          setLoadingListing(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [isAuthenticated, listing, loadRevision, onFetchMess, resolvedId, session]);

  const navigateBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    router.back();
  };

  if (
    (loadingListing && !listing) ||
    (listing &&
      (initializedIdRef.current?.id !== listing.id ||
        initializedIdRef.current?.session !== session))
  ) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            onPress={navigateBack}
            style={styles.backBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back">
            <ArrowLeft size={20} color={gray[900]} />
          </Pressable>
          <Text style={styles.headerTitle}>Edit Mess</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.centerFallback}>
          <ActivityIndicator size="small" color={gray[900]} />
          <Text style={styles.fallbackBody}>Loading mess listing…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!listing || !form || !initialForm) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            onPress={navigateBack}
            style={styles.backBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back">
            <ArrowLeft size={20} color={gray[900]} />
          </Pressable>
          <Text style={styles.headerTitle}>Edit Mess</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.centerFallback}>
          <View style={styles.fallbackIcon}>
            <AlertCircle size={22} color={gray[900]} />
          </View>
          <Text style={styles.fallbackTitle}>Mess listing not found</Text>
          <Text style={styles.fallbackBody}>
            {loadError ?? 'Open My Posts -> Mess to reload your mess listings and try again.'}
          </Text>
          {loadError && isAuthenticated && isMessListingId(resolvedId) ? (
            <Pressable
              style={styles.fallbackBtn}
              onPress={() => setLoadRevision((value) => value + 1)}
              accessibilityRole="button">
              <Text style={styles.fallbackBtnText}>Retry</Text>
            </Pressable>
          ) : null}
          <Pressable style={styles.fallbackBtn} onPress={navigateBack} accessibilityRole="button">
            <Text style={styles.fallbackBtnText}>Back to My Posts</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (listing.isOwnedByCurrentUser !== true) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            onPress={navigateBack}
            style={styles.backBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back">
            <ArrowLeft size={20} color={gray[900]} />
          </Pressable>
          <Text style={styles.headerTitle}>Edit Mess</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.centerFallback}>
          <View style={styles.fallbackIcon}>
            <Lock size={22} color={gray[900]} />
          </View>
          <Text style={styles.fallbackTitle}>Editing not allowed</Text>
          <Text style={styles.fallbackBody}>
            You can only edit mess listings created by your account.
          </Text>
          <Pressable style={styles.fallbackBtn} onPress={navigateBack} accessibilityRole="button">
            <Text style={styles.fallbackBtnText}>Back to My Posts</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const orderedPhotos = [...(listing.photos ?? [])].sort((a, b) => a.displayOrder - b.displayOrder);
  const validation = validateEditMessForm(form);
  const fieldErrors: EditMessFieldErrors = validation.errors;
  const visibleError = (key: EditMessFieldKey) =>
    submitAttempted || touched[key] ? fieldErrors[key] : undefined;

  const hasChanges = !areEditMessFormsEqual(form, initialForm);

  const updateField = <K extends EditMessFieldKey>(key: K, value: EditMessFormState[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    if (submitError) setSubmitError(null);
  };

  const markTouched = (key: EditMessFieldKey) => {
    setTouched((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const handleBack = () => {
    if (saving) return;
    if (hasChanges) {
      setDiscardModalVisible(true);
      return;
    }
    navigateBack();
  };

  const handleSave = async () => {
    if (savingRef.current || saving) return;
    if (listing.isOwnedByCurrentUser !== true) {
      setSubmitError('You do not have permission to edit this mess listing.');
      return;
    }
    const owner = session;
    const generation = generationRef.current;
    const isCurrent = () =>
      mountedRef.current &&
      viewRef.current.id === listing.id &&
      generationRef.current === generation &&
      viewRef.current.session === owner &&
      useAuthStore.getState().isAuthenticated &&
      useAuthStore.getState().user === owner;
    if (!owner || !isCurrent()) return;

    setSubmitAttempted(true);
    setSubmitError(null);

    const result = buildUpdateMessInput(form, initialForm);
    if ('fieldErrors' in result) {
      setSubmitError(result.error);
      return;
    }
    if ('noChanges' in result) {
      navigateBack();
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const submitted = onSubmitUpdate
        ? await onSubmitUpdate(listing.id, result.input)
        : await messApi.update(listing.id, result.input);
      if (!isCurrent()) return;
      const confirmed = readUpdatedMessListing(submitted, listing.id, result.input);
      // API 4 omits photos/detail fields and ownership. Preserve them only from the
      // current session's previously verified record, never fabricate an ownership flag.
      const updated: MyMessListing = { ...readMyMessListing(listing), ...confirmed, isOwnedByCurrentUser: true };

      const myStore = useMyMessesStore.getState();
      if (myStore.ownerSession !== owner || myStore.ownerSessionKey !== owner.id)
        myStore.setMesses([updated], owner.id, owner);
      else myStore.replaceMess(updated);
      useMyMessesStore.getState().setNotice('Mess listing updated.');

      const filterState = useFilterStore.getState();
      filterState.refreshMessDiscovery('Mess listing updated.');
      if (
        filterState.selectedMessId === updated.id ||
        filterState.selectedMess?.id === updated.id
      ) {
        useFilterStore.setState({ selectedMess: updated });
      }

      clearGraphqlCache();
      onSuccess?.(updated);
      navigateBack();
    } catch (err) {
      if (!isCurrent()) return;
      if (
        isGraphQLApiError(err) &&
        (err.errorCode === 'NOT_FOUND' || err.errorCode === 'FORBIDDEN')
      ) {
        const message =
          err.errorCode === 'NOT_FOUND'
            ? 'Mess listing unavailable.'
            : 'You no longer have permission to edit this mess listing.';
        const myStore = useMyMessesStore.getState();
        myStore.removeMess(listing.id);
        myStore.setNotice(message);
        const filter = useFilterStore.getState();
        if (err.errorCode === 'NOT_FOUND' && filter.selectedMessId === listing.id)
          filter.openMessDetail(null);
        clearGraphqlCache();
        filter.refreshMessDiscovery(message);
        navigateBack();
        return;
      }
      setSubmitError(extractErrorMessage(err, 'Could not update mess listing. Please try again.'));
    } finally {
      if (generationRef.current === generation) savingRef.current = false;
      if (isCurrent()) setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={handleBack}
          style={styles.backBtn}
          hitSlop={8}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Go back">
          <ArrowLeft size={20} color={gray[900]} />
        </Pressable>
        <Text style={styles.headerTitle}>Edit Mess</Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.overviewCard}>
            <View style={styles.overviewTagRow}>
              <View style={styles.overviewTag}>
                <Text style={styles.overviewTagText}>
                  {DIET_LABELS[listing.dietType] ?? listing.dietType}
                </Text>
              </View>
              <View style={styles.overviewTagMuted}>
                <Text style={styles.overviewTagMutedText}>
                  {POSTER_ROLE_LABELS[listing.postedByRole] ?? listing.postedByRole}
                </Text>
              </View>
            </View>

            <Text style={styles.overviewTitle}>{listing.name}</Text>

            <View style={styles.locationRow}>
              <MapPin size={13} color={gray[500]} />
              <Text style={styles.locationText}>
                {listing.locality}, {listing.city}
              </Text>
            </View>

            {orderedPhotos.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.photoStrip}>
                {orderedPhotos.map((photo) => (
                  <PublicImage
                    key={photo.id}
                    uri={photo.imageUrl}
                    width={68}
                    height={68}
                    borderRadius={12}
                    resizeMode="cover"
                    accessibilityLabel={photo.label}
                  />
                ))}
              </ScrollView>
            ) : null}

            <Text style={styles.readonlyHint}>
              Meal timings, daily & monthly prices, and menu highlights can be edited here.
            </Text>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionHeading}>Meal Timings & Pricing</Text>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>
                  Meal Timings <Text style={styles.requiredMark}>*</Text>
                </Text>
                <Text style={styles.counterText}>
                  {form.timings.length}/{MAX_MESS_TIMINGS_LENGTH}
                </Text>
              </View>
              <TextInput
                value={form.timings}
                onChangeText={(value) => updateField('timings', value)}
                onBlur={() => markTouched('timings')}
                placeholder="e.g. Lunch 12:30 PM - 2:30 PM, Dinner 8:00 PM - 10:00 PM"
                placeholderTextColor={gray[400]}
                maxLength={MAX_MESS_TIMINGS_LENGTH}
                editable={!saving}
                style={[styles.input, Boolean(visibleError('timings')) && styles.inputError]}
                accessibilityLabel="Meal Timings"
              />
              {visibleError('timings') ? (
                <Text style={styles.fieldError}>{visibleError('timings')}</Text>
              ) : null}
            </View>

            <View style={styles.priceGrid}>
              <View style={styles.priceField}>
                <Text style={styles.label}>
                  Daily Meal Rate (₹) <Text style={styles.requiredMark}>*</Text>
                </Text>
                <TextInput
                  value={form.dailyRate}
                  onChangeText={(value) => updateField('dailyRate', value)}
                  onBlur={() => markTouched('dailyRate')}
                  placeholder="120"
                  placeholderTextColor={gray[400]}
                  keyboardType="number-pad"
                  editable={!saving}
                  style={[styles.input, Boolean(visibleError('dailyRate')) && styles.inputError]}
                  accessibilityLabel="Daily Meal Rate"
                />
                {visibleError('dailyRate') ? (
                  <Text style={styles.fieldError}>{visibleError('dailyRate')}</Text>
                ) : null}
              </View>

              <View style={styles.priceField}>
                <Text style={styles.label}>
                  Monthly Tiffin Rate (₹) <Text style={styles.requiredMark}>*</Text>
                </Text>
                <TextInput
                  value={form.monthlyTiffinRate}
                  onChangeText={(value) => updateField('monthlyTiffinRate', value)}
                  onBlur={() => markTouched('monthlyTiffinRate')}
                  placeholder="3200"
                  placeholderTextColor={gray[400]}
                  keyboardType="number-pad"
                  editable={!saving}
                  style={[
                    styles.input,
                    Boolean(visibleError('monthlyTiffinRate')) && styles.inputError,
                  ]}
                  accessibilityLabel="Monthly Tiffin Rate"
                />
                {visibleError('monthlyTiffinRate') ? (
                  <Text style={styles.fieldError}>{visibleError('monthlyTiffinRate')}</Text>
                ) : null}
              </View>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionHeading}>Menu Highlights</Text>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>
                  Menu Highlights <Text style={styles.requiredMark}>*</Text>
                </Text>
                <Text style={styles.counterText}>
                  {form.menuHighlight.length}/{MAX_MESS_MENU_HIGHLIGHT_LENGTH}
                </Text>
              </View>
              <TextInput
                value={form.menuHighlight}
                onChangeText={(value) => updateField('menuHighlight', value)}
                onBlur={() => markTouched('menuHighlight')}
                placeholder="Describe daily thali items, weekend specials, and staples"
                placeholderTextColor={gray[400]}
                multiline
                maxLength={MAX_MESS_MENU_HIGHLIGHT_LENGTH}
                textAlignVertical="top"
                editable={!saving}
                style={[
                  styles.input,
                  styles.multilineInput,
                  Boolean(visibleError('menuHighlight')) && styles.inputError,
                ]}
                accessibilityLabel="Menu Highlights"
              />
              {visibleError('menuHighlight') ? (
                <Text style={styles.fieldError}>{visibleError('menuHighlight')}</Text>
              ) : null}
            </View>
          </View>

          {submitError ? (
            <View style={styles.errorBanner} accessibilityLiveRegion="polite">
              <AlertCircle size={16} color={gray[900]} />
              <Text style={styles.errorBannerText}>{submitError}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={handleBack}
            disabled={saving}
            style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
            accessibilityRole="button">
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </Pressable>

          <Pressable
            onPress={() => void handleSave()}
            disabled={saving || !hasChanges}
            style={({ pressed }) => [
              styles.saveBtn,
              (saving || !hasChanges) && styles.saveBtnDisabled,
              pressed && hasChanges && !saving && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: saving || !hasChanges, busy: saving }}>
            {saving ? (
              <ActivityIndicator size="small" color={gray.white} />
            ) : (
              <Text style={styles.saveBtnText}>Save Changes</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={discardModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDiscardModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Discard unsaved changes?</Text>
            <Text style={styles.modalBody}>
              You have unsaved edits to this mess listing. Discard them and return to My Posts?
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setDiscardModalVisible(false)}
                accessibilityRole="button">
                <Text style={styles.modalCancelText}>Keep Editing</Text>
              </Pressable>
              <Pressable
                style={styles.modalConfirmBtn}
                onPress={() => {
                  setDiscardModalVisible(false);
                  navigateBack();
                }}
                accessibilityRole="button">
                <Text style={styles.modalConfirmText}>Discard</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: gray[50],
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: gray.white,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: gray[100],
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: gray[900],
  },
  headerSpacer: {
    width: 36,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  overviewCard: {
    backgroundColor: gray.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 16,
    gap: 8,
  },
  overviewTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  overviewTag: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: gray[900],
  },
  overviewTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: gray.white,
  },
  overviewTagMuted: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
  },
  overviewTagMutedText: {
    fontSize: 11,
    fontWeight: '700',
    color: gray[700],
  },
  overviewTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: gray[900],
    marginTop: 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  locationText: {
    fontSize: 13,
    fontWeight: '500',
    color: gray[500],
  },
  photoStrip: {
    gap: 8,
    paddingVertical: 4,
  },
  readonlyHint: {
    fontSize: 12,
    lineHeight: 17,
    color: gray[500],
  },
  sectionCard: {
    backgroundColor: gray.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 16,
    gap: 14,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: gray[900],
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
    fontSize: 13,
    fontWeight: '700',
    color: gray[800],
  },
  requiredMark: {
    color: gray[900],
  },
  counterText: {
    fontSize: 11,
    fontWeight: '600',
    color: gray[500],
  },
  input: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: gray[200],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: gray[900],
  },
  multilineInput: {
    minHeight: 108,
    paddingTop: 12,
  },
  inputError: {
    borderColor: gray[900],
    backgroundColor: gray.white,
  },
  fieldError: {
    fontSize: 12,
    fontWeight: '600',
    color: gray[900],
  },
  priceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  priceField: {
    flex: 1,
    minWidth: 140,
    gap: 6,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[900],
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: gray[900],
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: gray.white,
    borderTopWidth: 1,
    borderTopColor: gray[200],
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: gray.white,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: gray[800],
  },
  saveBtn: {
    flex: 1.5,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: gray[900],
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: gray.white,
  },
  pressed: {
    opacity: 0.8,
  },
  centerFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  fallbackIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: gray[900],
    textAlign: 'center',
  },
  fallbackBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: gray[600],
    textAlign: 'center',
  },
  fallbackBtn: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: gray[900],
  },
  fallbackBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: gray.white,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: gray.white,
    borderRadius: 20,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: gray[900],
  },
  modalBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: gray[600],
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: gray[900],
  },
  modalConfirmBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: {
    fontSize: 14,
    fontWeight: '700',
    color: gray.white,
  },
});

export default EditMessScreen;
