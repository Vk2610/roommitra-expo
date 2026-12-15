import { Platform } from 'react-native';
import { assertSessionRevision, getGraphQLEndpoint, GraphQLApiError, recoverAuthentication } from './graphqlClient';
import { getSessionRevision, tokenStorage } from './tokenStorage';
import { useAuthStore } from '../store/authStore';
import { isMockMode, assertRealSessionSafe, mockSessionEpoch } from '../mocks/mockConfig';

export interface UploadFile {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
  file?: File;
}

export interface MediaUploadResponse {
  mediaId: string;
  imageUrl: string;
  contentType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
}

export interface BatchMediaUploadResponse {
  count: number;
  photos: MediaUploadResponse[];
}

export interface ElectricityBillUploadResponse {
  electricityBillToken: string;
  contentType: string;
  sizeBytes: number;
  verificationStatus: string;
  expiresAt: string;
  privacyNote: string;
}

export class UploadError extends Error {
  constructor(message: string, public readonly status?: number, public readonly errorId?: string) {
    super(message);
    this.name = 'UploadError';
  }
}

export function validateUploadFile(file: UploadFile, bill = false): void {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (bill) allowed.push('application/pdf');
  if (!file.uri || !file.name || !allowed.includes(file.mimeType)) {
    throw new UploadError(bill ? 'Select a JPEG, PNG, WebP or PDF file.' : 'Select a JPEG, PNG or WebP image.');
  }
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > 5 * 1024 * 1024) {
    throw new UploadError('Each file must be nonempty and no larger than 5 MB.');
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function media(value: unknown): value is MediaUploadResponse {
  return record(value) && typeof value.mediaId === 'string' &&
    typeof value.imageUrl === 'string' && /^https?:\/\//.test(value.imageUrl) &&
    typeof value.contentType === 'string' && typeof value.sizeBytes === 'number' &&
    (value.width === null || typeof value.width === 'number') &&
    (value.height === null || typeof value.height === 'number');
}

function buildUploadEndpoint(path: string): string {
  const graphqlUrl = getGraphQLEndpoint().trim();
  const originMatch = graphqlUrl.match(/^(https?:\/\/[^/?#]+)/i);
  if (!originMatch) {
    throw new UploadError('Invalid server URL configuration.');
  }
  const cleanPath = path.replace(/^\/+/, '');
  return `${originMatch[1]}/api/uploads/${cleanPath}`;
}

interface MultipartResponse {
  status: number;
  ok: boolean;
  result: unknown;
}

class UploadTimeoutError extends Error {
  constructor() {
    super('Upload timed out.');
    this.name = 'UploadTimeoutError';
  }
}

function sendMultipartNative(
  endpoint: string,
  accessToken: string,
  body: FormData,
  timeoutMs: number,
): Promise<MultipartResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint);
    xhr.timeout = timeoutMs;
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('Accept', 'application/json');

    xhr.onload = () => {
      let parsed: unknown = null;
      if (xhr.responseText) {
        try {
          parsed = JSON.parse(xhr.responseText);
        } catch {
          parsed = null;
        }
      }
      resolve({
        status: xhr.status,
        ok: xhr.status >= 200 && xhr.status < 300,
        result: parsed,
      });
    };

    xhr.ontimeout = () => reject(new UploadTimeoutError());
    xhr.onabort = () => reject(new UploadTimeoutError());
    xhr.onerror = () => reject(new Error(xhr.responseText || 'Network request failed'));

    xhr.send(body as unknown as XMLHttpRequestBodyInit);
  });
}

