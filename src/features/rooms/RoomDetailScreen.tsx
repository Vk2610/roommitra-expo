import { useDirectEnquiry } from '../inbox/useDirectEnquiry';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { PublicImage } from '@/src/components/media/PublicImage';
import { useAuthStore } from '@/src/store/authStore';
import {
  ArrowLeftIcon,
  CameraIcon,
  CheckIcon,
  HeartIcon,
  PinIcon,
  StarIcon,
  VerifiedIcon,
} from '../../components/common/Icons';
import { formatINR, formatVacancy } from '../../lib/currency';
import { useCityStore } from '../../store/cityStore';
import { useFilterStore } from '../../store/filterStore';
import { brand } from '../../theme/brandVariables';
import { gray } from '../../theme/colors';
import { MovingInCostCard } from './MovingInCostCard';
import { type Cost, roomApi, roomOwnerId, toRoom } from './roomApi';
import { useRoomResource } from './useRoomResource';
import { VerificationBadgeNote } from './VerificationBadgeNote';
import { ReviewsSection } from '../reviews/ReviewsSection';
import { useReviews, useReviewSubmission } from '../reviews/reviewResource';
import { ReportContentModal } from '../reports/ReportContentModal';
import { useReportResource, useReportSubmission } from '../reports/reportResource';
import { type ReportReason, type ReportTargetType } from '../reports/types';
import { ScheduleVisitSheet } from './components/ScheduleVisitSheet';
import { VisitBookingConfirmation } from './components/VisitBookingConfirmation';
import { useVisitBooking } from './useVisitBooking';
import { visitDates, visitDateLabel, VISIT_SLOTS } from './visitValidation';

const CATEGORY_LABELS: Record<string, string> = {
  ROOMS: 'Rooms',
  FLAT: 'Flat',
  PG: 'PG',
  HOSTEL: 'Hostel',
};

const PREFERRED_LABELS: Record<string, string> = {
  ANY: 'Any',
  BOYS: 'Boys',
  GIRLS: 'Girls',
  CO_LIVING: 'Co-living',
  FAMILY: 'Family',
};

const STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Available',
  BOOKED_UNAVAILABLE: 'Booked',
  SUSPENDED: 'Suspended',
};

interface Props {
  onRefreshMovingInCost?: (listingId: string) => Promise<Cost | void>;
}

