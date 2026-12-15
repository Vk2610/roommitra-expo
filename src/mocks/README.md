# Development Mock Mode

Mock Mode runs only when `__DEV__ === true` and `EXPO_PUBLIC_MOCK_MODE` is exactly `true`.
No backend, OTP or Next button is needed. Real SecureStore tokens are neither read nor changed.
All changes live in memory and disappear on a full app reload. Production builds ignore this flag.

## Enable (PowerShell)

From `D:\Roommitra-2\roomMitra-app`:

```powershell
$env:EXPO_PUBLIC_MOCK_MODE = 'true'
npm run dev
```

Open the app as usual. The existing session initializer signs in a complete fictional user,
and the existing route guard opens Home. Look for the MOCK MODE indicator.
Do not change the backend URL or add real credentials. An alternative is adding just
`EXPO_PUBLIC_MOCK_MODE=true` to your local Expo environment file, preserving its other values.

## Disable

Stop Expo, remove the flag from any local env file where you added it, then:

```powershell
Remove-Item Env:EXPO_PUBLIC_MOCK_MODE -ErrorAction SilentlyContinue
npm run dev
```

Fully reload the app after changing the flag. Normal persisted authentication and real API
transport resume. Mock tokens are memory-only and explicitly rejected by real transports.
Switching the flag inside an already-running mock session blocks real transport/storage until
a full reload, so a hot refresh cannot accidentally reuse a real session underneath mock screens.

## User and supported interactions

- RoomMitra Test User, tester@roommitra.example, Satara, verified phone, bundled placeholder avatar.
- The current legacy `UserProfile` requires a signup role; the fixture uses `TENANT`. This does not
  restrict posting or assign a global mess posting role. Mess roles stay per listing.
- Automatic sign-in is preferred. To test login after logout: `tester@roommitra.example` /
  `12345678`. OTP for intentionally testing the verification form: `123456`.
- 18 rooms and 12 messes across Satara, Pune and Kolhapur; use the existing city picker.
- Room feeds/search/filter/sort/map pins/details/cost estimates, saved rooms, search history,
  My Listings, create/edit rooms, occupancy/booked state, profile edits and account actions.
- Mess discovery, full details and direct publication, ordered photos, optional plans/terms/contact fields.
  Publication uses uploaded mock images, records the active user's ownership internally, and reuses
  the UUID for identical retries. A conflicting key or another user's key is rejected.
- Trial Meal and Monthly Tiffin enquiries use the existing authenticated `enquireMess` mutation.
  They require an AVAILABLE mess, store internal user ownership, and return only the contracted
  enquiry receipt. Identical key/payload retries return that receipt; conflicting reuse is rejected.
  Successful enquiries close the sheet and show its toast while leaving Mess Details open.
  Network/server failures keep the draft and submission key for safe manual retry.
- My Posts -> Mess and the existing Edit Mess route now use the shared authenticated GraphQL
  path. `myMessListings` delegates to the existing current-user retrieval helper; its query and
  response matches the backend; editing ownership is derived from successful current-session
  `myMessListings` membership. The documented
  scalar `updateMessListing` mutation delegates to the existing edit helper, changing only timings,
  daily rate, monthly tiffin rate and menu highlights. Ownership checks use the active user ID and
  original creator map, never `postedByRole`. Reset restores the original listing records and owners.
- Existing profile, room, mess-photo and electricity-bill upload controls keep selection/preview;
  uploads simulate a pending interval and return local image references. Bill verification is
  explicitly fictional and expires after 24 hours.
- Notification Preferences (`/notification-preferences`, accessible from Profile) use
  `notificationPreferences` and `updateNotificationPreferences` with per-user persistence
  (defaults: `inquiryAlertsEnabled: true`, `listingChangeAlertsEnabled: true`,
  `newListingAlertsEnabled: false`). Mock notification producers gate new notifications on
  the recipient's preferences without deleting historical notifications or altering chat unread
  counts, and `resetMockDatabase()` restores default preferences.
