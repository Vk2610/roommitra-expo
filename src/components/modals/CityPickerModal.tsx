import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { useCityStore } from '../../store/cityStore';
import { validatePreferredCity } from '../../features/auth/validation';
import { PinIcon, SearchIcon } from '../common/Icons';

export const CityPickerModal: React.FC = () => {
  const {
    city,
    cityModalVisible,
    cities,
    citiesLoading,
    citiesError,
    setCityModalVisible,
    fetchSupportedCities,
    selectCity,
  } = useCityStore();

  const [query, setQuery] = useState('');
  const [inputError, setInputError] = useState('');

  useEffect(() => {
    if (cityModalVisible) {
      setQuery('');
      setInputError('');
      void fetchSupportedCities();
    }
  }, [cityModalVisible, fetchSupportedCities]);

  const trimmedQuery = query.trim();

  const filteredCities = useMemo(() => {
    if (!trimmedQuery) return cities;
    const needle = trimmedQuery.toLowerCase();
    return cities.filter(item => item.name.toLowerCase().includes(needle));
  }, [cities, trimmedQuery]);

  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return false;
    const needle = trimmedQuery.toLowerCase();
    return cities.some(item => item.name.toLowerCase() === needle && item.isActive);
  }, [cities, trimmedQuery]);

  const handleCustomSelect = () => {
    if (!trimmedQuery) return;
    const validationError = validatePreferredCity(trimmedQuery);
    if (validationError) {
      setInputError(validationError);
      return;
    }
    setInputError('');
    selectCity(trimmedQuery);
  };

  return (
    <Modal
      visible={cityModalVisible}
      transparent
      animationType="slide"
      onRequestClose={() => setCityModalVisible(false)}
    >
      <Pressable style={styles.backdrop} onPress={() => setCityModalVisible(false)}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />
          <View style={styles.headerRow}>
            <Text style={styles.title}>Select City</Text>
            {citiesLoading ? <ActivityIndicator size="small" color={gray[700]} /> : null}
          </View>

          <View style={styles.searchBox}>
            <SearchIcon size={16} color={gray[500]} />
            <TextInput
              value={query}
              onChangeText={text => {
                setQuery(text);
                if (inputError) setInputError('');
              }}
              placeholder="Search or enter any Indian city or town"
              placeholderTextColor={gray[500]}
              style={styles.searchInput}
              maxLength={60}
              returnKeyType="done"
              onSubmitEditing={handleCustomSelect}
            />
          </View>

          {inputError ? <Text style={styles.errorText}>{inputError}</Text> : null}
          {citiesError ? <Text style={styles.infoNote}>{citiesError}</Text> : null}

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {trimmedQuery && !hasExactMatch ? (
              <Pressable style={styles.customRow} onPress={handleCustomSelect}>
                <View style={styles.rowLeft}>
                  <PinIcon size={14} color={gray[900]} />
                  <Text style={styles.cityLabel}>Use “{trimmedQuery}”</Text>
                </View>
                <Text style={styles.note}>Pan-India city</Text>
              </Pressable>
            ) : null}

            {filteredCities.map(item => {
              const selected = item.name.toLowerCase() === city.toLowerCase();
              return (
                <Pressable
                  key={item.name}
                  style={[styles.row, selected && styles.rowActive, !item.isActive && styles.rowDisabled]}
                  disabled={!item.isActive}
                  accessibilityState={{ disabled: !item.isActive, selected }}
                  onPress={() => selectCity(item.name)}
                >
                  <View style={styles.rowLeft}>
                    <PinIcon size={14} color={selected ? brand.onPrimary : gray[900]} />
                    <Text style={[styles.cityLabel, selected && styles.cityLabelActive]}>
                      {item.name}
                    </Text>
                  </View>
                  <Text style={[styles.note, selected && styles.noteActive]}>{item.note}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(24,24,27,0.48)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: gray.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 28,
    gap: 10,
    maxHeight: '78%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: gray[300],
    alignSelf: 'center',
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  title: { fontSize: 17, fontWeight: '700', color: gray[900] },
  searchBox: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, height: '100%', fontSize: 13.5, color: gray[900] },
  errorText: { fontSize: 11.5, color: '#B91C1C' },
  infoNote: { fontSize: 11.5, color: gray[500] },
  list: { maxHeight: 320 },
  listContent: { gap: 10 },
  customRow: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: gray[900],
    backgroundColor: gray.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  row: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowDisabled: { opacity: 0.55 },
  rowActive: { backgroundColor: brand.primary, borderColor: brand.primary },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cityLabel: { fontSize: 13.5, fontWeight: '600', color: gray[900] },
  cityLabelActive: { color: brand.onPrimary },
  note: { fontSize: 11.5, color: gray[500] },
  noteActive: { color: gray[300] },
});
