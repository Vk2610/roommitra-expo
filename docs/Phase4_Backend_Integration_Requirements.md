# Phase 4 backend integration requirements

This is a frontend handover, not evidence that any backend operation has been deployed.
The repository is `Vk2610/roommitra-expo`. No backend source, schema or database was changed.

Source: the supplied `RoomMitra_Phase4_Frontend_API_Contract.docx`, API 1 through API 5,
especially the complete API 4 — Update Mess Listing section. The Word contract was supplied
separately and is not checked into this repository. The latest task separately proposes
My Mess retrieval and an explicit ownership field. Those additions need backend confirmation.

## A. Documented APIs versus proposed additions

“Documented” below means specified by the supplied contract, not verified against a running server.

| Status | GraphQL field signature | Frontend integration |
| --- | --- | --- |
| Documented, API 1 | `searchMesses(city: String, query: String, dietType: DietType): [MessListing!]!` | Mess Discovery |
| Documented, API 2 | `messDetail(id: ID!): MessListing!` | Mess Details |
| Documented, API 3 | `createMessListing(input: CreateMessInput!): MessListing!` | Post Mess |
| Documented, API 4 | `updateMessListing(id: ID!, timings: String, dailyRate: Int, monthlyTiffinRate: Int, menuHighlight: String): MessListing!` | Edit Mess |
| Documented, API 5 | `enquireMess(messId: ID!, enquiryType: MessEnquiryType!, message: String, idempotencyKey: String!): MessEnquiry!` | Mess Enquiry |
| **PROPOSED / BACKEND CONFIRMATION REQUIRED** | `myMessListings: [MessListing!]!` on `Query` | My Posts -> Mess |
| **PROPOSED / BACKEND CONFIRMATION REQUIRED** | `isOwnedByCurrentUser: Boolean!` on `MessListing` | Ownership evidence for Edit Mess |

Do not replace API 4's scalar arguments with an input object. The existing TypeScript
`UpdateMessInput` is a local patch type, not a GraphQL input type. `id` is `ID!`, not `UUID!`.
The frontend does not send creator IDs, ownership flags, signup roles or an update idempotency key.

## B. My Mess listings query — PROPOSED / BACKEND CONFIRMATION REQUIRED

Proposed field definition:

```graphql
myMessListings: [MessListing!]!
```

Exact frontend operation and selection set:

```graphql
query MyMessListings {
  myMessListings {
    id
    name
    city
    locality
    postedByRole
    dietType
    timings
    dailyRate
    monthlyTiffinRate
    menuHighlight
    mealPlans
    subscriptionDetails
    contactPhone
    avgRating
    reviewCount
    photos {
      id
      imageUrl
      label
      uploadedBy
      displayOrder
    }
    createdAt
    isOwnedByCurrentUser
  }
}
```

- Endpoint: `POST /graphql`; JSON headers `Content-Type: application/json` and `Accept: application/json`.
- Authentication: `Authorization: Bearer <accessToken>`, using the existing JWT architecture.
- Arguments: none. The frontend sends `{}` as variables; it never supplies a user ID.
- Resolve the current user from the verified JWT principal and filter by the original listing creator.
  Return that user's posts across cities and both per-listing poster roles. Do not filter ownership
  by `MESS_OWNER`, global signup role, name, phone or locality.
- Return `[]` when the user has no listings. Do not return null, omit the field, or emit NOT_FOUND
  for an empty collection. Reject unauthenticated calls rather than returning someone else's data.
- Proposed sorting: `createdAt` descending, then `id` ascending for deterministic ties. The frontend
  applies this ordering too. Return photos ordered by `displayOrder` ascending; the frontend also sorts them.
- No pagination, city filter or status argument is currently proposed. Agree any later expansion explicitly.
- Include every selected field. Existing nullable detail fields (`mealPlans`, `subscriptionDetails`,
  `contactPhone`) must be explicit strings or null. `photos` must be an array, including `[]` where appropriate.

The frontend rejects malformed collections, duplicate listing IDs, incomplete detail/photo data,
missing ownership booleans, and records not explicitly owned by the current user. It shows Retry
and disables editing; it never substitutes mock data in real mode. An unknown query/field is a
backend contract gap, not a reason to infer ownership from public discovery or details.

## C. Ownership field — PROPOSED / BACKEND CONFIRMATION REQUIRED

```graphql
isOwnedByCurrentUser: Boolean!
```

Calculate this server-side by comparing the authenticated principal's user ID with the listing's
original creator ID (the contract calls this `posted_by_user_id` / `postedByUserId`). On
`myMessListings`, every returned record must be owned and have this flag set to true.
If this field is also exposed on public listing operations, anonymous/non-owner callers must not
receive true. Public detail ownership exposure is not required by the current frontend selection.

`postedByRole` only describes how a particular post was published. Both MESS_OWNER and CUSTOMER
may edit their own posts. Neither role permits editing another user's post. The mutation must
independently enforce ownership on every request, regardless of any client-side boolean or cache.

If the backend does not provide the ownership field, My Posts fails closed and Edit Mess is hidden.
Do not solve that gap by changing the frontend field name or assuming all results are owned.

## D. Update Mess mutation — documented API 4

Exact documented signature:

```graphql
updateMessListing(
  id: ID!
  timings: String
  dailyRate: Int
  monthlyTiffinRate: Int
  menuHighlight: String
): MessListing!
```

Exact frontend mutation and documented response selection:

```graphql
mutation UpdateMessListing(
  $id: ID!, $timings: String, $dailyRate: Int,
  $monthlyTiffinRate: Int, $menuHighlight: String
) {
  updateMessListing(
    id: $id, timings: $timings, dailyRate: $dailyRate,
    monthlyTiffinRate: $monthlyTiffinRate, menuHighlight: $menuHighlight
  ) {
    id name city locality postedByRole dietType timings dailyRate monthlyTiffinRate
    menuHighlight avgRating reviewCount createdAt
  }
}
```

Authenticate with the same bearer JWT and verify original creator ownership before updating.
Validate the listing UUID and each provided value. Provided strings must be non-blank; rates
must be positive integers within GraphQL's signed 32-bit range. The current editor also caps
timings at 140 characters and menu highlights at 500 characters. Those are existing frontend
limits; the supplied API 4 section does not state those string maxima. Confirm server limits.

Only the four operational fields are editable. The frontend builds a patch of changed fields,
trims strings and omits unchanged fields. It sends no request for an unchanged form. Per the
contract, omitted/null scalar arguments leave stored values unchanged; the frontend itself omits
unchanged arguments from variables rather than sending explicit nulls.

The server must update only supplied fields and preserve immutable identity, creator, role, city,
locality, diet, photos, plans, subscriptions, phone, ratings, review count and creation timestamp.
Return the persisted listing, not a success boolean, null or the unpersisted request patch.
The frontend verifies the response ID, field types and that requested values were applied before
showing success. Repeating the same scalar values is naturally idempotent; no new update-key
argument is introduced. Retry after a transient failure keeps the current form.

API 4's example selection omits photos, plans, contact fields and ownership. The frontend preserves
those fields from an already ownership-verified record and merges only validated response fields.
It does not add proposed ownership selections to this existing mutation or manufacture true.

| Error | Required behavior |
| --- | --- |
| `NOT_FOUND` | Listing no longer exists. Close the editor, remove its cached My Posts record, notify and refresh My Posts/discovery. |
| `FORBIDDEN` | Current principal is not the original creator. Close the editor, remove its Edit entry, notify and refresh. |
| `VALIDATION_ERROR` | Keep the editor and typed values; show the returned message inline. Local validation also identifies invalid fields. |
| `UNAUTHENTICATED`, `UNAUTHORIZED`, or HTTP 401 | Use existing session clearing/login navigation. The contract names UNAUTHENTICATED; the existing client also handles UNAUTHORIZED. |
| Network/server failure | Preserve the form and allow manual retry. Do not synthesize a successful update. |
| Missing/malformed/mismatched response | No success or navigation. Keep edits and explain that the update could not be confirmed. |

Use the existing GraphQL `errors[].extensions.errorCode` envelope. Authentication can fail with
GraphQL HTTP 200 errors or HTTP 401, as described in the supplied contract.

## E. Backend acceptance criteria (for later verification)

These are acceptance requirements, not results of executed tests.

1. User A cannot retrieve User B's private posts through `myMessListings`.
2. User A cannot update User B's listing even with a valid guessed UUID or forged ownership flag.
3. Both MESS_OWNER and CUSTOMER can edit their own original posts.
4. An authenticated account with no posts receives `{"data":{"myMessListings":[]}}`.
5. Missing, invalid, expired and revoked JWTs are rejected. Client-supplied creator IDs never influence authorization.
6. Successful updates return the correct UUID and the newly persisted operational fields.
7. Every omitted/null field remains unchanged; identity, ownership, plans, photos and other unsupported fields remain unchanged.
8. Invalid UUIDs, blank provided strings, non-positive rates and out-of-range integers are rejected without mutation.
9. A deleted listing yields NOT_FOUND and an unowned listing yields FORBIDDEN; neither reports success.
10. Retrieval includes the exact proposed ownership field and stable ordering, including after publication/editing.
11. Malformed or missing response data never causes frontend success. Retries repeat the intended partial update.

## F. Example GraphQL requests and responses

All examples below are illustrative contract examples, not live server captures. Use the full
operations above with these variables and bearer authorization.

### Retrieval — PROPOSED / BACKEND CONFIRMATION REQUIRED

```json
{
  "query": "query MyMessListings { myMessListings { id name city locality postedByRole dietType timings dailyRate monthlyTiffinRate menuHighlight mealPlans subscriptionDetails contactPhone avgRating reviewCount photos { id imageUrl label uploadedBy displayOrder } createdAt isOwnedByCurrentUser } }",
  "variables": {}
}
```

```json
{
  "data": {
    "myMessListings": [{
      "id": "b8c3d4e5-1122-4334-8990-abcdef123456",
      "name": "Shivneri Gharghuti Mess",
      "city": "Satara",
      "locality": "Sadar Bazar",
      "postedByRole": "CUSTOMER",
      "dietType": "VEG",
      "timings": "12:00 PM - 3:00 PM",
      "dailyRate": 80,
      "monthlyTiffinRate": 2500,
      "menuHighlight": "Chapati, bhaji, dal and rice",
      "mealPlans": null,
      "subscriptionDetails": null,
      "contactPhone": null,
      "avgRating": 0,
      "reviewCount": 0,
      "photos": [],
      "createdAt": "2026-12-13T09:40:00Z",
      "isOwnedByCurrentUser": true
    }]
  }
}
```

Empty response to that same proposed request:

```json
{"data":{"myMessListings":[]}}
```

### Successful partial update — documented API 4

```json
{
  "query": "mutation UpdateMessListing($id: ID!, $timings: String, $dailyRate: Int, $monthlyTiffinRate: Int, $menuHighlight: String) { updateMessListing(id: $id, timings: $timings, dailyRate: $dailyRate, monthlyTiffinRate: $monthlyTiffinRate, menuHighlight: $menuHighlight) { id name city locality postedByRole dietType timings dailyRate monthlyTiffinRate menuHighlight avgRating reviewCount createdAt } }",
  "variables": {
    "id": "b8c3d4e5-1122-4334-8990-abcdef123456",
    "dailyRate": 90,
    "menuHighlight": "Chapati, paneer, dal and rice"
  }
}
```

