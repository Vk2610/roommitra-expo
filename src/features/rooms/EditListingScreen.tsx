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
import { AlertCircle, ArrowLeft, Calendar, MapPin } from 'lucide-react-native';
import { PublicImage } from '@/src/components/media/PublicImage';
import { formatINR } from '@/src/lib/currency';
import { clearGraphqlCache, isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useFilterStore } from '@/src/store/filterStore';
import { gray } from '@/src/theme/colors';
import { MoveInDateModal } from './components/MoveInDateModal';
import {
  areEditFormsEqual,
  buildUpdateRoomInput,
  createEditFormFromListing,
  type EditListingFormState,
} from './editListingValidation';
import { useMyListingsStore } from './myListingsStore';
import {
  calculateRentPreview,
  FURNISHING_OPTIONS,
  parseStrictInteger,
  POST_ROOM_AMENITIES,
  PRICING_MODE_OPTIONS,
} from './postRoomValidation';
import { type ApiRoom, roomApi, toRoom, type UpdateRoomInput } from './roomApi';
import { invalidateRoomResources } from './useRoomResource';

interface Props {
  onSubmitUpdate?: (listingId: string, input: UpdateRoomInput) => Promise<ApiRoom | void>;
}

const STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Available',
  BOOKED_UNAVAILABLE: 'Booked',
  SUSPENDED: 'Suspended',
};

