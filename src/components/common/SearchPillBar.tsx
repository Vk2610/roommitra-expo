import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { SearchIcon, SlidersIcon } from './Icons';

interface Props {
  filterCount: number;
  onPressSearch: () => void;
  onPressFilter: () => void;
}

export const SearchPillBar: React.FC<Props> = ({ filterCount, onPressSearch, onPressFilter }) => (
  <View style={styles.wrap}>
    <View style={styles.bar}>
      <Pressable style={styles.searchTrigger} onPress={onPressSearch}>
        <SearchIcon size={17} color={gray[700]} />
        <Text style={styles.placeholder} numberOfLines={1}>
          Search area, college, landmark…
        </Text>
      </Pressable>

      <Pressable style={styles.filterBtn} onPress={onPressFilter} accessibilityLabel="Open filters">
        <SlidersIcon size={16} color={gray[900]} />
        {filterCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{filterCount}</Text>
          </View>
        )}
      </Pressable>
    </View>
  </View>
);

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 4 },
  bar: {
    height: 52,
    borderRadius: 999,
    backgroundColor: gray[50],
    borderWidth: 1,
    borderColor: gray[300],
    paddingLeft: 16,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  searchTrigger: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: '100%' },
  placeholder: { fontSize: 13.5, fontWeight: '500', color: gray[500], flex: 1 },
  filterBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: brand.onPrimary, fontSize: 9.5, fontWeight: '700' },
});