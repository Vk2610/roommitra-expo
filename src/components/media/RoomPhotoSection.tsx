import React from 'react';
import { uploadApi } from '@/src/lib/uploadClient';
import { MultiplePhotoPicker } from './MultiplePhotoPicker';
import { type UploadedPhotoMetadata, useBatchMediaUpload } from './useBatchMediaUpload';

export const ROOM_PHOTO_LABELS = [
  'Bedroom',
  'Washroom',
  'Kitchen',
  'Balcony',
  'Living Room',
  'Exterior',
  'Other',
];

export type RoomUploadedPhoto = UploadedPhotoMetadata;

interface Props {
  onPhotosChange?: (photos: RoomUploadedPhoto[]) => void;
}

export const RoomPhotoSection: React.FC<Props> = ({ onPhotosChange }) => {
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
    defaultLabel: 'Bedroom',
    enableCoverSelection: true,
    uploadBatch: uploadApi.uploadRoomPhotos,
    onUploadedChange: onPhotosChange,
  });

  return (
    <MultiplePhotoPicker
      heading="Property Photos"
      supportingText="Add clear photos of your property (1–4 photos)."
      photos={photos}
      maxPhotos={4}
      enableLabels
      labelOptions={ROOM_PHOTO_LABELS}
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
