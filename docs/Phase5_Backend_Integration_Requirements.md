# Phase 5 backend integration requirements

## Scope, authority and status

This is a frontend/backend handover based on static source inspection. No contract is certified
as deployed, runtime-verified or production-ready. Backend confirmation is **PENDING** and every
runtime/device verification item is **NOT RUN**. No automated test files were created or executed.

Authoritative reference: supplied `RoomMitra_Phase5_Frontend_API_Contract.docx`, APIs 1–10.
The document was read from the user-supplied local attachment. It is separate from repository
source and is not copied here. The older Integration Guide and UML/prototype do not override it.
The existing [Phase 4 requirements](Phase4_Backend_Integration_Requirements.md) remain intact.
Earlier task notes there are historical; this consolidated document describes the current state.

Schema signatures below quote the supplied contract, not an introspected/deployed schema.
Executable requests are extracted as text from the actual frontend declarations (template field
strings expanded), not inferred from example IDs. Illustrative contract IDs/keys contain invalid
UUID prefixes in places; frontend sends valid bare UUIDs. Confirm/correct server examples.

## Common HTTP authentication, fields and errors

All seven operations use POST `/graphql`, `Content-Type: application/json`, `Accept: application/json`
and `Authorization: Bearer <accessToken>` through `src/lib/graphqlClient.ts`. User/creator/reader
identity comes from the verified JWT principal; frontend never supplies a user ID argument.
No real-mode failure falls back to mock data. Guests do not load private resources.

Authentication failures (UNAUTHENTICATED, supported UNAUTHORIZED alias, or HTTP 401) use existing
session clearing/Login navigation. GraphQL error codes are in `errors[].extensions.errorCode`;
HTTP 200 is not proof of successful data. Network/server failures preserve recoverable UI data.
Malformed/mismatched responses never manufacture a successful visit/conversation/message.

### VisitRequest selection V

`id`, `listingId`, `propertyTitle`, `locality`, `visitorUserId`, `visitorName`, `listerUserId`,
`visitDate`, `visitTimeSlot`, `status`, `createdAt`, `updatedAt`.

IDs are documented ID!/UUID, text fields nonnull String and status VisitStatus!. Date is strict
YYYY-MM-DD in IST; timestamps are ISO UTC strings. Frontend checks UUIDs, supported status,
canonical date shape, slot length and response field types. Historical dates remain valid history.

VisitStatus: PENDING, CONFIRMED, ACCEPTED, RESCHEDULE_REQUESTED, CANCELLED, COMPLETED.
VisitAction: ACCEPT, RESCHEDULE. Upcoming is the first four statuses; Closed is the last two.
No REJECTED/EXPIRED status, replacement-slot mutation or automatic elapsed-date transition exists.

### Conversation selection C

`id`, `listingId`, `propertyTitle`, `locality`, `counterpartName`, `hasVisitRequest`, `visitStatus`,
`unreadCount`, `lastMessagePreview`, `lastMessageAt`.

IDs are nonnull ID/UUID, names/context nonnull String, hasVisitRequest Boolean!, unreadCount Int!
(nonnegative), lastMessageAt String!/ISO. visitStatus is nullable VisitStatus and preview nullable
String, server-truncated to at most 100 characters. The API supplies no avatars, property thumbnails,
city filter/field, tenant identifier or independent Alerts count; presentation uses honest fallbacks.

### Message selection M

`id`, `conversationId`, `senderUserId`, `senderType`, `body`, `isRead`, `createdAt`, and `visitCard { V }`.
Canonical IDs, body, senderType, isRead and createdAt are required. senderUserId is nullable (SYSTEM),
visitCard nullable. SenderType is USER or SYSTEM. isRead is an authoritative read flag, not a delivery
acknowledgement. No Delivered state is inferred. Historical clientMessageId is not documented.

## 1. myScheduledVisits

**Purpose:** Retrieve the authenticated user's visitor/lister schedule.

**Authoritative contract signature:** `myScheduledVisits: [VisitRequest!]!`. **Endpoint/auth:** common POST /graphql bearer requirements.

**Arguments, validation and authorization:** No arguments. Return all visits where principal is visitor OR lister.

**Expected response:** V array; [] for no visits. Sort visitDate DESC, createdAt DESC, stable ID tie-breaker.

**Actual frontend request:**

```graphql
query MyScheduledVisits { myScheduledVisits { id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt } }
```

**Error handling:** INTERNAL_ERROR exposes Retry; auth follows common handling.

**Mock implementation:** Filters the shared visits collection by active mock user and returns current states.

