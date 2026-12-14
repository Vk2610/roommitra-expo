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
  `isOwnedByCurrentUser` field are proposed additions requiring backend confirmation. The documented
  scalar `updateMessListing` mutation delegates to the existing edit helper, changing only timings,
  daily rate, monthly tiffin rate and menu highlights. Ownership checks use the active user ID and
  original creator map, never `postedByRole`. Reset restores the original listing records and owners.
- Existing profile, room, mess-photo and electricity-bill upload controls keep selection/preview;
  uploads simulate a pending interval and return local image references. Bill verification is
  explicitly fictional and expires after 24 hours.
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

## Fixtures prepared, UI interactions pending

Inbox/conversations/messages, notifications, room visit/enquiry records and Trial Meal/Monthly
Tiffin enquiry records exist in `mockData.js`. `mockMessaging.ts` simulates local incoming/outgoing
messages for adapter tests without sockets. The app has no implemented Inbox/notification service
or STOMP connection, so those screens remain placeholders. Listing deletion has no production integration yet.
No mock-only GraphQL operations or unfinished production features were added for these.

Unknown operations fail explicitly instead of returning success or falling through to a network.
Mock validation, ownership and room-create idempotency are exercised locally; they do not certify
backend contract compliance. Use live-backend and Android tests separately when available.

See [Phase 4 backend requirements](../../docs/Phase4_Backend_Integration_Requirements.md) for
documented operations, proposed schema additions, ownership rules and remaining integration gaps.

## Verification commands

```powershell
node --test tests/*.test.cjs
.\node_modules\.bin\tsc.cmd --noEmit --incremental false
```

The Node suite mocks native APIs, network transport and SecureStore. It does not start Expo,
contact a backend or verify an Android device. No WebSocket/STOMP integration exists in this app.

Enquiry retry keys are held in memory per authenticated session, including across sheet remounts.
They do not survive an app restart or a replacement session. The contract supplies no enquiry lookup
by submission key; ambiguous failures and conflicts cannot be reconciled automatically. Backend
verification must confirm authenticated ownership, AVAILABLE checks and atomic idempotency.