- Real-time notifications (`/user/queue/notifications`) are delivered socket-free in Mock Mode
  through the shared `realtimeManager` transport (`subscribeMockNotifications`), isolated to the
  active mock user, deduplicated by notification ID, and automatically reconciled on reconnect or
  foreground resume.
- Room and Mess review queries (`roomReviews`, `messReviews`) return contract-compatible
  server-style aggregates (`avgRating`, `totalCount`, five-bucket `distribution`, and `reviews`
  with `targetType`, `targetId`, `stars`, `feedbackTags`, and `isVerifiedStay` — always `false`
  for `MESS` reviews), honor `empty` and error scenarios, and return `avgRating: 0.0`,
  `totalCount: 0`, and five zeroed buckets for listings with `reviewCount: 0`.
- Authenticated `submitReview` enforces ownership checks, one-review-per-user-per-target
  (`DUPLICATE_REQUEST`), input validation (`1..5` stars, `<= 8` unique tags `<= 40` chars,
  `<= 1000` char note), server-derived `isVerifiedStay` (requiring a qualifying `CONFIRMED`,
  `ACCEPTED`, or `COMPLETED` visit for `ROOM`, always `false` for `MESS`), aggregate updates,
  and preference-gated `LISTING_UPDATED` owner notifications. Unresolved backend gaps:
  `messDetail` lacks `postedByUserId`/`isOwnedByCurrentUser`, `roomReviews`/`messReviews` lack
  `reviewerUserId`/`isOwnReview`, and there is no backend feedback-tag catalogue query.
- Authenticated `reportContent` supports `ROOM_LISTING`, `MESS_LISTING`, and `REVIEW` targets,
  validates UUIDs, the five contract reasons (`FAKE_LISTING`, `INCORRECT_INFO`,
  `NO_LONGER_AVAILABLE`, `ABUSIVE_REVIEW`, `MISLEADING`), and optional `details` up to `1000`
  characters, checks target existence (`NOT_FOUND`), persists reports as `OPEN` per user, and
  enforces duplicate `OPEN` report protection (`DUPLICATE_REQUEST`) while allowing new reports
  once prior reports reach `REVIEWED` or `ACTIONED`. No `REPORT_REVIEWED` notifications or
  moderation workflows are triggered on submission. Unresolved backend/contract gap: no
  target-specific reason compatibility rules are defined, so all five reasons are accepted for
  all three target types.
- The indicator's My Listings link opens the existing `/list` route, which currently has no
  Profile link. No new route or production navigation was added.

No requests reach the real backend. Fixture images resolve to the existing bundled icon;
selected images resolve back to their local URI. There is no offline room/meal photography
in the repository. Mock maps use a local pin/coordinate adapter instead of mounting the native
map provider, so there are no remote map tiles. Device location/dialer capabilities remain platform
features; manual coordinates and the local demo-coordinate selector work for posting.

## Scenarios

Edit `mockConfig.ts`, then reload:

```ts
scenario: 'network',
operations: ['messDetail'],
```

Values: `success` (default, 180ms), `slow` (2500ms), `empty` (collection results), `network`,
`validation`, `not-found`, `unauthorized`, `forbidden`. `operations: []` applies to all API calls;
target operation root fields such as `searchRooms`, `createRoomListing`, `createMessListing`, `searchMesses`,
`messDetail`, `enquireMess`, `myMessListings`, `updateMessListing`, or upload keys `upload:room-photos`, `upload:mess-photos`,
`upload:profile-photo`, `upload:electricity-bill`. Session bootstrap is intentionally independent
of scenarios so you can reach the UI. Unauthorized scenarios exercise the existing logout/login
error paths; return to `success` and use Reset data or reload to sign in again.

## Reset

Use the indicator's **Reset data** button, or fully reload the app. Reset replaces the in-memory
database, selected-image registry, bill tokens, idempotency cache and local communication records,
clears frontend session resources, signs in the fixture user and refreshes discovery. It does not
change the configured scenario or real persisted tokens.

