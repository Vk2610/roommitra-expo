import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { UploadError, type UploadFile, validateUploadFile } from './uploadClient';

const MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const BILL_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export type MediaPickOutcome =
  | { status: 'cancelled' }
  | { status: 'success'; files: UploadFile[] };

// Registry for volatile sensitive state (such as electricity bill tokens) cleared on logout.
const sensitiveClearListeners = new Set<() => void>();

export function registerSensitiveDraftClear(listener: () => void): () => void {
  sensitiveClearListeners.add(listener);
  return () => {
    sensitiveClearListeners.delete(listener);
  };
}

export function clearAllSensitiveDrafts(): void {
  sensitiveClearListeners.forEach(listener => {
    try {
      listener();
    } catch {
      // Ignore cleanup errors during logout.
    }
  });
}

function inferMimeFromNameOrUri(nameOrUri: string): string {
  const lower = nameOrUri.split('?')[0].toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return '';
}

function normalizeMimeType(rawMime: string | null | undefined, nameOrUri: string): string {
  const cleaned = rawMime?.trim().toLowerCase() ?? '';
  if (cleaned === 'image/jpg') return 'image/jpeg';
  if (cleaned) return cleaned;
  return inferMimeFromNameOrUri(nameOrUri);
}

function extensionForMime(mimeType: string): string {
  switch (mimeType) {
    case 'image/jpeg':
      return '.jpg';
    case 'image/png':
      return '.png';
    case 'image/webp':
      return '.webp';
    case 'application/pdf':
      return '.pdf';
    default:
      return '';
  }
}

function resolveFileName(
  rawName: string | null | undefined,
  uri: string,
  mimeType: string,
  fallbackBase: string
): string {
  const fromUri = uri.split('?')[0].split('/').pop() ?? '';
  const candidate = (rawName || fromUri || fallbackBase).trim();
  if (!candidate) {
    return `${fallbackBase}${extensionForMime(mimeType)}`;
  }
  if (candidate.includes('.')) return candidate;
  return `${candidate}${extensionForMime(mimeType)}`;
}

async function resolveFileSize(
  reportedSize: number | null | undefined,
  uri: string,
  webFile?: File
): Promise<number> {
  if (typeof reportedSize === 'number' && Number.isFinite(reportedSize) && reportedSize > 0) {
    return reportedSize;
  }
  if (webFile && Number.isFinite(webFile.size) && webFile.size > 0) {
    return webFile.size;
  }
  if (Platform.OS === 'web') {
    return 0;
  }
  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    return Number.isFinite(blob.size) ? blob.size : 0;
  } catch {
    return 0;
  }
}

async function normalizeImageAsset(
  asset: ImagePicker.ImagePickerAsset,
  index: number
): Promise<UploadFile> {
  if (!asset.uri) {
    throw new UploadError('Selected photo is missing a file path. Please try another photo.');
  }

  const mimeType = normalizeMimeType(asset.mimeType, asset.fileName ?? asset.uri);
  if (!IMAGE_MIME_TYPES.has(mimeType)) {
    throw new UploadError('Unsupported image format. Select a JPEG, PNG or WebP image.');
  }

  const name = resolveFileName(asset.fileName, asset.uri, mimeType, `photo-${Date.now()}-${index}`);
  const webFile = (asset as ImagePicker.ImagePickerAsset & { file?: File }).file;
  const size = await resolveFileSize(asset.fileSize, asset.uri, webFile);

  if (!Number.isFinite(size) || size <= 0) {
    throw new UploadError('Could not read the selected image size. Please choose another photo.');
  }
  if (size > MAX_BYTES) {
    throw new UploadError('Selected image exceeds the 5 MB size limit.');
  }

  const uploadFile: UploadFile = {
    uri: asset.uri,
    name,
    mimeType,
    size,
    ...(webFile ? { file: webFile } : {}),
  };

  validateUploadFile(uploadFile, false);
  return uploadFile;
}

export async function pickImageFromCamera(): Promise<MediaPickOutcome> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new UploadError(
      'Camera permission is required to take a photo. Please allow camera access in device settings.'
    );
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.85,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return { status: 'cancelled' };
  }

  const file = await normalizeImageAsset(result.assets[0], 0);
  return { status: 'success', files: [file] };
}

export async function pickImagesFromGallery(options?: {
  allowsMultipleSelection?: boolean;
  selectionLimit?: number;
}): Promise<MediaPickOutcome> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new UploadError(
      'Photo library permission is required to choose photos. Please allow media access in device settings.'
    );
  }

  const allowMultiple = Boolean(options?.allowsMultipleSelection);
  const limit = allowMultiple ? Math.max(1, options?.selectionLimit ?? 4) : 1;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: allowMultiple,
    selectionLimit: limit,
    quality: 0.85,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return { status: 'cancelled' };
  }

  const cappedAssets = result.assets.slice(0, limit);
  const files: UploadFile[] = [];
  for (let i = 0; i < cappedAssets.length; i++) {
    files.push(await normalizeImageAsset(cappedAssets[i], i));
  }

  return { status: 'success', files };
}

export async function pickElectricityBillDocument(): Promise<MediaPickOutcome> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return { status: 'cancelled' };
  }

  const asset = result.assets[0];
  if (!asset.uri) {
    throw new UploadError('Selected document is missing a file path. Please try again.');
  }

  const mimeType = normalizeMimeType(asset.mimeType, asset.name ?? asset.uri);
  if (!BILL_MIME_TYPES.has(mimeType)) {
    throw new UploadError('Unsupported format. Select a JPEG, PNG, WebP or PDF file.');
  }

  const name = resolveFileName(asset.name, asset.uri, mimeType, `document-${Date.now()}`);
  const size = await resolveFileSize(asset.size, asset.uri, asset.file);

  if (!Number.isFinite(size) || size <= 0) {
    throw new UploadError('Could not read the selected file size. Please select another file.');
  }
  if (size > MAX_BYTES) {
    throw new UploadError('Selected document exceeds the 5 MB size limit.');
  }

  const uploadFile: UploadFile = {
    uri: asset.uri,
    name,
    mimeType,
    size,
    ...(asset.file ? { file: asset.file } : {}),
  };

  validateUploadFile(uploadFile, true);
  return { status: 'success', files: [uploadFile] };
}
