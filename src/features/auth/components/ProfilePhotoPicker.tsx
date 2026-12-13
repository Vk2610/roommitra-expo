import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera } from 'lucide-react-native';
import { PublicImage } from '@/src/components/media/PublicImage';
import { gray } from '@/src/theme/colors';

interface Props {
  photoUri?: string | null;
  onPressUpload: () => void;
  note?: string | null;
}

export const ProfilePhotoPicker: React.FC<Props> = ({ photoUri, onPressUpload, note }) => (
  <View style={styles.wrapper}>
    <View style={styles.card}>
      <View style={styles.leftGroup}>
        <PublicImage
          uri={photoUri}
          width={44}
          height={44}
          borderRadius={22}
          variant="avatar"
          accessibilityLabel="Selected profile photo"
        />

        <View style={styles.textCol}>
          <Text style={styles.title}>
            Profile Photo <Text style={styles.optional}>(Optional)</Text>
          </Text>
          <Text style={styles.subtitle}>Shown on visits & inbox chats</Text>
        </View>
      </View>

      <Pressable
        onPress={onPressUpload}
        style={styles.uploadBtn}
        accessibilityRole="button"
        accessibilityLabel="Upload profile photo"
      >
        <Camera size={14} color={gray[800]} />
        <Text style={styles.uploadText}>Upload</Text>
      </Pressable>
    </View>
    {note ? <Text style={styles.note}>{note}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '700',
    color: gray[900],
  },
  optional: {
    fontWeight: '500',
    color: gray[400],
  },
  subtitle: {
    fontSize: 12,
    color: gray[500],
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  uploadText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[800],
  },
  note: {
    fontSize: 11.5,
    color: gray[600],
    paddingHorizontal: 4,
  },
});