```json
{
  "data": {
    "updateMessListing": {
      "id": "b8c3d4e5-1122-4334-8990-abcdef123456",
      "name": "Shivneri Gharghuti Mess",
      "city": "Satara",
      "locality": "Sadar Bazar",
      "postedByRole": "CUSTOMER",
      "dietType": "VEG",
      "timings": "12:00 PM - 3:00 PM",
      "dailyRate": 90,
      "monthlyTiffinRate": 2500,
      "menuHighlight": "Chapati, paneer, dal and rice",
      "avgRating": 0,
      "reviewCount": 0,
      "createdAt": "2026-12-13T09:40:00Z"
    }
  }
}
```

Timings and monthly rate remain unchanged because they were omitted. Ownership does not
depend on CUSTOMER versus MESS_OWNER.

### Forbidden access

If User B sends the same update request for User A's listing, the backend must not modify it:

```json
{
  "data": null,
  "errors": [{
    "message": "You are not allowed to update this mess listing.",
    "extensions": { "errorCode": "FORBIDDEN" }
  }]
}
```

### Validation failure

For the update operation above, invalid variables such as:

```json
{"id":"b8c3d4e5-1122-4334-8990-abcdef123456","dailyRate":0}
```

must leave the listing unchanged and return:

```json
{
  "data": null,
  "errors": [{
    "message": "Daily meal rate must be greater than zero.",
    "extensions": { "errorCode": "VALIDATION_ERROR" }
  }]
}
```

## G. Frontend mapping and static review

| File | Responsibility |
| --- | --- |
| `src/features/mess/messApi.ts` | Authenticated `myListings()` and scalar `update(id, patch)`; exact operations; existing authentication error handling; runtime response verification. |
| `src/features/mess/types.ts` | Preserves `MyMessListing`; typed four-field patch, scalar variables and documented update response. |
| `src/features/mess/messManagement.ts` | Patch validation, response whitelist, ownership/detail validation and malformed-response errors. |
| `src/features/mess/MyMessTabContent.tsx` | Loading/empty/retry/error/refresh; private session-scoped rendering; refetch after publication/edit revisions. |
| `src/features/mess/EditMessScreen.tsx` | Existing four-field editor; fetch ownership-verified data for direct entry; changed-field submission; concurrent/stale guards; safe errors and confirmed success. |
| `src/features/mess/myMessesStore.ts` | Private listing cache scoped to current user ID and session object, replace/remove records, notices, sensitive-session cleanup. |
| `src/features/mess/useMessDetail.ts` | Refetches open details when a mess revision invalidates the prior response. |
| `src/mocks/mockApi.ts` | GraphQL dispatch delegates to existing `mockMyMesses` / `mockUpdateMessListing`; ownership, scenarios, session epochs and reset guards retained. |

Static review of Mock Mode: retrieval filters `messOwners[id]` against the active mock user;
`ownedMess` rejects other users before assigning the four-field patch. Updates mutate the same
in-memory listing used by search and details. Reset re-clones fixtures and clears sensitive
frontend state through the existing reset/session flow. GraphQL requests are intercepted before
the real HTTP branch whenever Mock Mode is active; no real-mode fallback to mock data exists.
Direct helper scenario name `myMesses` is retained; the frontend GraphQL path uses `myMessListings`.

On confirmed edits, the frontend updates My Posts and any selected listing, clears the existing
GraphQL cache, increments the mess discovery revision and returns to My Posts with a notice.
Mounted discovery, details and My Posts consumers refetch. Publication already increments this
revision; a newly mounted My Posts tab also fetches current listings.

## Remaining backend confirmations and verification limits

- Confirm/add `myMessListings` and `MessListing.isOwnedByCurrentUser`. The frontend integration
  alone cannot make these proposed schema additions available on a backend.
- Confirm the retrieval visibility rules, nullability, sorting and any server text-length limits.
- Verify JWT ownership filtering and mutation authorization with two independent accounts.
- Existing enquiry follow-up: confirm atomic key/payload/user idempotency. No enquiry lookup by
  submission key is documented. Client retry keys are memory/session scoped; ambiguous outcomes
  after a full restart cannot be reconciled through a documented API. The supplied enquiry example
  prefixes its key with `mess-enq-` despite asking for a UUID; the frontend sends a bare valid UUID.
- No backend, Android, network or automated test execution was performed for this task. Tests,
  TypeScript checks and git diff checks were explicitly prohibited and were not run. Newly authored
  or adjusted tests require a separate authorized execution step; their passing status is unknown.

## Phase 5 Task 5.2B — Book Visit handover

Source: supplied RoomMitra_Phase5_Frontend_API_Contract.docx, complete API 4 (Book Property Visit). Documented does not mean deployed or live-verified.

```graphql
mutation BookVisit($listingId: ID!, $visitDate: String!, $visitTimeSlot: String!, $idempotencyKey: String!) {
  bookVisit(listingId: $listingId, visitDate: $visitDate, visitTimeSlot: $visitTimeSlot, idempotencyKey: $idempotencyKey) {
    conversationId nextStepsMessage
    visit { id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt }
  }
}
```

