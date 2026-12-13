import React, { useState, useEffect } from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { useCityStore } from '../../store/cityStore';
import { useFilterStore } from '../../store/filterStore';
import { formatINR, formatVacancyShort } from '../../lib/currency';
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from '../common/Icons';
import { RoomSchematic } from '../common/RoomSchematic';

interface Props {
  onOpenDetail?: (listingId: string) => void;
}

export const HoverPhotoPeekModal: React.FC<Props> = ({ onOpenDetail }) => {
  const city = useCityStore(s => s.city);
  const { listings, hoverPeekListingId, openHoverPeek } = useFilterStore();
  const [idx, setIdx] = useState(0);

  useEffect(() => setIdx(0), [hoverPeekListingId]);

  const item = listings.find(x => x.id === hoverPeekListingId);
  if (!item) return null;

  const photos = item.photos;
  const active = photos[idx % photos.length];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => openHoverPeek(null)}>
      <Pressable style={styles.backdrop} onPress={() => openHoverPeek(null)}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.media}>
            <RoomSchematic kind={active?.kind} />

            <View style={styles.topRow}>
              <Text style={styles.uploaderPill}>
                Uploaded by {active?.uploadedBy || 'Owner'} · Public
              </Text>
              <Pressable style={styles.closeBtn} onPress={() => openHoverPeek(null)}>
                <CloseIcon size={14} color={gray[900]} />
              </Pressable>
            </View>

            {photos.length > 1 && (
              <>
                <Pressable
                  style={[styles.stepBtn, styles.stepLeft]}
                  onPress={() => setIdx(p => (p - 1 + photos.length) % photos.length)}
                >
                  <ChevronLeftIcon size={15} color={gray[900]} />
                </Pressable>
                <Pressable
                  style={[styles.stepBtn, styles.stepRight]}
                  onPress={() => setIdx(p => (p + 1) % photos.length)}
                >
                  <ChevronRightIcon size={15} color={gray[900]} />
                </Pressable>
              </>
            )}

            <View style={styles.captionPill}>
              <Text style={styles.captionText}>
                {(idx % photos.length) + 1}/{photos.length} · {active?.label}
              </Text>
            </View>
          </View>

          <View style={styles.body}>
            <View style={styles.infoRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.sub}>
                  {item.locality}, {city} · {item.roomType} · {formatVacancyShort(item.vacancy)}
                </Text>
              </View>
              <Text style={styles.price}>{formatINR(item.price)}/mo</Text>
            </View>

            {onOpenDetail && (
              <Pressable
                style={styles.cta}
                onPress={() => {
                  const id = item.id;
                  openHoverPeek(null);
                  onOpenDetail(id);
                }}
              >
                <Text style={styles.ctaText}>Open Full Room Details</Text>
              </Pressable>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(24,24,27,0.56)', justifyContent: 'center', padding: 18 },
  card: { backgroundColor: gray.white, borderRadius: 26, borderWidth: 1, borderColor: gray[300], overflow: 'hidden' },
  media: { width: '100%', height: 220, backgroundColor: gray[200], borderBottomWidth: 1, borderColor: gray[200] },
  topRow: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  uploaderPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(24,24,27,0.9)', color: gray.white, fontSize: 10.5, fontWeight: '600', overflow: 'hidden' },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center' },
  stepBtn: { position: 'absolute', top: '44%', width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center', elevation: 3 },
  stepLeft: { left: 10 },
  stepRight: { right: 10 },
  captionPill: { position: 'absolute', bottom: 12, left: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.95)' },
  captionText: { fontSize: 11, fontWeight: '600', color: gray[900] },
  body: { padding: 16, gap: 12 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  title: { fontSize: 15, fontWeight: '700', color: gray[900] },
  sub: { fontSize: 12, color: gray[500], marginTop: 2 },
  price: { fontSize: 15, fontWeight: '700', color: gray[900] },
  cta: { height: 44, borderRadius: 999, backgroundColor: brand.primary, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: brand.onPrimary, fontSize: 13, fontWeight: '600' },
});