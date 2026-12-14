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
