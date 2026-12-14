# Phase 6 backend integration requirements

## 1. Scope and implementation status

This is a frontend/backend handover based on static source inspection of the RoomMitra Expo/React Native frontend (`D:\Roommitra-2\roomMitra-app`). No contract is certified as deployed, runtime-verified, or production-ready. Backend confirmation is **PENDING** and all runtime/device verification items remain **NOT RUN**.

Authoritative reference: `RoomMitra_Phase6_Frontend_API_Contract.docx` (APIs 1–8 and realtime notification queue). Earlier HTML prototype screens do not override the Phase 6 contract. The existing [Phase 4 requirements](Phase4_Backend_Integration_Requirements.md) and [Phase 5 requirements](Phase5_Backend_Integration_Requirements.md) remain intact.

### Status summary

| Area | Frontend Status | Backend Status | Notes |
|---|---|---|---|
| Notifications (`notifications`, `markAllNotificationsRead`) | Implemented | **PENDING** | Audience filtering, latest-50 merge, optimistic mark-all-read with rollback preserving incoming pushes, independent chat unread counts. |
| Notification Preferences (`notificationPreferences`, `updateNotificationPreferences`) | Implemented | **PENDING** | Hydrated on screen entry, serialized queue with rollback & retry, session isolation. |
| Realtime Notifications (`/user/queue/notifications`) | Implemented | **PENDING** | Reuses single `/ws` STOMP connection via `realtimeManager.ts`; root `InAppNotificationBanner` mounted in `src/app/_layout.tsx`. |
| Room & Mess Reviews Query (`roomReviews`, `messReviews`) | Implemented | **PENDING** | Server-authoritative `avgRating`, `totalCount`, 5-bucket `distribution`, and `reviews` list; `isVerifiedStay` always `false` for `MESS`. |
| Review Submission (`submitReview`) | Partially blocked | **PENDING** | Room review submission enabled when `postedByUserId` is present; **Mess review submission kept disabled** until `messDetail` exposes authoritative ownership; duplicate-review detection relies on `DUPLICATE_REQUEST` or session confirmation because `reviewerUserId`/`isOwnReview` is absent. |
| Content Reporting (`reportContent`) | Implemented | **PENDING** | Enabled for authenticated non-guest users on `ROOM_LISTING`, `MESS_LISTING`, and `REVIEW` targets; no target-specific reason compatibility rules defined in contract. |

All runtime, network, WebSocket, and Android/iOS device behaviors remain **NOT RUN** / **UNVERIFIED**.

---

## 2. Exact GraphQL contracts

All eight operations use `POST /graphql`, `Content-Type: application/json`, `Accept: application/json`, and `Authorization: Bearer <accessToken>` through `src/lib/graphqlClient.ts`. User identity is derived strictly from the verified JWT principal; the frontend never supplies a `userId` argument. Guests do not invoke authenticated Phase 6 operations (`requiresAuth: true`).

Authentication failures (`UNAUTHENTICATED`, `UNAUTHORIZED`, or HTTP `401`) trigger local session cleanup (`clearSessionLocal()`) and route to `/login` only after checking the requesting session is still current.

### 2.1 `notifications`

```graphql
query Notifications($audience: NotificationAudience) {
  notifications(audience: $audience) {
    id
    audience
    type
    title
    body
    listingId
    conversationId
    isRead
    createdAt
  }
}
```

- **Enums:**
  - `NotificationAudience`: `ALL | TENANT | LISTER` (frontend sends `'ALL' | 'TENANT' | 'LISTER'`).
  - Item `audience`: `'TENANT' | 'LISTER'` (never `'ALL'`).
  - `NotificationType`: `'VISIT_REQUEST' | 'VISIT_CONFIRMED' | 'VISIT_RESPONSE' | 'NEW_MESSAGE' | 'LISTING_UPDATED' | 'REPORT_REVIEWED' | 'NEW_LISTING_ALERT'`.
