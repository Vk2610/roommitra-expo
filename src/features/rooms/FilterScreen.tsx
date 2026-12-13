import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowRight, Calendar, MapPin, X } from 'lucide-react-native';
import {
  FILTER_FURNISHING,
  FILTER_PREFERRED,
} from '../../data/sataraData';
import { formatINR } from '../../lib/currency';
import { useCityStore } from '../../store/cityStore';
import {
  type CategoryFilter,
  countActiveFilters,
  defaultFilters,
  type ExtendedSortMode,
  filterRoomListings,
  type RoomFilters,
  useFilterStore,
} from '../../store/filterStore';
import { BudgetSlider } from './components/BudgetSlider';
import { FilterAccordion } from './components/FilterAccordion';
import { formatMoveInDateLabel, MoveInDateModal } from './components/MoveInDateModal';
import { isValidIsoDate } from './postRoomValidation';

const CATEGORY_OPTIONS: CategoryFilter[] = ['All', 'Rooms', 'Flat', 'PG', 'Hostel'];

const ROOM_TYPE_FILTER_OPTIONS = [
  'Room / 1 RK',
  'Single Room',
  '1 BHK Flat',
  '2 BHK Flat',
  'Single PG',
  'Double Sharing',
  'Triple Sharing',
  'Hostel Bed',
];

const DISTANCE_OPTIONS: Array<{ label: string; val: number | 'Any' }> = [
  { label: 'Any', val: 'Any' },
  { label: 'Within 1 km', val: 1 },
  { label: 'Within 3 km', val: 3 },
  { label: 'Within 5 km', val: 5 },
];

const AMENITY_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'Wi-Fi', value: 'Wi-Fi' },
  { label: 'Attached Bath', value: 'Attached Bath' },
  { label: 'Tiffin / Mess', value: 'Tiffin / Mess' },
  { label: '24×7 Water', value: '24x7 Water' },
  { label: 'Parking', value: 'Parking' },
  { label: 'Power Backup', value: 'Power Backup' },
];

const SORT_OPTIONS: Array<{ value: ExtendedSortMode; label: string }> = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top Rated' },
];

type AccordionKey = 'furnishing' | 'amenities' | 'availability' | 'distance' | 'sort';

function parseOptionalNonNegativeCap(raw: string): { valid: boolean; value: number | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: null };
  if (!/^\d+$/.test(trimmed)) return { valid: false, value: null };
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return { valid: false, value: null };
  return { valid: true, value: parsed };
}

