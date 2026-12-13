import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, FileText, Image as ImageIcon } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';

interface Props {
  visible: boolean;
  title?: string;
  subtitle?: string;
  allowDocument?: boolean;
  onSelectCamera: () => void;
  onSelectGallery: () => void;
  onSelectDocument?: () => void;
  onClose: () => void;
}

export const PhotoSourceSelector: React.FC<Props> = ({
  visible,
  title = 'Select Photo Source',
  subtitle,
  allowDocument = false,
  onSelectCamera,
  onSelectGallery,
  onSelectDocument,
  onClose,
}) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <Pressable style={styles.backdrop} onPress={onClose}>
      <Pressable style={styles.sheet} onPress={() => {}}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>

        <View style={styles.options}>
          <Pressable
            style={styles.optionRow}
            onPress={() => {
              onClose();
              onSelectCamera();
            }}
            accessibilityRole="button"
            accessibilityLabel="Take Photo"
          >
            <View style={styles.iconCircle}>
              <Camera size={18} color={gray[900]} />
            </View>
            <View style={styles.optionTextCol}>
              <Text style={styles.optionTitle}>Take Photo</Text>
              <Text style={styles.optionSub}>Use your device camera</Text>
            </View>
          </Pressable>

          <Pressable
            style={styles.optionRow}
            onPress={() => {
              onClose();
              onSelectGallery();
            }}
            accessibilityRole="button"
            accessibilityLabel="Choose from Gallery"
          >
            <View style={styles.iconCircle}>
              <ImageIcon size={18} color={gray[900]} />
            </View>
            <View style={styles.optionTextCol}>
              <Text style={styles.optionTitle}>Choose from Gallery</Text>
              <Text style={styles.optionSub}>JPEG, PNG or WebP up to 5 MB</Text>
            </View>
          </Pressable>

          {allowDocument && onSelectDocument ? (
            <Pressable
              style={styles.optionRow}
              onPress={() => {
                onClose();
                onSelectDocument();
              }}
              accessibilityRole="button"
              accessibilityLabel="Choose PDF or Document"
            >
              <View style={styles.iconCircle}>
                <FileText size={18} color={gray[900]} />
              </View>
              <View style={styles.optionTextCol}>
                <Text style={styles.optionTitle}>Choose PDF Document</Text>
                <Text style={styles.optionSub}>PDF, JPEG, PNG or WebP up to 5 MB</Text>
              </View>
            </Pressable>
          ) : null}
        </View>

        <Pressable
          style={styles.cancelBtn}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Cancel"
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </Pressable>
    </Pressable>
  </Modal>
);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.48)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: gray.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 28,
    gap: 14,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: gray[300],
    alignSelf: 'center',
  },
  header: {
    gap: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: gray[900],
  },
  subtitle: {
    fontSize: 12.5,
    color: gray[500],
  },
  options: {
    gap: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTextCol: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: gray[900],
  },
  optionSub: {
    fontSize: 12,
    color: gray[500],
  },
  cancelBtn: {
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: gray[900],
  },
});