- **Nullability & types:** `id: ID!` (UUID), `audience: NotificationAudience!` (`TENANT`/`LISTER`), `type: NotificationType!`, `title: String!` (`<= 160` chars), `body: String!`, `listingId: ID` (nullable UUID), `conversationId: ID` (nullable UUID), `isRead: Boolean!`, `createdAt: String!` (ISO-8601 UTC ending in `Z`).
- **Validation & business rules:** At most `50` items, strictly ordered newest-first (`createdAt` descending), no duplicate IDs, filtered to `audience` when `'TENANT'` or `'LISTER'`.

### 2.2 `markAllNotificationsRead`

```graphql
mutation MarkAllNotificationsRead {
  markAllNotificationsRead
}
```

- **Response:** `Boolean!` — frontend requires strict `true`.
- **Business rules:** Marks all notifications belonging to the authenticated principal as read globally (including items beyond the latest 50). Must not mutate Inbox chat `unreadCount`.

### 2.3 `notificationPreferences`

```graphql
query NotificationPreferences {
  notificationPreferences {
    inquiryAlertsEnabled
    listingChangeAlertsEnabled
    newListingAlertsEnabled
  }
}
```

- **Response:** Non-null `NotificationPreference!` with three non-null booleans: `inquiryAlertsEnabled`, `listingChangeAlertsEnabled`, `newListingAlertsEnabled`.
- **Defaults (per contract):** `inquiryAlertsEnabled: true`, `listingChangeAlertsEnabled: true`, `newListingAlertsEnabled: false`.

### 2.4 `updateNotificationPreferences`

```graphql
mutation UpdateNotificationPreferences($input: NotificationPrefInput!) {
  updateNotificationPreferences(input: $input) {
    inquiryAlertsEnabled
    listingChangeAlertsEnabled
    newListingAlertsEnabled
  }
}
```

- **Input:** `NotificationPrefInput!` containing all three required booleans (`inquiryAlertsEnabled`, `listingChangeAlertsEnabled`, `newListingAlertsEnabled`).
- **Business rules:** Persists updated preferences for the authenticated user without deleting existing notification history. Returns authoritative server `NotificationPreference!`.

### 2.5 `roomReviews`

```graphql
query RoomReviews($listingId: ID!) {
  roomReviews(listingId: $listingId) {
    avgRating
    totalCount
    distribution {
      stars
      count
      percentage
    }
    reviews {
      id
      targetType
      targetId
      reviewerName
      stars
      feedbackTags
      note
      isVerifiedStay
      createdAt
    }
  }
}
```

- **Validation & invariants:** `listingId` must be a valid UUID. `avgRating` in `[0, 5]`, `totalCount >= 0` integer, `distribution` must contain exactly 5 unique buckets for `stars` `1..5` (`count >= 0`, `percentage` in `[0, 100]`). Empty state returns `avgRating: 0.0`, `totalCount: 0`, five zeroed buckets, and `reviews: []`.
- **Error handling:** `VALIDATION_ERROR` (invalid ID), `NOT_FOUND` (room missing), `UNAUTHENTICATED`/`UNAUTHORIZED`. Review query errors must not block room gallery, visit booking, or enquiry actions.

### 2.6 `messReviews`

```graphql
query MessReviews($messId: ID!) {
  messReviews(messId: $messId) {
    avgRating
    totalCount
    distribution {
      stars
      count
      percentage
    }
    reviews {
      id
      targetType
      targetId
      reviewerName
      stars
      feedbackTags
      note
      isVerifiedStay
      createdAt
    }
  }
}
```

- **Validation & invariants:** Same aggregate/distribution rules as `roomReviews`, with `targetType === 'MESS'`, `targetId === $messId`, and `isVerifiedStay` strictly `false` for every mess review.

### 2.7 `submitReview`

