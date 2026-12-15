import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { isMockMode, assertRealSessionSafe } from '../mocks/mockConfig';

const ACCESS_TOKEN_KEY = 'roommitra.auth.access_token';
const REFRESH_TOKEN_KEY = 'roommitra.auth.refresh_token';

// Web fallback kept strictly in memory so tokens are never written to unencrypted web localStorage.
const webMemoryTokens = new Map<string, string>();

let cachedAccessToken: string | null = null;
// Advances synchronously at save/clear intent, including same-account sign-ins.
let sessionRevision = 0;
// Keep SecureStore writes/deletes ordered so an older operation cannot finish last.
let tokenWrites: Promise<void> = Promise.resolve();
export function getSessionRevision(): number { return sessionRevision; }
function writeTokens(write: () => Promise<void>): Promise<void> {
  const next = tokenWrites.then(write, write);
  tokenWrites = next.catch(() => {});
  return next;
}

async function settleTokenOperations(operations: Promise<void>[]): Promise<void> {
  const results = await Promise.allSettled(operations);
  // Propagate storage failures only after every write/delete has finished.
  for (const result of results) {
    if (result.status === 'rejected') throw result.reason;
  }
}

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
  captureAccessTokenForLogout(): Promise<string | null> {
    // Reserve a read before clearTokens enters the queue, without delaying local invalidation.
    const captured = tokenWrites.then(async () => {
      if (isMockMode()) return (await import('../mocks/mockAuth')).mockTokens.access();
      assertRealSessionSafe();
      return cachedAccessToken ?? getItem(ACCESS_TOKEN_KEY);
    });
    tokenWrites = captured.then(() => {}, () => {});
    return captured;
  },
  async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    const revision = ++sessionRevision;
    return writeTokens(async () => {
      if (revision !== sessionRevision) return;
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
      await settleTokenOperations([
        setItem(ACCESS_TOKEN_KEY, accessToken),
        setItem(REFRESH_TOKEN_KEY, refreshToken),
      ]);
      if (revision === sessionRevision) {
        cachedAccessToken = accessToken;
        notifyTokenChanges();
      }
    });
  },

  async getAccessToken(): Promise<string | null> {
    const revision = sessionRevision;
    await tokenWrites;
    if (revision !== sessionRevision) return tokenStorage.getAccessToken();
    if (isMockMode()) return (await import('../mocks/mockAuth')).mockTokens.access();
    assertRealSessionSafe();
    if (cachedAccessToken) {
      return cachedAccessToken;
    }
    const stored = await getItem(ACCESS_TOKEN_KEY);
    if (revision !== sessionRevision) return tokenStorage.getAccessToken();
    cachedAccessToken = stored;
    return stored;
  },

  async getRefreshToken(): Promise<string | null> {
    const revision = sessionRevision;
    await tokenWrites;
    if (revision !== sessionRevision) return tokenStorage.getRefreshToken();
    if (isMockMode()) return (await import('../mocks/mockAuth')).mockTokens.refresh();
    assertRealSessionSafe();
    const stored = await getItem(REFRESH_TOKEN_KEY);
    return revision === sessionRevision ? stored : tokenStorage.getRefreshToken();
  },

  async clearTokens(): Promise<void> {
    const revision = ++sessionRevision;
    return writeTokens(async () => {
      if (revision !== sessionRevision) return;
      if (isMockMode()) {
        (await import('../mocks/mockAuth')).mockTokens.clear();
        notifyTokenChanges();
        return;
      }
      assertRealSessionSafe();
      cachedAccessToken = null;
      await settleTokenOperations([deleteItem(ACCESS_TOKEN_KEY), deleteItem(REFRESH_TOKEN_KEY)]);
      notifyTokenChanges();
    });
  },
};