## Phase 5 visits, Inbox and messaging

All seven Phase 5 GraphQL handlers are present: `myScheduledVisits`, `inboxConversations`,
`conversationMessages`, `bookVisit`, `respondToVisit`, `cancelVisit`, `startConversation`.
The existing mock API database owns users, room creator maps, visits, conversations and messages.
`mockMessaging.ts` references those records through accessors; it does not keep a parallel list.
Seed visits are empty. Bookings create real in-memory PENDING visit fixtures and SYSTEM cards.
The seeded direct conversation remains a chat until an actual visit is booked on that thread.

Booking and direct enquiries reuse the listing/tenant participant pair. Multiple tenants may have
separate threads for one listing. A visit promotes the same conversation to Visits without losing
messages. Lister response accepts or requests rescheduling; both participants may cancel active
visits. CANCELLED/COMPLETED are terminal. There is no replacement-slot or elapsed-time transition.
Every successful transition appends one canonical SYSTEM card with an immutable visit snapshot.
Repeated active responses intentionally create new events, matching the contract; replay is not
silently treated as idempotent. Booking and outgoing-message keys simulate idempotent retries.
These mock guarantees do not prove deployed backend guarantees or retention periods.

The shared realtime manager selects a local adapter before socket creation. Local connection state
and validated message/error interfaces reuse the production controller, without a WebSocket.
Send persists one canonical USER record and echoes its clientMessageId. Same-key retries reuse it;
conflicting user/payload reuse is rejected. History and Inbox read the same records. Simulated
incoming messages use existing participant relationships, generated canonical UUIDs and session/
reset guards. SYSTEM records broadcast through the same local manager boundary once.

SYSTEM read state is per participant internally (`readByUserIds`, not a GraphQL field); one reader
cannot clear the other participant's unread count. USER read state remains recipient-based.
Read markers validate canonical boundaries and update only incoming records. The local reader
refreshes authoritative Inbox data; it does not receive a counterfeit counterpart receipt. Receipt
payloads can be generated for the counterpart, but simultaneous two-device receipt delivery is not
emulated by this single-session adapter. Read bubbles also reconcile from canonical history.
Opening Inbox does not mark messages read. Counts derive from full participant-owned records.

### Task 6.03 — notification query and mark-all-read

`notifications(audience)` and `markAllNotificationsRead` use the shared authenticated GraphQL
mock dispatcher. Rows are isolated by current user, filtered by ALL/TENANT/LISTER, ordered newest
first and capped at 50 after filtering. The internal userId is not returned. Mark-all updates every
notification owned by the current user across audiences, including rows outside the fetched 50;
it never changes chat messages or Inbox unread counts. Read state persists in memory until reset/reload.
Fixtures include both audiences, read/unread states, conversation/room/My Posts navigation and a
separate user's notification. Visit booking now creates the same contract-compatible notification
shape while retaining the existing booking/conversation/SYSTEM-message behavior.

Existing slow, network, validation, unauthorized, forbidden, not-found and empty scenarios apply
before mutation. Empty queries return []; mark-all remains idempotent and returns true even with
no unread rows, as contracted. Reset restores fixtures; existing user/token/reset guards
reject delayed results. No scenarios or runtime checks were executed for Task 6.03.

The bell count is derived only from unread rows in the latest-50 ALL collection; it is not a
complete historical unread total. Audience tab counts describe available capped collections,
not paginated totals. Notification preferences and STOMP notification delivery remain unimplemented;
the in-app banner component is reserved for Task 6.06. Listing deletion remains unimplemented.

### Phase 5 scenario targeting (NOT EXECUTED)

Use existing `mockConfig.scenario` and `operations` controls; no scenario was executed for this task.
GraphQL targets are the seven root field names above. Realtime targets are `/app/chat.send` and
`/app/chat.read`. The historical direct simulator remains a delayed helper, not a separate API.