**Frontend sources:** `src/features/rooms/visitApi.ts`; feature files `MyVisitsContainer.tsx, MyVisitsScreen.tsx, visitsResource.ts`. Mock dispatcher: `src/mocks/mockApi.ts`.

**Unresolved/deployment dependency:** Backend must confirm private filtering and exact deployed response/nullability. Backend confirmation PENDING; runtime verification NOT RUN.

## 2. inboxConversations

**Purpose:** Retrieve participant-owned Inbox summaries and unread information.

**Authoritative contract signature:** `inboxConversations(tab: InboxTab): [Conversation!]!`. **Endpoint/auth:** common POST /graphql bearer requirements.

**Arguments, validation and authorization:** Optional InboxTab ALL/VISITS/CHATS, default ALL. Filter by JWT tenant/lister participation.

**Expected response:** C array; [] if empty; lastMessageAt DESC. VISITS iff hasVisitRequest=true, CHATS iff false.

**Actual frontend request:**

```graphql
query InboxConversations($tab: InboxTab) { inboxConversations(tab: $tab) { id listingId propertyTitle locality counterpartName hasVisitRequest visitStatus unreadCount lastMessagePreview lastMessageAt } }
```

**Error handling:** VALIDATION_ERROR supports ALL fallback; this frontend always requests valid ALL and filters locally. INTERNAL_ERROR preserves data with retry.

**Mock implementation:** Uses shared conversations/messages and participant-specific unread state; supports all three server tab values.

**Frontend sources:** `src/features/inbox/inboxApi.ts`; feature files `InboxContainer.tsx, inboxResource.ts, inboxMapping.ts`. Mock dispatcher: `src/mocks/mockApi.ts`.

**Unresolved/deployment dependency:** Mandatory backend membership filtering; rows do not expose participant IDs for independent client verification. Backend confirmation PENDING; runtime verification NOT RUN.

## 3. conversationMessages

**Purpose:** Retrieve the latest chronological USER and SYSTEM history for an authorized thread.

**Authoritative contract signature:** `conversationMessages(conversationId: ID!, limit: Int): [Message!]!`. **Endpoint/auth:** common POST /graphql bearer requirements.

**Arguments, validation and authorization:** Required conversation UUID; optional limit default 50, maximum 100. Backend defaults null/nonpositive and clamps >100; frontend deliberately sends valid 50. Principal must participate.

**Expected response:** M array, latest N records returned oldest to newest; deterministic UUID tie-breaker. [] is valid.

**Actual frontend request:**

```graphql
query ConversationMessages($conversationId: ID!, $limit: Int) { conversationMessages(conversationId: $conversationId, limit: $limit) { id conversationId senderUserId senderType body isRead createdAt visitCard { id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt } } }
```

**Error handling:** FORBIDDEN/NOT_FOUND return to Inbox and invalidate; auth recovers session. Recoverable errors preserve history.

**Mock implementation:** Reads the single message collection, validates membership, maps legacy fixture fields to M and returns latest-N order without marking read.

**Frontend sources:** `src/features/inbox/inboxApi.ts`; feature files `ChatThreadContainer.tsx, chatMapping.ts, chatResource.ts`. Mock dispatcher: `src/mocks/mockApi.ts`.

**Unresolved/deployment dependency:** No cursor/offset/page contract. Do not claim complete history; clientMessageId history recovery remains unresolved. Backend confirmation PENDING; runtime verification NOT RUN.

## 4. bookVisit

**Purpose:** Request an eligible property visit and create/promote its conversation.

**Authoritative contract signature:** `bookVisit(listingId: ID!, visitDate: String!, visitTimeSlot: String!, idempotencyKey: String!): VisitBookingPayload!`. **Endpoint/auth:** common POST /graphql bearer requirements.

**Arguments, validation and authorization:** Required existing listing UUID; IST date today through +30 days inclusive; nonblank slot <=30 chars; unique UUID key <=80 chars. AVAILABLE and occupancy >0; principal cannot be creator.

**Expected response:** conversationId UUID, nextStepsMessage String and visit { V }, normally PENDING.

**Actual frontend request:**

```graphql
mutation BookVisit($listingId: ID!, $visitDate: String!, $visitTimeSlot: String!, $idempotencyKey: String!) {
 bookVisit(listingId: $listingId, visitDate: $visitDate, visitTimeSlot: $visitTimeSlot, idempotencyKey: $idempotencyKey) {
 conversationId nextStepsMessage visit { id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt }
 } }
```

