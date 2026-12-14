import React, { useEffect, useState } from 'react';
import { Modal, View, Text, Pressable, ScrollView, Linking, StyleSheet } from 'react-native';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { useFilterStore } from '../../store/filterStore';
import { useAuthStore } from '../../store/authStore';
import { formatINR } from '../../lib/currency';
import { ReviewsSection } from '../../features/reviews/ReviewsSection';
import { useReviews } from '../../features/reviews/reviewResource';
import { ChevronLeftIcon, ChevronRightIcon, ClockIcon, CloseIcon } from '../common/Icons';
import { PublicImage } from '../media/PublicImage';
import {
  DIET_LABELS,
  POSTER_ROLE_LABELS,
  messPhoneUri,
  type MessDetailListing,
} from '../../features/mess/types';
import {
  MessEnquirySheet,
  type MessEnquirySubmitPayload,
} from '../../features/mess/MessEnquirySheet';
import { useMessDetail } from '../../features/mess/useMessDetail';
import { acknowledgeMessEnquiry, useMessEnquirySubmission } from '../../features/mess/useMessEnquirySubmission';

export interface MessDetailModalProps {
  onSubmitEnquiry?: (payload: MessEnquirySubmitPayload) => Promise<void> | void;
}

export const MessDetailModal: React.FC<MessDetailModalProps> = (props) => {
  const onSubmitEnquiry = props?.onSubmitEnquiry;
  const { selectedMessId, openMessDetail } = useFilterStore();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated && !s.isGuest);
  const detail = useMessDetail(selectedMessId);
  const reviewsState = useReviews(
    'MESS',
    selectedMessId,
    Boolean(selectedMessId && isAuthenticated)
  );
  const [enquirySheetOpen, setEnquirySheetOpen] = useState(false);
  const [enquirySubmitting, setEnquirySubmitting] = useState(false);
  const [enquiryToast, setEnquiryToast] = useState<string | null>(null);
  const submitEnquiry = useMessEnquirySubmission(selectedMessId, enquirySheetOpen);

  useEffect(() => {
    setEnquirySheetOpen(false);
    setEnquirySubmitting(false);
    setEnquiryToast(null);
  }, [selectedMessId]);

  useEffect(() => {
    if (!enquiryToast) return;
    const timer = setTimeout(() => {
      setEnquiryToast(null);
    }, 3500);
    return () => clearTimeout(timer);
  }, [enquiryToast]);

  if (!selectedMessId) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (enquirySheetOpen) {
          if (!enquirySubmitting) {
            setEnquirySheetOpen(false);
          }
          return;
        }
        openMessDetail(null);
      }}>
      <Pressable style={styles.backdrop} onPress={() => openMessDetail(null)}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.modalHeader}>
            <Text style={styles.name}>Mess Details</Text>
            <Pressable
              style={styles.closeBtn}
              onPress={() => openMessDetail(null)}
              accessibilityRole="button"
              accessibilityLabel="Close mess details">
              <CloseIcon size={14} color={gray[900]} />
            </Pressable>
          </View>
          {enquiryToast ? (
            <View style={styles.toastBanner} accessibilityLiveRegion="polite">
              <Text style={styles.toastText}>{enquiryToast}</Text>
            </View>
          ) : null}
          <ScrollView key={selectedMessId} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            {detail.loading ? (
              <View accessibilityLabel="Loading mess details" accessibilityState={{ busy: true }}>
                <View style={styles.media} />
                <View style={styles.body}>
                  <View style={styles.skeletonLine} />
                  <View style={styles.skeletonLine} />
                  <View style={styles.skeletonLine} />
                </View>
              </View>
            ) : detail.error ? (
              <View style={styles.body} accessibilityLiveRegion="polite">
                <Text style={styles.name}>Unable to load mess details</Text>
                <Text style={styles.sub}>{detail.error}</Text>
                {!detail.invalid && (
                  <Pressable style={styles.cta} onPress={detail.retry} accessibilityRole="button">
                    <Text style={styles.ctaText}>Retry</Text>
                  </Pressable>
                )}
                <Pressable
                  style={styles.cta}
                  onPress={() => openMessDetail(null)}
                  accessibilityRole="button">
                  <Text style={styles.ctaText}>Back to Mess List</Text>
                </Pressable>
              </View>
            ) : detail.data ? (
              <MessDetailContent
                key={detail.data.id}
                mess={detail.data}
                onPressEnquire={() => {
                  setEnquiryToast(null);
                  setEnquirySheetOpen(true);
                }}
              />
            ) : null}
          </ScrollView>
        </Pressable>
      </Pressable>

      <MessEnquirySheet
        visible={enquirySheetOpen && Boolean(detail.data)}
        mess={detail.data ?? null}
        useModal={false}
        onClose={() => setEnquirySheetOpen(false)}
        onSubmittingChange={setEnquirySubmitting}
        onSubmit={onSubmitEnquiry ?? submitEnquiry}
        onSuccess={(payload) => {
          acknowledgeMessEnquiry(payload);
          if (detail.data) {
            setEnquiryToast(`Enquiry sent to ${detail.data.name}!`);
          }
        }}
      />
    </Modal>
  );
};

