import React, { useState, useEffect } from 'react';
import { Modal, View, Text, Pressable, Alert, StyleSheet } from 'react-native';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { useCityStore } from '../../store/cityStore';
import { useFilterStore } from '../../store/filterStore';
import { formatINR } from '../../lib/currency';
import { ChevronLeftIcon, ChevronRightIcon, ClockIcon, CloseIcon } from '../common/Icons';
import { RoomSchematic } from '../common/RoomSchematic';

export const MessDetailModal: React.FC = () => {
  const city = useCityStore(s => s.city);
  const { messes, selectedMessId, openMessDetail } = useFilterStore();
  const [idx, setIdx] = useState(0);

  useEffect(() => setIdx(0), [selectedMessId]);

  const mess = messes.find(m => m.id === selectedMessId);
  if (!mess) return null;

  const photos = mess.photos;
  const active = photos[idx % Math.max(1, photos.length)];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => openMessDetail(null)}>
      <Pressable style={styles.backdrop} onPress={() => openMessDetail(null)}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.media}>
            <RoomSchematic kind={active?.kind || 'thali'} />
            <View style={styles.topRow}>
              <Text style={styles.badge}>
                {mess.diet} · Posted by {mess.postedBy}
              </Text>
              <Pressable style={styles.closeBtn} onPress={() => openMessDetail(null)}>
                <CloseIcon size={14} color={gray[900]} />
              </Pressable>
            </View>

            {photos.length > 1 && (
              <>
                <Pressable
                  style={[styles.stepBtn, { left: 10 }]}
                  onPress={() => setIdx(p => (p - 1 + photos.length) % photos.length)}
                >
                  <ChevronLeftIcon size={15} color={gray[900]} />
                </Pressable>
                <Pressable
                  style={[styles.stepBtn, { right: 10 }]}
                  onPress={() => setIdx(p => (p + 1) % photos.length)}
                >
                  <ChevronRightIcon size={15} color={gray[900]} />
                </Pressable>
              </>
            )}

            <View style={styles.caption}>
              <Text style={styles.captionText}>
                {(idx % Math.max(1, photos.length)) + 1}/{Math.max(1, photos.length)} · {active?.label}
              </Text>
            </View>
          </View>

          <View style={styles.body}>
            <Text style={styles.name}>{mess.name}</Text>
            <Text style={styles.sub}>
              {mess.locality}, {city} · ★ {mess.rating} ({mess.reviews})
            </Text>

            <View style={styles.timingRow}>
              <ClockIcon size={13} color={gray[800]} />
              <Text style={styles.timingText}>{mess.timings}</Text>
            </View>

            <View style={styles.rates}>
              <View style={styles.rateBox}>
                <Text style={styles.rateLabel}>DAILY RATE</Text>
                <Text style={styles.rateVal}>{formatINR(mess.dailyRate)}/meal</Text>
              </View>
              <View style={styles.rateBox}>
                <Text style={styles.rateLabel}>MONTHLY TIFFIN</Text>
                <Text style={styles.rateVal}>{formatINR(mess.tiffinRate)}/mo</Text>
              </View>
            </View>

            <Text style={styles.menu}>
              <Text style={{ fontWeight: '700', color: gray[900] }}>Menu: </Text>
              {mess.menuHighlight}
            </Text>

            <Pressable
              style={styles.cta}
              onPress={() => {
                openMessDetail(null);
                Alert.alert('Enquiry Sent', `Your tiffin / trial meal enquiry was sent to ${mess.name}.`);
              }}
            >
              <Text style={styles.ctaText}>Enquire Tiffin / Trial Meal</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(24,24,27,0.56)', justifyContent: 'center', padding: 18 },
  card: { backgroundColor: gray.white, borderRadius: 26, borderWidth: 1, borderColor: gray[300], overflow: 'hidden' },
  media: { width: '100%', height: 215, backgroundColor: gray[200], borderBottomWidth: 1, borderColor: gray[200] },
  topRow: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(24,24,27,0.9)', color: gray.white, fontSize: 10.5, fontWeight: '600', overflow: 'hidden' },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center' },
  stepBtn: { position: 'absolute', top: '44%', width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center' },
  caption: { position: 'absolute', bottom: 12, left: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.95)' },
  captionText: { fontSize: 11, fontWeight: '600', color: gray[900] },
  body: { padding: 16, gap: 10 },
  name: { fontSize: 17, fontWeight: '700', color: gray[900] },
  sub: { fontSize: 12, color: gray[500] },
  timingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timingText: { fontSize: 12, fontWeight: '600', color: gray[800], flex: 1 },
  rates: { flexDirection: 'row', gap: 8 },
  rateBox: { flex: 1, padding: 10, borderRadius: 14, backgroundColor: gray[50], borderWidth: 1, borderColor: gray[200] },
  rateLabel: { fontSize: 9.5, fontWeight: '700', color: gray[500] },
  rateVal: { fontSize: 15, fontWeight: '700', color: gray[900], marginTop: 2 },
  menu: { fontSize: 12, color: gray[700], lineHeight: 18 },
  cta: { height: 44, borderRadius: 999, backgroundColor: brand.primary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  ctaText: { color: brand.onPrimary, fontSize: 13, fontWeight: '600' },
});