**Error handling:** VALIDATION_ERROR/FORBIDDEN/NOT_FOUND inline per task requirements; DUPLICATE_REQUEST warns active booking may exist without inventing a conversation ID. Uncertain retry retains exact key/payload.

**Mock implementation:** Creates PENDING visit, reuses/creates pair conversation, promotes Visits, stores/broadcasts one SYSTEM snapshot and existing local notification. Keyed replay returns original payload before rechecking a now-expired date.

**Frontend sources:** `src/features/rooms/visitApi.ts`; feature files `RoomDetailScreen.tsx, useVisitBooking.ts, visitValidation.ts, ScheduleVisitSheet.tsx, VisitBookingConfirmation.tsx`. Mock dispatcher: `src/mocks/mockApi.ts`.

**Unresolved/deployment dependency:** Backend must confirm creator field, atomic key ownership/payload retention, slot exclusion and server-generated events. No availability/slot discovery endpoint is documented. Backend confirmation PENDING; runtime verification NOT RUN.

## 5. respondToVisit

**Purpose:** Let the original lister accept or request rescheduling of an active visit.

**Authoritative contract signature:** `respondToVisit(visitId: ID!, action: VisitAction!): VisitRequest!`. **Endpoint/auth:** common POST /graphql bearer requirements.

**Arguments, validation and authorization:** Required visit UUID and ACCEPT/RESCHEDULE. Only lister; any non-terminal visit per API 5. No extra idempotency/replacement-date arguments.

**Expected response:** V; normally ACCEPTED or RESCHEDULE_REQUESTED. UI displays actual valid returned status.

**Actual frontend request:**

```graphql
mutation RespondToVisit($visitId: ID!, $action: VisitAction!) { respondToVisit(visitId: $visitId, action: $action) { id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt } }
```

**Error handling:** FORBIDDEN/NOT_FOUND/VALIDATION_ERROR preserve feedback and reconcile visits; uncertain failures refetch before another mutation gesture.

**Mock implementation:** Checks original participants/status, updates shared visit/updatedAt, appends one new SYSTEM snapshot per successful response. Repeated active response is not silently idempotent.

**Frontend sources:** `src/features/rooms/visitApi.ts`; feature files `MyVisitsContainer.tsx, ChatThreadContainer.tsx, VisitActionConfirmation.tsx`. Mock dispatcher: `src/mocks/mockApi.ts`.

**Unresolved/deployment dependency:** CONFIRMED origin and full state model need confirmation. Rescheduling only requests coordination; server emits SYSTEM event and owns notifications. Backend confirmation PENDING; runtime verification NOT RUN.

## 6. cancelVisit

**Purpose:** Let either participant cancel an active visit and free its slot.

**Authoritative contract signature:** `cancelVisit(visitId: ID!): VisitRequest!`. **Endpoint/auth:** common POST /graphql bearer requirements.

**Arguments, validation and authorization:** Required visit UUID; visitor or lister only; reject CANCELLED/COMPLETED. No cancellation-reason argument.

**Expected response:** V with CANCELLED; retain record in Closed. Cancellation frees active slot.

**Actual frontend request:**

```graphql
mutation CancelVisit($visitId: ID!) { cancelVisit(visitId: $visitId) { id listingId propertyTitle locality visitorUserId visitorName listerUserId visitDate visitTimeSlot status createdAt updatedAt } }
```

**Error handling:** Confirmation before request; terminal repeat yields VALIDATION_ERROR. Uncertain timeout reconciles authoritative visits rather than blindly replaying.

**Mock implementation:** Updates shared visit, appends one cancellation snapshot, updates latest-visit conversation status and excludes cancelled visits from duplicate-slot checks.

**Frontend sources:** `src/features/rooms/visitApi.ts`; feature files `MyVisitsContainer.tsx, ChatThreadContainer.tsx, VisitActionConfirmation.tsx`. Mock dispatcher: `src/mocks/mockApi.ts`.

**Unresolved/deployment dependency:** Backend must independently authorize and enforce terminal transitions, freeing slots and generating events atomically. Backend confirmation PENDING; runtime verification NOT RUN.

## 7. startConversation

**Purpose:** Resolve or create the unique listing/tenant direct-enquiry conversation.

**Authoritative contract signature:** `startConversation(listingId: ID!): Conversation!`. **Endpoint/auth:** common POST /graphql bearer requirements.

**Arguments, validation and authorization:** Required listing UUID; non-SUSPENDED existing room; principal cannot be creator. Unique listing/tenant pair, not listing alone.