- POST /graphql with existing bearer JWT infrastructure; authenticated non-creators only. JWT principal supplies visitor identity.
- Room Detail now requests `listing.postedByUserId` for the required self-booking guard. This field was absent from the previous frontend selection. Backend must confirm it exists on the room listing schema; there is no fallback inference from names or posting roles.
- Dates use IST today through today +30 calendar days, inclusive, with strict YYYY-MM-DD values. Positive room availability/occupancy and creator permissions must be checked server-side at mutation time.
- Slots are frontend preferences: 10:00 AM - 11:00 AM and 5:00 PM - 6:00 PM, following the supplied integration guide examples. No authoritative availability/slot endpoint exists in the supplied contract. Slot strings are nonblank and at most 30 characters.
- UUID keys are at most 80 characters. Same session, listing, date and slot retain the same payload/key after uncertain failures, closing/reopening and remounting. Distinct selections have separate keys. Confirmed receipts remain cached during that session to prevent replay. Cache is memory-only, not durable across restart or session replacement.
- Backend must atomically return the original payload for identical retries, reject conflicting key reuse and reject duplicate active slots across PENDING, CONFIRMED, ACCEPTED and RESCHEDULE_REQUESTED. Cancellation frees the active slot; cancellation itself is outside this task.
- Server creates/reuses the listing-and-tenant conversation, promotes it to Visits, stores/broadcasts the SYSTEM visit card, and generates its lister notification. Frontend sends no extra chat message or notification.
- Confirmation uses returned visit/status, conversation UUID and nextStepsMessage. PENDING is displayed as pending, not accepted.
- VALIDATION_ERROR, FORBIDDEN, NOT_FOUND, DUPLICATE_REQUEST and network/server failures remain inline with selections retained. The task explicitly requires keeping failed booking sheets open; this differs from the API 4 table suggesting close/refresh on NOT_FOUND. Session expiry uses existing clear/login handling.
- Duplicate errors contain no authoritative conversation ID in the documented envelope. No existing-thread navigation is fabricated.
- Chat Thread and My Visits routes are absent: their confirmation buttons are disabled. Navigation is deferred to subsequent Phase 5 tasks.
- myScheduledVisits and inboxConversations functions/resources are absent. Their required post-booking refresh is deferred to Tasks 5.3/5.4. Do not resubmit successful bookings to retry a future refresh failure.
- Mock Mode reuses its dispatcher, database, creator map, scenarios, session/reset guards and messaging simulator. It stores PENDING visits, conversations, SYSTEM cards and a local lister notification, without sockets or network. Full event/read-receipt support remains Task 5.8.
- Contract examples contain non-UUID prefixes in listing/user/visit IDs and booking keys despite requiring UUIDs. Frontend uses valid bare UUIDs; backend examples need correction/confirmation.
- Tests, TypeScript checks, builds, lint, app startup and live/runtime verification were prohibited and not performed. Implementation is statically reviewed only; no passing validation or deployed backend readiness is claimed.

## Phase 5 Task 5.3B — My Visits and lifecycle handover

Authoritative source: supplied Phase5 Frontend API Contract, complete APIs 1, 5 and 6. These signatures are documented, not backend-deployment confirmations.

```graphql
query MyScheduledVisits {
  myScheduledVisits { id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt }
}
mutation RespondToVisit($visitId: ID!, $action: VisitAction!) {
  respondToVisit(visitId: $visitId, action: $action) { id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt }
}
mutation CancelVisit($visitId: ID!) {
  cancelVisit(visitId: $visitId) { id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt }
}
```

- Schema signatures: `myScheduledVisits: [VisitRequest!]!`, `respondToVisit(visitId: ID!, action: VisitAction!): VisitRequest!`, `cancelVisit(visitId: ID!): VisitRequest!`. No scalar/enum invention or lifecycle idempotency arguments are needed. VisitAction is ACCEPT or RESCHEDULE.
- Every request requires bearer JWT. Retrieval filters by visitorUserId OR listerUserId. Only the lister can respond; either participant can cancel. Frontend validates response fields, participation, IDs and returned mutation target. Backend independently enforces permissions.
- Upcoming: PENDING, CONFIRMED, ACCEPTED, RESCHEDULE_REQUESTED. Closed: CANCELLED, COMPLETED. No date-driven automatic state transitions. Sort by visitDate DESC, createdAt DESC, stable ID tie-breaker.
- The contract explicitly permits responses to any non-terminal visit, including repeated active responses; each successful call may append another SYSTEM message. UI blocks concurrent sibling actions. ACCEPT normally yields ACCEPTED and RESCHEDULE normally yields RESCHEDULE_REQUESTED; UI uses the actual valid response. CONFIRMED remains distinct and its originating transition is still unspecified.
- Reschedule is a request only. There is no replacement-slot/date API or visitor acceptance workflow in this task. Cancel returns a retained CANCELLED record and frees its slot server-side.
- List request sequence numbers invalidate pending reads before/after mutations so old results cannot overwrite newer mutation results. Mutation success updates the local record and dismisses confirmation before an independent list refresh. Refresh failure is not mutation failure.
- Ambiguous mutation failures mark that visit for mandatory retrieval before another mutation. If status or updatedAt changed, retry is stopped and the retrieved state is used. If reconciliation fails, mutation remains blocked until retrieval succeeds. There is no automatic lifecycle mutation retry.
- Backend creates SYSTEM cards and notifications. Frontend sends none. Minimum mock transitions reuse the shared visit database/conversations and append one local SYSTEM card per successful call; terminal/permission failures append none. The conversation visitStatus follows the latest created visit for that listing/visitor, not merely the last older visit acted on.
- The existing MyVisitsScreen, ScheduledVisitCard and VisitActionConfirmation remain presentation-only and were not redesigned. A functional account route `/my-visits` and container provide data, counts, permissions, actions, refresh and back navigation.
- Profile source had no Scheduled Visits entry, so a minimal entry using existing styling was added. Booking confirmation now enables My Visits and closes before navigating. Chat stays disabled; no Chat Thread route exists.
- VisitRequest has no conversationId. No visit/listing ID is substituted and startConversation is not called for resolution. Later Inbox/Chat work must establish authoritative mapping. Property-title navigation uses the existing `/room/[id]` route.
- Booking success invalidates a small visit revision resource; mounted My Visits refetches, and new mounts always retrieve current data. No private visit collection is stored globally. Session changes clear local state and invalidate pending responses. Inbox refresh remains deferred to Task 5.4B.
- No backend, schema, database, migration, dependency, Inbox, Chat or STOMP implementation was added. Tests, TypeScript, lint, builds, app startup and live/runtime verification were not run. All behavior remains unverified by execution.

