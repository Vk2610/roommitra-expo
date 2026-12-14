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
import { AlertCircle, ArrowLeft, Bell } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';
import type { NotificationAudience } from './notificationApi';
import {
  NotificationCard,
  type NotificationItem,
} from './NotificationCard';

export type NotificationAudienceFilter = NotificationAudience;

export interface NotificationsScreenProps {
  activeAudience: NotificationAudienceFilter;
  onAudienceChange: (audience: NotificationAudienceFilter) => void;
  notifications: NotificationItem[];
  allCount?: number;
  listerCount?: number;
  tenantCount?: number;
  loading?: boolean;
  refreshing?: boolean;
  error?: string | null;
  feedback?: string | null;
  markingAllRead?: boolean;
  markAllReadDisabled?: boolean;
  disabledNotificationIds?: Record<string, boolean | undefined>;
  onBack: () => void;
  onMarkAllRead?: () => void;
  onRefresh?: () => void;
  onRetry?: () => void;
  onPressNotification?: (notification: NotificationItem) => void;
  onOpenConversation?: (notification: NotificationItem) => void;
  onOpenListing?: (notification: NotificationItem) => void;
  emptyAllMessage?: string;
  emptyListerMessage?: string;
  emptyTenantMessage?: string;
}

export const NotificationsScreen: React.FC<NotificationsScreenProps> = ({
  activeAudience,
  onAudienceChange,
  notifications,
  allCount,
  listerCount,
  tenantCount,
  loading = false,
  refreshing = false,
  error = null,
  feedback = null,
  markingAllRead = false,
  markAllReadDisabled = false,
  disabledNotificationIds,
  onBack,
  onMarkAllRead,
  onRefresh,
  onRetry,
  onPressNotification,
  onOpenConversation,
  onOpenListing,
  emptyAllMessage = 'No notifications yet',
  emptyListerMessage = 'No lister alerts yet',
  emptyTenantMessage = 'No tenant alerts yet',
}) => {
  const isInitialLoading = loading && notifications.length === 0;
  const hasBlockingError = Boolean(error) && notifications.length === 0;
  const isMarkDisabled =
    !onMarkAllRead || markingAllRead || markAllReadDisabled || isInitialLoading;

  const tabs: Array<{ key: NotificationAudienceFilter; label: string }> = [
    {
      key: 'ALL',
      label: typeof allCount === 'number' ? `All (${allCount})` : 'All',
    },
    {
      key: 'LISTER',
      label:
        typeof listerCount === 'number'
          ? `Lister / Owner (${listerCount})`
          : 'Lister / Owner',
    },
    {
      key: 'TENANT',
      label: typeof tenantCount === 'number' ? `Tenant (${tenantCount})` : 'Tenant',
    },
  ];

  const emptyMessage =
    activeAudience === 'LISTER'
      ? emptyListerMessage
      : activeAudience === 'TENANT'
        ? emptyTenantMessage
        : emptyAllMessage;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerLeft}>
            <Pressable
              onPress={onBack}
              hitSlop={8}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <ArrowLeft size={18} color={gray[900]} />
            </Pressable>

            <View style={styles.headerTitles}>
              <Text style={styles.title}>Notifications</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                Owner &amp; Tenant visit alerts
              </Text>
            </View>
          </View>

          <Pressable
            disabled={isMarkDisabled}
            onPress={onMarkAllRead}
            style={[styles.markReadBtn, isMarkDisabled && styles.markReadDisabled]}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
            accessibilityState={{ disabled: isMarkDisabled, busy: markingAllRead }}
          >
            <View style={styles.markReadInner}>
              {markingAllRead ? (
                <ActivityIndicator size="small" color={gray[700]} />
              ) : (
                <Text style={styles.markReadText}>Mark read</Text>
              )}
            </View>
          </Pressable>
        </View>

        {/* Segmented Audience Filter Tabs */}
        <View style={styles.tabsRow} accessibilityRole="tablist">
          {tabs.map((tab) => {
            const isActive = activeAudience === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => onAudienceChange(tab.key)}
                style={[
                  styles.tabPill,
                  isActive ? styles.tabPillActive : styles.tabPillInactive,
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
              >
                <Text
                  style={[
                    styles.tabText,
                    isActive ? styles.tabTextActive : styles.tabTextInactive,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Notification List & Screen States */}
      <FlatList
        data={!isInitialLoading && !hasBlockingError ? notifications : []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          ) : undefined
        }
        ListHeaderComponent={
          error && notifications.length > 0 ? (
            <View style={styles.inlineErrorCard}>
              <AlertCircle size={15} color={gray[900]} />
              <Text style={styles.inlineErrorText}>{error}</Text>
              {onRetry ? (
                <Pressable
                  onPress={onRetry}
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading notifications"
                >
                  <Text style={styles.retryLink}>Retry</Text>
                </Pressable>
              ) : null}
            </View>
          ) : feedback ? (
            <View style={styles.inlineErrorCard} accessibilityLiveRegion="polite">
              <Text style={styles.inlineErrorText}>{feedback}</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <View style={styles.cardWrap}>
            <NotificationCard
              notification={item}
              disabled={Boolean(disabledNotificationIds?.[item.id])}
              onPress={onPressNotification}
              onOpenConversation={onOpenConversation}
              onOpenListing={onOpenListing}
            />
          </View>
        )}
        ListEmptyComponent={
          isInitialLoading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="small" color={gray[900]} />
              <Text style={styles.stateBody}>Loading notifications…</Text>
            </View>
          ) : hasBlockingError ? (
            <View style={styles.stateCard}>
              <AlertCircle size={24} color={gray[900]} />
              <Text style={styles.stateTitle}>Could not load notifications</Text>
              <Text style={styles.stateBody}>{error}</Text>
              {onRetry ? (
                <Pressable
                  style={styles.retryBtn}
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
                <Bell size={24} color={gray[500]} strokeWidth={1.7} />
              </View>
              <Text style={styles.stateTitle}>{emptyMessage}</Text>
              <Text style={styles.stateBody}>
                Visit requests, confirmations, and listing updates will appear here.
              </Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: gray[50],
  },
  header: {
    backgroundColor: gray.white,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
    paddingTop: 10,
    paddingBottom: 12,
    gap: 12,
  },
  headerTopRow: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerTitles: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontSize: 17.5,
    fontWeight: '800',
    color: gray[900],
    lineHeight: 21,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: gray[500],
  },
  markReadBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    flexShrink: 0,
  },
  markReadDisabled: {
    opacity: 0.45,
  },
  markReadInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markReadText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: gray[700],
    textDecorationLine: 'underline',
  },
  tabsRow: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  tabPill: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  tabPillActive: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  tabPillInactive: {
    backgroundColor: gray.white,
    borderColor: gray[200],
  },
  tabText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  tabTextActive: {
    color: gray.white,
  },
  tabTextInactive: {
    color: gray[700],
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 36,
    flexGrow: 1,
  },
  cardWrap: {
    marginBottom: 10,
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
    fontSize: 16.5,
    fontWeight: '700',
    color: gray[900],
    textAlign: 'center',
  },
  stateBody: {
    fontSize: 13,
    lineHeight: 19,
    color: gray[500],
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
});

export default NotificationsScreen;