**Expected response:** C; existing or newly created conversation with actual UUID. Empty new preview may be null; activity timestamp remains required.

**Actual frontend request:**

```graphql
mutation StartConversation($listingId: ID!) { startConversation(listingId: $listingId) { id listingId propertyTitle locality counterpartName hasVisitRequest visitStatus unreadCount lastMessagePreview lastMessageAt } }
```

**Error handling:** Self-chat VALIDATION_ERROR, unavailable NOT_FOUND, auth recovery. Duplicate taps locked; errors remain inline.

**Mock implementation:** Finds pair conversation or creates one; preserves prior visit classification/history; returns active viewer counterpart data.

**Frontend sources:** `src/features/inbox/inboxApi.ts`; feature files `useDirectEnquiry.ts, RoomDetailScreen.tsx, InboxContainer.tsx`. Mock dispatcher: `src/mocks/mockApi.ts`.

**Unresolved/deployment dependency:** Server must enforce UNIQUE(listing_id,tenant_user_id), correct owner identity and counterpart metadata; no frontend thread creation. Backend confirmation PENDING; runtime verification NOT RUN.

## 8. Authenticated STOMP session and private queues

**Contract:** native WebSocket GET `/ws`, STOMP 1.2. This is not SockJS. HTTP upgrade alone is not
application authentication. CONNECT must supply `Authorization: Bearer <accessToken>`; never use
refresh tokens, URL query credentials or a frontend-supplied user ID. Backend validates JWT expiry,
revocation/password change/account state and binds the verified principal to private subscriptions.

**Subscriptions:** `/user/queue/messages`, `/user/queue/read-receipts`, `/user/queue/errors` after
CONNECTED, restored on reconnect. Do not allow raw `/queue/**`, `/topic/**` or undocumented
`/user/queue/inbox`. `/user/queue/notifications` is Phase 6 and deliberately not implemented here.

**Frontend:** one root-owned `src/lib/realtime/realtimeManager.ts`, `stompClient.ts`, typed/validated
events, existing tokenStorage notifications and session cleanup. The manager creates no extra
screen-specific socket. A session object plus generation invalidates late callbacks, same-user new
sessions, token changes, logout and account switches. Background suspends the connection; foreground
restores it. No continuous mobile background connectivity or background service is claimed.

The backend host derives from existing GraphQL endpoint configuration. HTTP -> ws, HTTPS -> wss;
replace pathname with `/ws`, not `/graphql/ws`. Production requires a secure HTTPS-derived endpoint.
Confirm proxy routing, WebSocket upgrade support, TLS certificates, origins/CORS and idle timeouts.
Deployment-specific path prefixes are not guessed by the frontend.

**Heartbeat/reconnect:** frontend selects 5000 ms reconnect delay (within contract guidance),
10000 ms incoming/outgoing heartbeat proposals (matching API 8), and a 15000 ms connection timeout
(frontend choice). Backend negotiation and mobile behavior require deployment confirmation.
Subscriptions precede CONNECTED readiness; each reconnect reads the latest access token. Known
UNAUTHENTICATED errors recover through existing Login flow; unclassified protocol failures stop
instead of looping indefinitely. Backend needs machine-readable authentication error codes.

After recovery, invalidate Inbox and active history, not every previously visited thread. Feature
controllers preserve recoverable data, drafts and unresolved outgoing keys. No automatic replay
of unresolved sends occurs. Resource reads are coalesced/shared; production reconnect is unverified.

**Mock:** socket-free local lifecycle selects before client/socket construction. System and simulator
message observers pass through the same validated event interface, participant and session guards.
No native socket is used. True broker handshakes, heartbeat negotiation, fragments and multi-device
queue routing are not emulated. Backend confirmation PENDING; runtime verification NOT RUN.

**Sources:** `src/lib/realtime/{stompClient,realtimeManager,realtimeTypes,realtimeValidation}.ts`,
`src/app/_layout.tsx`, `src/lib/tokenStorage.ts`, `src/mocks/mockMessaging.ts`, `mockConfig.ts`.

## 9. Send message — /app/chat.send

**Purpose/transport/auth:** participant-only USER messaging via STOMP SEND on the existing
JWT-authenticated connection. No GraphQL send mutation exists in this integration.

**Exact documented payload fields:**

```json
{
  "conversationId": "<conversation UUID>",
  "body": "<nonblank multiline text, max 1000 characters>",
  "clientMessageId": "<optional unique string/UUID, max 80 characters>"
}
```

Frontend generates a bare UUID per new logical message and retains the same payload/key for manual
retry. Text is trimmed at boundaries while legitimate internal line breaks remain intact.