## Phase 5 Task 5.4B — Inbox and direct enquiry handover

Source: complete APIs 2 and 7 of the supplied Phase5 Frontend API Contract; API 3 was reviewed for context only. Documented does not mean deployed or live-verified.

```graphql
query InboxConversations($tab: InboxTab) {
  inboxConversations(tab: $tab) { id listingId propertyTitle locality counterpartName hasVisitRequest visitStatus unreadCount lastMessagePreview lastMessageAt }
}
mutation StartConversation($listingId: ID!) {
  startConversation(listingId: $listingId) { id listingId propertyTitle locality counterpartName hasVisitRequest visitStatus unreadCount lastMessagePreview lastMessageAt }
}
```

- Exact schema signatures: `inboxConversations(tab: InboxTab): [Conversation!]!` and `startConversation(listingId: ID!): Conversation!`. JWT authentication is required; principal identity must filter conversations to tenant/lister participants. The response contains no participant IDs, so frontend cannot independently verify membership from this selection; backend filtering is mandatory.
- Container requests ALL once per focus/refresh/invalidation, preserving the collection during refresh failures, then filters locally. UI ALL maps to all rows; VISIT_REQUESTS maps to hasVisitRequest=true (contract VISITS); CHATS maps to false. Counts come from the complete collection. Switching tabs needs no redundant query. Selected tab remains stable during refresh.
- Rows are sorted by lastMessageAt descending, then ID for deterministic ties. counterpartName maps to participantName; id to conversationId; nullable preview to empty display text; timestamp to IST display text; visitStatus to its actual status label. No visit date, avatar or participant identity is invented. City is deliberately omitted from the presentation subtitle because the query has no city filter or city field and returns conversations across cities.
- lastMessagePreview is nullable and backend-truncated to at most 100 characters. lastMessageAt is nonnull ISO text, including an authoritative activity timestamp for newly empty threads. visitStatus is nullable and represents the most recent visit for this listing/tenant pair.
- unreadCount is authoritative incoming unread USER/SYSTEM count; own USER messages do not count. Bottom navigation uses the sum across ALL rows, never the selected subset. Inbox does not mark anything read. No separate authoritative alert count is supplied; unreadAlertsCount and alert navigation are not connected to fabricated values.
- startConversation must reject self-messaging and missing/SUSPENDED listings, derive counterpart data, and atomically reuse UNIQUE(listing_id, tenant_user_id). Retries return the same conversation ID. Booking promotes the same conversation to Visits without losing history.
- Room Detail Message now authenticates, prevents concurrent requests, hides for known creators, shows pending/error state and validates the returned listing/conversation IDs. The server creates/reuses conversations; the frontend never creates a local production thread.
- Chat Thread route is absent. Inbox selection and successful direct enquiry store `{owner, conversation}` in `useInboxResource.pending` as the explicit Task 5.5B handoff. Consumers must verify owner identity, then navigate using conversation.id when a real route is implemented. Until then selection shows an unavailable notice; direct enquiry may open the existing Inbox route. No messaging functionality is claimed.
- Inbox focus, foreground and explicit refresh refetch the collection. Existing visit booking revision invalidates mounted Inbox; successful respond/cancel additionally invalidate the Inbox revision. No polling, conversationMessages, STOMP, sends or read receipts are implemented.
- Session identity guards and request generations discard late responses. Sensitive session cleanup clears pending handoff and unread badge. No global conversation collection cache persists across accounts. Existing authentication architecture is reused.
- Minimum mock handlers use the existing database, participant relationships, room creator map and messages. Message records from database and simulator are deduplicated by canonical ID. Summaries derive actual counterpart names, previews, counts and latest visit state; startConversation reuses participants/listing or creates a thread once. Existing generic scenario/session/reset guards apply before mutation; no real network or socket fallback exists.
- Backend must confirm deployed schema, authorization, nullable preview/status and nonnull timestamps. Avatars, visit schedule details, separate alert totals and a direct Chat destination remain absent/deferred requirements, not invented additions.
- No tests, TypeScript, lint, builds, app startup, runtime verification or live API calls were performed. Frontend behavior is implemented but unverified by execution. No backend/database/schema/dependency changes or commits/pushes.

## Phase 5 Task 5.5B — Conversation history and Chat navigation

Source: complete API 3 of the supplied Phase5 Frontend API Contract. Contracted signature is `conversationMessages(conversationId: ID!, limit: Int): [Message!]!`; deployment is not confirmed.

```graphql
query ConversationMessages($conversationId: ID!, $limit: Int) {
  conversationMessages(conversationId: $conversationId, limit: $limit) {
    id conversationId senderUserId senderType body isRead createdAt
    visitCard { id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt }
  }
}
```