async function sendMultipartWeb(
  endpoint: string,
  accessToken: string,
  body: FormData,
  timeoutMs: number,
): Promise<MultipartResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body,
      signal: controller.signal,
    });
    const result: unknown = await response.json().catch(() => null);
    return { status: response.status, ok: response.ok, result };
  } catch (error) {
    if (controller.signal.aborted) {
      throw new UploadTimeoutError();
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function upload(path: string, files: UploadFile[], plural: boolean, bill = false): Promise<unknown> {
  const revision = getSessionRevision();
  const expired = (message: string) => recoverAuthentication(new GraphQLApiError(message, {
    httpStatus: 401, sessionRevision: revision,
  }));
  if (files.length < 1 || files.length > (plural ? 4 : 1)) throw new UploadError('Select between 1 and 4 photos, or one document.');
  files.forEach(file => validateUploadFile(file, bill));
  if (isMockMode()) {
    const requestEpoch = mockSessionEpoch();
    const { mockUpload, MockApiError } = await import('../mocks/mockApi');
    try {
      const result = await mockUpload(path, files, plural, bill, requestEpoch);
      assertSessionRevision(revision);
      return result;
    } catch (error) {
      assertSessionRevision(revision);
      if (error instanceof MockApiError) {
        if (error.errorCode === 'UNAUTHENTICATED' || error.httpStatus === 401) expired(error.message);
        throw new UploadError(error.message, error.httpStatus);
      }
      throw error;
    }
  }
  assertRealSessionSafe();
  const accessToken = await tokenStorage.getAccessToken();
  assertSessionRevision(revision);
  const sessionUser = useAuthStore.getState().user;
  if (!accessToken || accessToken.startsWith('roommitra-dev-mock-')) {
    expired('Please log in to upload files.');
    throw new UploadError('Please log in to upload files.', 401);
  }
  const body = new FormData();
  for (const file of files) {
    if (Platform.OS === 'web') {
      if (!file.file) throw new UploadError('Please select the file again.');
      body.append(plural ? 'files' : 'file', file.file, file.name);
    } else {
      body.append(plural ? 'files' : 'file', { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
    }
  }

  try {
    const endpoint = buildUploadEndpoint(path);
    const { status, ok, result } = Platform.OS === 'web'
      ? await sendMultipartWeb(endpoint, accessToken, body, 60000)
      : await sendMultipartNative(endpoint, accessToken, body, 60000);

    assertSessionRevision(revision);
    if (useAuthStore.getState().user?.id !== sessionUser?.id ||
      (await tokenStorage.getAccessToken()) !== accessToken) {
      throw new UploadError('Your session changed. Please select the files again.');
    }
    if (status === 401) {
      expired('Your session expired. Please log in again.');
      throw new UploadError('Your session expired. Please log in again.', 401);
    }
    if (!ok) {
      if (__DEV__) {
        console.warn('[uploadClient] Upload HTTP error:', status, endpoint, result);
      }
      const message = status === 413 ? 'Files exceed the upload size limit.' :
        status === 403 ? 'You do not have permission to upload this file.' :
        status >= 500 ? 'Upload failed. Please try again.' :
        record(result) && typeof result.message === 'string' ? result.message : 'Could not upload this file.';
      throw new UploadError(message, status,
        record(result) && typeof result.errorId === 'string' ? result.errorId : undefined);
    }
    return result;
  } catch (error) {
    if (error instanceof UploadError || error instanceof GraphQLApiError) throw error;
    if (__DEV__) {
      console.warn('[uploadClient] Upload failed:', error);
    }
    throw new UploadError(error instanceof UploadTimeoutError
      ? 'Upload timed out. Please retry.'
      : 'Unable to upload. Check your connection and select the file again if needed.');
  }
}

export const uploadApi = {
  async uploadProfilePhoto(file: UploadFile): Promise<MediaUploadResponse> {
    const result = await upload('profile-photo', [file], false);
    if (!media(result)) throw new UploadError('The server returned an invalid photo response.');
    return result;
  },
  async uploadRoomPhotos(files: UploadFile[]): Promise<BatchMediaUploadResponse> {
    return batch('room-photos', files);
  },
  async uploadMessPhotos(files: UploadFile[]): Promise<BatchMediaUploadResponse> {
    return batch('mess-photos', files);
  },
  async uploadElectricityBill(file: UploadFile): Promise<ElectricityBillUploadResponse> {
    const result = await upload('electricity-bill', [file], false, true);
    if (!record(result) || typeof result.electricityBillToken !== 'string' ||
      typeof result.contentType !== 'string' || typeof result.sizeBytes !== 'number' ||
      typeof result.verificationStatus !== 'string' || typeof result.expiresAt !== 'string' ||
      !Number.isFinite(Date.parse(result.expiresAt)) || typeof result.privacyNote !== 'string') {
      throw new UploadError('The server returned an invalid document response.');
    }
    return {
      electricityBillToken: result.electricityBillToken,
      contentType: result.contentType,
      sizeBytes: result.sizeBytes,
      verificationStatus: result.verificationStatus,
      expiresAt: result.expiresAt,
      privacyNote: result.privacyNote,
    };
  },
};

async function batch(path: string, files: UploadFile[]): Promise<BatchMediaUploadResponse> {
  const result = await upload(path, files, true);
  if (!record(result) || !Array.isArray(result.photos) || !result.photos.every(media) ||
    result.count !== result.photos.length || result.count !== files.length) {
    throw new UploadError('The server returned an invalid photo batch.');
  }
  return { count: result.photos.length, photos: result.photos };
}