```graphql
mutation SubmitReview(
  $targetType: ReviewTargetType!
  $targetId: ID!
  $stars: Int!
  $feedbackTags: [String!]
  $note: String
) {
  submitReview(
    targetType: $targetType
    targetId: $targetId
    stars: $stars
    feedbackTags: $feedbackTags
    note: $note
  ) {
    id
    targetType
    targetId
    reviewerName
    stars
    feedbackTags
    note
    isVerifiedStay
    createdAt
  }
}
```

- **Enums & limits:**
  - `ReviewTargetType`: `'ROOM' | 'MESS'`.
  - `targetId`: valid UUID.
  - `stars`: integer `1..5`.
  - `feedbackTags`: optional, max `8` unique non-blank strings, each `<= 40` characters.
  - `note`: optional, trimmed `<= 1000` characters (omitted if blank).
- **Business rules & errors:**
  - Self-review forbidden (`FORBIDDEN`).
  - One review per user per `(targetType, targetId)` (`DUPLICATE_REQUEST`).
  - Missing target returns `NOT_FOUND`.
  - `isVerifiedStay` is server-derived (`true` only for `ROOM` when reviewer has a qualifying `CONFIRMED`/`ACCEPTED`/`COMPLETED` visit; always `false` for `MESS`).
  - Frontend never mutates authoritative `avgRating`/`totalCount`/`distribution` locally; it invalidates and refetches authoritative reviews and listing detail after submission.

### 2.8 `reportContent`

```graphql
mutation ReportContent(
  $targetType: ReportTargetType!
  $targetId: ID!
  $reason: ReportReason!
  $details: String
) {
  reportContent(
    targetType: $targetType
    targetId: $targetId
    reason: $reason
    details: $details
  ) {
    id
    targetType
    targetId
    reason
    status
    createdAt
  }
}
```

- **Enums & limits:**
  - `ReportTargetType`: `'ROOM_LISTING' | 'MESS_LISTING' | 'REVIEW'`.
  - `ReportReason`: `'FAKE_LISTING' | 'INCORRECT_INFO' | 'NO_LONGER_AVAILABLE' | 'ABUSIVE_REVIEW' | 'MISLEADING'`.
  - `ReportStatus`: `'OPEN' | 'REVIEWED' | 'ACTIONED'`.
  - `targetId`: valid UUID; `details`: optional trimmed string `<= 1000` characters.
  - Response `id` must be a valid UUID and `createdAt` a valid parseable timestamp.
- **Business rules & errors:**
  - Open to all authenticated non-guest users (no review ownership restriction).
  - Target must exist (`NOT_FOUND` triggers resource refresh on the affected room, mess, or review list).
  - Only one `OPEN` report per `(user, targetType, targetId)` (`DUPLICATE_REQUEST`). Subsequent reports are permitted once prior reports reach `REVIEWED` or `ACTIONED`.

---

## 3. Realtime notification contract

- **Transport & endpoint:** Reuses the existing single STOMP-over-WebSocket connection to `/ws` managed by `src/lib/realtime/realtimeManager.ts` and `src/lib/realtime/stompClient.ts`. No second socket/client is created.
- **Preserved Phase 5 destinations:** `/user/queue/messages`, `/user/queue/read-receipts`, `/user/queue/errors`, and `/app/chat.send`, `/app/chat.read`.
- **New Phase 6 destination:** `/user/queue/notifications` (authenticated via STOMP `CONNECT` JWT `Authorization: Bearer <accessToken>`).
- **Event payload (`NotificationEvent`):** JSON object matching GraphQL `Notification`: `id` (UUID), `audience` (`TENANT`/`LISTER`), `type` (`NotificationType`), `title` (`<= 160` non-blank), `body`, `listingId` (nullable UUID), `conversationId` (nullable UUID), `isRead`, `createdAt` (ISO UTC `...Z`).
- **Client handling:**
  - Strict validation in `src/lib/realtime/realtimeValidation.ts` (`parseEvent('notifications', body)`).
  - Deduplicated by `id` in `notificationResource.ts` (`seenPushIds` + store lookup) and merged newest-first capped at 50 items per collection (`ALL`, `TENANT`, `LISTER`).
  - Banner suppression: suppressed if already seen, `isRead === true`, or `type === 'NEW_MESSAGE'` matching `getActiveConversationId()` (without marking chat read automatically).
  - Reconnect & foreground recovery: `notificationResource.ts` refetches `ALL` and active `audience` when realtime reconnects or `AppState` transitions to `'active'`.
  - Session isolation: `notificationController.start()` binds/disposes subscriptions on auth changes and clears state via `reset()` and `registerSensitiveDraftClear`.