export const EditListingScreen: React.FC<Props> = ({ onSubmitUpdate }) => {
  const params = useLocalSearchParams<{ id?: string }>();
  const listingId = typeof params.id === 'string' ? params.id.trim() : '';

  const listings = useMyListingsStore(s => s.listings);
  const replaceListing = useMyListingsStore(s => s.replaceListing);

  const listing = useMemo(
    () => (listingId ? listings.find(item => item.id === listingId) : undefined),
    [listings, listingId]
  );

  const [initialForm, setInitialForm] = useState<EditListingFormState | null>(() =>
    listing ? createEditFormFromListing(listing) : null
  );
  const [form, setForm] = useState<EditListingFormState | null>(() =>
    listing ? createEditFormFromListing(listing) : null
  );

  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [discardModalVisible, setDiscardModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSavingRef = useRef(false);

  useEffect(() => {
    if (listing && !form) {
      const prefilled = createEditFormFromListing(listing);
      setInitialForm(prefilled);
      setForm(prefilled);
    }
  }, [listing, form]);

  const hasUnsavedChanges = useMemo(() => {
    if (!form || !initialForm) return false;
    return !areEditFormsEqual(form, initialForm);
  }, [form, initialForm]);

  const rentPreview = useMemo(() => {
    if (!form) return { valid: false, perHeadRent: null, totalMonthlyRent: null };
    return calculateRentPreview(form.pricingMode, form.rentText, form.maxOccupancyText);
  }, [form]);

  const occupancyPreview = useMemo(() => {
    if (!form) return null;
    const maxVal = parseStrictInteger(form.maxOccupancyText);
    const availVal = parseStrictInteger(form.availableOccupancyText);
    if (maxVal === null || availVal === null || maxVal < 1 || availVal < 0 || availVal > maxVal) {
      return null;
    }
    return { maxVal, availVal };
  }, [form]);

  if (!listing || !form) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={20} color={gray[900]} />
          </Pressable>
          <Text style={styles.topTitle}>Edit Listing</Text>
          <View style={styles.topSpacer} />
        </View>

        <View style={styles.emptyWrap}>
          <View style={styles.emptyCard}>
            <AlertCircle size={22} color={gray[900]} />
            <Text style={styles.emptyTitle}>Listing not found</Text>
            <Text style={styles.emptyBody}>
              The requested listing could not be loaded. Return to My Listings and select a valid
              property.
            </Text>
            <Pressable
              style={styles.emptyBtn}
              onPress={() => router.back()}
              accessibilityRole="button"
            >
              <Text style={styles.emptyBtnText}>Go Back</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const updateField = <K extends keyof EditListingFormState>(
    key: K,
    value: EditListingFormState[K]
  ) => {
    setForm(prev => (prev ? { ...prev, [key]: value } : prev));
    if (error) setError(null);
  };

  const toggleAmenity = (value: string) => {
    setForm(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        amenities: prev.amenities.includes(value)
          ? prev.amenities.filter(item => item !== value)
          : [...prev.amenities, value],
      };
    });
    if (error) setError(null);
  };

  const handleAttemptExit = () => {
    if (saving) return;
    if (hasUnsavedChanges) {
      setDiscardModalVisible(true);
      return;
    }
    router.back();
  };

  const handleSave = async () => {
    if (saving || isSavingRef.current) return;

    const result = buildUpdateRoomInput(form, initialForm);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    if ('noChanges' in result) {
      router.back();
      return;
    }

    isSavingRef.current = true;
    setSaving(true);
    setError(null);

    try {
      const updated = onSubmitUpdate
        ? await onSubmitUpdate(listing.id, result.input)
        : (await roomApi.updateRoomListing(listing.id, result.input)).updateRoomListing;

      if (updated) {
        replaceListing(updated);
        const mappedRoom = toRoom(updated);
        useFilterStore.setState(state => ({
          listings: state.listings.some(item => item.id === mappedRoom.id)
            ? state.listings.map(item => (item.id === mappedRoom.id ? mappedRoom : item))
            : [mappedRoom, ...state.listings],
        }));
      }

      useFilterStore.getState().bumpListingsRevision();
      clearGraphqlCache();
      invalidateRoomResources();
      router.back();
    } catch (err) {
      if (isGraphQLApiError(err)) {
        switch (err.errorCode) {
          case 'VALIDATION_ERROR':
            setError(err.message || 'Check your listing details and try again.');
            break;
          case 'NOT_FOUND':
            setError(err.message || 'This listing could not be found.');
            break;
          case 'FORBIDDEN':
            setError(err.message || 'You do not have permission to edit this listing.');
            break;
          case 'UNAUTHENTICATED':
            setError('Your session expired. Please log in again.');
            break;
          case 'INTERNAL_ERROR':
            setError('Could not save changes right now. Please try again.');
            break;
          default:
            setError(err.message || 'Unable to save listing changes. Please try again.');
            break;
        }
      } else {
        setError(
          err instanceof Error ? err.message : 'Unable to save listing changes. Please try again.'
        );
      }
    } finally {
      isSavingRef.current = false;
      setSaving(false);
    }
  };

  const statusLabel = STATUS_LABELS[listing.status] ?? 'Booked';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          style={styles.backBtn}
          onPress={handleAttemptExit}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={20} color={gray[900]} />
        </Pressable>
        <Text style={styles.topTitle}>Edit Listing</Text>
        <View style={styles.statusPill}>
          <Text style={styles.statusPillText}>{statusLabel}</Text>
        </View>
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
          {/* Read-only summary of immutable fields */}
          <View style={styles.immutableCard}>
            <View style={styles.immutableHeader}>
              <Text style={styles.immutableTitle}>Property Overview (Read-only)</Text>
              <Text style={styles.immutableMeta}>
                {listing.category} · {listing.roomType.replaceAll('_', ' ')} ·{' '}
                {listing.preferredFor.replaceAll('_', ' ')}
              </Text>
            </View>
            <View style={styles.locationRow}>
              <MapPin size={13} color={gray[600]} />
              <Text style={styles.immutableAddress}>
                {listing.exactAddress || `${listing.locality}, ${listing.city}`}
              </Text>
            </View>
            {listing.photos.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.photosStrip}
              >
                {listing.photos.map(photo => (
                  <PublicImage
                    key={photo.id}
                    uri={photo.imageUrl}
                    width={64}
                    height={64}
                    borderRadius={10}
                    accessibilityLabel={photo.label}
                  />
                ))}
              </ScrollView>
            ) : null}
            <Text style={styles.immutableNote}>
              Category, room type, preferred tenants, location, and photos cannot be edited after
              publishing.
            </Text>
          </View>

          {/* 1. Title & Furnishing */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Listing Details</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Listing title *</Text>
              <TextInput
                value={form.title}
                onChangeText={val => updateField('title', val)}
                placeholder="Listing title"
                placeholderTextColor={gray[400]}
                style={styles.input}
                maxLength={120}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Furnishing *</Text>
              <View style={styles.pillsWrap}>
                {FURNISHING_OPTIONS.map(opt => {
                  const selected = form.furnishing === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      style={[styles.pill, selected && styles.pillSelected]}
                      onPress={() => updateField('furnishing', opt.value)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          {/* 2. Pricing & Occupancy */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Pricing & Occupancy</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Pricing mode *</Text>
              <View style={styles.segmentedTrack}>
                {PRICING_MODE_OPTIONS.map(opt => {
                  const selected = form.pricingMode === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      style={[styles.segmentBtn, selected && styles.segmentBtnSelected]}
                      onPress={() => updateField('pricingMode', opt.value)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.rowTwoCol}>
              <View style={[styles.fieldGroup, styles.flex]}>
                <Text style={styles.label}>Max occupancy *</Text>
                <TextInput
                  value={form.maxOccupancyText}
                  onChangeText={val => updateField('maxOccupancyText', val)}
                  placeholder="1"
                  placeholderTextColor={gray[400]}
                  keyboardType="number-pad"
                  style={styles.input}
                />
              </View>
              <View style={[styles.fieldGroup, styles.flex]}>
                <Text style={styles.label}>Available occupancy *</Text>
                <TextInput
                  value={form.availableOccupancyText}
                  onChangeText={val => updateField('availableOccupancyText', val)}
                  placeholder="1"
                  placeholderTextColor={gray[400]}
                  keyboardType="number-pad"
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {form.pricingMode === 'PER_HEAD'
                  ? 'Monthly rent per person (₹) *'
                  : 'Total monthly property rent (₹) *'}
              </Text>
              <TextInput
                value={form.rentText}
                onChangeText={val => updateField('rentText', val)}
                placeholder="4500"
                placeholderTextColor={gray[400]}
                keyboardType="number-pad"
                style={styles.input}
              />
            </View>

            <View style={styles.previewCard}>
              <Text style={styles.previewKicker}>LIVE PRICING & AVAILABILITY PREVIEW</Text>
              <Text style={styles.previewValue}>
                {rentPreview.valid
                  ? `${formatINR(rentPreview.perHeadRent ?? 0)}/head · Total ${formatINR(rentPreview.totalMonthlyRent ?? 0)}/mo`
                  : 'Enter valid rent and max occupancy'}
              </Text>
              {occupancyPreview ? (
                <Text style={styles.previewSub}>
                  {occupancyPreview.availVal} / {occupancyPreview.maxVal} spots available
                  {listing.status !== 'SUSPENDED' && occupancyPreview.availVal === 0
                    ? ' · Status will update to Booked'
                    : ''}
                </Text>
              ) : null}
            </View>

            <View style={styles.rowTwoCol}>
              <View style={[styles.fieldGroup, styles.flex]}>
                <Text style={styles.label}>Security deposit (₹) *</Text>
                <TextInput
                  value={form.securityDepositText}
                  onChangeText={val => updateField('securityDepositText', val)}
                  placeholder="0"
                  placeholderTextColor={gray[400]}
                  keyboardType="number-pad"
                  style={styles.input}
                />
              </View>
              <View style={[styles.fieldGroup, styles.flex]}>
                <Text style={styles.label}>Brokerage (₹)</Text>
                <TextInput
                  value={form.brokerageChargeText}
                  onChangeText={val => updateField('brokerageChargeText', val)}
                  placeholder="0"
                  placeholderTextColor={gray[400]}
                  keyboardType="number-pad"
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Maintenance (₹)</Text>
              <TextInput
                value={form.maintenanceChargeText}
                onChangeText={val => updateField('maintenanceChargeText', val)}
                placeholder="0"
                placeholderTextColor={gray[400]}
                keyboardType="number-pad"
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.divider} />

          {/* 3. Amenities, Rules & Availability */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Amenities & Availability</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Amenities</Text>
              <View style={styles.pillsWrap}>
                {POST_ROOM_AMENITIES.map(opt => {
                  const selected = form.amenities.includes(opt.value);
                  return (
                    <Pressable
                      key={opt.value}
                      style={[styles.pill, selected && styles.pillSelected]}
                      onPress={() => toggleAmenity(opt.value)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                    >
                      <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>House rules (comma separated)</Text>
              <TextInput
                value={form.houseRulesText}
                onChangeText={val => updateField('houseRulesText', val)}
                placeholder="e.g. No smoking inside rooms, Visitors till 8 PM"
                placeholderTextColor={gray[400]}
                style={[styles.input, styles.multilineInput]}
                multiline
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Available from *</Text>
              <View style={styles.dateRow}>
                <TextInput
                  value={form.availableFrom}
                  onChangeText={val => updateField('availableFrom', val)}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={gray[400]}
                  style={[styles.input, styles.dateInput]}
                  maxLength={10}
                />
                <Pressable
                  onPress={() => setDateModalVisible(true)}
                  style={styles.calendarBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Pick available from date"
                >
                  <Calendar size={17} color={gray[900]} />
                </Pressable>
              </View>
            </View>
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <AlertCircle size={16} color={gray[900]} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={handleAttemptExit}
            disabled={saving}
            style={styles.cancelBtn}
            accessibilityRole="button"
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={() => void handleSave()}
            disabled={saving}
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            accessibilityRole="button"
          >
            {saving ? <ActivityIndicator size="small" color={gray.white} /> : null}
            <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save Changes'}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <MoveInDateModal
        visible={dateModalVisible}
        selectedDate={/^\d{4}-\d{2}-\d{2}$/.test(form.availableFrom) ? form.availableFrom : null}
        onSelectDate={isoDate => updateField('availableFrom', isoDate)}
        onClose={() => setDateModalVisible(false)}
      />

      <Modal
        visible={discardModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDiscardModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Discard unsaved changes?</Text>
            <Text style={styles.modalBody}>
              You have unsaved edits on this listing. Leaving now will discard your changes.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setDiscardModalVisible(false)}
                accessibilityRole="button"
              >
                <Text style={styles.modalCancelText}>Keep Editing</Text>
              </Pressable>
              <Pressable
                style={styles.modalConfirmBtn}
                onPress={() => {
                  setDiscardModalVisible(false);
                  router.back();
                }}
                accessibilityRole="button"
              >
                <Text style={styles.modalConfirmText}>Discard</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
  topTitle: { fontSize: 17, fontWeight: '800', color: gray[900] },
  topSpacer: { width: 38 },
  statusPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[100],
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusPillText: { fontSize: 11, fontWeight: '700', color: gray[800] },
  emptyWrap: { flex: 1, padding: 20, justifyContent: 'center' },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 20,
    gap: 10,
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: gray[900] },
  emptyBody: { fontSize: 13.5, lineHeight: 20, color: gray[600] },
  emptyBtn: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 4,
  },
  emptyBtnText: { fontSize: 13, fontWeight: '700', color: gray.white },
  body: { padding: 18, gap: 20, paddingBottom: 32 },
  immutableCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 14,
    gap: 8,
  },
  immutableHeader: { gap: 2 },
  immutableTitle: { fontSize: 13.5, fontWeight: '700', color: gray[900] },
  immutableMeta: { fontSize: 12.5, fontWeight: '600', color: gray[700] },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  immutableAddress: { flex: 1, fontSize: 12.5, color: gray[600] },
  photosStrip: { gap: 8, paddingTop: 2 },
  immutableNote: { fontSize: 11.5, lineHeight: 16, color: gray[500] },
  section: { gap: 14 },
  sectionTitle: { fontSize: 16.5, fontWeight: '800', color: gray[900] },
  fieldGroup: { gap: 6 },
  label: { fontSize: 12.5, fontWeight: '700', color: gray[700] },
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
  multilineInput: { minHeight: 74, textAlignVertical: 'top' },
  pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillSelected: { backgroundColor: gray[900], borderColor: gray[900] },
  pillText: { fontSize: 13, fontWeight: '600', color: gray[800] },
  pillTextSelected: { color: gray.white },
  segmentedTrack: {
    flexDirection: 'row',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[100],
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnSelected: { backgroundColor: gray[900] },
  segmentText: { fontSize: 13, fontWeight: '600', color: gray[700] },
  segmentTextSelected: { color: gray.white, fontWeight: '700' },
  rowTwoCol: { flexDirection: 'row', gap: 10 },
  previewCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 14,
    gap: 4,
  },
  previewKicker: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.8, color: gray[500] },
  previewValue: { fontSize: 16, fontWeight: '800', color: gray[900] },
  previewSub: { fontSize: 12, color: gray[600] },
  dateRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  dateInput: { flex: 1 },
  calendarBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { height: 1, backgroundColor: gray[200] },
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
  errorText: { flex: 1, fontSize: 12.5, fontWeight: '600', color: gray[900], lineHeight: 18 },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: gray[200],
    backgroundColor: gray.white,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontSize: 14.5, fontWeight: '700', color: gray[900] },
  saveBtn: {
    flex: 1.4,
    minHeight: 50,
    borderRadius: 999,
    backgroundColor: gray[900],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveText: { fontSize: 14.5, fontWeight: '700', color: gray.white },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: gray.white,
    borderRadius: 20,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: gray[900] },
  modalBody: { fontSize: 13.5, lineHeight: 20, color: gray[600] },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalCancelBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontSize: 14, fontWeight: '700', color: gray[900] },
  modalConfirmBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: { fontSize: 14, fontWeight: '700', color: gray.white },
});
