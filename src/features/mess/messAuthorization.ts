import type { MessPosterRole } from './types';

export interface MessPostingAccessResult {
  allowed: boolean;
  redirectTo: '/login' | '/mess' | null;
  reason: string | null;
}

/**
 * Evaluates whether the current user may access the Mess Posting flow.
 *
 * RoomMitra uses a role-neutral account architecture following the Phase 1 Auth Refactor:
 * an authenticated non-guest user may post a mess listing as a first-time or returning
 * Mess Owner with `postedByRole` fixed to `'MESS_OWNER'` (and no `'CUSTOMER'` option).
 *
 * Existing listing ownership (derived from current-session My Mess membership) is enforced separately for editing
 * and managing existing mess listings, never as a prerequisite to create a first listing.
 *
 * Note: Authoritative server-side verification/authorization on `createMessListing` remains
 * a backend responsibility because no separate account-level Mess Owner verification claim
 * exists in the current Phase 1/Phase 4 backend contract.
 */
export function canAccessMessPosting(params: {
  isHydrated: boolean;
  isAuthenticated: boolean;
  isGuest: boolean;
  explicitOverride?: boolean | null;
}): MessPostingAccessResult {
  if (!params.isHydrated) {
    return { allowed: false, redirectTo: null, reason: null };
  }
  if (!params.isAuthenticated || params.isGuest) {
    return {
      allowed: false,
      redirectTo: '/login',
      reason: 'Please log in to post a mess listing as a Mess Owner.',
    };
  }
  if (params.explicitOverride === false) {
    return {
      allowed: false,
      redirectTo: '/mess',
      reason: 'Only authorized Mess Owners can create mess listings.',
    };
  }
  return { allowed: true, redirectTo: null, reason: null };
}

export function isMessOwnerPosterRole(role?: MessPosterRole | null): boolean {
  return role === 'MESS_OWNER';
}