// Remounts for a different listing and after loading/session changes, resetting the gallery.
const MessDetailContent: React.FC<{
  mess: MessDetailListing;
  onPressEnquire: () => void;
}> = ({ mess, onPressEnquire }) => {
  const [idx, setIdx] = useState(0);
  const [callError, setCallError] = useState<string | null>(null);
  const photos = mess.photos;
  const active = photos[idx % Math.max(1, photos.length)];
  const phoneUri = messPhoneUri(mess.contactPhone);
  const call = async () => {
    if (!phoneUri) return;
    setCallError(null);
    try {
      await Linking.openURL(phoneUri);
    } catch {
      setCallError('Unable to open the dialer. Please try again.');
    }
  };
  return (
    <>
      <View style={styles.media}>
        <PublicImage
          uri={active?.imageUrl}
          width="100%"
          height="100%"
          borderRadius={0}
          accessibilityLabel={active?.label || mess.name}
        />
        <View style={styles.topRow}>
          <Text style={styles.badge}>
            {DIET_LABELS[mess.dietType]} · Posted by {POSTER_ROLE_LABELS[mess.postedByRole]}
          </Text>
        </View>

        {photos.length > 1 && (
          <>
            <Pressable
              style={[styles.stepBtn, { left: 10 }]}
              onPress={() => setIdx((p) => (p - 1 + photos.length) % photos.length)}
              accessibilityRole="button"
              accessibilityLabel="Previous meal photo">
              <ChevronLeftIcon size={15} color={gray[900]} />
            </Pressable>
            <Pressable
              style={[styles.stepBtn, { right: 10 }]}
              onPress={() => setIdx((p) => (p + 1) % photos.length)}
              accessibilityRole="button"
              accessibilityLabel="Next meal photo">
              <ChevronRightIcon size={15} color={gray[900]} />
            </Pressable>
          </>
        )}

        <View style={styles.caption}>
          <Text style={styles.captionText}>
            {photos.length ? `${(idx % photos.length) + 1}/${photos.length}` : 'No photos'} ·{' '}
            {active?.label}
            {active ? ` · Uploaded by ${POSTER_ROLE_LABELS[active.uploadedBy]}` : ''}
          </Text>
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.name}>{mess.name}</Text>
        <Text style={styles.sub}>
          {mess.locality}, {mess.city} · ★ {mess.avgRating} ({mess.reviewCount})
        </Text>

        <View style={styles.timingRow}>
          <ClockIcon size={13} color={gray[800]} />
          <Text style={styles.timingText}>{mess.timings}</Text>
        </View>

        <View style={styles.rates}>
          <View style={styles.rateBox}>
            <Text style={styles.rateLabel}>DAILY RATE</Text>
            <Text style={styles.rateVal}>{formatINR(mess.dailyRate)}/meal</Text>
          </View>
          <View style={styles.rateBox}>
            <Text style={styles.rateLabel}>MONTHLY TIFFIN</Text>
            <Text style={styles.rateVal}>{formatINR(mess.monthlyTiffinRate)}/mo</Text>
          </View>
        </View>

        <Text style={styles.menu}>
          <Text style={{ fontWeight: '700', color: gray[900] }}>Menu: </Text>
          {mess.menuHighlight}
        </Text>
        {mess.mealPlans?.trim() ? (
          <Text style={styles.menu}>
            <Text style={styles.fieldLabel}>Meal Plans: </Text>
            {mess.mealPlans}
          </Text>
        ) : null}
        {mess.subscriptionDetails?.trim() ? (
          <Text style={styles.menu}>
            <Text style={styles.fieldLabel}>Subscription Details: </Text>
            {mess.subscriptionDetails}
          </Text>
        ) : null}
        <Text style={styles.sub}>Posted: {mess.createdAt}</Text>
        <View style={styles.reviewsWrap}>
          <ReviewsSection
            averageRating={reviewsState.data ? reviewsState.data.avgRating : mess.avgRating}
            reviewCount={reviewsState.data ? reviewsState.data.totalCount : mess.reviewCount}
            distribution={reviewsState.data?.distribution ?? null}
            reviews={reviewsState.reviews}
            loading={reviewsState.loading}
            error={reviewsState.error}
            onRetry={reviewsState.retry}
            emptyMessage="Mess reviews will appear here."
            canCompose={false}
          />
        </View>
        {phoneUri ? (
          <>
            <Text style={styles.menu}>Contact: {mess.contactPhone}</Text>
            <Pressable
              style={styles.cta}
              onPress={call}
              accessibilityRole="button"
              accessibilityLabel="Call mess">
              <Text style={styles.ctaText}>Call</Text>
            </Pressable>
            {callError ? (
              <Text style={styles.sub} accessibilityLiveRegion="polite">
                {callError}
              </Text>
            ) : null}
          </>
        ) : null}
        <Pressable
          style={styles.cta}
          onPress={onPressEnquire}
          accessibilityRole="button"
          accessibilityLabel="Enquire Now">
          <Text style={styles.ctaText}>Enquire Now</Text>
        </Pressable>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  modalHeader: {
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scroll: { flexShrink: 1 },
  scrollContent: { paddingBottom: 12 },
  skeletonLine: { height: 16, borderRadius: 6, backgroundColor: gray[200], marginVertical: 5 },
  fieldLabel: { fontWeight: '700', color: gray[900] },
  toastBanner: {
    marginHorizontal: 14,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: gray[900],
  },
  toastText: {
    color: gray.white,
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.56)',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    backgroundColor: gray.white,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: gray[300],
    overflow: 'hidden',
    maxHeight: '90%',
  },
  media: {
    width: '100%',
    height: 215,
    backgroundColor: gray[200],
    borderBottomWidth: 1,
    borderColor: gray[200],
  },
  topRow: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(24,24,27,0.9)',
    color: gray.white,
    fontSize: 10.5,
    fontWeight: '600',
    overflow: 'hidden',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtn: {
    position: 'absolute',
    top: '44%',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  captionText: { fontSize: 11, fontWeight: '600', color: gray[900] },
  body: { padding: 16, gap: 10 },
  name: { fontSize: 17, fontWeight: '700', color: gray[900] },
  sub: { fontSize: 12, color: gray[500] },
  timingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reviewsWrap: { marginTop: 14 },
  timingText: { fontSize: 12, fontWeight: '600', color: gray[800], flex: 1 },
  rates: { flexDirection: 'row', gap: 8 },
  rateBox: {
    flex: 1,
    padding: 10,
    borderRadius: 14,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[200],
  },
  rateLabel: { fontSize: 9.5, fontWeight: '700', color: gray[500] },
  rateVal: { fontSize: 15, fontWeight: '700', color: gray[900], marginTop: 2 },
  menu: { fontSize: 12, color: gray[700], lineHeight: 18 },
  cta: {
    height: 44,
    borderRadius: 999,
    backgroundColor: brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  ctaText: { color: brand.onPrimary, fontSize: 13, fontWeight: '600' },
});
