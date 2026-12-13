import type { AuthPayload } from '../features/auth/types';
import { mockData } from './mockData';
import {
  requireMockMode,
  markMockSessionStarted,
  mockSessionEpoch,
  bumpMockSessionEpoch,
} from './mockConfig';

let accessToken: string | null = null;
let refreshToken: string | null = null;

export const mockTokens = {
  save(access: string, refresh: string) {
    requireMockMode();
    markMockSessionStarted();
    bumpMockSessionEpoch();
    accessToken = access;
    refreshToken = refresh;
  },
  access() {
    requireMockMode();
    return accessToken;
  },
  refresh() {
    requireMockMode();
    return refreshToken;
  },
  clear() {
    requireMockMode();
    bumpMockSessionEpoch();
    accessToken = null;
    refreshToken = null;
  },
  epoch() {
    requireMockMode();
    return mockSessionEpoch();
  },
};

export function createMockAuthPayload(): AuthPayload {
  requireMockMode();
  markMockSessionStarted();
  return {
    accessToken: mockData.mockAccessToken,
    refreshToken: mockData.mockRefreshToken,
    user: { ...mockData.users[0] },
  };
}