---

## 4. Backend business requirements

1. **Notification audience & ordering:** `notifications(audience)` must filter by authenticated principal, restrict to `TENANT` or `LISTER` when specified, sort strictly `createdAt DESC`, and return at most 50 rows.
2. **Preference defaults, persistence & delivery gating:** New accounts default to `inquiryAlertsEnabled: true`, `listingChangeAlertsEnabled: true`, `newListingAlertsEnabled: false`. Delivery suppression applies at notification generation/push time:
   - `inquiryAlertsEnabled`: `VISIT_REQUEST`, `VISIT_CONFIRMED`, `VISIT_RESPONSE`, `NEW_MESSAGE`.
   - `listingChangeAlertsEnabled`: `LISTING_UPDATED`, `REPORT_REVIEWED`.
   - `newListingAlertsEnabled`: `NEW_LISTING_ALERT`.
   Changing preferences must preserve historical notifications.
3. **Global mark-all-read:** `markAllNotificationsRead` marks all notifications for the user read in persistent storage without altering Inbox conversation `unreadCount`.
4. **Reviews:** Enforce non-owner review rule (`FORBIDDEN`), single review per user per target (`DUPLICATE_REQUEST`), input limits, and server-authoritative `avgRating`, `totalCount`, `distribution`, and `isVerifiedStay`. Emit preference-gated `LISTING_UPDATED` notification to listing owner on review creation where applicable.
5. **Reports:** Validate target existence (`ROOM_LISTING`, `MESS_LISTING`, `REVIEW`), enforce at most one `OPEN` report per `(user, targetType, targetId)` (`DUPLICATE_REQUEST`), store initial `status: OPEN`, allow re-reporting after `REVIEWED` or `ACTIONED`, and emit `REPORT_REVIEWED` only when moderation review actually occurs (never immediately on submission).

---

## 5. Backend blockers and clarification requests

### Backend blockers / schema gaps
1. **Authoritative mess ownership:** `messDetail` does not expose `postedByUserId` or `isOwnedByCurrentUser`. Mess review submission remains disabled in `MessDetailModal.tsx` to prevent guessing ownership.
2. **Nullable room ownership:** `roomDetail.listing.postedByUserId` can be `null`/missing on legacy or incomplete listings; when unknown, frontend disables room review submission rather than inferring ownership.
3. **Current-user review identification:** `roomReviews` and `messReviews` do not expose `reviewerUserId` or `isOwnReview`. Frontend cannot pre-hide the review CTA on initial load or disambiguate uncertain timeout outcomes without refetching and relying on `DUPLICATE_REQUEST`.
4. **Feedback-tag catalogue:** No backend query defines canonical/localized `feedbackTags` options per `ReviewTargetType`; frontend currently uses presentation-level tag options constrained by the 8-tag / 40-char contract limits.
5. **Report reason-target compatibility:** Contract does not specify whether certain `ReportReason` values (e.g., `ABUSIVE_REVIEW` vs `NO_LONGER_AVAILABLE`) are restricted by `ReportTargetType`; all 5 reasons are currently permitted for all 3 target types.
6. **Authentication refresh API:** No refresh-token GraphQL/REST endpoint is available. Expired sessions fall back to local sign-out (`clearSessionLocal()`) and `/login` redirect rather than silent token refresh.
7. **Unread notification totals beyond 50:** `notifications(audience: ALL)` caps at 50 rows; the badge count reflects unread items within those 50 rows unless backend adds an authoritative `unreadNotificationCount` field.
8. **Mark-all-read vs incoming push ordering:** No server sequence number or watermark coordinates in-flight `markAllNotificationsRead` with concurrent `/user/queue/notifications` pushes; client reconciles via post-mutation refresh and preserves in-flight pushes on rollback.
9. **Multi-device notification & preference sync:** No cross-device push/event exists for `markAllNotificationsRead` or `updateNotificationPreferences`; other active devices rely on foreground/reconnect refetch.
10. **Identifier format consistency:** Illustrative IDs in older documentation contained non-UUID prefixes, whereas frontend enforces strict UUID validation (`isMessListingId`) across notifications, reviews, and reports. Backend must emit strict UUIDs.