**Canonical /user/queue/messages event:** `id`, `conversationId`, `senderUserId`, `senderType`, `body`,
`isRead`, `createdAt`, USER `clientMessageId` (nullable/optional per contract), optional/null SYSTEM
`visitCard { V }`. USER sender IDs identify the actual authenticated sender; SYSTEM sender is null.
Server IDs/timestamps are authoritative. Backend must persist, then echo to sender and receiver,
update conversation activity and perform participant authorization on every SEND.

**Acknowledgement/reconciliation:** a local publish is not persistence/delivery acknowledgement.
Optimistic records use distinct `local:` identifiers and explicitly labelled local timestamps.
Canonical echoes reconcile only matching session, conversation, authenticated sender and
clientMessageId, never body/time heuristics. Missing IDs leave Unconfirmed state. Canonical messages
show Sent or Read, not Delivered. Read=true is monotonic across events/history.

**Idempotency:** API 9 documents same-user same-key replay returning the original record and
cross-user key collision as DUPLICATE_REQUEST. Actual deployed atomicity/retention is PENDING.
Mock semantics do not certify the real guarantee. Uncertain retry therefore retains its key,
requires explicit user action, and is labelled `Retry (may duplicate)`. No automatic resend occurs.
A 30-second missing-echo threshold is a frontend Unconfirmed policy, not proof of backend rejection.

**Errors:** private errors carry `errorCode`, `message`, `timestamp`, optional `errorId`; supported
codes are VALIDATION_ERROR, FORBIDDEN, NOT_FOUND, DUPLICATE_REQUEST, UNAUTHENTICATED, INTERNAL_ERROR.
There is no reliable conversationId/clientMessageId correlation. Do not fail the latest/arbitrary
pending bubble, discard an unknown draft, navigate away from an assumed thread or generate a new
key automatically from an uncorrelated error. Frontend displays sanitized general feedback and
refreshes authoritative Inbox state. Internal details/tokens are not logged.

**Mock:** shared message store, generated canonical UUIDs, exact echo correlation, same-key replay
and conflicting-owner/payload rejection. `unconfirmed` persists without echo; `duplicate-event`
echoes one canonical record twice, without a second stored record. Errors/scenarios and reset/session
checks apply. These are simulations. No new notification functionality is implemented.

**Sources:** `src/features/inbox/messagingController.ts`, `ChatThreadContainer.tsx`, `chatMapping.ts`,
`components/MessageBubble.tsx`, `src/lib/realtime/realtimeManager.ts`, `src/mocks/mockApi.ts`.
Backend confirmation PENDING; runtime verification NOT RUN.

## 10. Read conversation — /app/chat.read

**Purpose/transport/auth:** mark the current reader's incoming USER/SYSTEM records read through
STOMP SEND, with participant authorization. Inbox opening alone does not publish markers.

**Exact documented payload fields:**

```json
{"conversationId":"<conversation UUID>","upToMessageId":"<canonical message UUID or null>"}
```

Null marks all unread incoming records; explicit marker includes incoming records whose createdAt
is <= marker.createdAt. The marker must belong to the conversation. No `lastReadMessageId`, local
optimistic ID, readCount-as-marker or additional payload field is permitted.

**Frontend:** prefer a canonical loaded incoming boundary; coalesce for 250 ms only while focused,
foreground, authenticated and connected. Suppress duplicate identical markers, reset suppression
on reconnect. Publishing does not itself prove a backend read change.

**Counterpart /user/queue/read-receipts event:** `conversationId`, `readByUserId`, `upToMessageId`
(UUID/null), `readCount` (transitioned count, not remaining unread count), `readAt` (ISO timestamp).
Backend emits only for actual transitions and routes to counterpart. Duplicate/no-op reads must
not cause negative counters or noisy extra receipts. It must preserve separate participant read
state for SYSTEM messages; one user's read does not clear the other user's SYSTEM unread state.

Apply loaded counterpart boundaries only to the current user's outgoing USER messages in that
conversation. Never regress Read, guess an unloaded marker's position or mark another conversation.
Null/unloaded boundaries trigger history retrieval; self-read events do not read outgoing bubbles.

**Unread/Inbox authority:** refresh complete authenticated Inbox after events/read submission.
Use its counts, metadata, classification and activity ordering, not preview heuristics or local
increment/decrement arithmetic. Own outgoing USER messages are excluded; incoming USER/SYSTEM
records are included. Do not fabricate notification/alert totals. Reader-side mutation acknowledgement
is not documented, so immediate exact read confirmation may lag until refresh/recovery.

