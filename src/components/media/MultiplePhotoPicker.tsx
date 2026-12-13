import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  RefreshCw,
  Star,
  Tag,
  X,
} from 'lucide-react-native';
import { pickImageFromCamera, pickImagesFromGallery } from '@/src/lib/mediaPickers';
import { UploadError, type UploadFile } from '@/src/lib/uploadClient';
import { gray } from '@/src/theme/colors';
import { PhotoSourceSelector } from './PhotoSourceSelector';
import { PublicImage } from './PublicImage';

export type PhotoUploadStatus = 'pending' | 'uploading' | 'uploaded' | 'error';

export interface SelectedPhotoItem {
  id: string;
  file: UploadFile;
  label?: string;
  isCover?: boolean;
  mediaId?: string;
  imageUrl?: string;
  status: PhotoUploadStatus;
}

interface Props {
  heading?: string;
  supportingText?: string;
  photos: SelectedPhotoItem[];
  maxPhotos?: number;
  enableLabels?: boolean;
  labelOptions?: string[];
  enableCoverSelection?: boolean;
  uploading?: boolean;
  uploadError?: string | null;
  onAddFiles: (files: UploadFile[]) => void;
  onReplaceFile: (photoId: string, file: UploadFile) => void;
  onRemovePhoto: (photoId: string) => void;
  onSelectLabel?: (photoId: string, label: string) => void;
  onSelectCover?: (photoId: string) => void;
  onUploadAll?: () => void;
  onRetryUpload?: () => void;
}