### Frontend / product clarification items
11. **Mandatory-login contract vs guest flow:** Phase 6 operations strictly require authenticated non-guest principals; guest mode keeps notifications, review fetching/submission, and report submission inactive. Confirm no guest preview access is expected.
12. **Notification fallback navigation to My Posts:** When a notification has `listingId === null` and `conversationId === null` (e.g., `REPORT_REVIEWED` or mess-related fallback without a mess ID), `NotificationsContainer.tsx` and `_layout.tsx` fall back to `router.push('/list')` (My Posts). Confirm desired deep-link target if `messId` is later added.

---

## 6. Frontend integration map

- **Notifications & Preferences:**
  - API & validation: `src/features/notifications/notificationApi.ts`
  - Resource, STOMP binding, preference queue & reconciliation: `src/features/notifications/notificationResource.ts`
  - Screens & UI: `src/features/notifications/NotificationsContainer.tsx`, `NotificationsScreen.tsx`, `NotificationCard.tsx`, `InAppNotificationBanner.tsx`, `NotificationPreferencesContainer.tsx`, `NotificationPreferencesScreen.tsx`
  - Root banner host & fallback routing: `src/app/_layout.tsx`
- **Reviews & Ratings:**
  - API & validation: `src/features/reviews/reviewApi.ts`
  - Resource, eligibility & invalidation: `src/features/reviews/reviewResource.ts`
  - Types & UI: `src/features/reviews/types.ts`, `ReviewsSection.tsx`, `ReviewSummaryCard.tsx`, `ReviewCard.tsx`, `ReviewComposer.tsx`, `src/components/modals/RatingOverlayModal.tsx`
  - Detail integrations: `src/features/rooms/RoomDetailScreen.tsx`, `src/components/modals/MessDetailModal.tsx`
- **Content Reporting:**
  - API & validation: `src/features/reports/reportApi.ts`
  - Resource, single-flight & outcome handling: `src/features/reports/reportResource.ts`
  - Types & UI: `src/features/reports/types.ts`, `ReportContentModal.tsx`
  - Entry points: `src/features/rooms/RoomDetailScreen.tsx`, `src/components/modals/MessDetailModal.tsx`, `src/features/reviews/ReviewsSection.tsx`
- **Realtime & Auth:**
  - Single STOMP transport: `src/lib/realtime/stompClient.ts`, `realtimeManager.ts`, `realtimeTypes.ts`, `realtimeValidation.ts`
  - Session lifecycle & draft clearing: `src/store/authStore.ts`, `src/lib/graphqlClient.ts`
- **Mock Mode:**
  - `src/mocks/mockApi.ts`, `src/mocks/mockMessaging.ts`, `src/mocks/mockData.js`, `src/mocks/mockConfig.ts`, `src/mocks/README.md`

---

## 7. Mock Mode coverage and limitations

