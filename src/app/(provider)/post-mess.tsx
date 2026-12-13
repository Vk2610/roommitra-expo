import React, { useState } from 'react';
import type { MessUploadedPhoto } from '@/src/components/media/MessPhotoSection';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { MessPhotoSection } from '@/src/components/media/MessPhotoSection';
import { gray } from '@/src/theme/colors';

export default function PostMessRoute() {
  const [photos, setPhotos] = useState<MessUploadedPhoto[]>([]);
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          style={styles.backBtn}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={20} color={gray[900]} />
        </Pressable>
        <Text style={styles.title}>Post a Mess</Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.previewBanner}>
          <Text style={styles.previewTitle}>Phase 2 Media Preview</Text>
          <Text style={styles.previewSub}>
            Reusable mess photo upload ready for Phase 4 mess listing submission.
          </Text>
        </View>

        <MessPhotoSection onPhotosChange={setPhotos} />
        <Text>{photos.length} photos uploaded</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray.white },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: { width: 38 },
  title: { fontSize: 17, fontWeight: '800', color: gray[900] },
  body: { padding: 18, gap: 20, paddingBottom: 40 },
  previewBanner: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 12,
    gap: 2,
  },
  previewTitle: { fontSize: 13, fontWeight: '700', color: gray[900] },
  previewSub: { fontSize: 12, color: gray[600] },
});