| Scenario | Static implementation |
| --- | --- |
| success | Normal authenticated query, mutation or local send/read |
| empty | Queries return []; GraphQL mutations return null without mutation; realtime returns no event/mutation |
| slow | Existing slow delay with session/reset checks |
| network / validation / unauthorized / forbidden / not-found | Existing mockDelay failures before mutation |
| transport-interruption | Realtime only: no mutation, local transport ERROR; restore scenario and explicitly reconnect/reload |
| unconfirmed | Send only: persist keyed message but suppress echo; original payload/key stays pending |
| duplicate-event | Send only: echo the same canonical message twice, without a second stored record |
| read reconciliation | Ordinary read path plus account-switch/history reload; no special preset |
| broker fragment/heartbeat/TLS or true multi-device receipt simulation | Unsupported; deployment/device verification required |

Do not target the three new realtime-only presets at GraphQL operations and assume a GraphQL
failure: nonmatching behavior remains normal success. No automatic retransmission is introduced.
Manual uncertain retry retains the same key but may duplicate on an unconfirmed real backend;
the UI labels this risk. Mock idempotency is only a simulation. Uncorrelated errors do not fail
an arbitrary pending message. Local optimistic IDs and timestamps are not canonical server data.

## Phase 5 reset and isolation

The existing Reset data control re-clones all fixtures, clears booking/message/enquiry/publication
key metadata and image registries, clears sensitive frontend/session resources, and rehydrates the
fixture account. Pending mock delay/simulator operations check reset generation, active participant and token epoch.
Conversation changes preserve session-scoped drafts; logout/account replacement clears sensitive
canonical/pending/draft state and listeners. Backgrounding suspends the transport; foreground and
reconnect recover through existing resource refresh. No real tokens or backend/socket are used.
Do not toggle modes in a live session: fully reload as described above.

See [Phase 5 backend handover](../../docs/Phase5_Backend_Integration_Requirements.md) for all ten
contracts, limitations, status matrix and the NOT RUN future verification checklist. Simulated
behavior and static inspection do not establish real backend compatibility or native readiness.

Unknown operations fail explicitly instead of returning success or falling through to a network.
Mock validation, ownership and room-create idempotency are exercised locally; they do not certify
backend contract compliance. Use live-backend and Android tests separately when available.

See [Phase 4 backend requirements](../../docs/Phase4_Backend_Integration_Requirements.md) for
documented operations, proposed schema additions, ownership rules and remaining integration gaps.

## Future verification commands — NOT RUN; separate authorization required

```powershell
node --test tests/*.test.cjs
.\node_modules\.bin\tsc.cmd --noEmit --incremental false
```

The Node suite mocks native APIs, network transport and SecureStore. It does not start Expo,
contact a backend or verify an Android device. Shared native STOMP infrastructure exists, but Mock Mode never opens it. Native compatibility remains unverified.

Enquiry retry keys are held in memory per authenticated session, including across sheet remounts.
They do not survive an app restart or a replacement session. The contract supplies no enquiry lookup
by submission key; ambiguous failures and conflicts cannot be reconciled automatically. Backend
verification must confirm authenticated ownership, AVAILABLE checks and atomic idempotency.

## Phase 6 Mock Mode consolidation (Tasks 6.01–6.12)

### Nine-contract operation & scenario matrix

