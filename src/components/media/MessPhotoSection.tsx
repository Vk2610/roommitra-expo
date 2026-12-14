import React, { useEffect, useRef } from 'react';
import { uploadApi } from '@/src/lib/uploadClient';
import { MultiplePhotoPicker } from './MultiplePhotoPicker';
import { type UploadedPhotoMetadata, useBatchMediaUpload } from './useBatchMediaUpload';

export const MESS_PHOTO_LABELS = [
  'Meal / Thali',
  'Dining Area',
  'Menu',
  'Kitchen',
  'Other',
];

export type MessUploadedPhoto = UploadedPhotoMetadata;

export interface MessPhotoUploadState {
  selectedCount: number;
  uploadedCount: number;
  uploading: boolean;
  hasPendingOrFailed: boolean;
}

interface Props {
  onPhotosChange?: (photos: MessUploadedPhoto[]) => void;
  onUploadStateChange?: (state: MessPhotoUploadState) => void;
}

export const MessPhotoSection: React.FC<Props> = ({
  onPhotosChange,
  onUploadStateChange,
}) => {
  const {
    photos,
    uploading,
    uploadError,
    addFiles,
    replaceFile,
    removePhoto,
    selectLabel,
    selectCover,
    uploadPending,
  } = useBatchMediaUpload({
    maxPhotos: 4,
    defaultLabel: 'Meal / Thali',
    enableCoverSelection: true,
    uploadBatch: uploadApi.uploadMessPhotos,
    onUploadedChange: onPhotosChange,
  });

  const onUploadStateChangeRef = useRef(onUploadStateChange);
  onUploadStateChangeRef.current = onUploadStateChange;

  useEffect(() => {
    const uploadedCount = photos.filter(p => p.status === 'uploaded').length;
    const hasPendingOrFailed = photos.some(
      p => p.status === 'pending' || p.status === 'error'
    );
    onUploadStateChangeRef.current?.({
      selectedCount: photos.length,
      uploadedCount,
      uploading,
      hasPendingOrFailed,
    });
  }, [photos, uploading]);

  return (
    <MultiplePhotoPicker
      heading="Meal Photos *"
      supportingText="Add 1–4 photos of meals, dining area or menu. First photo is default cover."
      photos={photos}
      maxPhotos={4}
      enableLabels
      labelOptions={MESS_PHOTO_LABELS}
      enableCoverSelection
      uploading={uploading}
      uploadError={uploadError}
      onAddFiles={addFiles}
      onReplaceFile={replaceFile}
      onRemovePhoto={removePhoto}
      onSelectLabel={selectLabel}
      onSelectCover={selectCover}
      onUploadAll={uploadPending}
      onRetryUpload={uploadPending}
    />
  );
};
