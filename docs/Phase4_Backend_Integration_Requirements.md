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
