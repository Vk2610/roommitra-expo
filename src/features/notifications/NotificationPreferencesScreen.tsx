import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertCircle, ArrowLeft, Bell } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';

export interface NotificationPreferences {
  inquiryAlertsEnabled: boolean;
  listingChangeAlertsEnabled: boolean;
  newListingAlertsEnabled: boolean;
}

export type NotificationPreferenceKey = keyof NotificationPreferences;

export interface NotificationPreferencesScreenProps {
  preferences: NotificationPreferences | null;
  hydrated?: boolean;
  loading?: boolean;
  saving?: boolean;
  disabled?: boolean;
  disabledKeys?: Partial<Record<NotificationPreferenceKey, boolean>>;
  error?: string | null;
  onBack: () => void;
  onTogglePreference: (key: NotificationPreferenceKey, nextValue: boolean) => void;
  onRetry?: () => void;
}

interface PreferenceRowConfig {
  key: NotificationPreferenceKey;
  label: string;
  description: string;
}

const PREFERENCE_ROWS: PreferenceRowConfig[] = [
  {
    key: 'inquiryAlertsEnabled',
    label: 'Inquiry alerts',
    description: 'Visit requests, visit updates and new messages',
  },
  {
    key: 'listingChangeAlertsEnabled',
    label: 'Listing change alerts',
    description: 'Listing updates and report review notifications',
  },
  {
    key: 'newListingAlertsEnabled',
    label: 'New listing alerts',
    description: 'New listing notifications',
  },
];

export const NotificationPreferencesScreen: React.FC<
  NotificationPreferencesScreenProps
> = ({
  preferences,
  hydrated = Boolean(preferences),
  loading = false,
  saving = false,
  disabled = false,
  disabledKeys,
  error = null,
  onBack,
  onTogglePreference,
  onRetry,
}) => {
  const isInitialLoading = loading && !hydrated;
  const hasBlockingError = Boolean(error) && !hydrated;
  const areSwitchesDisabled =
    !hydrated || !preferences || loading || saving || disabled;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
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
            <Text style={styles.title}>Notification Preferences</Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              Manage alerts for visits, messages and listings
            </Text>
          </View>
        </View>

        {saving ? (
          <View style={styles.savingBadge}>
            <ActivityIndicator size="small" color={gray[800]} />
            <Text style={styles.savingText}>Saving…</Text>
          </View>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {isInitialLoading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="small" color={gray[900]} />
            <Text style={styles.stateBody}>Loading notification preferences…</Text>
          </View>
        ) : hasBlockingError ? (
          <View style={styles.stateCard}>
            <AlertCircle size={24} color={gray[900]} />
            <Text style={styles.stateTitle}>Could not load preferences</Text>
            <Text style={styles.stateBody}>{error}</Text>
            {onRetry ? (
              <Pressable
                style={styles.retryBtn}
                onPress={onRetry}
                accessibilityRole="button"
              >
                <View style={styles.retryBtnInner}>
                  <Text style={styles.retryBtnText}>Retry</Text>
                </View>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <>
            {error ? (
              <View style={styles.inlineErrorCard} accessibilityLiveRegion="polite">
                <AlertCircle size={15} color={gray[900]} />
                <Text style={styles.inlineErrorText}>{error}</Text>
                {onRetry ? (
                  <Pressable
                    onPress={onRetry}
                    accessibilityRole="button"
                    accessibilityLabel="Retry loading notification preferences"
                  >
                    <Text style={styles.retryLink}>Retry</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {!hydrated ? (
              <View style={styles.unhydratedNote}>
                <Bell size={14} color={gray[600]} />
                <Text style={styles.unhydratedText}>
                  Preferences are not loaded yet. Controls stay disabled until preferences are fetched.
                </Text>
              </View>
            ) : null}

            <View style={styles.card}>
              {PREFERENCE_ROWS.map((row, index) => {
                const value = preferences ? Boolean(preferences[row.key]) : false;
                const rowDisabled =
                  areSwitchesDisabled || Boolean(disabledKeys?.[row.key]);

                return (
                  <View key={row.key}>
                    {index > 0 ? <View style={styles.divider} /> : null}
                    <View
                      style={[
                        styles.row,
                        rowDisabled && styles.rowDisabled,
                      ]}
                    >
                      <View style={styles.rowTextCol}>
                        <Text style={styles.rowLabel}>{row.label}</Text>
                        <Text style={styles.rowDescription}>{row.description}</Text>
                      </View>

                      <Switch
                        value={value}
                        disabled={rowDisabled}
                        onValueChange={(nextValue) =>
                          onTogglePreference(row.key, nextValue)
                        }
                        trackColor={{ false: gray[300], true: gray[900] }}
                        thumbColor={gray.white}
                        ios_backgroundColor={gray[300]}
                        accessibilityLabel={row.label}
                        accessibilityState={{
                          checked: value,
                          disabled: rowDisabled,
                        }}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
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
    fontSize: 11.5,
    fontWeight: '500',
    color: gray[500],
  },
  savingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    flexShrink: 0,
  },
  savingText: {
    fontSize: 11,
    fontWeight: '600',
    color: gray[800],
  },
  scrollContent: {
    padding: 16,
    gap: 12,
    flexGrow: 1,
  },
  inlineErrorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: gray.white,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: gray[900],
    paddingHorizontal: 12,
    paddingVertical: 10,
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
  unhydratedNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
  },
  unhydratedText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: gray[600],
  },
  card: {
    backgroundColor: gray.white,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: gray[200],
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  divider: {
    height: 1,
    backgroundColor: gray[200],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 14,
  },
  rowDisabled: {
    opacity: 0.55,
  },
  rowTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: gray[900],
  },
  rowDescription: {
    fontSize: 12,
    lineHeight: 17,
    color: gray[500],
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
  retryBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: gray.white,
  },
});

export default NotificationPreferencesScreen;