**Errors:** VALIDATION_ERROR for invalid/mismatched marker, FORBIDDEN for nonparticipant, NOT_FOUND
for missing thread/message; expiry follows common auth recovery. Error events lack correlation.

**Mock:** update the same records read by GraphQL history and Inbox. SYSTEM records track internal
per-user read IDs; USER read flags represent recipient reads. No-op repeat changes zero records.
Counterpart receipt payloads are generated, but not delivered back to their own reader. True
simultaneous two-device counterpart receipt transport is unsupported; account switching plus
history reconciles updated read flags. Do not mistake this limitation for backend confirmation.

**Sources:** `messagingController.ts`, `realtimeManager.ts`, `src/mocks/mockApi.ts`, `mockMessaging.ts`.
Backend confirmation PENDING; runtime verification NOT RUN.

## Shared records, scenarios and reset — static findings and corrections

One `mockApi.ts` database owns all records. `mockMessaging.ts` now binds accessors to that database,
not another mutable seed copy. All GraphQL summaries/history, keyed sends, local simulator helpers
and SYSTEM events reference the same messages. Read-only seed fallback copies are not another
writable collection. Conversation participant pairs remain intact; no lister first-match resolution
was introduced. Booking promotes an existing thread and retains its previous messages.

Concrete corrections in Task 5.8:

1. Removed conflicting simulator/database message copies and deduplication-as-a-substitute-for-shared-storage.
2. Added participant-specific SYSTEM read state internally, used by history, unread summaries and read markers.
3. Simulator messages now use database UUID generation/current conversations, authenticated membership,
   reset generation and token-epoch checks; they no longer assume user 0 or seed-only conversations.
   Shared mock delays also capture the active actor, rejecting account switches before new tokens finish applying.
4. SYSTEM/simulated message events now traverse the shared manager boundary once, with subscription cleanup.
   Send echoes are emitted once by their adapter unless duplicate-event is explicitly configured.
5. Same-key send retries read the current canonical stored message, not a stale cached read flag.
6. Realtime empty scenario no longer inserts a message. Unknown destinations are rejected.
7. Booking keyed replay precedes time-window revalidation, so an identical old retry can recover its receipt.
   Key signatures use normalized scalar ordering. Only consumed success ends the UI logical booking attempt;
   uncertain/stale attempts keep their key. A new later booking can obtain a new key; backend active-slot checks remain authoritative.
8. Uncertain retry presentation explicitly warns of possible duplicates on an unconfirmed real backend.
9. Removed stale README claims that Inbox/chat/STOMP were absent. Recent Inbox layout corrections and styles were not changed.

| Existing/new scenario | Implemented behavior | Execution |
| --- | --- | --- |
| success | Normal seven GraphQL operations and local send/read | NOT RUN |
| empty | [] queries, null/no-write GraphQL mutations, no-write/no-event realtime | NOT RUN |
| slow | Configured delay with session/reset rejection | NOT RUN |
| network | Existing pre-mutation network error; mock transport enters ERROR rather than using real network | NOT RUN |
| validation / unauthorized / forbidden / not-found | Existing configured failures before mutation | NOT RUN |
| transport-interruption (new) | Realtime-only pre-mutation interruption, manual reconnect/reload after restoring scenario | NOT RUN |
| unconfirmed (new) | Send-only persisted keyed message with suppressed echo | NOT RUN |
| duplicate-event (new) | Send-only duplicate canonical echo, single record | NOT RUN |
| read reconciliation | Ordinary read and canonical history paths; not a separate preset | NOT RUN |
| real broker frames/TLS, multi-device live receipt delivery | Unsupported by local adapter | PENDING |
| latency after persistence, arbitrary out-of-order receipt injection | Proposed additional scenario coverage, not implemented | PENDING |

Target GraphQL root fields or `/app/chat.send` and `/app/chat.read` in existing mockConfig.operations.
The three new presets apply only to realtime; targeting them at GraphQL does not simulate a failure.
No separate scenario framework, message controller, database or production behavior was added.

Reset data restores fixtures, including empty seed visits, seed chats/messages and local notifications;
it clears idempotency metadata and sensitive frontend state, rehydrates the fixture user and invalidates
resources. Delay/simulator generations and mock token epochs reject stale writes/events. Existing
mock login credentials, automatic session behavior and Phase 4 domain functions were not changed.
Mock gating remains development AND exact EXPO_PUBLIC_MOCK_MODE=true. Full reload is required when
changing modes. Mock tokens never enter native WebSocket or real HTTP transport.