export const RoomDetailScreen: React.FC<Props> = ({ onRefreshMovingInCost }) => {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isGuest = useAuthStore((s) => s.isGuest);
  const city = useCityStore((s) => s.city);
  const { savedIds, toggleSaved, openHoverPeek, openRatingModal } = useFilterStore();
  const reviewsState = useReviews('ROOM', id ?? null, isAuthenticated && !isGuest);
  const [slideIdx, setSlideIdx] = useState(0);
  const [refreshedEstimate, setRefreshedEstimate] = useState<{
    listingId: string;
    cost: Cost;
  } | null>(null);

  const activeIdRef = useRef(id ?? '');
  activeIdRef.current = id ?? '';
  const estimateSeqRef = useRef(0);

  useEffect(() => {
    estimateSeqRef.current += 1;
    setSlideIdx(0);
    setRefreshedEstimate((prev) => (prev?.listingId === (id ?? '') ? prev : null));
  }, [id]);

  const resource = useRoomResource(id ?? '', () => roomApi.detail(id ?? ''));
  const payload = resource.data?.roomDetail;

  useEffect(() => {
    const rows = resource.data ? [resource.data.roomDetail.listing] : [];
    if (!rows.length) return;
    useFilterStore.setState((state) => ({
      savedIds: [
        ...new Set([
          ...state.savedIds.filter((savedId) => !rows.some((r) => r.id === savedId)),
          ...rows.filter((r) => r.isSaved).map((r) => r.id),
        ]),
      ],
      listings: [
        ...state.listings.filter((x) => !rows.some((r) => r.id === x.id)),
        ...rows.map(toRoom),
      ],
    }));
  }, [resource.data]);

  const listing = payload?.listing;
  const item = listing ? toRoom(listing) : undefined;
  const booking = useVisitBooking(listing, id ?? '');
  const enquiry = useDirectEnquiry(listing, id ?? '');
  const currentUser = useAuthStore((s) => s.user);
  const roomOwnerUserId = roomOwnerId(listing);
  const isRoomOwner =
    roomOwnerUserId && currentUser?.id ? roomOwnerUserId === currentUser.id : null;
  const reviewSubmission = useReviewSubmission('ROOM', id ?? null, { isOwner: isRoomOwner });
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    targetLabel?: string | null;
  } | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason | null>(null);
  const [reportDetails, setReportDetails] = useState('');
  const [reportToast, setReportToast] = useState<string | null>(null);
  const reportSubmission = useReportSubmission(
    reportTarget?.targetType ?? null,
    reportTarget?.targetId ?? null
  );
  const reportOwner = useReportResource((s) => s.owner);
  const reportOpenSeqRef = useRef(0);
  const activeReportContextRef = useRef<{
    listingId: string | null;
    userId: string | null;
    reportOwner: typeof reportOwner;
    targetType: ReportTargetType | null;
    targetId: string | null;
    openSeq: number;
  }>({
    listingId: id ?? null,
    userId: currentUser?.id ?? null,
    reportOwner,
    targetType: null,
    targetId: null,
    openSeq: 0,
  });
  activeReportContextRef.current = {
    listingId: id ?? null,
    userId: currentUser?.id ?? null,
    reportOwner,
    targetType: reportTarget?.targetType ?? null,
    targetId: reportTarget?.targetId ?? null,
    openSeq: reportOpenSeqRef.current,
  };

  const openReportModal = (
    targetType: ReportTargetType,
    targetId: string,
    targetLabel?: string | null
  ) => {
    reportOpenSeqRef.current += 1;
    reportSubmission.clearError();
    setReportTarget({ targetType, targetId, targetLabel });
    setReportReason(null);
    setReportDetails('');
  };

  const dismissReport = () => {
    reportOpenSeqRef.current += 1;
    reportSubmission.clearError();
    setReportTarget(null);
    setReportReason(null);
    setReportDetails('');
  };

  useEffect(() => {
    dismissReport();
    setReportToast(null);
  }, [id, currentUser?.id, reportOwner]);

  useEffect(() => {
    if (!reportToast) return;
    const timer = setTimeout(() => setReportToast(null), 4000);
    return () => clearTimeout(timer);
  }, [reportToast]);

  if (!item || !listing) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.notFound}>
          <Text style={styles.notFoundTitle}>
            {resource.loading ? 'Loading room…' : (resource.error ?? 'Room unavailable')}
          </Text>
          <Text style={styles.notFoundMessage}>
            {resource.loading
              ? 'Fetching latest room details.'
              : 'This listing may no longer be available.'}
          </Text>
          <Pressable style={styles.notFoundButton} onPress={() => router.replace('/')}>
            <Text style={styles.notFoundButtonText}>Go to Home</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const photos = item.photos;
  const hasPhotos = photos.length > 0;
  const safeSlideIdx = hasPhotos ? slideIdx % photos.length : 0;
  const activePhoto = hasPhotos ? photos[safeSlideIdx] : undefined;
  const isLiked = savedIds.includes(item.id);

  const rawApiPhotos = listing.photos;
  const activeRawPhoto = hasPhotos ? rawApiPhotos.find((p) => p.id === activePhoto?.id) : undefined;
  const uploadedByLabel = activeRawPhoto?.uploadedBy
    ? activeRawPhoto.uploadedBy === 'OWNER'
      ? 'Owner'
      : 'Tenant'
    : null;

  const statusLabel = STATUS_LABELS[listing.status] ?? 'Booked';
  const pricingModeLabel = listing.pricingMode === 'TOTAL_UNIT' ? 'Total Unit' : 'Per Head';
  const categoryLabel = CATEGORY_LABELS[listing.category] ?? item.category;
  const preferredLabel = PREFERRED_LABELS[listing.preferredFor] ?? item.gender;
  const displayCity = listing.city || city;

  const ownerName = listing.owner?.name?.trim() || 'Property Lister';
  const ownerInitial = ownerName[0]?.toUpperCase() || 'R';
  const listedRoleLabel =
    listing.postedByRole === 'OWNER'
      ? 'Owner'
      : listing.postedByRole === 'TENANT'
        ? 'Tenant'
        : null;

  const updatedDateLabel = (() => {
    if (!listing.updatedAt) return null;
    const ms = Date.parse(listing.updatedAt);
    if (!Number.isFinite(ms)) return null;
    return new Date(ms).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  })();

  const handleRefreshEstimate = async (): Promise<Cost | void> => {
    const targetId = item.id;
    const seq = ++estimateSeqRef.current;

    const nextCost = onRefreshMovingInCost
      ? await onRefreshMovingInCost(targetId)
      : (await roomApi.movingInCostEstimate(targetId)).movingInCostEstimate;

    if (estimateSeqRef.current !== seq || activeIdRef.current !== targetId) {
      return undefined;
    }

    if (nextCost) {
      setRefreshedEstimate({ listingId: targetId, cost: nextCost });
    }
    return nextCost;
  };

  const activeCost =
    refreshedEstimate && refreshedEstimate.listingId === item.id
      ? refreshedEstimate.cost
      : payload?.movingInCost;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {reportToast ? (
        <View style={styles.reportToastBanner} accessibilityLiveRegion="polite">
          <Text style={styles.reportToastText}>{reportToast}</Text>
        </View>
      ) : null}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
        {/* Hero Gallery */}
        <View style={styles.hero}>
          <PublicImage uri={activePhoto?.url} width="100%" height="100%" />

          <View style={styles.heroTop}>
            <Pressable style={styles.circleBtn} onPress={() => router.back()}>
              <ArrowLeftIcon size={17} color={gray[900]} />
            </Pressable>
            <View style={styles.heroRight}>
              {hasPhotos ? (
                <Pressable style={styles.hoverBtn} onPress={() => openHoverPeek(item.id)}>
                  <CameraIcon size={12} color={gray.white} />
                  <Text style={styles.hoverBtnText}>Hover Card</Text>
                </Pressable>
              ) : null}
              <Pressable style={styles.circleBtn} onPress={() => toggleSaved(item.id)}>
                <HeartIcon size={16} color={isLiked ? gray[900] : gray[600]} filled={isLiked} />
              </Pressable>
            </View>
          </View>

          {hasPhotos ? (
            <Pressable
              style={styles.slidePill}
              onPress={() => setSlideIdx((p) => (p + 1) % photos.length)}>
              <Text style={styles.slidePillText}>
                {safeSlideIdx + 1}/{photos.length}
                {activePhoto?.label ? ` · ${activePhoto.label}` : ''}
                {uploadedByLabel ? ` (${uploadedByLabel})` : ''}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Thumbnail Strip */}
        {hasPhotos ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbRow}>
            {photos.map((ph, i) => (
              <Pressable
                key={ph.id}
                style={[styles.thumb, i === safeSlideIdx && styles.thumbActive]}
                onPress={() => setSlideIdx(i)}>
                <PublicImage uri={ph.url} width="100%" height="100%" />
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <View style={styles.body}>
          {/* Badges */}
          <View style={styles.badgeRow}>
            <Text style={styles.darkBadge}>{statusLabel}</Text>
            {item.verified ? (
              <View style={styles.lightBadge}>
                <VerifiedIcon size={12} color={gray[900]} />
                <Text style={styles.lightBadgeText}>Verified</Text>
              </View>
            ) : null}
            <Pressable
              style={styles.rateBadge}
              onPress={() => openRatingModal(item.id, roomOwnerUserId)}
            >
              <StarIcon size={11} color={gray[900]} />
              <Text style={styles.lightBadgeText}>
                {item.rating} ({item.reviews}) · Rate
              </Text>
            </Pressable>
            <Text style={styles.lightBadgeTextPill}>{formatVacancy(item.vacancy)}</Text>
          </View>

          <Text style={styles.title}>{item.title}</Text>
          <View style={styles.locRow}>
            <PinIcon size={13} color={gray[500]} />
            <Text style={styles.locText}>
              {item.locality}, {displayCity}
              {listing.distanceKm != null ? ` · ${listing.distanceKm} km from center` : ''} (approx.
              location)
            </Text>
          </View>
          {listing.approxLat != null && listing.approxLng != null ? (
            <Text style={styles.approxCoordsText}>
              Approx. area coordinates: {listing.approxLat.toFixed(4)},{' '}
              {listing.approxLng.toFixed(4)}
            </Text>
          ) : null}

          {/* Pricing & Occupancy Breakdown */}
          <View style={styles.pricingCard}>
            <View style={styles.priceBoxHeader}>
              <View>
                <Text style={styles.priceLabel}>Per-Head Monthly Rent</Text>
                <Text style={styles.priceBig}>
                  {formatINR(listing.perHeadRent)}
                  <Text style={styles.perMo}>/mo</Text>
                </Text>
              </View>
              <View style={styles.pricingModePill}>
                <Text style={styles.pricingModeText}>{pricingModeLabel}</Text>
              </View>
            </View>

            <View style={styles.cardDivider} />

            <View style={styles.pricingRows}>
              <View style={styles.pricingRow}>
                <Text style={styles.pricingRowLabel}>Total Property Rent</Text>
                <Text style={styles.pricingRowVal}>{formatINR(listing.totalMonthlyRent)}/mo</Text>
              </View>
              <View style={styles.pricingRow}>
                <Text style={styles.pricingRowLabel}>Occupancy</Text>
                <Text style={styles.pricingRowVal}>
                  {listing.availableOccupancy} available / {listing.maxOccupancy} max
                </Text>
              </View>
              <View style={styles.pricingRow}>
                <Text style={styles.pricingRowLabel}>Security Deposit</Text>
                <Text style={styles.pricingRowVal}>{formatINR(listing.securityDeposit)}</Text>
              </View>
              <View style={styles.pricingRow}>
                <Text style={styles.pricingRowLabel}>Brokerage</Text>
                <Text style={styles.pricingRowVal}>
                  {listing.brokerageCharge === 0
                    ? '₹0 (Direct)'
                    : formatINR(listing.brokerageCharge)}
                </Text>
              </View>
              <View style={styles.pricingRow}>
                <Text style={styles.pricingRowLabel}>Maintenance</Text>
                <Text style={styles.pricingRowVal}>{formatINR(listing.maintenanceCharge)}</Text>
              </View>
              {listing.otherCharges > 0 ? (
                <View style={styles.pricingRow}>
                  <Text style={styles.pricingRowLabel}>Other Charges</Text>
                  <Text style={styles.pricingRowVal}>{formatINR(listing.otherCharges)}</Text>
                </View>
              ) : null}
            </View>

            {listing.pricingMode === 'TOTAL_UNIT' ? (
              <Text style={styles.pricingExplanation}>
                Per-head rent is calculated using maximum occupancy ({listing.maxOccupancy}), not
                available occupancy.
              </Text>
            ) : null}
          </View>

          {/* Moving-In Cost Estimate (SRS 7.4) */}
          <MovingInCostCard
            item={item}
            cost={activeCost}
            pricingMode={listing.pricingMode}
            perHeadRent={listing.perHeadRent}
            maxOccupancy={listing.maxOccupancy}
            onRefreshEstimate={handleRefreshEstimate}
          />

          {/* Exact Address (Authenticated only) */}
          <View style={styles.addressCard}>
            <Text style={styles.specLabel}>EXACT ADDRESS</Text>
            {isAuthenticated && listing.exactAddress ? (
              <Text style={styles.addressValue}>{listing.exactAddress}</Text>
            ) : (
              <Pressable
                disabled={isAuthenticated}
                onPress={() => {
                  if (!isAuthenticated) router.push('/login');
                }}>
                <Text style={styles.gatedLinkText}>
                  {isAuthenticated
                    ? 'Exact address not provided.'
                    : 'Log in to view the exact address.'}
                </Text>
              </Pressable>
            )}
          </View>

          {/* Specs Grid */}
          <View style={styles.specGrid}>
            <View style={styles.specBox}>
              <Text style={styles.specLabel}>CATEGORY & TYPE</Text>
              <Text style={styles.specVal}>
                {categoryLabel} · {item.roomType}
              </Text>
            </View>
            <View style={[styles.specBox, styles.specHighlight]}>
              <Text style={styles.specLabel}>VACANCY AVAILABLE</Text>
              <Text style={styles.specVal}>
                {listing.availableOccupancy} / {listing.maxOccupancy} vacant
              </Text>
            </View>
            <View style={styles.specBox}>
              <Text style={styles.specLabel}>PREFERRED TENANTS</Text>
              <Text style={styles.specVal}>{preferredLabel}</Text>
            </View>
            <View style={styles.specBox}>
              <Text style={styles.specLabel}>FURNISHING</Text>
              <Text style={styles.specVal}>{item.furnishing}</Text>
            </View>
            {listedRoleLabel ? (
              <View style={styles.specBox}>
                <Text style={styles.specLabel}>LISTED BY</Text>
                <Text style={styles.specVal}>{listedRoleLabel}</Text>
              </View>
            ) : null}
            {listing.minRentalMonths != null && listing.minRentalMonths > 0 ? (
              <View style={styles.specBox}>
                <Text style={styles.specLabel}>MIN. RENTAL DURATION</Text>
                <Text style={styles.specVal}>
                  {listing.minRentalMonths} {listing.minRentalMonths === 1 ? 'month' : 'months'}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.availRow}>
            <Text style={styles.specLabel}>AVAILABLE FROM</Text>
            <Text style={styles.specVal}>{item.availableFrom}</Text>
          </View>

          {updatedDateLabel ? (
            <View style={styles.availRow}>
              <Text style={styles.specLabel}>LAST UPDATED</Text>
              <Text style={styles.specVal}>{updatedDateLabel}</Text>
            </View>
          ) : null}

          {/* Verification Honesty Note (SRS 4.6) */}
          <VerificationBadgeNote verified={item.verified} note={item.verificationNote} />

          {/* Amenities */}
          {item.amenities.length > 0 ? (
            <View>
              <Text style={styles.sectionTitle}>Amenities</Text>
              <View style={styles.chipWrap}>
                {item.amenities.map((am) => (
                  <View key={am} style={styles.amenityChip}>
                    <CheckIcon size={12} color={gray[900]} />
                    <Text style={styles.amenityText}>{am}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* Nearby College & Landmarks */}
          {listing.nearCollege || item.landmarks.length > 0 ? (
            <View>
              <Text style={styles.sectionTitle}>Nearby College & Landmarks</Text>
              <View style={styles.listGap}>
                {listing.nearCollege ? (
                  <View style={styles.locRow}>
                    <PinIcon size={13} color={gray[900]} />
                    <Text style={styles.collegeText}>Near {listing.nearCollege}</Text>
                  </View>
                ) : null}
                {item.landmarks.map((lm) => (
                  <View key={lm} style={styles.locRow}>
                    <PinIcon size={13} color={gray[700]} />
                    <Text style={styles.listItemText}>{lm}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* House Rules */}
          {item.houseRules.length > 0 ? (
            <View>
              <Text style={styles.sectionTitle}>House Rules</Text>
              <View style={styles.listGap}>
                {item.houseRules.map((rule) => (
                  <Text key={rule} style={styles.listItemText}>
                    • {rule}
                  </Text>
                ))}
              </View>
            </View>
          ) : null}

          {/* Owner / Lister Card */}
          <View style={styles.ownerCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{ownerInitial}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Text style={styles.ownerName}>{ownerName}</Text>
                {item.owner.verified ? <VerifiedIcon size={13} color={gray[900]} /> : null}
                {listedRoleLabel ? (
                  <Text style={styles.ownerRoleTag}>{listedRoleLabel}</Text>
                ) : null}
              </View>
              <Text style={styles.ownerSub}>
                Direct
                {item.owner.responseTime ? ` · Replies in ${item.owner.responseTime}` : ''}
              </Text>
              {isAuthenticated && listing.owner.contactPhone ? (
                <Text style={styles.ownerPhone}>{listing.owner.contactPhone}</Text>
              ) : (
                <Pressable
                  disabled={isAuthenticated}
                  onPress={() => {
                    if (!isAuthenticated) router.push('/login');
                  }}>
                  <Text style={styles.gatedLinkText}>
                    {isAuthenticated
                      ? 'Contact number unavailable.'
                      : 'Log in to view owner contact.'}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>

          {/* Reviews & Ratings Presentation Entry Point */}
          <ReviewsSection
            averageRating={reviewsState.data ? reviewsState.data.avgRating : item.rating}
            reviewCount={reviewsState.data ? reviewsState.data.totalCount : item.reviews}
            distribution={reviewsState.data?.distribution ?? null}
            reviews={reviewsState.reviews}
            loading={reviewsState.loading}
            error={reviewsState.error}
            onRetry={reviewsState.retry}
            emptyMessage="Verified stay reviews will appear here."
            canCompose={reviewSubmission.eligible}
            onPressCompose={() => openRatingModal(item.id, roomOwnerUserId)}
            onReportReview={(review) => {
              openReportModal('REVIEW', review.id, `Review by ${review.reviewerName}`);
            }}
          />

          {/* Report Suspicious Listing (SRS 4.6) */}
          <Pressable
            style={[styles.reportBtn]}
            onPress={() => {
              openReportModal('ROOM_LISTING', item.id, item.title);
            }}
            accessibilityRole="button"
            accessibilityLabel="Report incorrect or unavailable listing">
            <View>
              <Text style={styles.reportText}>Report incorrect or unavailable listing</Text>
            </View>
          </Pressable>
        </View>
      </ScrollView>

      {/* Sticky Bottom Action Bar */}
      {!currentUser || isRoomOwner === false ? (
        <View style={styles.stickyBar}>
          {enquiry.error ? (
            <Text style={styles.stickyErrorText} accessibilityRole="alert">
              {enquiry.error}
            </Text>
          ) : null}
          <View style={styles.stickyRow}>
            <Pressable
              style={[styles.primaryCta]}
              onPress={booking.open}
              accessibilityRole="button"
              accessibilityLabel="Book Visit">
              <View>
                <Text style={styles.primaryCtaText}>Book Visit</Text>
              </View>
            </Pressable>
            <Pressable
              style={[styles.secondaryCta, enquiry.loading && styles.ctaDisabled]}
              disabled={enquiry.loading}
              onPress={() => void enquiry.start()}
              accessibilityRole="button"
              accessibilityLabel="Message"
              accessibilityState={{ busy: enquiry.loading, disabled: enquiry.loading }}>
              <View>
                <Text style={styles.secondaryCtaText}>
                  {enquiry.loading ? 'Opening enquiry…' : 'Message'}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>
      ) : null}
      <ScheduleVisitSheet
        visible={booking.visible}
        property={{
          id: listing.id,
          title: listing.title,
          locality: listing.locality,
          city: listing.city,
          imageUrl: listing.photos[0]?.imageUrl,
          roomType: item.roomType,
          monthlyRent: listing.monthlyRent,
          availableOccupancy: listing.availableOccupancy,
          verified: listing.verified,
        }}
        availableDates={visitDates().map((date) => ({ date, label: visitDateLabel(date) }))}
        selectedDate={booking.date}
        onSelectDate={booking.selectDate}
        availableTimeSlots={VISIT_SLOTS.map((value) => ({ value, label: value }))}
        selectedTimeSlot={booking.slot}
        onSelectTimeSlot={booking.selectSlot}
        onConfirmVisit={() => void booking.submit()}
        onClose={booking.close}
        submitting={booking.submitting}
        confirmDisabled={!booking.date || !booking.slot}
        validationError={null}
        submissionError={booking.error}
        bookingWindowNote="Choose today through 30 days ahead (IST). Slots are preferences, not confirmed availability."
      />
      {booking.confirmation ? (
        <VisitBookingConfirmation
          useModal
          visible
          propertyTitle={booking.confirmation.visit.propertyTitle}
          locality={booking.confirmation.visit.locality}
          visitDateLabel={visitDateLabel(booking.confirmation.visit.visitDate)}
          visitTimeSlotLabel={booking.confirmation.visit.visitTimeSlot}
          visitStatus={booking.confirmation.visit.status}
          nextStepsMessage={booking.confirmation.nextStepsMessage}
          onOpenChat={() => {
            const conversationId = booking.confirmation?.conversationId;
            if (conversationId && useAuthStore.getState().isAuthenticated) {
              booking.closeConfirmation();
              router.push({ pathname: '/chat/[id]', params: { id: conversationId } });
            }
          }}
          onMyVisits={() => {
            booking.closeConfirmation();
            router.push('/my-visits');
          }}
          onClose={booking.closeConfirmation}
        />
      ) : null}
      <ReportContentModal
        visible={Boolean(reportTarget)}
        targetType={reportTarget?.targetType ?? null}
        targetId={reportTarget?.targetId ?? null}
        targetLabel={reportTarget?.targetLabel ?? null}
        selectedReason={reportReason}
        details={reportDetails}
        onSelectReason={(reason) => {
          setReportReason(reason);
          reportSubmission.clearError();
        }}
        onChangeDetails={(value) => {
          setReportDetails(value);
          reportSubmission.clearError();
        }}
        onSubmit={async () => {
          if (!reportTarget || !reportReason) return;
          const snapshotTarget = reportTarget;
          const snapshotUserId = currentUser?.id ?? null;
          const snapshotOwner = reportOwner;
          const snapshotListingId = id ?? null;
          const snapshotOpenSeq = reportOpenSeqRef.current;
          const result = await reportSubmission.submit({
            targetType: snapshotTarget.targetType,
            targetId: snapshotTarget.targetId,
            reason: reportReason,
            details: reportDetails,
            reviewContext:
              snapshotTarget.targetType === 'REVIEW'
                ? { targetType: 'ROOM', targetId: item.id }
                : null,
          });
          const live = activeReportContextRef.current;
          if (
            live.userId !== snapshotUserId ||
            live.reportOwner !== snapshotOwner ||
            live.listingId !== snapshotListingId ||
            live.targetType !== snapshotTarget.targetType ||
            live.targetId !== snapshotTarget.targetId ||
            live.openSeq !== snapshotOpenSeq
          ) {
            return;
          }
          if (
            result.ok ||
            result.outcome === 'duplicate' ||
            result.outcome === 'not_found'
          ) {
            dismissReport();
            setReportToast(result.message);
          }
        }}
        onDismiss={dismissReport}
        eligible={reportSubmission.eligible}
        ineligibleReason={reportSubmission.ineligibleReason}
        submitting={reportSubmission.submitting}
        submissionError={reportSubmission.submissionError}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray.white },
  reportToastBanner: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: gray[900],
  },
  reportToastText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: gray.white,
    textAlign: 'center',
  },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  notFoundTitle: { fontSize: 18, fontWeight: '700', color: gray[900] },
  notFoundMessage: { fontSize: 13, color: gray[500], marginTop: 6, textAlign: 'center' },
  notFoundButton: {
    marginTop: 18,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: brand.primary,
  },
  notFoundButtonText: { color: brand.onPrimary, fontSize: 13, fontWeight: '600' },
  scrollBody: { paddingBottom: 24 },
  hero: {
    width: '100%',
    height: 245,
    backgroundColor: gray[200],
    borderBottomWidth: 1,
    borderColor: gray[300],
  },
  heroTop: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  hoverBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(24,24,27,0.9)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  hoverBtnText: { color: gray.white, fontSize: 11, fontWeight: '600' },
  slidePill: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: gray[300],
  },
  slidePillText: { fontSize: 11, fontWeight: '600', color: gray[900] },
  thumbRow: { paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  thumb: {
    width: 64,
    height: 48,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: gray[200],
    opacity: 0.7,
  },
  thumbActive: { borderColor: gray[900], opacity: 1 },
  body: { padding: 16, gap: 14 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  lightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
  },
  rateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[900],
  },
  lightBadgeText: { fontSize: 11, fontWeight: '600', color: gray[900] },
  lightBadgeTextPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    color: gray[800],
    fontSize: 10.5,
    fontWeight: '600',
    overflow: 'hidden',
  },
  darkBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: gray[900],
    color: gray.white,
    fontSize: 10.5,
    fontWeight: '600',
    overflow: 'hidden',
  },
  title: { fontSize: 20, fontWeight: '700', color: gray[900] },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  locText: { fontSize: 12.5, color: gray[500], flex: 1 },
  approxCoordsText: { fontSize: 11.5, color: gray[500], marginTop: -8 },
  pricingCard: {
    padding: 14,
    borderRadius: 18,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
    gap: 10,
  },
  priceBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  priceLabel: { fontSize: 11, color: gray[500] },
  priceBig: { fontSize: 22, fontWeight: '800', color: gray[900] },
  perMo: { fontSize: 12, fontWeight: '400', color: gray[500] },
  pricingModePill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pricingModeText: { fontSize: 11.5, fontWeight: '700', color: gray[800] },
  cardDivider: { height: 1, backgroundColor: gray[200] },
  pricingRows: { gap: 7 },
  pricingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pricingRowLabel: { fontSize: 12.5, color: gray[600] },
  pricingRowVal: { fontSize: 12.5, fontWeight: '700', color: gray[900] },
  pricingExplanation: { fontSize: 11, lineHeight: 16, color: gray[600], marginTop: 2 },
  addressCard: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    gap: 4,
  },
  addressValue: { fontSize: 13, fontWeight: '600', color: gray[900], lineHeight: 18 },
  gatedLinkText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[700],
    textDecorationLine: 'underline',
  },
  specGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  specBox: {
    width: '48.5%',
    padding: 10,
    borderRadius: 14,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[200],
  },
  specHighlight: { backgroundColor: gray[50], borderColor: gray[900] },
  specLabel: { fontSize: 10, fontWeight: '600', color: gray[500] },
  specVal: { fontSize: 13, fontWeight: '700', color: gray[900], marginTop: 2 },
  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[200],
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: gray[900], marginBottom: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amenityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  amenityText: { fontSize: 12, fontWeight: '500', color: gray[800] },
  listGap: { gap: 6 },
  collegeText: { fontSize: 13, fontWeight: '700', color: gray[900], flex: 1 },
  listItemText: { fontSize: 12.5, color: gray[700], flex: 1 },
  ownerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 20,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: gray[200],
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '700', color: gray[900] },
  ownerName: { fontSize: 13.5, fontWeight: '700', color: gray[900] },
  ownerRoleTag: {
    fontSize: 10.5,
    fontWeight: '700',
    color: gray[700],
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  ownerSub: { fontSize: 11.5, color: gray[500] },
  ownerPhone: { fontSize: 12.5, fontWeight: '700', color: gray[900], marginTop: 2 },
  reportBtn: { alignSelf: 'center', paddingVertical: 6 },
  reportText: {
    fontSize: 12,
    fontWeight: '600',
    color: gray[600],
    textDecorationLine: 'underline',
  },
  stickyBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    gap: 8,
  },
  stickyRow: {
    flexDirection: 'row',
    gap: 10,
  },
  stickyErrorText: {
    fontSize: 12,
    fontWeight: '600',
    color: gray[900],
    textAlign: 'center',
  },
  ctaDisabled: { opacity: 0.6 },
  primaryCta: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCtaText: { color: brand.onPrimary, fontSize: 13.5, fontWeight: '600' },
  secondaryCta: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryCtaText: { color: gray[900], fontSize: 13.5, fontWeight: '600' },
});