- Requests use existing bearer JWT infrastructure and limit 50. The server must enforce tenant/lister membership. UUIDs, conversation correlation, sender type/identity, text, read flag, timestamps, duplicate message IDs and nested visit data are validated. Invalid optional structured cards become informational SYSTEM text; no invented visit fields are used.
- History is ordered createdAt ascending with deterministic ID ties. IST date separators and consecutive USER flags are presentation-only. Canonical server message IDs and bodies are preserved. Outgoing USER messages compare senderUserId with the authenticated user. isRead=true may display Read; false is not Delivered. No delivery acknowledgement is invented.
- The contract exposes latest-N history only (default 50, maximum 100). No pagination cursor, offset, page or before/after argument exists. hasOlderMessages remains false and no complete-history claim is made.
- Existing Chat route now renders a functional container. Session-owned matching Inbox pending metadata is consumed after successful history load. Deep links resolve the ID through authenticated Inbox retrieval; metadata is not fabricated. Header uses counterpartName, propertyTitle, locality and supplied visitStatus; View Property uses the actual listingId. Avatars and thumbnails use existing fallbacks.
- Inbox cards, direct enquiry success and booking confirmation now navigate to `/chat/[id]` using actual returned conversation UUIDs. No extra startConversation call is used to open existing threads. My Visits resolves visitor conversations only when a unique authenticated Inbox row matches listingId and hasVisitRequest; the documented listing/tenant uniqueness makes that safe for the visitor. Lister resolution remains disabled because rows lack tenant IDs and multiple tenant threads can share a listing. Backend should supply a documented visit-to-conversation resolution contract in a later task.
- SYSTEM cards retain their historical snapshot and event body. Actions are derived from separately retrieved current myScheduledVisits, not snapshot status. If current visits cannot be retrieved, cards remain informational. Each attempted action retrieves current visits again, checks permissions/status and reuses visitApi respond/cancel. Cancel/reschedule use existing confirmation UI. In-flight actions are locked; uncertain failures require reconciliation before any new mutation gesture. Successful actions invalidate visits/Inbox and refresh history to display backend-created SYSTEM messages. No manual messages or notifications are emitted.
- CONFIRMED and ACCEPTED remain distinct. Rescheduling remains request-only. Historical snapshots versus backend-hydrated current visitCard semantics remain a backend clarification; frontend never rewrites historical event content to hide past states.
- History state is local and scoped to session object and route ID; generations/sequence guards prevent stale responses. Sensitive data is not persisted. Focus/retry reloads preserve existing history on recoverable errors. FORBIDDEN/NOT_FOUND invalidate Inbox and return there; expiry follows existing login recovery.
- Composer stays visible but disabled, explaining that sending/read receipts are unavailable. No optimistic messages, clientMessageId, STOMP, socket, send or read calls are implemented.
- Mock conversationMessages uses existing database/simulator messages deduplicated by ID, validates active user and conversation membership, returns canonical fields in chronological latest-N order, and maps existing USER/SYSTEM records without marking them read. Existing generic scenarios, session epochs and reset guards apply. No separate message database is introduced.
- Tests, TypeScript, lint, builds, application startup and live/runtime verification were not performed. Implemented behavior remains unverified by execution; backend readiness is not claimed.

## Phase 5 Task 5.6 — Shared authenticated realtime transport

Status: frontend infrastructure implemented, NOT verified by execution or a live connection.
Source: supplied Phase5 Frontend API Contract, API 8 (STOMP session/private queues), with API 9/10 event definitions. Explicit Task 5.6 scope subscribes to only the three Phase 5 queues; the contract's Phase 6 notification queue is deliberately deferred.

### Dependency and static compatibility assessment

- User explicitly approved exact runtime dependency `@stomp/stompjs@7.5.0`. Installed with `npm install --save-exact @stomp/stompjs@7.5.0`; package.json pins 7.5.0 and lockfile records its registry artifact/integrity. No SockJS, polyfill or other direct dependency was installed. No force/legacy-peer-deps flags or audit remediation were used.
- The first sandboxed install failed registry DNS resolution; the identical approved command succeeded with network permission. This was package registry access, not a backend request.
- Static package source requires native TextEncoder/TextDecoder. Availability in this exact Expo/Hermes release/native runtime is not established by source inspection. The factory fails closed with ERROR when absent. Any required polyfill or native configuration change requires separate approval; none was added.
- forceBinaryWSFrames and appendMissingNULLonIncoming remain false. React Native NULL/frame workarounds require device evidence and broker compatibility review; enabling NULL appending indiscriminately can damage fragmented frames. Native compatibility is not claimed.

### Architecture and configuration

- RootLayout starts one module-level realtimeManager. No screen owns a client. Manager uses the existing auth store, tokenStorage, sensitive-session cleanup, AppState, Zustand status and Inbox/Chat revision resources.
- WebSocket host comes from existing getGraphQLEndpoint configuration. HTTP becomes ws, HTTPS becomes wss; pathname is replaced with `/ws`, never `/graphql/ws`. Userinfo, query strings, fragments and unsupported protocols are rejected. Non-development connections require HTTPS-derived wss. No user ID or JWT appears in the URL.
- Backend deployment must confirm root `/ws` routing, native/browser allowed origins, TLS, proxy WebSocket upgrade forwarding and timeouts. Gateway-specific path prefixes are not inferred or invented.
- Only native WebSocket transport is used, with STOMP 1.2 negotiation. No SockJS fallback exists.

### Authentication and lifecycle

