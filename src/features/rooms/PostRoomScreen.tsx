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
  Calendar,
  Camera,
  Check,
  MapPin,
  X,
} from 'lucide-react-native';
import type { ElectricityBillResult } from '@/src/components/media/ElectricityBillPicker';
import { OwnershipVerificationSection } from '@/src/components/media/OwnershipVerificationSection';
import { PublicImage } from '@/src/components/media/PublicImage';
import {
  RoomPhotoSection,
  type RoomUploadedPhoto,
} from '@/src/components/media/RoomPhotoSection';
import { VerifiedIcon } from '@/src/components/common/Icons';
import { formatINR, formatVacancy } from '@/src/lib/currency';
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

const STEP_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: 'Owner Check',
  2: 'Photos & Basics',
  3: 'Vacancy & Rent',
  4: 'Preview',
};

export const PostRoomScreen: React.FC = () => {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const city = useCityStore(s => s.city);
  const setCityModalVisible = useCityStore(s => s.setCityModalVisible);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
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

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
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

  const scrollToTop = () => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const handleNextStep = () => {
    if (step === 1) {
      if (ownership.isOwner && !ownership.verification?.electricityBillToken) {
        setError('Upload and verify an electricity bill to continue as owner.');
        return;
      }
      setError(null);
      setStep(2);
      scrollToTop();
      return;
    }

    if (step === 2) {
      if (photos.length === 0) {
        setError('Upload at least 1 room photo to continue.');
        return;
      }
      if (!form.title.trim()) {
        setError('Enter a listing title before continuing.');
        return;
      }
      if (!form.locality.trim() || !form.exactAddress.trim()) {
        setError('Enter both locality and exact address before continuing.');
        return;
      }
      if (!form.approxLatText.trim() || !form.approxLngText.trim()) {
        setError('Select an approximate map location before continuing.');
        return;
      }
      setError(null);
      setStep(3);
      scrollToTop();
      return;
    }

    if (step === 3) {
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
      setError(null);
      setStep(4);
      scrollToTop();
    }
  };

  const handlePrevStep = () => {
    setError(null);
    if (step > 1) {
      setStep(prev => (prev - 1) as 1 | 2 | 3 | 4);
      scrollToTop();
    }
  };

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

  const canProceedStep1 = !ownership.isOwner || Boolean(ownership.verification?.electricityBillToken);
  const coverPreviewPhoto = photos.find(p => p.isCover) ?? photos[0] ?? null;
  const selectedRoomTypeLabel =
    ROOM_TYPE_OPTIONS.find(o => o.value === form.roomType)?.label ?? form.roomType;
  const selectedGenderLabel =
    PREFERRED_FOR_OPTIONS.find(o => o.value === form.preferredFor)?.label ?? form.preferredFor;
  const selectedFurnishingLabel =
    FURNISHING_OPTIONS.find(o => o.value === form.furnishing)?.label ?? form.furnishing;
  const parsedAvailable = Number.parseInt(form.availableOccupancyText, 10) || 1;
  const parsedMax = Number.parseInt(form.maxOccupancyText, 10) || parsedAvailable;
  const displayPerHead = rentPreview.valid
    ? rentPreview.perHeadRent ?? Number.parseInt(form.rentText, 10) ?? 0
    : Number.parseInt(form.rentText, 10) || 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Prototype Top Bar */}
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
          <View>
            <Text style={styles.topTitle}>List a Room</Text>
            <Text style={styles.topSubtitle}>
              Step {step} of 4 · {STEP_LABELS[step]}
            </Text>
          </View>
        </View>

        <Pressable
          style={[styles.cityBadge]}
          onPress={() => setCityModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Change city"
        >
          <View>
            <Text style={styles.cityBadgeText}>{city}</Text>
          </View>
        </Pressable>
      </View>

      {/* 4-Segment Progress Bar */}
      <View style={styles.progressRow}>
        {([1, 2, 3, 4] as const).map(s => (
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
          {!isAuthenticated ? (
            <View style={styles.authNoticeCard}>
              <Text style={styles.authNoticeTitle}>Login required to publish</Text>
              <Text style={styles.authNoticeSub}>
                Sign in with your RoomMitra account to upload verification media and publish a
                room listing.
              </Text>
              <Pressable
                style={[styles.authNoticeBtn]}
                onPress={() => router.push('/login')}
                accessibilityRole="button"
              >
                <View>
                  <Text style={styles.authNoticeBtnText}>Log in</Text>
                </View>
              </Pressable>
            </View>
          ) : null}

          {/* STEP 1 — OWNER CHECK + LIST A ROOM / POST A MESS SWITCHER */}
          <View style={[styles.stepWrap, step !== 1 && styles.hiddenStep]}>
            <View style={styles.modeSwitchTrack}>
              <View style={[styles.modeSwitchBtn, styles.modeSwitchBtnActive]}>
                <Text style={styles.modeSwitchTextActive}>List a Room</Text>
              </View>
              <Pressable
                style={[styles.modeSwitchBtn]}
                onPress={() => router.push('/post-mess' as Href)}
                accessibilityRole="button"
                accessibilityLabel="Post a Mess"
              >
                <View>
                  <Text style={styles.modeSwitchText}>Post a Mess</Text>
                </View>
              </Pressable>
            </View>

            <OwnershipVerificationSection
              onOwnershipStateChange={nextOwnership => {
                setOwnership(nextOwnership);
                if (error) setError(null);
              }}
            />
          </View>

          {/* STEP 2 — PHOTOS & BASICS + LOCATION */}
          <View style={[styles.stepWrap, step !== 2 && styles.hiddenStep]}>
            <RoomPhotoSection
              onPhotosChange={nextPhotos => {
                setPhotos(nextPhotos);
                if (error) setError(null);
              }}
            />

            <View style={styles.divider} />

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Property Category *</Text>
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
              <Text style={styles.label}>Sharing / Room Type *</Text>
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
              <Text style={styles.label}>Property Title *</Text>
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
              <Text style={styles.label}>Exact Address *</Text>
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
              <Text style={styles.label}>Nearby College (optional)</Text>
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
              <Text style={styles.label}>Approximate Map Location *</Text>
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

          {/* STEP 3 — VACANCY, RENT & PREFERENCES */}
          <View style={[styles.stepWrap, step !== 3 && styles.hiddenStep]}>
            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>People Vacancy Available *</Text>
                <View style={styles.vacancyChip}>
                  <Text style={styles.vacancyChipText}>{formatVacancy(parsedAvailable)}</Text>
                </View>
              </View>
              <View style={styles.vacancyGrid}>
                {[1, 2, 3, 4, 5, 6].map(cnt => {
                  const selected = parsedAvailable === cnt;
                  return (
                    <Pressable
                      key={cnt}
                      style={[styles.vacancyBtn, selected && styles.vacancyBtnSelected]}
                      onPress={() => {
                        updateField('availableOccupancyText', String(cnt));
                        if (parsedMax < cnt) {
                          updateField('maxOccupancyText', String(cnt));
                        }
                      }}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[styles.vacancyBtnText, selected && styles.vacancyBtnTextSelected]}
                      >
                        {cnt === 6 ? '6+' : String(cnt)}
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

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Preferred For *</Text>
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

          {/* STEP 4 — PREVIEW & PUBLISH */}
          <View style={[styles.stepWrap, step !== 4 && styles.hiddenStep]}>
            <View style={styles.previewBanner}>
              <View style={styles.previewBannerRow}>
                <Check size={15} color={gray[900]} />
                <Text style={styles.previewBannerTitle}>
                  {ownership.isOwner ? 'Verified Owner Post' : 'Direct Tenant Post'}
                </Text>
              </View>
              <Text style={styles.previewBannerSub}>
                {photos.length} room {photos.length === 1 ? 'photo' : 'photos'} ·{' '}
                {formatVacancy(parsedAvailable)} · Listing card preview below
              </Text>
            </View>

            <View style={styles.cardPreview}>
              <View style={styles.cardPreviewHero}>
                <PublicImage
                  uri={coverPreviewPhoto?.imageUrl ?? null}
                  width="100%"
                  height="100%"
                  borderRadius={0}
                  fallbackText="Room Photo"
                />
                <View style={styles.cardTagsTop}>
                  <View style={styles.cardPillWhite}>
                    <Text style={styles.cardPillWhiteText}>{selectedRoomTypeLabel}</Text>
                  </View>
                  <View style={styles.cardPillDark}>
                    <Text style={styles.cardPillDarkText}>{formatVacancy(parsedAvailable)}</Text>
                  </View>
                  <View style={styles.cardPillGray}>
                    <Text style={styles.cardPillGrayText}>{selectedGenderLabel}</Text>
                  </View>
                  <View style={styles.cardPillGray}>
                    <Text style={styles.cardPillGrayText}>{selectedFurnishingLabel}</Text>
                  </View>
                </View>

                <View style={styles.cardTagsBottom}>
                  <View style={styles.cardTagsBottomLeft}>
                    {ownership.isOwner ? (
                      <View style={styles.cardPillWhite}>
                        <VerifiedIcon size={11} color={gray[900]} />
                        <Text style={styles.cardPillWhiteText}>Verified</Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.cardPhotoPill}>
                    <Camera size={11} color={gray.white} />
                    <Text style={styles.cardPhotoPillText}>
                      {photos.length} {photos.length === 1 ? 'Photo' : 'Photos'}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.cardPreviewBody}>
                <View style={styles.cardPreviewRow}>
                  <View style={styles.cardPreviewTitleCol}>
                    <Text style={styles.cardPreviewTitle} numberOfLines={1}>
                      {form.title.trim() || `${form.locality || city} ${selectedRoomTypeLabel} Stay`}
                    </Text>
                    <View style={styles.cardPreviewLocRow}>
                      <MapPin size={12} color={gray[500]} />
                      <Text style={styles.cardPreviewLoc} numberOfLines={1}>
                        {form.locality.trim() || 'Locality'}, {city}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.cardPreviewPriceCol}>
                    <Text style={styles.cardPreviewPrice}>
                      {formatINR(displayPerHead)}
                      <Text style={styles.cardPreviewPriceUnit}>/mo</Text>
                    </Text>
                    <Text style={styles.cardPreviewBrokerage}>
                      {Number.parseInt(form.brokerageChargeText, 10) > 0
                        ? `Brokerage ${formatINR(Number.parseInt(form.brokerageChargeText, 10))}`
                        : 'Zero brokerage'}
                    </Text>
                  </View>
                </View>

                {form.amenities.length > 0 ? (
                  <View style={styles.cardAmenitiesRow}>
                    {form.amenities.slice(0, 4).map(am => (
                      <View key={am} style={styles.cardAmenityChip}>
                        <Text style={styles.cardAmenityText}>{am}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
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

        {/* Wizard Footer */}
        <View style={styles.footer}>
          {step > 1 ? (
            <Pressable
              onPress={handlePrevStep}
              disabled={publishing}
              style={[styles.backStepBtn]}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <View>
                <Text style={styles.backStepText}>Back</Text>
              </View>
            </Pressable>
          ) : null}

          {step < 4 ? (
            <Pressable
              onPress={handleNextStep}
              style={[
                styles.publishBtn,
                styles.flex,
                step === 1 && !canProceedStep1 && styles.publishBtnMuted,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Continue"
            >
              <View>
                <Text
                  style={[
                    styles.publishBtnText,
                    step === 1 && !canProceedStep1 && styles.publishBtnMutedText,
                  ]}
                >
                  Continue
                </Text>
              </View>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => void handlePublish()}
              disabled={publishing}
              style={[styles.publishBtn, styles.flex, publishing && styles.publishBtnDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Publish Room"
            >
              {publishing ? <ActivityIndicator size="small" color={gray.white} /> : null}
              <Text style={styles.publishBtnText}>
                {publishing ? 'Publishing…' : 'Publish Room'}
              </Text>
            </Pressable>
          )}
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
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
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
  progressSegActive: {
    backgroundColor: gray[900],
  },
  body: { padding: 16, gap: 18, paddingBottom: 32 },
  stepWrap: { gap: 16 },
  hiddenStep: { display: 'none' },
  modeSwitchTrack: {
    flexDirection: 'row',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[100],
    padding: 4,
    gap: 4,
  },
  modeSwitchBtn: {
    flex: 1,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeSwitchBtnActive: {
    backgroundColor: gray[900],
  },
  modeSwitchText: { fontSize: 12, fontWeight: '600', color: gray[700] },
  modeSwitchTextActive: { fontSize: 12, fontWeight: '600', color: gray.white },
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
  fieldGroup: { gap: 6 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: { fontSize: 13, fontWeight: '600', color: gray[900] },
  vacancyChip: {
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  vacancyChipText: { fontSize: 11, fontWeight: '600', color: gray.white },
  vacancyGrid: { flexDirection: 'row', gap: 8 },
  vacancyBtn: {
    flex: 1,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  vacancyBtnSelected: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  vacancyBtnText: { fontSize: 13, fontWeight: '600', color: gray[800] },
  vacancyBtnTextSelected: { color: gray.white },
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
    minHeight: 74,
    borderRadius: 18,
    textAlignVertical: 'top',
  },
  pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    paddingHorizontal: 13,
    paddingVertical: 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillSelected: { backgroundColor: gray[900], borderColor: gray[900] },
  pillText: { fontSize: 12.5, fontWeight: '500', color: gray[700] },
  pillTextSelected: { color: gray.white, fontWeight: '600' },
  cityPickerRow: {
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cityPickerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cityValue: { fontSize: 13.5, fontWeight: '700', color: gray[900] },
  changeLink: { fontSize: 12.5, fontWeight: '700', color: gray[900], textDecorationLine: 'underline' },
  rowTwoCol: { flexDirection: 'row', gap: 10 },
  helperNote: { fontSize: 11.5, lineHeight: 16, color: gray[500] },
  locationPickerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  locationPickerInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  locationCoordsText: { flex: 1, fontSize: 12.5, fontWeight: '600', color: gray[800] },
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
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnSelected: { backgroundColor: gray[900] },
  segmentText: { fontSize: 12.5, fontWeight: '600', color: gray[700] },
  segmentTextSelected: { color: gray.white, fontWeight: '700' },
  previewCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 14,
    gap: 4,
  },
  previewLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.8, color: gray[500] },
  previewValue: { fontSize: 17, fontWeight: '800', color: gray[900] },
  previewSub: { fontSize: 11.5, lineHeight: 16, color: gray[600] },
  dateRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  dateInput: { flex: 1 },
  calendarBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { height: 1, backgroundColor: gray[200] },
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
  cardPillWhite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: gray[200],
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  cardPillWhiteText: { fontSize: 10.5, fontWeight: '600', color: gray[900] },
  cardPillDark: {
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  cardPillDarkText: { fontSize: 10.5, fontWeight: '600', color: gray.white },
  cardPillGray: {
    borderRadius: 999,
    backgroundColor: 'rgba(244,244,245,0.95)',
    borderWidth: 1,
    borderColor: gray[300],
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  cardPillGrayText: { fontSize: 10, fontWeight: '600', color: gray[800] },
  cardTagsBottom: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTagsBottomLeft: { flexDirection: 'row', gap: 6 },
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
  cardPreviewBody: { padding: 14, gap: 10 },
  cardPreviewRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardPreviewTitleCol: { flex: 1, gap: 3 },
  cardPreviewTitle: { fontSize: 14.5, fontWeight: '600', color: gray[900] },
  cardPreviewLocRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardPreviewLoc: { flex: 1, fontSize: 12, color: gray[500] },
  cardPreviewPriceCol: { alignItems: 'flex-end' },
  cardPreviewPrice: { fontSize: 15, fontWeight: '700', color: gray[900] },
  cardPreviewPriceUnit: { fontSize: 11, fontWeight: '400', color: gray[500] },
  cardPreviewBrokerage: { fontSize: 10, color: gray[500], marginTop: 1 },
  cardAmenitiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: gray[100],
  },
  cardAmenityChip: {
    borderRadius: 999,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  cardAmenityText: { fontSize: 10.5, fontWeight: '500', color: gray[700] },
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
  errorText: { flex: 1, fontSize: 12.5, fontWeight: '600', color: gray[900], lineHeight: 18 },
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
    borderRadius: 999,
    backgroundColor: gray[900],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  publishBtnMuted: { backgroundColor: gray[300] },
  publishBtnDisabled: { opacity: 0.6 },
  publishBtnText: { fontSize: 14, fontWeight: '600', color: gray.white },
  publishBtnMutedText: { color: gray[600] },
});