export const FilterScreen: React.FC = () => {
  const city = useCityStore(s => s.city);
  const {
    listings,
    searchQuery,
    resultsCategory,
    sortPreference,
    filters,
    setFilters,
    setResultsCategory,
    setSortPreference,
  } = useFilterStore();

  const [draft, setDraft] = useState<RoomFilters>({
    ...filters,
    roomTypes: [...filters.roomTypes],
    furnishing: [...filters.furnishing],
    amenities: [...filters.amenities],
  });
  const [draftCategory, setDraftCategory] = useState<CategoryFilter>(resultsCategory);
  const [draftSort, setDraftSort] = useState<ExtendedSortMode>(sortPreference);
  const [depositText, setDepositText] = useState(
    filters.maxSecurityDeposit !== null ? String(filters.maxSecurityDeposit) : ''
  );
  const [brokerageText, setBrokerageText] = useState(
    filters.maxBrokerage !== null ? String(filters.maxBrokerage) : ''
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const [expanded, setExpanded] = useState<Record<AccordionKey, boolean>>({
    furnishing: false,
    amenities: false,
    availability: false,
    distance: false,
    sort: false,
  });
  const [dateModalVisible, setDateModalVisible] = useState(false);

  const toggleAccordion = (key: AccordionKey) => {
    setExpanded(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleMulti = (key: 'roomTypes' | 'furnishing' | 'amenities', value: string) => {
    setDraft(prev => {
      const list = prev[key];
      return {
        ...prev,
        [key]: list.includes(value) ? list.filter(item => item !== value) : [...list, value],
      };
    });
  };

  const handleDepositChange = (text: string) => {
    setDepositText(text);
    const parsed = parseOptionalNonNegativeCap(text);
    if (!parsed.valid) {
      setValidationError('Maximum security deposit must be a non-negative whole number.');
      return;
    }
    setValidationError(null);
    setDraft(prev => ({ ...prev, maxSecurityDeposit: parsed.value }));
  };

  const handleBrokerageChange = (text: string) => {
    setBrokerageText(text);
    const parsed = parseOptionalNonNegativeCap(text);
    if (!parsed.valid) {
      setValidationError('Maximum brokerage must be a non-negative whole number.');
      return;
    }
    setValidationError(null);
    setDraft(prev => ({ ...prev, maxBrokerage: parsed.value }));
  };

  const handleResetAll = () => {
    setDraft(defaultFilters());
    setDraftCategory('All');
    setDraftSort('relevance');
    setDepositText('');
    setBrokerageText('');
    setValidationError(null);
  };

  const matchCount = useMemo(
    () => filterRoomListings(listings, searchQuery, draftCategory, draft, draftSort).length,
    [listings, searchQuery, draftCategory, draft, draftSort]
  );

  const activeCount = useMemo(
    () => countActiveFilters(draft, draftCategory) + (draftSort !== 'relevance' ? 1 : 0),
    [draft, draftCategory, draftSort]
  );

  const furnishingSummary =
    draft.furnishing.length === 0
      ? 'Any'
      : draft.furnishing.length === 1
        ? draft.furnishing[0]
        : `${draft.furnishing.length} selected`;
  const amenitiesSummary =
    draft.amenities.length === 0 ? 'Any' : `${draft.amenities.length} selected`;
  const distanceSummary =
    draft.maxDistance === 'Any' ? 'Any' : `Within ${draft.maxDistance} km`;

  const isCustomDate = draft.availability !== 'Any' && draft.availability !== 'Available Now';
  const availabilitySummary = !draft.availableOnly
    ? 'Including booked'
    : draft.availability === 'Any'
      ? 'Available only'
      : draft.availability === 'Available Now'
        ? 'Available Now'
        : `By ${formatMoveInDateLabel(draft.availability)}`;

  const sortSummary =
    SORT_OPTIONS.find(opt => opt.value === draftSort)?.label ?? 'Relevance';

  const activeCountLabel =
    activeCount === 0
      ? 'No filters selected'
      : activeCount === 1
        ? '1 filter selected'
        : `${activeCount} filters selected`;

  const ctaLabel =
    matchCount === 0
      ? 'No Properties Found'
      : matchCount === 1
        ? 'Apply · Show 1 Property'
        : `Apply · Show ${matchCount} Properties`;

  const handleApply = () => {
    const depositCheck = parseOptionalNonNegativeCap(depositText);
    if (!depositCheck.valid) {
      setValidationError('Maximum security deposit cannot be negative.');
      return;
    }
    const brokerageCheck = parseOptionalNonNegativeCap(brokerageText);
    if (!brokerageCheck.valid) {
      setValidationError('Maximum brokerage cannot be negative.');
      return;
    }
    if (isCustomDate && !isValidIsoDate(draft.availability)) {
      setValidationError('Available-by date must use YYYY-MM-DD format.');
      return;
    }

    setValidationError(null);
    setFilters({
      ...draft,
      maxSecurityDeposit: depositCheck.value,
      maxBrokerage: brokerageCheck.value,
    });
    setResultsCategory(draftCategory);
    setSortPreference(draftSort);

    router.replace({ pathname: '/area-results', params: { query: searchQuery } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Fixed Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            style={styles.closeBtn}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Close filters"
          >
            <X size={17} color="#171717" strokeWidth={2.2} />
          </Pressable>
          <View style={styles.headerTextCol}>
            <Text style={styles.title}>Filters</Text>
            <View style={styles.locationRow}>
              <MapPin size={11} color="#737373" strokeWidth={2} />
              <Text style={styles.subtitle} numberOfLines={1}>
                {searchQuery ? searchQuery : `All ${city}`}
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={handleResetAll}
          accessibilityRole="button"
          accessibilityLabel="Reset all filters"
          hitSlop={8}
        >
          <Text style={styles.resetLink}>Reset all</Text>
        </Pressable>
      </View>

      {/* Scrollable Filter Body */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. Budget */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>Budget</Text>
            <Text style={styles.sectionHint}>Monthly rent</Text>
          </View>
          <BudgetSlider
            value={draft.maxBudget}
            onChange={maxBudget => setDraft(prev => ({ ...prev, maxBudget }))}
          />

          <View style={styles.budgetInputsRow}>
            <View style={styles.budgetField}>
              <View style={styles.budgetFieldHeader}>
                <Text style={styles.inputLabel}>Max deposit (₹)</Text>
                {depositText ? (
                  <Pressable onPress={() => handleDepositChange('')}>
                    <Text style={styles.clearInline}>Any</Text>
                  </Pressable>
                ) : null}
              </View>
              <TextInput
                value={depositText}
                onChangeText={handleDepositChange}
                placeholder="Any"
                placeholderTextColor="#A3A3A3"
                keyboardType="number-pad"
                style={styles.capInput}
              />
            </View>

            <View style={styles.budgetField}>
              <View style={styles.budgetFieldHeader}>
                <Text style={styles.inputLabel}>Max brokerage (₹)</Text>
                {brokerageText !== '0' ? (
                  <Pressable onPress={() => handleBrokerageChange('0')}>
                    <Text style={styles.clearInline}>₹0</Text>
                  </Pressable>
                ) : (
                  <Pressable onPress={() => handleBrokerageChange('')}>
                    <Text style={styles.clearInline}>Any</Text>
                  </Pressable>
                )}
              </View>
              <TextInput
                value={brokerageText}
                onChangeText={handleBrokerageChange}
                placeholder="Any"
                placeholderTextColor="#A3A3A3"
                keyboardType="number-pad"
                style={styles.capInput}
              />
            </View>
          </View>
          {(draft.maxSecurityDeposit !== null || draft.maxBrokerage !== null) ? (
            <Text style={styles.appliedCapsHint}>
              {draft.maxSecurityDeposit !== null
                ? `Deposit ≤ ${formatINR(draft.maxSecurityDeposit)}`
                : 'Any deposit'}
              {' · '}
              {draft.maxBrokerage !== null
                ? `Brokerage ≤ ${formatINR(draft.maxBrokerage)}`
                : 'Any brokerage'}
            </Text>
          ) : null}
        </View>

        <View style={styles.divider} />

        {/* 2. Property Type */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>Property Type</Text>
            {draftCategory !== 'All' || draft.roomTypes.length > 0 ? (
              <Pressable
                onPress={() => {
                  setDraftCategory('All');
                  setDraft(prev => ({ ...prev, roomTypes: [] }));
                }}
              >
                <Text style={styles.clearInline}>Clear</Text>
              </Pressable>
            ) : (
              <Text style={styles.sectionHint}>Select multiple</Text>
            )}
          </View>

          <View style={styles.pillsWrap}>
            {CATEGORY_OPTIONS.map(cat => {
              const selected = draftCategory === cat;
              return (
                <Pressable
                  key={cat}
                  style={[styles.pill, selected && styles.pillSelected]}
                  onPress={() => setDraftCategory(cat)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{cat}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.pillsWrap}>
            {ROOM_TYPE_FILTER_OPTIONS.map(roomType => {
              const selected = draft.roomTypes.includes(roomType);
              return (
                <Pressable
                  key={roomType}
                  style={[styles.pill, selected && styles.pillSelected]}
                  onPress={() => toggleMulti('roomTypes', roomType)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                >
                  <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                    {roomType}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.divider} />

        {/* 3. Room Preferences */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Room Preferences</Text>
          <View style={styles.pillsWrap}>
            {FILTER_PREFERRED.map(pref => {
              const selected = draft.preferredFor === pref;
              return (
                <Pressable
                  key={pref}
                  style={[styles.pill, selected && styles.pillSelected]}
                  onPress={() => setDraft(prev => ({ ...prev, preferredFor: pref }))}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{pref}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.divider} />

        {/* 4. More Preferences — Independent Accordions */}
        <View style={styles.accordionsBlock}>
          <Text style={styles.kicker}>MORE PREFERENCES</Text>

          <FilterAccordion
            title="Furnishing"
            summary={furnishingSummary}
            expanded={expanded.furnishing}
            onToggle={() => toggleAccordion('furnishing')}
          >
            <View style={styles.pillsWrap}>
              <Pressable
                style={[styles.pill, draft.furnishing.length === 0 && styles.pillSelected]}
                onPress={() => setDraft(prev => ({ ...prev, furnishing: [] }))}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.pillText,
                    draft.furnishing.length === 0 && styles.pillTextSelected,
                  ]}
                >
                  Any
                </Text>
              </Pressable>
              {FILTER_FURNISHING.map(option => {
                const selected = draft.furnishing.includes(option);
                return (
                  <Pressable
                    key={option}
                    style={[styles.pill, selected && styles.pillSelected]}
                    onPress={() => toggleMulti('furnishing', option)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </FilterAccordion>

          <FilterAccordion
            title="Amenities"
            summary={amenitiesSummary}
            expanded={expanded.amenities}
            onToggle={() => toggleAccordion('amenities')}
          >
            <View style={styles.accordionInnerGap}>
              {draft.amenities.length > 0 ? (
                <Pressable
                  onPress={() => setDraft(prev => ({ ...prev, amenities: [] }))}
                  style={styles.clearRowBtn}
                >
                  <Text style={styles.clearInline}>Clear amenities</Text>
                </Pressable>
              ) : null}
              <View style={styles.pillsWrap}>
                {AMENITY_OPTIONS.map(option => {
                  const selected = draft.amenities.includes(option.value);
                  return (
                    <Pressable
                      key={option.value}
                      style={[styles.pill, selected && styles.pillSelected]}
                      onPress={() => toggleMulti('amenities', option.value)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                    >
                      <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </FilterAccordion>

          <FilterAccordion
            title="Availability"
            summary={availabilitySummary}
            expanded={expanded.availability}
            onToggle={() => toggleAccordion('availability')}
          >
            <View style={styles.accordionInnerGap}>
              <View style={styles.inlineToggleRow}>
                <View style={styles.toggleTextCol}>
                  <Text style={styles.inlineToggleTitle}>Available only</Text>
                  <Text style={styles.inlineToggleSub}>Hide booked/unavailable rooms</Text>
                </View>
                <Switch
                  value={draft.availableOnly}
                  onValueChange={availableOnly =>
                    setDraft(prev => ({ ...prev, availableOnly }))
                  }
                  trackColor={{ false: '#D4D4D8', true: '#171717' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.pillsWrap}>
                {(['Any', 'Available Now'] as const).map(option => {
                  const selected = draft.availability === option;
                  return (
                    <Pressable
                      key={option}
                      style={[styles.pill, selected && styles.pillSelected]}
                      onPress={() => setDraft(prev => ({ ...prev, availability: option }))}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                        {option}
                      </Text>
                    </Pressable>
                  );
                })}

                <Pressable
                  style={[styles.pill, styles.datePill, isCustomDate && styles.pillSelected]}
                  onPress={() => setDateModalVisible(true)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isCustomDate }}
                >
                  <Calendar
                    size={14}
                    color={isCustomDate ? '#FFFFFF' : '#171717'}
                    strokeWidth={2}
                  />
                  <Text style={[styles.pillText, isCustomDate && styles.pillTextSelected]}>
                    {isCustomDate
                      ? `By ${formatMoveInDateLabel(draft.availability)}`
                      : 'Available-by date'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </FilterAccordion>

          <FilterAccordion
            title="Distance"
            summary={distanceSummary}
            expanded={expanded.distance}
            onToggle={() => toggleAccordion('distance')}
          >
            <View style={styles.pillsWrap}>
              {DISTANCE_OPTIONS.map(option => {
                const selected = draft.maxDistance === option.val;
                return (
                  <Pressable
                    key={option.label}
                    style={[styles.pill, selected && styles.pillSelected]}
                    onPress={() => setDraft(prev => ({ ...prev, maxDistance: option.val }))}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </FilterAccordion>

          <FilterAccordion
            title="Sort By"
            summary={sortSummary}
            expanded={expanded.sort}
            onToggle={() => toggleAccordion('sort')}
          >
            <View style={styles.pillsWrap}>
              {SORT_OPTIONS.map(option => {
                const selected = draftSort === option.value;
                return (
                  <Pressable
                    key={option.value}
                    style={[styles.pill, selected && styles.pillSelected]}
                    onPress={() => setDraftSort(option.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </FilterAccordion>
        </View>

        {/* Phone Verification Toggle */}
        <View style={styles.toggleCard}>
          <View style={styles.toggleTextCol}>
            <Text style={styles.toggleTitle}>Phone-verified providers only</Text>
            <Text style={styles.toggleSub}>
              Phone number checked. Does not confirm property ownership.
            </Text>
          </View>
          <Switch
            value={draft.verifiedOnly}
            onValueChange={verifiedOnly => setDraft(prev => ({ ...prev, verifiedOnly }))}
            trackColor={{ false: '#D4D4D8', true: '#171717' }}
            thumbColor="#FFFFFF"
            accessibilityLabel="Phone-verified providers only"
          />
        </View>

        {validationError ? <Text style={styles.errorText}>{validationError}</Text> : null}
      </ScrollView>

      {/* Fixed Bottom Action */}
      <View style={styles.footer}>
        <Text style={styles.activeCountText}>{activeCountLabel}</Text>
        <Pressable
          style={styles.ctaButton}
          onPress={handleApply}
          accessibilityRole="button"
          accessibilityLabel={ctaLabel}
        >
          <Text style={styles.ctaText}>{ctaLabel}</Text>
          <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.2} style={styles.ctaArrow} />
        </Pressable>
      </View>

      <MoveInDateModal
        visible={dateModalVisible}
        selectedDate={isCustomDate ? draft.availability : null}
        onSelectDate={isoDate => {
          setValidationError(null);
          setDraft(prev => ({ ...prev, availability: isoDate }));
        }}
        onClose={() => setDateModalVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EAEAEA',
    backgroundColor: '#FFFFFF',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#DEDEDE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: { flex: 1, gap: 2 },
  title: { fontSize: 23, fontWeight: '700', color: '#171717', letterSpacing: -0.4 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  subtitle: { fontSize: 12.5, color: '#737373' },
  resetLink: {
    fontSize: 13,
    fontWeight: '600',
    color: '#171717',
    textDecorationLine: 'underline',
  },
  scroll: { flex: 1 },
  body: { paddingHorizontal: 18, paddingTop: 22, paddingBottom: 28, gap: 22 },
  section: { gap: 14 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionHeading: { fontSize: 16, fontWeight: '600', color: '#171717' },
  sectionHint: { fontSize: 12.5, color: '#737373' },
  budgetInputsRow: { flexDirection: 'row', gap: 10 },
  budgetField: { flex: 1, gap: 6 },
  budgetFieldHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputLabel: { fontSize: 12, fontWeight: '600', color: '#525252' },
  clearInline: {
    fontSize: 12,
    fontWeight: '700',
    color: '#171717',
    textDecorationLine: 'underline',
  },
  capInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DEDEDE',
    backgroundColor: '#F8F8F8',
    paddingHorizontal: 12,
    fontSize: 13.5,
    color: '#171717',
  },
  appliedCapsHint: { fontSize: 12, color: '#525252', fontWeight: '500' },
  divider: { height: 1, backgroundColor: '#EAEAEA' },
  pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  pill: {
    minHeight: 42,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#F8F8F8',
    borderWidth: 1,
    borderColor: '#DEDEDE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillSelected: { backgroundColor: '#171717', borderColor: '#171717' },
  pillText: { fontSize: 13.5, fontWeight: '500', color: '#171717' },
  pillTextSelected: { color: '#FFFFFF', fontWeight: '600' },
  datePill: { flexDirection: 'row', gap: 7 },
  accordionsBlock: { gap: 2 },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: '#737373',
    marginBottom: 4,
  },
  accordionInnerGap: { gap: 12 },
  clearRowBtn: { alignSelf: 'flex-start' },
  inlineToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EAEAEA',
    backgroundColor: '#F8F8F8',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  inlineToggleTitle: { fontSize: 13.5, fontWeight: '600', color: '#171717' },
  inlineToggleSub: { fontSize: 11.5, color: '#737373' },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#F8F8F8',
    borderWidth: 1,
    borderColor: '#DEDEDE',
  },
  toggleTextCol: { flex: 1, gap: 3 },
  toggleTitle: { fontSize: 14.5, fontWeight: '700', color: '#171717' },
  toggleSub: { fontSize: 12, lineHeight: 17, color: '#737373' },
  errorText: { fontSize: 12.5, fontWeight: '600', color: '#171717' },
  footer: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: '#EAEAEA',
    backgroundColor: '#FFFFFF',
    gap: 10,
  },
  activeCountText: {
    textAlign: 'center',
    fontSize: 12.5,
    color: '#737373',
    fontWeight: '500',
  },
  ctaButton: {
    height: 54,
    borderRadius: 999,
    backgroundColor: '#171717',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    position: 'relative',
  },
  ctaText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '600' },
  ctaArrow: { position: 'absolute', right: 22 },
});