- Connect only after hydration for authenticated non-guests while foregrounded. Retrieve latest access token in beforeConnect on every initial connection/reconnect. Reject missing/mock tokens before native socket activation and apply existing real-session isolation guard.
- Authorization is supplied as `Bearer <accessToken>` in CONNECT headers only. Headers are cleared after CONNECT/close/teardown. Raw-frame/debug logging is disabled; errors shown by the manager are sanitized generic messages.
- States: DISCONNECTED, CONNECTING, CONNECTED, RECONNECTING, ERROR, with native/mock transport identity. Socket status is not delivery acknowledgement.
- Token-storage listeners carry no tokens. Saving/replacing/clearing tokens notifies the manager. Replacement teardown and activation are serialized, with generation guards on asynchronous token lookup, subscriptions and callbacks. No independent refresh-token mechanism is added.
- Session identity uses the auth user object plus generation, not user ID alone. Account changes clear session event listeners. Logout/sensitive cleanup immediately invalidates callbacks, stops reconnect and removes subscriptions; root disposal removes lifecycle listeners.
- Explicit UNAUTHENTICATED events/frames follow existing local session clear/Login handling. Unknown STOMP ERROR frames stop with ERROR rather than retrying indefinitely or guessing token validity from arbitrary prose. Backend should return a machine-readable errorCode for reliable auth classification.
- Backgrounding deactivates the connection; foregrounding creates one eligible replacement. No background service or continuous background connectivity is claimed.

### Subscriptions and typed events

- Subscribe once per successful connection to `/user/queue/messages`, `/user/queue/read-receipts`, `/user/queue/errors`; resubscribe after reconnection. No raw broker queues, public topics, `/user/queue/inbox` or notification queue is subscribed.
- Messages: canonical id/conversationId, nullable SYSTEM senderUserId, USER/SYSTEM senderType, body, isRead, createdAt, optional clientMessageId and optional/null structured visitCard. visitCard validates through existing VisitRequest parser.
- Receipts: conversationId, readByUserId, nullable upToMessageId, nonnegative integer readCount, readAt timestamp.
- Errors: contracted errorCode, message, timestamp, optional string errorId. No clientMessageId correlation is assumed.
- Malformed JSON or invalid field structures are dropped. Generation/session checks occur before dispatch; feature listener exceptions cannot break the transport.
- `realtimeManager.subscribe(channel, callback)` is the typed Task 5.7 event boundary. `useRealtimeState` exposes status/error/transport and `reconnect()` allows explicit recovery. Consumers must subscribe for the current session and dispose listeners on cleanup. No active publish interface or sending workflow is exposed in this task.

### Reconnect and recovery

- Library-controlled fixed 5000 ms foreground reconnect delay, within the contract's 3–5 second guidance. No second custom reconnect timer. Connection attempt timeout 15000 ms is a frontend decision requiring deployment confirmation.
- Incoming/outgoing heartbeat proposals are 10000 ms each, as explicitly documented in API 8; actual negotiated server behavior remains unverified.
- After a prior connection recovers, invalidate Inbox and Chat revision resources. Existing focus-scoped consumers retrieve Inbox and only the active history; old conversations are not all refreshed. Revision invalidations occur together, not per incoming event. Existing foreground fetch may precede recovery fetch; the latter intentionally catches events missed before subscriptions were restored. No polling is added.
- No message appends, optimistic reconciliation, event-driven unread updates or individual read-state changes occur in Task 5.6.

### Mock isolation and deferred work

- Mock transport is selected before creating a STOMP client/socket. It exposes local CONNECTED status and the same subscription/state boundary without opening any socket, adding messages or implementing send/read operations.
- Existing mock session epoch is captured and checked; token/reset/session cleanup invalidates old work. Existing mock message collections are untouched. Full event simulation remains Tasks 5.7/5.8.
- Shared manager/lifecycle are feature-independent so future documented Phase 6 subscriptions can reuse the same session. No Phase 6 consumer or subscription exists now.
- Composer remains disabled. `/app/chat.send`, `/app/chat.read`, clientMessageId generation, optimistic state, read receipts, delivery reconciliation and realtime badges remain Task 5.7.
- No tests, TypeScript checks, lint, builds, app startup, runtime verification, live WebSocket connections or backend requests were performed. No backend/schema/database/migration changes, commits or pushes. Package installation does not certify native compatibility or backend readiness.

## Phase 5 Task 5.7 — Messaging controller, optimistic state and read synchronization

Status: frontend business logic implemented; no execution/native/backend verification. Source: supplied API 8 private event contract, API 9 send contract and API 10 read contract. The Task 5.7 rules take precedence over illustrative advice that optimistically zeroes unread counters.

### Transport and payloads

The existing shared authenticated realtimeManager now exposes a guarded publish method for only these destinations:

```json
{"destination":"/app/chat.send","payload":{"conversationId":"<conversation UUID>","body":"<trimmed multiline text, 1–1000 characters>","clientMessageId":"<new logical message UUID, at most 80 characters>"}}
```

```json
{"destination":"/app/chat.read","payload":{"conversationId":"<conversation UUID>","upToMessageId":"<canonical loaded message UUID>"}}
```

These describe the transport boundary; only the payload object is serialized as the STOMP body. No GraphQL send mutation, alternate destination or old `lastReadMessageId` field is used. Sending requires current authenticated session, foreground state, valid metadata/ID and CONNECTED transport. Local publish success does not establish persistence or delivery.

### Controller and optimistic records

