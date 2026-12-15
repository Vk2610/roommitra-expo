import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { getSessionRevision, tokenStorage } from './tokenStorage';
import { isMockMode, assertRealSessionSafe, mockSessionEpoch } from '../mocks/mockConfig';
import type { GraphQLErrorCode } from '@/src/features/auth/types';

interface GraphQLErrorItem {
  message?: string;
  extensions?: {
    errorCode?: GraphQLErrorCode | string;
    errorId?: string;
  };
}

interface GraphQLResponseBody<TData> {
  data?: TData | null;
  errors?: GraphQLErrorItem[];
}

export class GraphQLApiError extends Error {
  errorCode?: GraphQLErrorCode | string;
  errorId?: string;
  httpStatus?: number;
  isNetworkError: boolean;
  sessionRevision?: number;

  constructor(
    message: string,
    options?: {
      errorCode?: GraphQLErrorCode | string;
      errorId?: string;
      httpStatus?: number;
      isNetworkError?: boolean;
      sessionRevision?: number;
    },
  ) {
    super(message);
    this.name = 'GraphQLApiError';
    this.errorCode = options?.errorCode;
    this.errorId = options?.errorId;
    this.httpStatus = options?.httpStatus;
    this.isNetworkError = options?.isNetworkError ?? false;
    this.sessionRevision = options?.sessionRevision;
  }
}

export function isGraphQLApiError(error: unknown): error is GraphQLApiError {
  return error instanceof GraphQLApiError;
}

export function isAuthenticationFailure(error: unknown): error is GraphQLApiError {
  return isGraphQLApiError(error) && (error.httpStatus === 401 ||
    error.errorCode === 'UNAUTHENTICATED' || error.errorCode === 'UNAUTHORIZED');
}
let recoveryRevision: number | null = null;
export function recoverAuthentication(error: unknown): void {
  if (!isAuthenticationFailure(error) || error.sessionRevision === undefined ||
    error.sessionRevision !== getSessionRevision() || recoveryRevision === error.sessionRevision) return;
  if (unauthenticatedHandler) {
    recoveryRevision = error.sessionRevision;
    unauthenticatedHandler();
  }
}
export function assertSessionRevision(revision: number): void {
  if (revision !== getSessionRevision()) throw new GraphQLApiError('Session changed. Please try again.');
}

function getExpoHost(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig
      ?.debuggerHost;
  if (!hostUri) return null;
  const host = hostUri.split(':')[0]?.trim();
  return host || null;
}

export function getGraphQLEndpoint(): string {
  const configured = process.env.EXPO_PUBLIC_GRAPHQL_URL?.trim();
  if (configured) {
    return configured;
  }

  if (__DEV__) {
    const host = getExpoHost();
    if (Platform.OS === 'android') {
      if (host && host !== 'localhost' && host !== '127.0.0.1' && host !== '10.0.2.2') {
        return `http://${host}:8080/graphql`;
      }
      return 'http://10.0.2.2:8080/graphql';
    }
    return `http://${host || 'localhost'}:8080/graphql`;
  }

  return 'https://api.roommitra.in/graphql';
}

const queryCache = new Map<string, unknown>();

export function clearGraphqlCache(): void {
  queryCache.clear();
}

let unauthenticatedHandler: (() => void) | null = null;

export function setUnauthenticatedHandler(handler: (() => void) | null): void {
  unauthenticatedHandler = handler;
}

export interface GraphQLRequestOptions {
  requiresAuth?: boolean;
  skipUnauthenticatedHandler?: boolean;
  cacheKey?: string;
  accessTokenOverride?: string;
}

export async function graphqlRequest<
  TData,
  TVariables extends object = Record<string, unknown>,
>(
  query: string,
  variables?: TVariables,
  options: GraphQLRequestOptions = {},
): Promise<TData> {
  const { requiresAuth = false, skipUnauthenticatedHandler = false, cacheKey, accessTokenOverride } = options;
  const revision = getSessionRevision();
  try {

  if (isMockMode()) {
    const requestEpoch = mockSessionEpoch();
    const { mockGraphql, MockApiError } = await import('../mocks/mockApi');
    try {
      const data = await mockGraphql(query, variables, requiresAuth, requestEpoch);
      assertSessionRevision(revision);
      return data as TData;
    } catch (error) {
      if (error instanceof MockApiError) {
        throw new GraphQLApiError(error.message, {
          errorCode: error.errorCode,
          httpStatus: error.httpStatus,
          isNetworkError: error.isNetworkError,
        });
      }
      throw error;
    }
  }

  assertRealSessionSafe();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (requiresAuth) {
    // Only the short-lived accessToken may ever be sent in Authorization; never send refreshToken.
    const accessToken = accessTokenOverride ?? await tokenStorage.getAccessToken();
    assertSessionRevision(revision);
    if (!accessToken || accessToken.startsWith('roommitra-dev-mock-')) {
      throw new GraphQLApiError('Your session has expired. Please log in again.', {
        errorCode: 'UNAUTHENTICATED',
      });
    }
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let response: Response;
  try {
    response = await fetch(getGraphQLEndpoint(), {
      method: 'POST',
      headers,
      body: JSON.stringify({ query, variables }),
    });
  } catch {
    throw new GraphQLApiError('Unable to reach the server. Check your connection and try again.', {
      isNetworkError: true,
    });
  }

  let payload: GraphQLResponseBody<TData> | null = null;
  try {
    payload = (await response.json()) as GraphQLResponseBody<TData>;
  } catch {
    if (!response.ok) {
      throw new GraphQLApiError(`Request failed with status ${response.status}.`, {
        httpStatus: response.status,
      });
    }
    throw new GraphQLApiError('Received an invalid response from the server.', {
      httpStatus: response.status,
    });
  }

  if (payload.errors && payload.errors.length > 0) {
    const firstError = payload.errors[0];
    const errorCode = firstError.extensions?.errorCode;
    const errorId = firstError.extensions?.errorId;

    if (errorCode === 'INTERNAL_ERROR' && errorId) {
      console.error(`[RoomMitra GraphQL INTERNAL_ERROR] errorId=${errorId}`, firstError.message);
    }


    throw new GraphQLApiError(
      firstError.message || 'Something went wrong. Please try again.',
      {
        errorCode,
        errorId,
        httpStatus: response.status,
      },
    );
  }

  if (!response.ok || payload.data == null) {
    throw new GraphQLApiError('Something went wrong. Please try again.', {
      httpStatus: response.status,
    });
  }

  assertSessionRevision(revision);
  if (cacheKey) {
    queryCache.set(cacheKey, payload.data);
  }

  return payload.data;
  } catch (error) {
    // Reject old successes AND old errors before any caller can mutate session state.
    assertSessionRevision(revision);
    if (isGraphQLApiError(error) && requiresAuth) {
      error.sessionRevision = revision;
      if (!skipUnauthenticatedHandler) recoverAuthentication(error);
    }
    throw error;
  }
}
