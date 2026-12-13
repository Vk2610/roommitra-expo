import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type BatchMediaUploadResponse,
  UploadError,
  type UploadFile,
} from '@/src/lib/uploadClient';
import type { SelectedPhotoItem } from './MultiplePhotoPicker';
import { registerSensitiveDraftClear } from '@/src/lib/mediaPickers';

export interface UploadedPhotoMetadata {
  localId: string;
  mediaId: string;
  imageUrl: string;
  label?: string;
  isCover: boolean;
}

interface Options {
  maxPhotos?: number;
  defaultLabel?: string;
  enableCoverSelection?: boolean;
  uploadBatch: (files: UploadFile[]) => Promise<BatchMediaUploadResponse>;
  onUploadedChange?: (photos: UploadedPhotoMetadata[]) => void;
}

function createPhotoId(index: number): string {
  return `photo-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

function extractUploadedMetadata(items: SelectedPhotoItem[]): UploadedPhotoMetadata[] {
  return items
    .filter(
      (item): item is SelectedPhotoItem & { mediaId: string; imageUrl: string } =>
        item.status === 'uploaded' && Boolean(item.mediaId && item.imageUrl)
    )
    .map(item => ({
      localId: item.id,
      mediaId: item.mediaId,
      imageUrl: item.imageUrl,
      label: item.label,
      isCover: Boolean(item.isCover),
    }));
}

export function useBatchMediaUpload({
  maxPhotos = 4,
  defaultLabel,
  enableCoverSelection = false,
  uploadBatch,
  onUploadedChange,
}: Options) {
  const [photos, setPhotos] = useState<SelectedPhotoItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const photosRef = useRef<SelectedPhotoItem[]>(photos);
  photosRef.current = photos;

  const requestSeqRef = useRef(0);
  const busyRef = useRef(false);
  const onUploadedChangeRef = useRef(onUploadedChange);
  onUploadedChangeRef.current = onUploadedChange;

  const commitPhotos = useCallback((updater: (prev: SelectedPhotoItem[]) => SelectedPhotoItem[]) => {
    setPhotos(prev => {
      const next = updater(prev);
      photosRef.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    onUploadedChangeRef.current?.(extractUploadedMetadata(photos));
  }, [photos]);

  useEffect(() => {
    const unregister = registerSensitiveDraftClear(() => {
      requestSeqRef.current += 1;
      setPhotos([]);
      setUploading(false);
      onUploadedChangeRef.current?.([]);
    });
    return () => {
      unregister();
      requestSeqRef.current += 1;
    };
  }, []);

  const addFiles = useCallback(
    (files: UploadFile[]) => {
      setUploadError(null);
      commitPhotos(prev => {
        const remaining = Math.max(0, maxPhotos - prev.length);
        const accepted = files.slice(0, remaining);
        const hasExistingCover = prev.some(p => p.isCover);

        const additions: SelectedPhotoItem[] = accepted.map((file, idx) => ({
          id: createPhotoId(idx),
          file,
          label: defaultLabel,
          isCover: enableCoverSelection ? !hasExistingCover && idx === 0 : false,
          status: 'pending',
        }));

        return [...prev, ...additions];
      });
    },
    [commitPhotos, defaultLabel, enableCoverSelection, maxPhotos]
  );

  const replaceFile = useCallback(
    (photoId: string, file: UploadFile) => {
      requestSeqRef.current += 1;
      setUploadError(null);
      commitPhotos(prev =>
        prev.map(item =>
          item.id === photoId
            ? {
                ...item,
                file,
                mediaId: undefined,
                imageUrl: undefined,
                status: 'pending',
              }
            : item
        )
      );
    },
    [commitPhotos]
  );

  const removePhoto = useCallback(
    (photoId: string) => {
      requestSeqRef.current += 1;
      setUploadError(null);
      commitPhotos(prev => {
        const remaining = prev.filter(item => item.id !== photoId);
        if (enableCoverSelection && remaining.length > 0 && !remaining.some(p => p.isCover)) {
          return remaining.map((item, idx) => (idx === 0 ? { ...item, isCover: true } : item));
        }
        return remaining;
      });
    },
    [commitPhotos, enableCoverSelection]
  );

  const selectLabel = useCallback(
    (photoId: string, label: string) => {
      commitPhotos(prev =>
        prev.map(item => (item.id === photoId ? { ...item, label } : item))
      );
    },
    [commitPhotos]
  );

  const selectCover = useCallback(
    (photoId: string) => {
      if (!enableCoverSelection) return;
      commitPhotos(prev =>
        prev.map(item => ({
          ...item,
          isCover: item.id === photoId,
        }))
      );
    },
    [commitPhotos, enableCoverSelection]
  );

  const uploadPending = useCallback(async () => {
    if (busyRef.current) return;

    const currentPhotos = photosRef.current;
    const pendingItems = currentPhotos.filter(item => item.status !== 'uploaded');
    if (pendingItems.length === 0) return;

    const pendingIds = pendingItems.map(item => item.id);
    const pendingIdSet = new Set(pendingIds);
    const requestSeq = ++requestSeqRef.current;
    busyRef.current = true;

    setUploadError(null);
    setUploading(true);
    commitPhotos(prev =>
      prev.map(item => (pendingIdSet.has(item.id) ? { ...item, status: 'uploading' } : item))
    );

    try {
      const response = await uploadBatch(pendingItems.map(item => item.file));
      if (requestSeqRef.current !== requestSeq) return;

      // UploadService.uploadBatchPhotos appends responses in its input-list iteration order.
      const resultById = new Map(
        pendingIds.map((id, idx) => [id, response.photos[idx]])
      );

      commitPhotos(prev =>
        prev.map(item => {
          const uploaded = resultById.get(item.id);
          if (!uploaded) return item;
          return {
            ...item,
            mediaId: uploaded.mediaId,
            imageUrl: uploaded.imageUrl,
            status: 'uploaded',
          };
        })
      );
    } catch (err) {
      if (requestSeqRef.current !== requestSeq) return;
      const message =
        err instanceof UploadError ? err.message : 'Unable to upload photos. Please retry.';
      setUploadError(message);
      commitPhotos(prev =>
        prev.map(item => (pendingIdSet.has(item.id) ? { ...item, status: 'error' } : item))
      );
    } finally {
      busyRef.current = false;
      setUploading(false);
    }
  }, [commitPhotos, uploadBatch, uploading]);

  return {
    photos,
    uploading,
    uploadError,
    addFiles,
    replaceFile,
    removePhoto,
    selectLabel,
    selectCover,
    uploadPending,
  };
}
