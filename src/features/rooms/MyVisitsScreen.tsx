import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertCircle, ArrowLeft, Calendar } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';
import {
  ScheduledVisitCard,
  type ScheduledVisitCardItem,
  type VisitCardActionsVisibility,
  type VisitCardDisabledActions,
  type VisitCardLoadingAction,
} from './components/ScheduledVisitCard';
import {
  VisitActionConfirmation,
  type VisitActionConfirmationProps,
} from './components/VisitActionConfirmation';

export type MyVisitsSection = 'UPCOMING' | 'CLOSED';

export interface MyVisitsScreenProps {
  activeSection: MyVisitsSection;
  onSectionChange: (section: MyVisitsSection) => void;
  visits: ScheduledVisitCardItem[];
  upcomingCount?: number;
  closedCount?: number;
  loading?: boolean;
  refreshing?: boolean;
  error?: string | null;
  onRefresh?: () => void;
  onRetry?: () => void;
  onBack: () => void;
  getVisitActions?: (visit: ScheduledVisitCardItem) => VisitCardActionsVisibility;
  getDisabledActions?: (visit: ScheduledVisitCardItem) => VisitCardDisabledActions;
  actionLoadingByVisitId?: Record<string, VisitCardLoadingAction | undefined>;
  actionErrorByVisitId?: Record<string, string | null | undefined>;
  onAcceptVisit?: (visit: ScheduledVisitCardItem) => void;
  onRequestReschedule?: (visit: ScheduledVisitCardItem) => void;
  onCancelVisit?: (visit: ScheduledVisitCardItem) => void;
  onOpenChat?: (visit: ScheduledVisitCardItem) => void;
  onPressProperty?: (visit: ScheduledVisitCardItem) => void;
  emptyUpcomingTitle?: string;
  emptyUpcomingMessage?: string;
  emptyClosedTitle?: string;
  emptyClosedMessage?: string;
  confirmationProps?: VisitActionConfirmationProps | null;
}

