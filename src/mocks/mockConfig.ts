export type MockScenario =
  | 'success'
  | 'slow'
  | 'empty'
  | 'network'
  | 'validation'
  | 'not-found'
  | 'unauthorized'
  | 'forbidden'
  | 'transport-interruption'
  | 'unconfirmed'
  | 'duplicate-event';

// Expo inlines this exact environment-variable access. Never enable mocks in a release build.
export function isMockMode(): boolean {
  return (
    typeof __DEV__ !== 'undefined' &&
    __DEV__ === true &&
    process.env.EXPO_PUBLIC_MOCK_MODE === 'true'
  );
}

export const mockConfig: {
  scenario: MockScenario;
  delayMs: number;
  slowDelayMs: number;
  operations: string[];
} = {
  scenario: 'success',
  delayMs: 180,
  slowDelayMs: 2500,
  // Empty means all API operations. Example: ['messDetail'] targets only that operation.
  operations: [],
};

export function requireMockMode(): void {
  if (!isMockMode()) throw new Error('Mock Mode is disabled.');
}

let mockSessionStarted = false;
let sessionEpoch = 0;
export function mockSessionEpoch(): number {
  requireMockMode();
  return sessionEpoch;
}
export function bumpMockSessionEpoch(): void {
  requireMockMode();
  sessionEpoch++;
}
export function markMockSessionStarted(): void {
  requireMockMode();
  mockSessionStarted = true;
}
export function assertRealSessionSafe(): void {
  if (mockSessionStarted)
    throw new Error('Fully reload the app after disabling Mock Mode before using a real session.');
}
