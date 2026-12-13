import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { useCityStore } from '../../store/cityStore';
import { useFilterStore } from '../../store/filterStore';
import { useAlertBannerStore } from '../../store/alertBannerStore';
import { BellIcon, ChevronDownIcon, HeartIcon, PinIcon } from './Icons';

interface Props {
  onOpenNotifications: () => void;
  onOpenWishlist: () => void;
}

export const LocationHeader: React.FC<Props> = ({ onOpenNotifications, onOpenWishlist }) => {
  const { city, setCityModalVisible } = useCityStore();
  const savedCount = useFilterStore(s => s.savedIds.length);
  const unreadNotifs = useAlertBannerStore(s => s.unreadNotifCount);

  return (
    <View style={styles.row}>
      <Pressable style={styles.cityBtn} onPress={() => setCityModalVisible(true)}>
        <View style={styles.pinCircle}>
          <PinIcon size={16} color={gray[900]} />
        </View>
        <View>
          <Text style={styles.cityName}>{city}</Text>
          <View style={styles.changeRow}>
            <Text style={styles.changeText}>Change city</Text>
            <ChevronDownIcon size={12} color={gray[600]} />
          </View>
        </View>
      </Pressable>

      <View style={styles.actions}>
        <Pressable style={styles.iconBtn} onPress={onOpenNotifications} accessibilityLabel="Notifications">
          <BellIcon size={17} color={gray[900]} />
          {unreadNotifs > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadNotifs}</Text>
            </View>
          )}
        </Pressable>

        <Pressable style={styles.iconBtn} onPress={onOpenWishlist} accessibilityLabel="Saved Wishlist">
          <HeartIcon size={17} color={gray[900]} filled={savedCount > 0} />
          {savedCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{savedCount}</Text>
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  cityBtn: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pinCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityName: { fontSize: 16, fontWeight: '700', color: gray[900], lineHeight: 19 },
  changeRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  changeText: { fontSize: 11.5, fontWeight: '500', color: gray[600], textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: brand.onPrimary, fontSize: 9.5, fontWeight: '700' },
});