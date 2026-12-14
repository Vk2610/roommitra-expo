import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertCircle, ArrowLeft, Inbox } from 'lucide-react-native';
import { BellIcon } from '@/src/components/common/Icons';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';
import {
  ConversationCard,
  type InboxConversationItem,
} from './ConversationCard';

export type InboxFilterTab = 'ALL' | 'VISIT_REQUESTS' | 'CHATS';

export interface InboxScreenProps {
  city?: string | null;
  activeTab: InboxFilterTab;
  onTabChange: (tab: InboxFilterTab) => void;
  conversations: InboxConversationItem[];
  allCount?: number;
  visitRequestsCount?: number;
  chatsCount?: number;
  unreadAlertsCount?: number;
  loading?: boolean;
  refreshing?: boolean;
  error?: string | null;
  onSelectConversation: (conversation: InboxConversationItem) => void;
  onPressAlerts?: () => void;
  onRefresh?: () => void;
  onRetry?: () => void;
  onBack?: () => void;
  emptyAllMessage?: string;
  emptyVisitRequestsMessage?: string;
  emptyChatsMessage?: string;
}

export const InboxScreen: React.FC<InboxScreenProps> = ({
  city,
  activeTab,
  onTabChange,
  conversations,
  allCount,
  visitRequestsCount,
  chatsCount,
  unreadAlertsCount = 0,
  loading = false,
  refreshing = false,
  error = null,
  onSelectConversation,
  onPressAlerts,
  onRefresh,
  onRetry,
  onBack,
  emptyAllMessage = 'No conversations yet',
  emptyVisitRequestsMessage = 'No visit requests yet',
  emptyChatsMessage = 'No chats yet',
}) => {
  const isInitialLoading = loading && conversations.length === 0;
  const hasBlockingError = Boolean(error) && conversations.length === 0;
  const trimmedCity = city?.trim();
  const subtitle = trimmedCity
    ? `Visit requests & chats in ${trimmedCity}`
    : 'Visit requests & chats';

  const tabs: Array<{ key: InboxFilterTab; label: string }> = [
    {
      key: 'ALL',
      label: typeof allCount === 'number' ? `All (${allCount})` : 'All',
    },
    {
      key: 'VISIT_REQUESTS',
      label:
        typeof visitRequestsCount === 'number'
          ? `Visit Requests (${visitRequestsCount})`
          : 'Visit Requests',
    },
    {
      key: 'CHATS',
      label: typeof chatsCount === 'number' ? `Chats (${chatsCount})` : 'Chats',
    },
  ];

  const emptyMessage =
    activeTab === 'VISIT_REQUESTS'
      ? emptyVisitRequestsMessage
      : activeTab === 'CHATS'
        ? emptyChatsMessage
        : emptyAllMessage;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerLeft}>
            {onBack ? (
              <Pressable
                onPress={onBack}
                hitSlop={8}
                style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <ArrowLeft size={18} color={gray[900]} />
              </Pressable>
            ) : null}

            <View style={styles.headerTitles}>
              <Text style={styles.title}>Inbox</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={onPressAlerts}
            disabled={!onPressAlerts}
            style={({ pressed }) => [
              styles.alertsBtn,
              !onPressAlerts && styles.alertsBtnMuted,
              pressed && onPressAlerts && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Alerts (${unreadAlertsCount})`}
            accessibilityState={{ disabled: !onPressAlerts }}
          >
            <BellIcon size={13} color={gray[800]} />
            <Text style={styles.alertsBtnText}>Alerts ({unreadAlertsCount})</Text>
          </Pressable>
        </View>

        {/* Filter Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
          accessibilityRole="tablist"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => onTabChange(tab.key)}
                style={({ pressed }) => [
                  styles.tabPill,
                  isActive ? styles.tabPillActive : styles.tabPillInactive,
                  pressed && styles.pressed,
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
        </ScrollView>
      </View>

      {/* Conversations List & States */}
      <FlatList
        data={!isInitialLoading && !hasBlockingError ? conversations : []}
        keyExtractor={(item) => item.conversationId}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          ) : undefined
        }
        ListHeaderComponent={
          error && conversations.length > 0 ? (
            <View style={styles.inlineErrorCard}>
              <AlertCircle size={15} color={gray[900]} />
              <Text style={styles.inlineErrorText}>{error}</Text>
              {onRetry ? (
                <Pressable
                  onPress={onRetry}
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading conversations"
                >
                  <Text style={styles.retryLink}>Retry</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <View style={styles.cardWrap}>
            <ConversationCard conversation={item} onPress={onSelectConversation} />
          </View>
        )}
        ListEmptyComponent={
          isInitialLoading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="small" color={gray[900]} />
              <Text style={styles.stateBody}>Loading conversations…</Text>
            </View>
          ) : hasBlockingError ? (
            <View style={styles.stateCard}>
              <AlertCircle size={24} color={gray[900]} />
              <Text style={styles.stateTitle}>Could not load inbox</Text>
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
                <Inbox size={24} color={gray[500]} strokeWidth={1.7} />
              </View>
              <Text style={styles.stateTitle}>{emptyMessage}</Text>
              <Text style={styles.stateBody}>
                Conversations and visit requests with property owners or visitors will appear here.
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
    gap: 12,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: gray[100],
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
    fontSize: 18,
    fontWeight: '800',
    color: gray[900],
    lineHeight: 22,
  },
  subtitle: {
    fontSize: 11.5,
    fontWeight: '500',
    color: gray[500],
  },
  alertsBtn: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[300],
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  alertsBtnMuted: {
    opacity: 0.75,
  },
  alertsBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: gray[800],
  },
  tabsRow: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  tabPill: {
    height: 34,
    paddingHorizontal: 13,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingBottom: 108,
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
  pressed: {
    opacity: 0.8,
  },
});

export default InboxScreen;