All nine Phase 6 contracts are implemented in `src/mocks/mockApi.ts` and `src/mocks/mockMessaging.ts` (detailed matrix in [src/mocks/README.md](../src/mocks/README.md)):
- **Supported scenarios:** `success`, `empty` (`notifications`, `roomReviews`, `messReviews`), `slow`, `network`, `validation`, `not-found`, `unauthorized`, `forbidden`, plus realtime `duplicate-event` and `transport-interruption`.
- **Persistence & reset:** `mockReports`, `submittedMockReviews`, `mockReviewOwners`, `notificationPrefs`, and `data.notifications` persist in-memory per session/user and are cleared/re-cloned on `resetMockDatabase()`.
- **Limitations:** No real STOMP broker TLS/heartbeat/token-refresh, no unread counts beyond 50 rows, no multi-device sync, no server feedback-tag catalogue, no moderation workflow/`REPORT_REVIEWED` generation, and no target-reason compatibility restrictions. Mock Mode is strictly development-only and does not bypass frontend ownership/eligibility guards.

---

## 8. Future integration verification checklist (NOT RUN)

1. **Authentication & session isolation:** Verify unauthenticated/guest users cannot invoke any Phase 6 operation; verify `401`/`UNAUTHENTICATED` clears local session and redirects to `/login`; verify logout, account switch, and same-account reauthentication clear all drafts, errors, and open modals.
2. **Notifications:** Verify `ALL`/`TENANT`/`LISTER` filtering, `<= 50` limit, newest-first order, `markAllNotificationsRead` global read state, rollback preserving concurrent pushes, and independent Inbox `unreadCount`.
3. **Notification preferences:** Verify switches stay disabled until hydrated, serialized rapid toggles send full 3-boolean payloads, errors roll back cleanly, and notification history is preserved.
4. **Realtime `/user/queue/notifications`:** Verify single `/ws` connection carries chat + notifications, matching-conversation `NEW_MESSAGE` banners are suppressed without marking chat read, duplicate IDs are ignored, and reconnect/foreground refetches recover missed items.
5. **Reviews:** Verify `roomReviews` & `messReviews` 5-bucket aggregates and zeroed empty states; verify `submitReview` blocks owners (`FORBIDDEN`), blocks duplicates (`DUPLICATE_REQUEST`), enforces `isVerifiedStay` rules, and refreshes aggregates from server.
6. **Content reporting:** Verify `ROOM_LISTING`, `MESS_LISTING`, and `REVIEW` reporting; verify `VALIDATION_ERROR` draft preservation, `NOT_FOUND` target refresh, `DUPLICATE_REQUEST` modal closure on open report, re-reporting after `REVIEWED`/`ACTIONED`, and `openSeq` guard on rapid dismiss/reopen.
7. **Regressions:** Verify Phase 1–5 auth, room/mess discovery, post/edit, enquiry, visit booking, and realtime chat remain unaffected on Android and iOS builds.

---

## 9. Backend acceptance checklist

### Required contract behavior
- [ ] Deploy all 8 GraphQL operations with exact signatures, strict UUID IDs, and ISO-8601 UTC (`Z`) timestamps.
- [ ] Enforce JWT principal identity and return documented `extensions.errorCode` values (`VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `DUPLICATE_REQUEST`, `INTERNAL_ERROR`).
- [ ] Enforce preference-gated notification delivery without deleting notification history.
- [ ] Enforce single-review-per-user-per-target, non-owner review rule, authoritative 5-bucket distribution, and `isVerifiedStay` (`false` for `MESS`).
- [ ] Enforce single `OPEN` report per `(user, targetType, targetId)` and allow subsequent reports after `REVIEWED`/`ACTIONED`.
- [ ] Deliver `/user/queue/notifications` over the existing `/ws` STOMP connection.

### Unresolved questions requiring backend decision
- [ ] Add `postedByUserId` / `isOwnedByCurrentUser` to `messDetail` (and guarantee non-null `postedByUserId` on `roomDetail`)?
- [ ] Add `reviewerUserId` or `isOwnReview` to `roomReviews` / `messReviews`?
- [ ] Provide a backend `feedbackTags` catalogue query or validation rules?
- [ ] Define target-specific `ReportReason` compatibility rules?
- [ ] Provide an authenticated refresh-token endpoint and/or total unread notification count field?