## Backend requirements: mandatory and unresolved

All deployed confirmations remain PENDING.

| Requirement | Priority / safe frontend behavior |
| --- | --- |
| Confirm all seven deployed argument types, enum values and response nullability against actual requests above | Mandatory live integration gate; contract descriptions are not introspection evidence |
| Authoritative room-detail postedByUserId | Mandatory self-action guard; backend must still reject self-interaction |
| JWT filtering and participant checks on every GraphQL/SEND/subscription | Mandatory security gate; never trust client user IDs or role/name inference |
| Unique listing/tenant conversations and atomic promotion/reuse | Mandatory correctness gate; multiple tenant threads per listing must remain possible |
| Lister-side visit-to-conversation identifier resolution | Required to enable currently disabled lister Open Chat; missing tenant ID prevents safe matching |
| CONFIRMED versus ACCEPTED meaning; who may mark COMPLETED | Unresolved lifecycle; frontend displays distinct known states and invents no completion action |
| Actual reschedule negotiation/replacement-slot workflow | Future contract addition; current RESCHEDULE is request-only |
| Snapshot versus hydrated-current visitCard semantics | Must clarify; UI preserves event body and separately fetches latest visits for actions |
| Booking key ownership/payload checks, retention and atomic active-slot exclusion | Mandatory for reliable retries; simulation is not deployment evidence |
| Atomic same-user message-key replay and key retention | Mandatory for safe uncertain retries; current warning remains until confirmed |
| Canonical echo clientMessageId | Required optimistic acknowledgement correlation; nullable/omitted values cannot be guessed |
| clientMessageId in historical messages | Optional future schema improvement needed for reliable post-restart/lost-echo reconciliation |
| Error conversation/clientMessageId correlation | Required for precise message rejection feedback; currently general feedback only |
| Reader-side read acknowledgement | Optional contract enhancement for immediate exact unread confirmation; current authoritative refresh can lag |
| History pagination beyond latest 100 | Optional future feature; no invented cursor/page arguments |
| Complete authoritative unread semantics, including per-participant SYSTEM read state | Mandatory consistency gate |
| /ws reverse-proxy routing, origin policy, TLS and upgrade support | Mandatory deployment gate |
| Heartbeat negotiation, reconnect policy, duplicate/out-of-order event behavior | Deployment confirmation required; client defaults are not server guarantees |
| Authoritative slot availability | Optional future endpoint; current slots are clearly labelled frontend preferences |

Examples in the supplied contract use non-UUID ID/key prefixes despite UUID requirements. Correct
examples and confirm live validation rather than weakening frontend validation. No backend source,
GraphQL schema, database, migration or notification functionality is created by this handover.

## Native compatibility limitations

Approved dependency stays exactly `@stomp/stompjs@7.5.0`. No dependency installation/upgrade occurred
in Task 5.8. TextEncoder availability, TextDecoder availability and native WebSocket frame behavior
remain unverified. Factory safe-fails when encoding prerequisites are absent. No SockJS, additional
polyfill, speculative NULL workaround, binary-frame workaround or native configuration change.
The five-second reconnect selection, ten-second heartbeat proposals and connection timeout need
real deployment/device confirmation; no native/live readiness is claimed.

## Future verification checklist — documentation only

Every item below is NOT RUN/PENDING. Execution requires separate authorization; no commands were
run and no automated test files were created for Task 5.8.