| Contract | Mock implementation | Supported scenarios | Unsupported / backend-only |
|---|---|---|---|
| `notifications` | Audience filter (`ALL`/`TENANT`/`LISTER`), newest-first sort, max 50 rows, active-user scoped | `success`, `empty`, `slow`, `network`, `validation`, `unauthorized`, `forbidden` | Unread counts beyond the latest 50 rows |
| `markAllNotificationsRead` | Marks all notifications `isRead: true` for active user; preserves unread state for other users | `success`, `slow`, `network`, `unauthorized`, `forbidden` | Multi-device concurrent read sync |
| `notificationPreferences` | Per-user defaults (`inquiryAlertsEnabled: true`, `listingChangeAlertsEnabled: true`, `newListingAlertsEnabled: false`) | `success`, `slow`, `network`, `unauthorized`, `forbidden` | Cross-device preference sync |
| `updateNotificationPreferences` | Strict 3-boolean validation; preserves existing notification history | `success`, `slow`, `network`, `validation`, `unauthorized`, `forbidden` | Server-side push suppression enforcement |
| `/user/queue/notifications` | Socket-free `emitMockNotification` gated by user preferences & active session; deduplicated by ID | `success`, `duplicate-event`, `transport-interruption` | Real STOMP broker TLS/heartbeat/token refresh |
| `roomReviews` | Seeded + `submittedMockReviews`, 5-bucket distribution, `avgRating`, `totalCount`, UUID & timestamp validation | `success`, `empty`, `slow`, `network`, `validation`, `not-found`, `unauthorized` | `reviewerUserId` / `isOwnReview`, tag catalogue query |
| `messReviews` | Seeded + `submittedMockReviews`, `isVerifiedStay: false` always, zeroed 5 buckets on `empty` | `success`, `empty`, `slow`, `network`, `validation`, `not-found`, `unauthorized` | `reviewerUserId` / `isOwnReview`, mess ownership fields |
| `submitReview` | Ownership checks (`FORBIDDEN`), 1-review-per-user-per-target (`DUPLICATE_REQUEST`), qualifying visit `isVerifiedStay`, aggregate updates, preference-gated `LISTING_UPDATED` | `success`, `slow`, `network`, `validation`, `not-found`, `unauthorized`, `forbidden` | Server feedback-tag catalogue enforcement |
| `reportContent` | Target existence checks (`ROOM_LISTING`/`MESS_LISTING`/`REVIEW`), UUID/reason/`details<=1000` validation, persistent `OPEN` records, duplicate `OPEN` block (`DUPLICATE_REQUEST`), allows re-report after `REVIEWED`/`ACTIONED` | `success`, `slow`, `network`, `validation`, `not-found`, `unauthorized`, `forbidden` | Moderation workflow / `REPORT_REVIEWED` generation, target-reason compatibility rules |

### Fixture, reset, and session isolation semantics
- `resetMockDatabase()` increments `generation`, re-clones `mockData`, clears `notificationPrefs`, `submittedMockReviews`, `mockReviewOwners`, `mockReports`, and calls `resetMockMessages()`.
- `applyAuthPayload()` clears sensitive resource drafts (`clearAllSensitiveDrafts()`) when replacing an active authenticated non-guest session, ensuring same-account reauthentication isolation alongside `sessionEpoch` and modal `openSeq` guards.
- No `REPORT_REVIEWED` notifications are emitted on `reportContent` submission; no administrative moderation actions exist in Mock Mode.

### Future Phase 6 manual verification checklist (NOT RUN)
1. Notifications Center: load `ALL`/`TENANT`/`LISTER` tabs, verify newest-first ordering (max 50), test `Mark All Read` optimistic update and failure rollback while preserving incoming push notifications, verify Inbox unread badge remains independent.
2. Preferences: verify switches stay disabled until hydrated, toggle preferences rapidly to confirm serialized queue + rollback on error + history preservation.
3. STOMP push: emit mock notification matching active conversation (banner suppressed, unread/list updated) vs different conversation (banner shown, tap navigates by priority).
4. Reviews: open room and mess details, verify 5-bucket distribution and empty states, submit room review (verify `DUPLICATE_REQUEST` handling, aggregate refresh, and blocked self-review), confirm mess review submission remains disabled until backend ownership fields exist.
5. Reporting: report `ROOM_LISTING`, `MESS_LISTING`, and `REVIEW` targets; verify `VALIDATION_ERROR`, `NOT_FOUND`, `DUPLICATE_REQUEST`, dismiss/reopen stale-response guard, and logout/account-switch draft cleanup.