- One root/session feature controller subscribes to the shared manager's validated messages, receipts and errors. Screens create no clients, sockets or broker subscriptions. Listeners and timers are disposed with session/root cleanup.
- Drafts, optimistic records and canonical records are session-owned and conversation-scoped in memory. They clear on logout/account replacement. Recoverable transport changes preserve drafts/pending records.
- Each new logical message gets an existing utility-generated UUID clientMessageId. Optimistic IDs use a separate `local:` namespace and local timestamps explicitly display `Local`; they are never passed as canonical IDs or read markers.
- Draft reservation occurs synchronously to block repeated taps. Local validation/unavailable transport preserves the draft. Once a publish attempt is accepted into local pending state, its original body/ID are retained; uncertain failure does not restore a duplicate-send draft with a new ID.
- Pending messages display Sending. Connection interruption, publish uncertainty or missing echo after 30 seconds produces Unconfirmed, not proof of rejection. The existing message bubble gains this minimal state so uncertain sends are not misleadingly labelled Failed. The local 30-second threshold is a frontend uncertainty policy, not a server acknowledgement timeout guarantee.
- Canonical USER echo reconciliation requires matching current session, conversationId, senderUserId and clientMessageId. The optimistic record is removed and canonical server ID/body/timestamp retained. Missing clientMessageId is not reconciled by text/time guesses; both canonical data and unresolved pending state may remain until an authoritative correlated echo.
- Confirmed canonical outgoing messages show Sent or Read, never Delivered. Sent denotes a canonical persisted record, not recipient delivery.
- Retry is manual, uses the exact retained payload/clientMessageId, and does not create a fresh logical message. API 9 explicitly documents same-user idempotent retries. There is no automatic retransmission after reconnect or timeout. The backend must confirm atomic idempotency and echo correlation in deployment.

### Events, history and SYSTEM visits

- Canonical records merge/deduplicate by message UUID across history and live streams, maintaining chronological ordering and monotonic read=true. Live records survive stale history snapshots; pending records survive history refresh. No pagination arguments were added and initial history remains the documented latest 50.
- Duplicate canonical events do not increment counters; events with older timestamps cannot move Inbox summaries backward because authoritative Inbox responses supply ordering and previews.
- SYSTEM events preserve original body/card snapshots. They invalidate current visits and active history, maintaining separate current-state authorization for lifecycle controls. No duplicate real SYSTEM message or notification is generated by the frontend.
- Reconnect uses Task 5.6 recovery. Current history/Inbox refreshes merge rather than replace pending/live data; same-resource in-flight requests are shared or coalesced. Realtime refresh no longer resets an in-flight visit-action lock/dialog solely because the history revision changed.
- Incoming event ownership relies on the authenticated private queue plus manager generation checks. These payloads do not independently expose every participant relationship; backend participant authorization remains mandatory.

### Read markers, receipts and unread counts

- Markers are coalesced for 250 ms and sent only for a focused, foreground, authenticated valid thread on connected transport. They use the latest known incoming unread canonical message boundary, never a local optimistic ID. Repeated identical markers are suppressed until reconnect.
- Publishing a marker does not immediately set messages read or zero counters. Inbox is subsequently retrieved for authoritative unread state; no exact backend processing acknowledgement for the reader is documented, so totals may lag until a subsequent refresh/recovery.
- Counterpart receipts with a loaded canonical boundary mark only the current user's sent USER records in that conversation with createdAt <= the boundary timestamp as Read, per API 10. Existing Read never regresses. readCount is not a remaining count or sequence number.
- Duplicate receipt events are deduplicated. A receipt with an unloaded boundary or null boundary refreshes active history instead of guessing positions; the server's isRead values reconcile state. A self-read event does not mark outgoing bubbles read.
- Inbox uses shared authoritative ALL retrieval, preserves metadata/classification and computes the bottom badge from the complete collection. Incoming, outgoing echoes, SYSTEM events and receipts coalesce a refresh; events arriving during a pending request request another authoritative refresh after it settles. No local +/- unread arithmetic or fabricated alert/notification totals are used.
- Private error events cannot reliably identify a conversation/message. They produce sanitized session-level feedback and authoritative Inbox recovery, not an arbitrary failed bubble. Authentication failures remain handled by the manager. Backend should add an explicitly agreed correlation contract before message-specific rejection/retry automation.

### Minimum Mock Mode

- The same manager/controller publish interface selects the existing socket-free mock API adapter. It validates active session, participants, message fields and read boundaries after existing scenario/session/reset delay guards.
- Canonical USER messages are stored in existing message collections, echo clientMessageId and reuse saved results for identical same-user retries; conflicting key reuse is rejected. Existing simulator storage is reused, not a new message database.
- Read updates apply to matching incoming records in database/simulator and return a local receipt for controller/Inbox reconciliation. This local single-session confirmation is simulated; production receipt delivery remains the documented counterpart queue behavior.
- Existing mock history and Inbox summaries read the updated records. No real network/socket is opened. Reset clears new mock key metadata and existing message records through established reset paths. Comprehensive scenario/event consolidation remains Task 5.8.

### Limitations and compliance

- No additional dependencies, polyfills or native configuration changes. TextEncoder/TextDecoder and frame compatibility limitations from Task 5.6 remain unresolved; safe transport failure is preserved.
- Uncorrelated errors, absent echo IDs, absent history correlation IDs, reader-side acknowledgement and history pagination remain backend handover gaps. No Delivered semantics are invented.
- Tests, TypeScript checks, lint, builds, app startup, runtime verification, live WebSocket connections and backend calls were not performed. No backend/database/schema/migration changes, Phase 6 implementation, commits or pushes. Task 5.8 was not implemented.

## Consolidated Phase 5 handover

See [Phase5_Backend_Integration_Requirements.md](Phase5_Backend_Integration_Requirements.md) for
the current ten-contract handover, Task 5.8 static corrections, scenario coverage, unresolved backend
requirements, implementation status matrix and NOT RUN/PENDING verification checklist. Phase 4
requirements above remain unchanged; earlier Phase 5 task notes are historical where superseded.