export const MultiplePhotoPicker: React.FC<Props> = ({
  heading = 'Photos',
  supportingText = 'Add up to 4 photos.',
  photos,
  maxPhotos = 4,
  enableLabels = false,
  labelOptions = [],
  enableCoverSelection = false,
  uploading = false,
  uploadError,
  onAddFiles,
  onReplaceFile,
  onRemovePhoto,
  onSelectLabel,
  onSelectCover,
  onUploadAll,
  onRetryUpload,
}) => {
  const [sourceModalVisible, setSourceModalVisible] = useState(false);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);
  const [labelTargetId, setLabelTargetId] = useState<string | null>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);

  const remainingSlots = Math.max(0, maxPhotos - photos.length);
  const canAddMore = remainingSlots > 0 && !uploading;
  const hasPendingOrFailed = photos.some(p => p.status === 'pending' || p.status === 'error');
  const allUploaded = photos.length > 0 && photos.every(p => p.status === 'uploaded');

  const openAddPicker = () => {
    if (!canAddMore) return;
    setPickerError(null);
    setReplaceTargetId(null);
    setSourceModalVisible(true);
  };

  const openReplacePicker = (photoId: string) => {
    if (uploading) return;
    setPickerError(null);
    setReplaceTargetId(photoId);
    setSourceModalVisible(true);
  };

  const handleCamera = async () => {
    try {
      const outcome = await pickImageFromCamera();
      if (outcome.status !== 'success') return;
      if (replaceTargetId) {
        onReplaceFile(replaceTargetId, outcome.files[0]);
      } else {
        onAddFiles(outcome.files.slice(0, remainingSlots));
      }
      setPickerError(null);
    } catch (err) {
      setPickerError(
        err instanceof UploadError ? err.message : 'Unable to capture photo. Please try again.'
      );
    } finally {
      setReplaceTargetId(null);
    }
  };

  const handleGallery = async () => {
    try {
      const isReplacing = Boolean(replaceTargetId);
      const outcome = await pickImagesFromGallery({
        allowsMultipleSelection: !isReplacing && remainingSlots > 1,
        selectionLimit: isReplacing ? 1 : remainingSlots,
      });
      if (outcome.status !== 'success') return;
      if (replaceTargetId) {
        onReplaceFile(replaceTargetId, outcome.files[0]);
      } else {
        onAddFiles(outcome.files.slice(0, remainingSlots));
      }
      setPickerError(null);
    } catch (err) {
      setPickerError(
        err instanceof UploadError ? err.message : 'Unable to select photos. Please try again.'
      );
    } finally {
      setReplaceTargetId(null);
    }
  };

  const combinedError = pickerError || uploadError;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.headerTextCol}>
          <Text style={styles.heading}>{heading}</Text>
          <Text style={styles.supporting}>{supportingText}</Text>
        </View>
        <View style={styles.counterPill}>
          <Text style={styles.counterText}>
            {photos.length}/{maxPhotos}
          </Text>
        </View>
      </View>

      <View style={styles.grid}>
        {photos.map(item => {
          const displayUri = item.imageUrl || item.file.uri;
          return (
            <View key={item.id} style={styles.card}>
              <View style={styles.previewWrap}>
                <PublicImage
                  uri={displayUri}
                  width="100%"
                  height={128}
                  borderRadius={12}
                  accessibilityLabel={item.label || item.file.name}
                />

                {item.isCover && enableCoverSelection ? (
                  <View style={styles.coverBadge}>
                    <Star size={10} color={gray.white} fill={gray.white} />
                    <Text style={styles.coverBadgeText}>Cover</Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={() => onRemovePhoto(item.id)}
                  disabled={uploading}
                  style={[styles.removeBtn, uploading && styles.disabledControl]}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.file.name}`}
                  hitSlop={6}
                >
                  <X size={13} color={gray.white} />
                </Pressable>

                {item.status === 'uploading' ? (
                  <View style={styles.statusOverlay}>
                    <ActivityIndicator size="small" color={gray.white} />
                    <Text style={styles.statusOverlayText}>Uploading…</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.cardMeta}>
                <View style={styles.statusRow}>
                  {item.status === 'uploaded' ? (
                    <View style={styles.statusChip}>
                      <CheckCircle2 size={12} color={gray[900]} />
                      <Text style={styles.statusChipText}>Uploaded</Text>
                    </View>
                  ) : item.status === 'error' ? (
                    <View style={styles.statusChip}>
                      <AlertCircle size={12} color={gray[900]} />
                      <Text style={styles.statusChipText}>Failed</Text>
                    </View>
                  ) : (
                    <Text style={styles.pendingText} numberOfLines={1}>
                      {item.status === 'uploading' ? 'Uploading…' : 'Ready to upload'}
                    </Text>
                  )}

                  <Pressable
                    onPress={() => openReplacePicker(item.id)}
                    disabled={uploading}
                    accessibilityRole="button"
                    accessibilityLabel={`Replace ${item.file.name}`}
                  >
                    <Text style={[styles.replaceLink, uploading && styles.disabledControl]}>
                      Replace
                    </Text>
                  </Pressable>
                </View>

                {enableLabels && onSelectLabel ? (
                  <Pressable
                    onPress={() => setLabelTargetId(item.id)}
                    disabled={uploading}
                    style={styles.metaActionBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Select label for ${item.file.name}`}
                  >
                    <Tag size={12} color={gray[700]} />
                    <Text style={styles.metaActionText} numberOfLines={1}>
                      {item.label || 'Add label'}
                    </Text>
                  </Pressable>
                ) : null}

                {enableCoverSelection && onSelectCover && !item.isCover ? (
                  <Pressable
                    onPress={() => onSelectCover(item.id)}
                    disabled={uploading}
                    style={styles.metaActionBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Set ${item.file.name} as cover photo`}
                  >
                    <Star size={12} color={gray[700]} />
                    <Text style={styles.metaActionText}>Set as cover</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        })}

        {photos.length < maxPhotos ? (
          <Pressable
            onPress={openAddPicker}
            disabled={!canAddMore}
            style={[styles.addTile, !canAddMore && styles.disabledControl]}
            accessibilityRole="button"
            accessibilityLabel="Add photo"
            accessibilityState={{ disabled: !canAddMore }}
          >
            <View style={styles.addIconCircle}>
              <Plus size={20} color={gray[900]} />
            </View>
            <Text style={styles.addTitle}>Add Photo</Text>
            <Text style={styles.addHint}>JPEG, PNG, WebP · ≤5 MB</Text>
          </Pressable>
        ) : null}
      </View>

      {combinedError ? (
        <View style={styles.errorBox}>
          <AlertCircle size={15} color={gray[900]} />
          <Text style={styles.errorText}>{combinedError}</Text>
        </View>
      ) : null}

      {photos.length > 0 && onUploadAll && hasPendingOrFailed ? (
        <Pressable
          onPress={uploadError && onRetryUpload ? onRetryUpload : onUploadAll}
          disabled={uploading}
          style={[styles.uploadActionBtn, uploading && styles.disabledControl]}
          accessibilityRole="button"
        >
          {uploading ? (
            <ActivityIndicator size="small" color={gray.white} />
          ) : uploadError ? (
            <RefreshCw size={15} color={gray.white} />
          ) : null}
          <Text style={styles.uploadActionText}>
            {uploading
              ? 'Uploading photos…'
              : uploadError
                ? 'Retry Upload'
                : `Upload ${photos.length} ${photos.length === 1 ? 'Photo' : 'Photos'}`}
          </Text>
        </Pressable>
      ) : null}

      {allUploaded ? (
        <View style={styles.successBanner}>
          <CheckCircle2 size={15} color={gray[900]} />
          <Text style={styles.successText}>
            {photos.length} {photos.length === 1 ? 'photo' : 'photos'} uploaded successfully.
          </Text>
        </View>
      ) : null}

      <PhotoSourceSelector
        visible={sourceModalVisible}
        title={replaceTargetId ? 'Replace Photo' : 'Add Photo'}
        subtitle="JPEG, PNG or WebP · Max 5 MB per photo"
        onSelectCamera={handleCamera}
        onSelectGallery={handleGallery}
        onClose={() => {
          setSourceModalVisible(false);
          setReplaceTargetId(null);
        }}
      />

      <Modal
        visible={Boolean(labelTargetId)}
        transparent
        animationType="fade"
        onRequestClose={() => setLabelTargetId(null)}
      >
        <Pressable style={styles.labelBackdrop} onPress={() => setLabelTargetId(null)}>
          <Pressable style={styles.labelSheet} onPress={() => {}}>
            <Text style={styles.labelModalTitle}>Select Photo Label</Text>
            <ScrollView style={styles.labelList} showsVerticalScrollIndicator={false}>
              {labelOptions.map(option => {
                const currentItem = photos.find(p => p.id === labelTargetId);
                const selected = currentItem?.label === option;
                return (
                  <Pressable
                    key={option}
                    onPress={() => {
                      if (labelTargetId && onSelectLabel) {
                        onSelectLabel(labelTargetId, option);
                      }
                      setLabelTargetId(null);
                    }}
                    style={[styles.labelOption, selected && styles.labelOptionSelected]}
                  >
                    <Text
                      style={[styles.labelOptionText, selected && styles.labelOptionTextSelected]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  heading: {
    fontSize: 16,
    fontWeight: '700',
    color: gray[900],
  },
  supporting: {
    fontSize: 12.5,
    color: gray[500],
  },
  counterPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  counterText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[800],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  card: {
    width: '48%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    padding: 8,
    gap: 8,
  },
  previewWrap: {
    position: 'relative',
  },
  coverBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    backgroundColor: gray[900],
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  coverBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: gray.white,
  },
  removeBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(24,24,27,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 12,
    backgroundColor: 'rgba(24,24,27,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  statusOverlayText: {
    fontSize: 11,
    fontWeight: '600',
    color: gray.white,
  },
  cardMeta: {
    gap: 6,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: gray[900],
  },
  pendingText: {
    fontSize: 11,
    color: gray[500],
    flex: 1,
  },
  replaceLink: {
    fontSize: 11.5,
    fontWeight: '700',
    color: gray[900],
    textDecorationLine: 'underline',
  },
  metaActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  metaActionText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: gray[800],
    flex: 1,
  },
  addTile: {
    width: '48%',
    minHeight: 174,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: gray[300],
    backgroundColor: gray[50],
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    gap: 6,
  },
  addIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: gray[900],
  },
  addHint: {
    fontSize: 11,
    color: gray[500],
    textAlign: 'center',
  },
  disabledControl: {
    opacity: 0.5,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[900],
    backgroundColor: gray[100],
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[900],
  },
  uploadActionBtn: {
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: gray[900],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  uploadActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: gray.white,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  successText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[800],
  },
  labelBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.48)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  labelSheet: {
    backgroundColor: gray.white,
    borderRadius: 20,
    padding: 18,
    gap: 12,
    maxHeight: '60%',
  },
  labelModalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: gray[900],
  },
  labelList: {
    maxHeight: 280,
  },
  labelOption: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    marginBottom: 8,
  },
  labelOptionSelected: {
    backgroundColor: gray[900],
    borderColor: gray[900],
  },
  labelOptionText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: gray[900],
  },
  labelOptionTextSelected: {
    color: gray.white,
  },
});
