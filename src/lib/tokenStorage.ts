import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { isMockMode, assertRealSessionSafe } from '../mocks/mockConfig';

const ACCESS_TOKEN_KEY = 'roommitra.auth.access_token';
const REFRESH_TOKEN_KEY = 'roommitra.auth.refresh_token';

// Web fallback kept strictly in memory so tokens are never written to unencrypted web localStorage.
const webMemoryTokens = new Map<string, string>();

let cachedAccessToken: string | null = null;

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    webMemoryTokens.set(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return webMemoryTokens.get(key) ?? null;
  }
  return SecureStore.getItemAsync(key);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    webMemoryTokens.delete(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

const tokenListeners = new Set<() => void>();
export function subscribeTokenChanges(listener: () => void): () => void {
  tokenListeners.add(listener);
  return () => {
    tokenListeners.delete(listener);
  };
}
function notifyTokenChanges(): void {
  for (const listener of tokenListeners) {
    try {
      listener();
    } catch {
      /* Storage must not depend on realtime consumers. */
    }
  }
}

export const tokenStorage = {
  async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    if (isMockMode()) {
      (await import('../mocks/mockAuth')).mockTokens.save(accessToken, refreshToken);
      notifyTokenChanges();
      return;
    }
    if (
      accessToken.startsWith('roommitra-dev-mock-') ||
      refreshToken.startsWith('roommitra-dev-mock-')
    ) {
      throw new Error('Mock credentials cannot be persisted.');
    }
    assertRealSessionSafe();
    cachedAccessToken = accessToken;
    notifyTokenChanges();
    await Promise.all([
      setItem(ACCESS_TOKEN_KEY, accessToken),
      setItem(REFRESH_TOKEN_KEY, refreshToken),
    ]);
  },

  async getAccessToken(): Promise<string | null> {
    if (isMockMode()) return (await import('../mocks/mockAuth')).mockTokens.access();
    assertRealSessionSafe();
    if (cachedAccessToken) {
      return cachedAccessToken;
    }
    const stored = await getItem(ACCESS_TOKEN_KEY);
    cachedAccessToken = stored;
    return stored;
  },

  async getRefreshToken(): Promise<string | null> {
    if (isMockMode()) return (await import('../mocks/mockAuth')).mockTokens.refresh();
    assertRealSessionSafe();
    return getItem(REFRESH_TOKEN_KEY);
  },

  async clearTokens(): Promise<void> {
    if (isMockMode()) {
      (await import('../mocks/mockAuth')).mockTokens.clear();
      notifyTokenChanges();
      return;
    }
    assertRealSessionSafe();
    cachedAccessToken = null;
    await Promise.all([deleteItem(ACCESS_TOKEN_KEY), deleteItem(REFRESH_TOKEN_KEY)]);
    notifyTokenChanges();
  },
};
