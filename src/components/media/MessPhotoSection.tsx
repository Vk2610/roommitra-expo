import React from 'react';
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

interface Props {
  onPhotosChange?: (photos: MessUploadedPhoto[]) => void;
}

export const MessPhotoSection: React.FC<Props> = ({ onPhotosChange }) => {
  const {
    photos,
    uploading,
    uploadError,
    addFiles,
    replaceFile,
    removePhoto,
    selectLabel,
    uploadPending,
  } = useBatchMediaUpload({
    maxPhotos: 4,
    defaultLabel: 'Meal / Thali',
    enableCoverSelection: false,
    uploadBatch: uploadApi.uploadMessPhotos,
    onUploadedChange: onPhotosChange,
  });

  return (
    <MultiplePhotoPicker
      heading="Mess Photos"
      supportingText="Add photos of meals, dining facilities or menus (1–4 photos)."
      photos={photos}
      maxPhotos={4}
      enableLabels
      labelOptions={MESS_PHOTO_LABELS}
      enableCoverSelection={false}
      uploading={uploading}
      uploadError={uploadError}
      onAddFiles={addFiles}
      onReplaceFile={replaceFile}
      onRemovePhoto={removePhoto}
      onSelectLabel={selectLabel}
      onUploadAll={uploadPending}
      onRetryUpload={uploadPending}
    />
  );
};
