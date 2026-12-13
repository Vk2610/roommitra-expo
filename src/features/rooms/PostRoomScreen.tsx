import React, { useMemo, useRef, useState } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type Href, router } from 'expo-router';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  MapPin,
} from 'lucide-react-native';
import type { ElectricityBillResult } from '@/src/components/media/ElectricityBillPicker';
import { OwnershipVerificationSection } from '@/src/components/media/OwnershipVerificationSection';
import {
  RoomPhotoSection,
  type RoomUploadedPhoto,
} from '@/src/components/media/RoomPhotoSection';
import { formatINR } from '@/src/lib/currency';
import { clearGraphqlCache, isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { useCityStore } from '@/src/store/cityStore';
import { useFilterStore } from '@/src/store/filterStore';
import { gray } from '@/src/theme/colors';
import { MapLocationPicker } from './components/MapLocationPicker';
import { MoveInDateModal } from './components/MoveInDateModal';
import {
  buildCreateRoomPayloadWithoutKey,
  calculateRentPreview,
  CATEGORY_OPTIONS,
  createInitialPostRoomForm,
  FURNISHING_OPTIONS,
  generateUuidV4,
  POST_ROOM_AMENITIES,
  type PostRoomFormState,
  PREFERRED_FOR_OPTIONS,
  PRICING_MODE_OPTIONS,
  ROOM_TYPE_OPTIONS,
} from './postRoomValidation';
import { roomApi, toRoom } from './roomApi';
import { invalidateRoomResources } from './useRoomResource';

export const PostRoomScreen: React.FC = () => {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const city = useCityStore(s => s.city);
  const setCityModalVisible = useCityStore(s => s.setCityModalVisible);

  const [form, setForm] = useState<PostRoomFormState>(createInitialPostRoomForm);
  const [photos, setPhotos] = useState<RoomUploadedPhoto[]>([]);
  const [ownership, setOwnership] = useState<{
    isOwner: boolean;
    verification: ElectricityBillResult | null;
  }>({ isOwner: false, verification: null });

  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [locationPickerVisible, setLocationPickerVisible] = useState(false);
  const [manualCoordFallback, setManualCoordFallback] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSubmittingRef = useRef(false);
  const submissionKeyRef = useRef<{ signature: string; key: string } | null>(null);
  const hasPublishedRef = useRef(false);

  const updateField = <K extends keyof PostRoomFormState>(
    key: K,
    value: PostRoomFormState[K]
  ) => {
    setForm(prev => ({ ...prev, [key]: value }));
    if (error) setError(null);
  };

  const toggleAmenity = (value: string) => {
    setForm(prev => ({
      ...prev,
      amenities: prev.amenities.includes(value)
        ? prev.amenities.filter(a => a !== value)
        : [...prev.amenities, value],
    }));
    if (error) setError(null);
  };

  const rentPreview = useMemo(
    () => calculateRentPreview(form.pricingMode, form.rentText, form.maxOccupancyText),
    [form.pricingMode, form.rentText, form.maxOccupancyText]
  );

  const handlePublish = async () => {
    if (publishing || isSubmittingRef.current || hasPublishedRef.current) return;

    if (!isAuthenticated) {
      setError('Please log in before publishing a room listing.');
      return;
    }

    const validationResult = buildCreateRoomPayloadWithoutKey({
      form,
      city,
      ownership,
      photos,
    });

    if ('error' in validationResult) {
      setError(validationResult.error);
      return;
    }

    const signature = JSON.stringify(validationResult.payload);
    const idempotencyKey =
      submissionKeyRef.current?.signature === signature
        ? submissionKeyRef.current.key
        : generateUuidV4();
    submissionKeyRef.current = { signature, key: idempotencyKey };

    isSubmittingRef.current = true;
    setPublishing(true);
    setError(null);

    try {
      const { createRoomListing: created } = await roomApi.createRoomListing({
        ...validationResult.payload,
        idempotencyKey,
      });

      hasPublishedRef.current = true;
      submissionKeyRef.current = null;

      const mappedRoom = toRoom(created);
      useFilterStore.setState(state => ({
        listings: [mappedRoom, ...state.listings.filter(item => item.id !== mappedRoom.id)],
      }));
      useFilterStore.getState().bumpListingsRevision();
      clearGraphqlCache();
      invalidateRoomResources();

      router.replace({
        pathname: '/room-published',
        params: {
          id: created.id,
          title: created.title,
          locality: created.locality,
          city: created.city,
          perHeadRent: String(created.perHeadRent),
          totalMonthlyRent: String(created.totalMonthlyRent),
          availableOccupancy: String(created.availableOccupancy),
          pricingMode: created.pricingMode,
        },
      } as unknown as Href);
    } catch (err) {
      if (isGraphQLApiError(err)) {
        if (err.errorCode === 'UNAUTHENTICATED') {
          setError('Your session expired. Please log in again to publish.');
        } else if (err.errorCode === 'INTERNAL_ERROR') {
          setError('Could not publish listing right now. Tap Publish to retry.');
        } else {
          setError(err.message || 'Please check your listing details and try again.');
        }
      } else {
        setError('Unable to publish listing right now. Please try again.');
      }
    } finally {
      isSubmittingRef.current = false;
      setPublishing(false);
    }
  };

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
        <Text style={styles.topTitle}>List a Room</Text>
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
                Sign in with your RoomMitra account to upload verification media and publish a
                room listing.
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

          {/* 1. Property Details */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Property Details</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Listing title *</Text>
              <TextInput
                value={form.title}
                onChangeText={val => updateField('title', val)}
                placeholder="e.g. Spacious 1 RK near YCIS College"
                placeholderTextColor={gray[400]}
                style={styles.input}
                maxLength={120}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Property category *</Text>
              <View style={styles.pillsWrap}>
                {CATEGORY_OPTIONS.map(opt => {
                  const selected = form.category === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      style={[styles.pill, selected && styles.pillSelected]}
                      onPress={() => updateField('category', opt.value)}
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

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Room type *</Text>
              <View style={styles.pillsWrap}>
                {ROOM_TYPE_OPTIONS.map(opt => {
                  const selected = form.roomType === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      style={[styles.pill, selected && styles.pillSelected]}
                      onPress={() => updateField('roomType', opt.value)}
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

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Preferred tenants *</Text>
              <View style={styles.pillsWrap}>
                {PREFERRED_FOR_OPTIONS.map(opt => {
                  const selected = form.preferredFor === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      style={[styles.pill, selected && styles.pillSelected]}
                      onPress={() => updateField('preferredFor', opt.value)}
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

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Furnishing type *</Text>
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

          {/* 2. Location */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Location</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>City *</Text>
              <Pressable
                style={styles.cityPickerRow}
                onPress={() => setCityModalVisible(true)}
                accessibilityRole="button"
                accessibilityLabel="Select city"
              >
                <View style={styles.cityPickerLeft}>
                  <MapPin size={16} color={gray[900]} />
                  <Text style={styles.cityValue}>{city}</Text>
                </View>
                <Text style={styles.changeLink}>Change</Text>
              </Pressable>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Locality *</Text>
              <TextInput
                value={form.locality}
                onChangeText={val => updateField('locality', val)}
                placeholder="e.g. Sadar Bazar"
                placeholderTextColor={gray[400]}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Exact address *</Text>
              <TextInput
                value={form.exactAddress}
                onChangeText={val => updateField('exactAddress', val)}
                placeholder="Building / house number, street, landmark"
                placeholderTextColor={gray[400]}
                style={[styles.input, styles.multilineInput]}
                multiline
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nearby college (optional)</Text>
              <TextInput
                value={form.nearCollege}
                onChangeText={val => updateField('nearCollege', val)}
                placeholder="e.g. YCIS College"
                placeholderTextColor={gray[400]}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Landmarks (optional, comma separated)</Text>
              <TextInput
                value={form.landmarksText}
                onChangeText={val => updateField('landmarksText', val)}
                placeholder="e.g. 400m from ST Stand, Near Main Market"
                placeholderTextColor={gray[400]}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Approximate map location *</Text>
              <View style={styles.locationPickerCard}>
                <View style={styles.locationPickerInfo}>
                  <MapPin size={16} color={gray[900]} />
                  <Text style={styles.locationCoordsText}>
                    {form.approxLatText.trim() && form.approxLngText.trim()
                      ? `Lat ${form.approxLatText.trim()} · Lng ${form.approxLngText.trim()}`
                      : 'No approximate location selected'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setLocationPickerVisible(true)}
                  style={styles.selectLocationBtn}
                  accessibilityRole="button"
                >
                  <Text style={styles.selectLocationBtnText}>
                    {form.approxLatText.trim() && form.approxLngText.trim()
                      ? 'Change Location'
                      : 'Select Location'}
                  </Text>
                </Pressable>
              </View>
              <Text style={styles.helperNote}>
                Only an approximate area is shown on discovery maps. Exact address stays private.
              </Text>
              <Pressable
                onPress={() => setManualCoordFallback(prev => !prev)}
                style={styles.manualToggle}
                accessibilityRole="button"
              >
                <Text style={styles.manualToggleText}>
                  {manualCoordFallback
                    ? 'Hide manual coordinate fallback'
                    : 'Enter coordinates manually (fallback)'}
                </Text>
              </Pressable>
            </View>

            {manualCoordFallback ? (
              <View style={styles.rowTwoCol}>
                <View style={[styles.fieldGroup, styles.flex]}>
                  <Text style={styles.label}>Approx. latitude (6–38) *</Text>
                  <TextInput
                    value={form.approxLatText}
                    onChangeText={val => updateField('approxLatText', val)}
                    placeholder="e.g. 17.6805"
                    placeholderTextColor={gray[400]}
                    keyboardType="decimal-pad"
                    style={styles.input}
                  />
                </View>
                <View style={[styles.fieldGroup, styles.flex]}>
                  <Text style={styles.label}>Approx. longitude (68–98) *</Text>
                  <TextInput
                    value={form.approxLngText}
                    onChangeText={val => updateField('approxLngText', val)}
                    placeholder="e.g. 74.0183"
                    placeholderTextColor={gray[400]}
                    keyboardType="decimal-pad"
                    style={styles.input}
                  />
                </View>
              </View>
            ) : null}
          </View>

          <View style={styles.divider} />

          {/* 3. Pricing and Occupancy */}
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
                placeholder={form.pricingMode === 'PER_HEAD' ? 'e.g. 4500' : 'e.g. 9000'}
                placeholderTextColor={gray[400]}
                keyboardType="number-pad"
                style={styles.input}
              />
            </View>

            <View style={styles.previewCard}>
              <Text style={styles.previewLabel}>
                {form.pricingMode === 'PER_HEAD'
                  ? 'ESTIMATED TOTAL UNIT RENT'
                  : 'ESTIMATED PER-HEAD RENT'}
              </Text>
              <Text style={styles.previewValue}>
                {rentPreview.valid
                  ? form.pricingMode === 'PER_HEAD'
                    ? `${formatINR(rentPreview.totalMonthlyRent ?? 0)} / month`
                    : `${formatINR(rentPreview.perHeadRent ?? 0)} / person / month`
                  : 'Enter rent & max occupancy to preview'}
              </Text>
              <Text style={styles.previewSub}>
                {form.pricingMode === 'PER_HEAD'
                  ? 'Calculated as monthly rent × max occupancy. Final amounts are confirmed by server.'
                  : 'Calculated as rounded total rent ÷ max occupancy. Final amounts are confirmed by server.'}
              </Text>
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

            <View style={styles.rowTwoCol}>
              <View style={[styles.fieldGroup, styles.flex]}>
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
              <View style={[styles.fieldGroup, styles.flex]}>
                <Text style={styles.label}>Other charges (₹)</Text>
                <TextInput
                  value={form.otherChargesText}
                  onChangeText={val => updateField('otherChargesText', val)}
                  placeholder="0"
                  placeholderTextColor={gray[400]}
                  keyboardType="number-pad"
                  style={styles.input}
                />
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          {/* 4. Amenities and Availability */}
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
              <Text style={styles.label}>House rules (optional, comma separated)</Text>
              <TextInput
                value={form.houseRulesText}
                onChangeText={val => updateField('houseRulesText', val)}
                placeholder="e.g. No smoking inside rooms, Visitors till 8 PM"
                placeholderTextColor={gray[400]}
                style={[styles.input, styles.multilineInput]}
                multiline
              />
            </View>

            <View style={styles.rowTwoCol}>
              <View style={[styles.fieldGroup, styles.flex]}>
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

              <View style={[styles.fieldGroup, styles.flex]}>
                <Text style={styles.label}>Min. duration (months)</Text>
                <TextInput
                  value={form.minRentalMonthsText}
                  onChangeText={val => updateField('minRentalMonthsText', val)}
                  placeholder="Optional"
                  placeholderTextColor={gray[400]}
                  keyboardType="number-pad"
                  style={styles.input}
                />
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          {/* 5. Phase 2 Property Photos */}
          <RoomPhotoSection
            onPhotosChange={nextPhotos => {
              setPhotos(nextPhotos);
              if (error) setError(null);
            }}
          />

          <View style={styles.divider} />

          {/* 6. Phase 2 Ownership Verification */}
          <OwnershipVerificationSection
            onOwnershipStateChange={nextOwnership => {
              setOwnership(nextOwnership);
              if (error) setError(null);
            }}
          />

          {error ? (
            <View style={styles.errorBanner}>
              <AlertCircle size={16} color={gray[900]} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={() => void handlePublish()}
            disabled={publishing}
            style={[styles.publishBtn, publishing && styles.publishBtnDisabled]}
            accessibilityRole="button"
            accessibilityLabel="Publish room listing"
          >
            {publishing ? <ActivityIndicator size="small" color={gray.white} /> : null}
            <Text style={styles.publishBtnText}>
              {publishing ? 'Publishing listing…' : 'Publish Room Listing'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <MoveInDateModal
        visible={dateModalVisible}
        selectedDate={/^\d{4}-\d{2}-\d{2}$/.test(form.availableFrom) ? form.availableFrom : null}
        onSelectDate={isoDate => updateField('availableFrom', isoDate)}
        onClose={() => setDateModalVisible(false)}
      />

      <MapLocationPicker
        visible={locationPickerVisible}
        city={city}
        initialLatitude={form.approxLatText.trim() ? Number(form.approxLatText) : null}
        initialLongitude={form.approxLngText.trim() ? Number(form.approxLngText) : null}
        onConfirm={(latitude, longitude) => {
          setForm(prev => ({
            ...prev,
            approxLatText: String(latitude),
            approxLngText: String(longitude),
          }));
          if (error) setError(null);
          setLocationPickerVisible(false);
        }}
        onCancel={() => setLocationPickerVisible(false)}
      />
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
  body: { padding: 18, gap: 20, paddingBottom: 32 },
  authNoticeCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[900],
    backgroundColor: gray[50],
    padding: 14,
    gap: 8,
  },
  authNoticeTitle: { fontSize: 14, fontWeight: '700', color: gray[900] },
  authNoticeSub: { fontSize: 12.5, lineHeight: 18, color: gray[600] },
  authNoticeBtn: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  authNoticeBtnText: { fontSize: 12.5, fontWeight: '700', color: gray.white },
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
  multilineInput: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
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
  cityPickerRow: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cityPickerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cityValue: { fontSize: 14, fontWeight: '700', color: gray[900] },
  changeLink: { fontSize: 12.5, fontWeight: '700', color: gray[900], textDecorationLine: 'underline' },
  rowTwoCol: { flexDirection: 'row', gap: 10 },
  helperNote: { fontSize: 11.5, lineHeight: 16, color: gray[500] },
  locationPickerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  locationPickerInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  locationCoordsText: { flex: 1, fontSize: 13, fontWeight: '600', color: gray[800] },
  selectLocationBtn: {
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  selectLocationBtnText: { fontSize: 12, fontWeight: '700', color: gray.white },
  manualToggle: { alignSelf: 'flex-start' },
  manualToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[700],
    textDecorationLine: 'underline',
  },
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
  previewCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 14,
    gap: 4,
  },
  previewLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.8, color: gray[500] },
  previewValue: { fontSize: 18, fontWeight: '800', color: gray[900] },
  previewSub: { fontSize: 11.5, lineHeight: 16, color: gray[600] },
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
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: gray[200],
    backgroundColor: gray.white,
  },
  publishBtn: {
    height: 52,
    borderRadius: 999,
    backgroundColor: gray[900],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  publishBtnDisabled: { opacity: 0.6 },
  publishBtnText: { fontSize: 15, fontWeight: '700', color: gray.white },
});
