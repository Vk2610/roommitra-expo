import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, Check, Clock, MapPin, MessageCircle } from 'lucide-react-native';
import { CloseIcon } from '@/src/components/common/Icons';
import { AuthButton } from '@/src/features/auth/components/AuthButton';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';

export interface VisitBookingConfirmationProps {
  visible?: boolean;
  useModal?: boolean;
  heading?: string;
  propertyTitle: string;
  locality: string;
  city?: string | null;
  visitDateLabel: string;
  visitTimeSlotLabel: string;
  visitStatus: string;
  nextStepsMessage: string;
  onOpenChat: () => void;
  onMyVisits: () => void;
  onClose?: () => void;
  openChatDisabled?: boolean;
  myVisitsDisabled?: boolean;
}

export const VisitBookingConfirmation: React.FC<VisitBookingConfirmationProps> = ({
  visible = true,
  useModal = false,
  heading = 'Visit Request Sent',
  propertyTitle,
  locality,
  city,
  visitDateLabel,
  visitTimeSlotLabel,
  visitStatus,
  nextStepsMessage,
  onOpenChat,
  onMyVisits,
  onClose,
  openChatDisabled = false,
  myVisitsDisabled = false,
}) => {
  if (!visible) return null;

  const locationText = [locality, city].filter(Boolean).join(', ');

  const cardContent = (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      {onClose ? (
        <View style={styles.topBar}>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close visit confirmation"
          >
            <CloseIcon size={16} color={gray[900]} />
          </Pressable>
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Success Icon & Heading */}
        <View style={styles.heroSection}>
          <View style={styles.iconOuterRing}>
            <View style={styles.iconCircle}>
              <Check size={28} color={gray.white} strokeWidth={2.8} />
            </View>
          </View>

          <View style={styles.statusPill}>
            <Text style={styles.statusPillText}>{visitStatus}</Text>
          </View>

          <Text style={styles.heading}>{heading}</Text>
          <Text style={styles.supporting}>{nextStepsMessage}</Text>
        </View>

        {/* Visit Summary Card */}
        <View style={styles.summaryCard}>
          <Text style={styles.propertyTitle} numberOfLines={2}>
            {propertyTitle}
          </Text>

          {locationText ? (
            <View style={styles.locationRow}>
              <MapPin size={14} color={gray[500]} />
              <Text style={styles.locationText}>{locationText}</Text>
            </View>
          ) : null}

          <View style={styles.divider} />

          <View style={styles.detailsList}>
            <View style={styles.detailRow}>
              <View style={styles.detailLabelWrap}>
                <Calendar size={14} color={gray[600]} />
                <Text style={styles.detailLabel}>Visit Date</Text>
              </View>
              <Text style={styles.detailValue}>{visitDateLabel}</Text>
            </View>

            <View style={styles.detailRow}>
              <View style={styles.detailLabelWrap}>
                <Clock size={14} color={gray[600]} />
                <Text style={styles.detailLabel}>Time Slot</Text>
              </View>
              <Text style={styles.detailValue}>{visitTimeSlotLabel}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Visit Status</Text>
              <View style={styles.inlineStatusBadge}>
                <Text style={styles.inlineStatusText}>{visitStatus}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          <AuthButton
            label="Open Chat"
            onPress={onOpenChat}
            disabled={openChatDisabled}
            leftAccessory={<MessageCircle size={16} color={gray.white} />}
          />
          <AuthButton
            label="My Visits"
            variant="outline"
            onPress={onMyVisits}
            disabled={myVisitsDisabled}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );

  if (!useModal) return cardContent;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        onClose?.();
      }}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>{cardContent}</View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: gray[50],
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
    gap: 20,
  },
  heroSection: {
    alignItems: 'center',
    gap: 10,
  },
  iconOuterRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
  },
  statusPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: gray[900],
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: gray[900],
    textAlign: 'center',
  },
  supporting: {
    fontSize: 13.5,
    lineHeight: 20,
    color: gray[600],
    textAlign: 'center',
    paddingHorizontal: 6,
  },
  summaryCard: {
    backgroundColor: gray.white,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 16,
    gap: 10,
  },
  propertyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: gray[900],
    lineHeight: 22,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  locationText: {
    flex: 1,
    fontSize: 13,
    color: gray[500],
  },
  divider: {
    height: 1,
    backgroundColor: gray[200],
    marginVertical: 2,
  },
  detailsList: {
    gap: 10,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  detailLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: gray[600],
  },
  detailValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: gray[900],
  },
  inlineStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[300],
  },
  inlineStatusText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[900],
  },
  actions: {
    gap: 10,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.48)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    maxHeight: '88%',
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: gray[50],
  },
});

export default VisitBookingConfirmation;
