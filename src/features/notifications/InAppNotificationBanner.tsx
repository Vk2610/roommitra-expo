import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CloseIcon } from '@/src/components/common/Icons';
import { gray } from '@/src/theme/colors';
import { radii } from '@/src/theme/spacings';

export interface InAppNotificationBannerProps {
  visible: boolean;
  badge?: string | null;
  title: string;
  body: string;
  onPress?: () => void;
  onDismiss: () => void;
  disabled?: boolean;
}

export const InAppNotificationBanner: React.FC<InAppNotificationBannerProps> = ({
  visible,
  badge,
  title,
  body,
  onPress,
  onDismiss,
  disabled = false,
}) => {
  if (!visible) return null;

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View style={[styles.banner, disabled && styles.bannerDisabled]}>
        <Pressable
          disabled={disabled || !onPress}
          onPress={onPress}
          style={styles.contentBtn}
          accessibilityRole="button"
          accessibilityLabel={title}
          accessibilityState={{ disabled: disabled || !onPress }}
        >
          <View style={styles.contentCol}>
            {badge ? (
              <Text style={styles.badgeText} numberOfLines={1}>
                {badge}
              </Text>
            ) : null}
            <Text style={styles.titleText} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.bodyText} numberOfLines={2}>
              {body}
            </Text>
          </View>
        </Pressable>

        <Pressable
          disabled={disabled}
          onPress={onDismiss}
          hitSlop={8}
          style={styles.dismissBtn}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification banner"
          accessibilityState={{ disabled }}
        >
          <CloseIcon size={11} color={gray[300]} />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  banner: {
    backgroundColor: gray[900],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: gray[700],
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bannerDisabled: {
    opacity: 0.65,
  },
  contentBtn: {
    flex: 1,
    minWidth: 0,
  },
  contentCol: {
    gap: 2,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: gray[300],
  },
  titleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: gray.white,
  },
  bodyText: {
    fontSize: 11,
    lineHeight: 16,
    color: gray[300],
  },
  dismissBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: gray[800],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});

export default InAppNotificationBanner;
