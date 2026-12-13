import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { HomeIcon, MealsIcon } from './Icons';

interface Props {
  activeMode: 'rooms' | 'mess';
  onSelectRooms: () => void;
  onSelectMess: () => void;
}

export const RoomsMessSwitcher: React.FC<Props> = ({ activeMode, onSelectRooms, onSelectMess }) => {
  const isRooms = activeMode === 'rooms';

  return (
    <View style={styles.wrap}>
      <View style={styles.pill}>
        <Pressable
          style={[styles.tab, isRooms && styles.tabActive]}
          onPress={onSelectRooms}
        >
          <HomeIcon size={13} color={isRooms ? brand.onPrimary : gray[700]} />
          <Text style={[styles.label, isRooms && styles.labelActive]}>Rooms</Text>
        </Pressable>

        <Pressable
          style={[styles.tab, !isRooms && styles.tabActive]}
          onPress={onSelectMess}
        >
          <MealsIcon size={13} color={!isRooms ? brand.onPrimary : gray[700]} />
          <Text style={[styles.label, !isRooms && styles.labelActive]}>Mess</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 6 },
  pill: {
    flexDirection: 'row',
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    height: 32,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabActive: { backgroundColor: brand.primary },
  label: { fontSize: 12.5, fontWeight: '600', color: gray[700] },
  labelActive: { color: brand.onPrimary },
});