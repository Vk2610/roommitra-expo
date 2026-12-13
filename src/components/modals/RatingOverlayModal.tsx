import React, { useState, useEffect } from 'react';
import { Modal, View, Text, Pressable, TextInput, ScrollView, StyleSheet } from 'react-native';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { RATING_LABELS, RATING_TAGS } from '../../data/sataraData';
import { useCityStore } from '../../store/cityStore';
import { useFilterStore } from '../../store/filterStore';
import { CloseIcon } from '../common/Icons';

const BARS: Array<[number, number]> = [[5, 72], [4, 18], [3, 6], [2, 3], [1, 1]];

export const RatingOverlayModal: React.FC = () => {
  const city = useCityStore(s => s.city);
  const { listings, ratingListingId, openRatingModal, submitRoomRating } = useFilterStore();
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    setStars(0);
    setTags([]);
    setNote('');
  }, [ratingListingId]);

  const item = listings.find(x => x.id === ratingListingId);
  if (!item) return null;

  const toggleTag = (t: string) =>
    setTags(prev => (prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => openRatingModal(null)}>
      <Pressable style={styles.backdrop} onPress={() => openRatingModal(null)}>
        <Pressable style={styles.card} onPress={() => {}}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>RATE THIS ROOM</Text>
                <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.sub}>{item.locality}, {city} · {item.roomType}</Text>
              </View>
              <Pressable style={styles.closeBtn} onPress={() => openRatingModal(null)}>
                <CloseIcon size={14} color={gray[900]} />
              </Pressable>
            </View>

            {/* Score Breakdown */}
            <View style={styles.scoreBox}>
              <View style={styles.scoreLeft}>
                <Text style={styles.scoreNum}>{item.rating}</Text>
                <Text style={styles.scoreStars}>★★★★★</Text>
                <Text style={styles.scoreCnt}>{item.reviews} ratings</Text>
              </View>
              <View style={styles.barsCol}>
                {BARS.map(([s, pct]) => (
                  <View key={s} style={styles.barRow}>
                    <Text style={styles.barLabel}>{s}★</Text>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { width: `${pct}%` }]} />
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Interactive 5 Stars */}
            <View style={styles.starSection}>
              <Text style={styles.prompt}>How was your experience?</Text>
              <View style={styles.starRow}>
                {[1, 2, 3, 4, 5].map(s => {
                  const filled = s <= stars;
                  return (
                    <Pressable
                      key={s}
                      style={[styles.starBtn, filled && styles.starBtnActive]}
                      onPress={() => setStars(s)}
                    >
                      <Text style={[styles.starChar, filled && styles.starCharActive]}>
                        {filled ? '★' : '☆'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.starLabel}>
                {stars > 0 ? RATING_LABELS[stars] : 'Tap a star to rate'}
              </Text>
            </View>

            {/* Quick Feedback Chips */}
            <View style={styles.tagsWrap}>
              {RATING_TAGS.map(t => {
                const active = tags.includes(t);
                return (
                  <Pressable
                    key={t}
                    style={[styles.tagChip, active && styles.tagChipActive]}
                    onPress={() => toggleTag(t)}
                  >
                    <Text style={[styles.tagText, active && styles.tagTextActive]}>{t}</Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Add a quick review note (optional)…"
              placeholderTextColor={gray[400]}
              style={styles.input}
            />

            <Pressable
              style={[styles.submitBtn, stars === 0 && styles.submitDisabled]}
              disabled={stars === 0}
              onPress={() => submitRoomRating(item.id, stars, tags, note)}
            >
              <Text style={styles.submitText}>
                {stars > 0 ? `Submit ${stars}★ Rating` : 'Submit Rating'}
              </Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(24,24,27,0.56)', justifyContent: 'center', padding: 18 },
  card: { maxHeight: '88%', backgroundColor: gray.white, borderRadius: 26, borderWidth: 1, borderColor: gray[300], padding: 18 },
  content: { gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  kicker: { fontSize: 10, fontWeight: '700', color: gray[500], letterSpacing: 0.6 },
  title: { fontSize: 16, fontWeight: '700', color: gray[900], marginTop: 2 },
  sub: { fontSize: 11.5, color: gray[500] },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: gray[100], borderWidth: 1, borderColor: gray[200], alignItems: 'center', justifyContent: 'center' },
  scoreBox: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18, backgroundColor: gray[50], borderWidth: 1, borderColor: gray[200] },
  scoreLeft: { alignItems: 'center', paddingRight: 14, borderRightWidth: 1, borderColor: gray[200], minWidth: 74 },
  scoreNum: { fontSize: 26, fontWeight: '800', color: gray[900] },
  scoreStars: { fontSize: 10, color: gray[800], letterSpacing: 1.5, marginTop: 2 },
  scoreCnt: { fontSize: 10.5, color: gray[500], marginTop: 2 },
  barsCol: { flex: 1, gap: 4 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  barLabel: { fontSize: 10, fontWeight: '600', color: gray[700], width: 22 },
  barTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: gray[200], overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: gray[900], borderRadius: 3 },
  starSection: { alignItems: 'center', gap: 8 },
  prompt: { fontSize: 13, fontWeight: '600', color: gray[900] },
  starRow: { flexDirection: 'row', gap: 8 },
  starBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: gray[100], borderWidth: 1, borderColor: gray[300], alignItems: 'center', justifyContent: 'center' },
  starBtnActive: { backgroundColor: brand.primary, borderColor: brand.primary },
  starChar: { fontSize: 20, color: gray[600] },
  starCharActive: { color: brand.onPrimary },
  starLabel: { fontSize: 12, fontWeight: '600', color: gray[700] },
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  tagChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: gray[50], borderWidth: 1, borderColor: gray[200] },
  tagChipActive: { backgroundColor: brand.primary, borderColor: brand.primary },
  tagText: { fontSize: 11, fontWeight: '500', color: gray[700] },
  tagTextActive: { color: brand.onPrimary },
  input: { height: 42, borderRadius: 999, paddingHorizontal: 16, backgroundColor: gray[50], borderWidth: 1, borderColor: gray[300], fontSize: 12.5, color: gray[900] },
  submitBtn: { height: 44, borderRadius: 999, backgroundColor: brand.primary, alignItems: 'center', justifyContent: 'center' },
  submitDisabled: { backgroundColor: gray[400] },
  submitText: { color: brand.onPrimary, fontSize: 13, fontWeight: '600' },
});