export const MyVisitsScreen: React.FC<MyVisitsScreenProps> = ({
  activeSection,
  onSectionChange,
  visits,
  upcomingCount,
  closedCount,
  loading = false,
  refreshing = false,
  error = null,
  onRefresh,
  onRetry,
  onBack,
  getVisitActions,
  getDisabledActions,
  actionLoadingByVisitId,
  actionErrorByVisitId,
  onAcceptVisit,
  onRequestReschedule,
  onCancelVisit,
  onOpenChat,
  onPressProperty,
  emptyUpcomingTitle = 'No upcoming visits',
  emptyUpcomingMessage = 'Book a visit from any room listing to coordinate a walkthrough with the lister.',
  emptyClosedTitle = 'No closed visits',
  emptyClosedMessage = 'Completed or cancelled visits will appear here once updated.',
  confirmationProps = null,
}) => {
  const isInitialLoading = loading && visits.length === 0;
  const hasBlockingError = Boolean(error) && visits.length === 0;

  const upcomingLabel =
    typeof upcomingCount === 'number' ? `Upcoming (${upcomingCount})` : 'Upcoming';
  const closedLabel =
    typeof closedCount === 'number' ? `Closed (${closedCount})` : 'Closed';

  const emptyTitle =
    activeSection === 'UPCOMING' ? emptyUpcomingTitle : emptyClosedTitle;
  const emptyMessage =
    activeSection === 'UPCOMING' ? emptyUpcomingMessage : emptyClosedMessage;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={onBack}
          hitSlop={8}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={20} color={gray[900]} />
        </Pressable>

        <View style={styles.headerText}>
          <Text style={styles.heading}>Scheduled Visits</Text>
          <Text style={styles.subtitle}>Manage your upcoming and closed property visits</Text>
        </View>
      </View>

      {/* Section Switcher */}
      <View style={styles.tabsWrap}>
        <View style={styles.tabsTrack} accessibilityRole="tablist">
          <Pressable
            onPress={() => onSectionChange('UPCOMING')}
            style={[
              styles.tabBtn,
              activeSection === 'UPCOMING' && styles.tabBtnActive,
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSection === 'UPCOMING' }}
          >
            <Text
              style={[
                styles.tabText,
                activeSection === 'UPCOMING' && styles.tabTextActive,
              ]}
            >
              {upcomingLabel}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => onSectionChange('CLOSED')}
            style={[
              styles.tabBtn,
              activeSection === 'CLOSED' && styles.tabBtnActive,
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSection === 'CLOSED' }}
          >
            <Text
              style={[
                styles.tabText,
                activeSection === 'CLOSED' && styles.tabTextActive,
              ]}
            >
              {closedLabel}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Visit List & Screen States */}
      <FlatList
        data={!isInitialLoading && !hasBlockingError ? visits : []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          ) : undefined
        }
        ListHeaderComponent={
          error && visits.length > 0 ? (
            <View style={styles.inlineErrorCard}>
              <AlertCircle size={15} color={gray[900]} />
              <Text style={styles.inlineErrorText}>{error}</Text>
              {onRetry ? (
                <Pressable
                  onPress={onRetry}
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading visits"
                >
                  <Text style={styles.retryLink}>Retry</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <View style={styles.cardWrap}>
            <ScheduledVisitCard
              visit={item}
              actions={getVisitActions ? getVisitActions(item) : undefined}
              disabledActions={getDisabledActions ? getDisabledActions(item) : undefined}
              loadingAction={actionLoadingByVisitId?.[item.id] ?? null}
              actionError={actionErrorByVisitId?.[item.id] ?? null}
              onAccept={onAcceptVisit}
              onRequestReschedule={onRequestReschedule}
              onCancel={onCancelVisit}
              onOpenChat={onOpenChat}
              onPressProperty={onPressProperty}
            />
          </View>
        )}
        ListEmptyComponent={
          isInitialLoading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="small" color={gray[900]} />
              <Text style={styles.stateBody}>Loading your scheduled visits…</Text>
            </View>
          ) : hasBlockingError ? (
            <View style={styles.stateCard}>
              <AlertCircle size={24} color={gray[900]} />
              <Text style={styles.stateTitle}>Could not load scheduled visits</Text>
              <Text style={styles.stateBody}>{error}</Text>
              {onRetry ? (
                <Pressable
                  style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
                  onPress={onRetry}
                  accessibilityRole="button"
                >
                  <Text style={styles.retryBtnText}>Retry</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View style={styles.stateCard}>
              <View style={styles.emptyIcon}>
                <Calendar size={24} color={gray[500]} strokeWidth={1.7} />
              </View>
              <Text style={styles.stateTitle}>{emptyTitle}</Text>
              <Text style={styles.stateBody}>{emptyMessage}</Text>
            </View>
          )
        }
      />

      {confirmationProps ? <VisitActionConfirmation {...confirmationProps} /> : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: gray[50],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
    backgroundColor: gray[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  heading: {
    fontSize: 18,
    fontWeight: '800',
    color: gray[900],
  },
  subtitle: {
    fontSize: 12,
    color: gray[500],
  },
  tabsWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: gray.white,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
  },
  tabsTrack: {
    flexDirection: 'row',
    backgroundColor: gray[100],
    borderRadius: radii.sm,
    padding: 3,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 38,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: {
    backgroundColor: gray[900],
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: gray[600],
  },
  tabTextActive: {
    color: gray.white,
  },
  listContent: {
    padding: 16,
    paddingBottom: 36,
    flexGrow: 1,
  },
  cardWrap: {
    marginBottom: 12,
  },
  inlineErrorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: gray.white,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: gray[300],
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  inlineErrorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: gray[900],
  },
  retryLink: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[900],
    textDecorationLine: 'underline',
  },
  stateCard: {
    backgroundColor: gray.white,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 26,
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: gray[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: gray[900],
    textAlign: 'center',
  },
  stateBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: gray[600],
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: gray[900],
  },
  retryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: gray.white,
  },
  pressed: {
    opacity: 0.8,
  },
});

export default MyVisitsScreen;