| Item | Status |
| --- | --- |
| Existing Phase 4 discovery/details/post/enquiry/My Posts/edit regression coverage | NOT RUN |
| Mock manual login, incorrect password, OTP, automatic hydration and logout regression | NOT RUN |
| Schedule Visit IST bounds, month/year rollover, self-booking and availability validation | NOT RUN |
| Booking duplicate taps, uncertain retry, key conflict and new logical attempt after cancellation | NOT RUN |
| Confirmation uses actual PENDING/status/guidance and correct Chat/My Visits navigation | NOT RUN |
| My Visits participant filtering, counts, sorting and active/terminal permissions | NOT RUN |
| Accept/reschedule/cancel; historical SYSTEM snapshots and current-action authorization | NOT RUN |
| Direct enquiry uniqueness, self-message guard and booking promotion | NOT RUN |
| All/Visit Requests/Chats counts and complete Inbox unread badge | NOT RUN |
| Recent Inbox layout correction, floating navigation and NativeWind layout regression | NOT RUN |
| Chat routes/deep links, matching session metadata, property navigation and lister disabled cases | NOT RUN |
| History chronological latest-N behavior, UUID validation and USER/SYSTEM fallback | NOT RUN |
| Shared STOMP singleton, private subscriptions and malformed-frame rejection | NOT RUN |
| Message validation, multiline text, composer connection states and draft preservation | NOT RUN |
| Canonical clientMessageId reconciliation and duplicate/out-of-order echo handling | NOT RUN |
| Unconfirmed local/persisted outcomes, manual same-key retry warning and no automatic retransmit | NOT RUN |
| Uncorrelated errors do not fail arbitrary messages | NOT RUN |
| Canonical foreground/focus read markers, no Inbox-only read and no optimistic ID publication | NOT RUN |
| Read receipts, old/unloaded/null boundaries and monotonic Read state | NOT RUN |
| Independent SYSTEM unread state for both participants, no negative/double-counted totals | NOT RUN |
| History/live merging during pending requests and reconnect | NOT RUN |
| Background/foreground, network interruption and single reconnect timer | NOT RUN |
| Access-token rotation, same-user new session and guest/account isolation | NOT RUN |
| Reset restores all fixtures and rejects delayed simulator/API/event callbacks | NOT RUN |
| Every listed scenario, including unconfirmed/duplicate-event/transport-interruption | NOT RUN |
| Real Android TextEncoder/TextDecoder, frame handling and native transport compatibility | PENDING |
| Live schema selections/nullability, JWT ownership and two-account backend authorization | PENDING |
| Backend message/booking idempotency retention, correlation and authoritative unread semantics | PENDING |
| TLS/origins/proxy heartbeat behavior and actual two-device messaging/read receipts | PENDING |

## Phase 5 implementation status matrix

Implemented means source exists after static inspection; it does not mean verified or production-ready.

| Feature/contract | Frontend | Mock | Backend confirmation | Runtime verification | Known blocker | Main sources |
| --- | --- | --- | --- | --- | --- | --- |
| 1 myScheduledVisits | Implemented, unverified | Shared participant-owned visits | PENDING | NOT RUN | Live schema/security | visitApi, MyVisitsContainer, mockApi |
| 2 inboxConversations | Implemented, unverified | Shared summaries/per-viewer unread | PENDING | NOT RUN | Private filtering/metadata | inboxApi, InboxContainer, inboxResource, mockApi |
| 3 conversationMessages | Implemented, unverified | Single-store history/latest-N | PENDING | NOT RUN | Pagination/history correlation | inboxApi, ChatThreadContainer, mockApi |
| 4 bookVisit | Implemented, unverified | Keyed PENDING/promotion/SYSTEM | PENDING | NOT RUN | Creator field/key retention/slots | visitApi, useVisitBooking, mockApi |
| 5 respondToVisit | Implemented, unverified | Lister-only active transitions | PENDING | NOT RUN | Full lifecycle semantics | visitApi, MyVisitsContainer, ChatThreadContainer, mockApi |
| 6 cancelVisit | Implemented, unverified | Participant active cancellation | PENDING | NOT RUN | Live terminal/slot atomicity | visitApi, mockApi |
| 7 startConversation | Implemented, unverified | Pair reuse/new thread | PENDING | NOT RUN | Unique pair enforcement | inboxApi, useDirectEnquiry, mockApi |
| 8 STOMP connection | Implemented, unverified | Local state/event adapter only | PENDING | NOT RUN | Native codecs/frames/deployment | lib/realtime/*, root layout |
| 9 chat.send | Implemented, unverified | Keyed canonical echo/scenarios | PENDING | NOT RUN | Real acknowledgement/idempotency | messagingController, realtimeManager, mockApi |
| 10 chat.read | Implemented, unverified | Shared participant-specific read updates | PENDING | NOT RUN | True multi-device receipt routing | messagingController, realtimeManager, mockMessaging, mockApi |
| Inbox layout correction | Existing UI preserved | Uses same presentation | N/A | NOT RUN | NativeWind/device verification | InboxScreen, ConversationCard |
| Phase 4 regression | Existing implementation preserved by scoped changes | Existing domain adapters retained | PENDING | NOT RUN | Original schema/handover gaps | Phase4_Backend_Integration_Requirements.md |

## Task 5.8 scope confirmation

Only targeted frontend mock/business corrections and documentation were made. No tests, TypeScript,
lint, builds, application startup, runtime scenario execution, live WebSocket/backend requests,
backend/database/schema/migration work, new dependencies/polyfills, commits or pushes. No Phase 6
or Task 5.9 implementation. Existing Inbox correction and completed presentation layouts remain intact.
