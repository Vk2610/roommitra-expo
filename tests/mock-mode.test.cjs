// Integration tests execute the actual stores, API services and transport branches in a Node sandbox.
// Native APIs, SecureStore, network and images are simulated; no device/backend verification is implied.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { hookRunner } = require('./mess-test-helpers.cjs');
const root = path.resolve(__dirname, '..');
const plain = (value) => JSON.parse(JSON.stringify(value));

function harness({ dev = true, flag = 'true', overrides = {} } = {}) {
  const cache = new Map(),
    requests = [],
    storageCalls = [],
    routes = [];
  const env = {
    EXPO_PUBLIC_MOCK_MODE: flag,
    EXPO_PUBLIC_GRAPHQL_URL: 'https://real.example.invalid/graphql',
  };
  const persisted = new Map([
    ['roommitra.auth.access_token', 'real-preserved-access'],
    ['roommitra.auth.refresh_token', 'real-preserved-refresh'],
  ]);
  let reply = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ data: { supportedCities: [] } }),
  });
  function load(file) {
    const absolute = path.resolve(root, file);
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const module = { exports: {} };
    cache.set(absolute, module);
    const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
      fileName: absolute,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText;
    function resolve(name) {
      if (name in overrides) return overrides[name];
      if (name === 'react-native')
        return {
          Platform: { OS: 'android' },
          Alert: { alert() {} },
          StyleSheet: { create: (x) => x },
          Image: 'Image',
          View: 'View',
          Text: 'Text',
          ActivityIndicator: 'Spinner',
        };
      if (name === 'expo-constants') return { default: {} };
      if (name === 'expo-router')
        return {
          router: { replace: (route) => routes.push(route), push: (route) => routes.push(route) },
        };
      if (name === 'expo-image-picker' || name === 'expo-document-picker') return {};
      if (name === 'expo-secure-store')
        return {
          getItemAsync: async (key) => {
            storageCalls.push(['get', key]);
            return persisted.get(key) ?? null;
          },
          setItemAsync: async (key, value) => {
            storageCalls.push(['set', key]);
            persisted.set(key, value);
          },
          deleteItemAsync: async (key) => {
            storageCalls.push(['delete', key]);
            persisted.delete(key);
          },
        };
      if (name.startsWith('.') || name.startsWith('@/')) {
        const resolved = name.startsWith('@/')
          ? path.join(root, name.slice(2))
          : path.resolve(path.dirname(absolute), name);
        if (resolved.endsWith('.png')) return 777;
        if (resolved.endsWith('.css')) return {};
        const found = [resolved, ...['.ts', '.tsx', '.js'].map((ext) => resolved + ext)].find(
          (item) => fs.existsSync(item) && fs.statSync(item).isFile()
        );
        if (!found) throw new Error(`Cannot resolve ${name} from ${absolute}`);
        return load(found);
      }
      return require(name);
    }
    vm.runInNewContext(
      code,
      {
        module,
        exports: module.exports,
        require: resolve,
        console,
        process: { env },
        __DEV__: dev,
        setTimeout,
        clearTimeout,
        setInterval,
        clearInterval,
        URL,
        AbortController,
        FormData,
        Blob,
        fetch: async (...args) => {
          requests.push(args);
          return reply(...args);
        },
      },
      { filename: file }
    );
    return module.exports;
  }
  const config = load('src/mocks/mockConfig.ts');
  config.mockConfig.delayMs = 0;
  config.mockConfig.slowDelayMs = 25;
  const auth = load('src/store/authStore.ts').useAuthStore;
  const room = load('src/features/rooms/roomApi.ts').roomApi;
  const mess = load('src/features/mess/messApi.ts').messApi;
  const upload = load('src/lib/uploadClient.ts').uploadApi;
  const api = load('src/mocks/mockApi.ts');
  return {
    load,
    overrides,
    auth,
    room,
    mess,
    upload,
    api,
    config,
    requests,
    storageCalls,
    persisted,
    routes,
    env,
    setReply(fn) {
      reply = fn;
    },
    async boot() {
      await auth.getState().hydrateSession();
    },
  };
}

test('gate requires development AND exact true; production ignores even an enabled flag', async () => {
  for (const [dev, flag, expected] of [
    [true, 'true', true],
    [false, 'true', false],
    [true, 'false', false],
    [true, undefined, false],
    [true, 'TRUE', false],
  ]) {
    const h = harness({ dev, flag });
    // An omitted argument receives the harness default; explicitly remove it for this case.
    if (flag === undefined) delete h.env.EXPO_PUBLIC_MOCK_MODE;
    assert.equal(h.config.isMockMode(), expected);
    if (!expected) assert.throws(() => h.api.resetMockDatabase(), /disabled/);
  }
});

test('bootstrap creates complete authenticated mock session without OTP, backend or persisted-token access', async () => {
  const h = harness();
  await h.boot();
  const state = h.auth.getState();
  assert.equal(state.isAuthenticated, true);
  assert.equal(state.isHydrated, true);
  assert.equal(state.isGuest, false);
  assert.equal(state.pendingPhoneVerification, false);
  assert.equal(state.user.name, 'RoomMitra Test User');
  assert.equal(state.user.phoneVerified, true);
  assert.equal(state.user.preferredCity, 'Satara');
  assert.equal(state.user.role, 'TENANT');
  assert.equal(h.load('src/store/cityStore.ts').useCityStore.getState().city, 'Satara');
  assert.equal(
    await h.load('src/lib/tokenStorage.ts').tokenStorage.getAccessToken(),
    'roommitra-dev-mock-access'
  );
  assert.equal(h.requests.length, 0);
  assert.deepEqual(h.storageCalls, []);
  assert.equal(h.persisted.get('roommitra.auth.access_token'), 'real-preserved-access');
});

test('fixtures have valid IDs, counts, optional fields, ownership, saved and communication records', async () => {
  const h = harness();
  await h.boot();
  const data = h.api.mockSnapshot();
  assert.equal(data.rooms.length, 18);
  assert.equal(data.messes.length, 12);
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  for (const item of [
    ...data.users,
    ...data.rooms,
    ...data.messes,
    ...data.messages,
    ...data.enquiries,
  ])
    assert.match(item.id, uuid);
  assert.equal(new Set(data.rooms.map((room) => room.city)).size, 3);
  assert.equal(new Set(data.messes.map((mess) => mess.dietType)).size, 3);
  assert.equal(new Set(data.messes.map((mess) => mess.postedByRole)).size, 2);
  assert.ok(data.messes.some((mess) => mess.mealPlans === null && mess.contactPhone === null));
  assert.ok(data.rooms.some((room) => room.availableOccupancy === 0));
  assert.ok(data.messages.some((message) => !message.read));
  assert.ok(data.messages.some((message) => message.read));
  assert.ok(data.enquiries.some((enquiry) => enquiry.enquiryType === 'TRIAL_MEAL'));
  assert.ok(data.enquiries.some((enquiry) => enquiry.enquiryType === 'MONTHLY_TIFFIN'));
});

test('real service functions consume mock cities, room/mess filters, sort, details and estimates', async () => {
  const h = harness();
  await h.boot();
  const cities = await h.load('src/features/auth/api/authApi.ts').authApi.supportedCities();
  assert.equal(cities.length, 3);
  const home = (await h.room.home('Satara', 'All')).homeFeed;
  assert.ok(home.exploreNearYou.length > 0);
  assert.ok(
    home.exploreNearYou.every((room) => room.city === 'Satara' && room.status === 'AVAILABLE')
  );
  const result = (
    await h.room.search({
      city: 'Satara',
      query: 'Sadar',
      amenities: ['Wi-Fi'],
      maxMonthlyRent: 6000,
      sortBy: 'PRICE_ASC',
      availableOnly: true,
      limit: 20,
      offset: 0,
    })
  ).searchRooms;
  assert.ok(result.items.length > 0);
  assert.ok(
    result.items.every((room) => room.locality === 'Sadar Bazar' && room.perHeadRent <= 6000)
  );
  assert.equal((await h.room.detail(result.items[0].id)).roomDetail.listing.id, result.items[0].id);
  assert.ok(
    (await h.room.movingInCostEstimate(result.items[0].id)).movingInCostEstimate
      .estimatedTotalUpfront > 0
  );
  for (const dietType of ['VEG', 'NON_VEG', 'VEG_AND_NON_VEG']) {
    const rows = await h.mess.search({ city: 'Satara', dietType });
    assert.ok(rows.length > 0);
    assert.ok(rows.every((mess) => mess.city === 'Satara' && mess.dietType === dietType));
  }
  const mess = (await h.mess.search({ city: 'Pune', query: 'Student', dietType: 'ALL' }))[0];
  assert.ok(mess);
  assert.equal((await h.mess.detail(mess.id)).name, mess.name);
  assert.equal(h.requests.length, 0);
});

function newRoom(data) {
  return {
    isOwner: true,
    title: 'New mock room',
    category: 'ROOMS',
    roomType: 'SINGLE_ROOM',
    city: 'Satara',
    locality: 'Godoli',
    exactAddress: 'Demo address',
    pricingMode: 'PER_HEAD',
    monthlyRent: 4200,
    securityDeposit: 8400,
    maxOccupancy: 2,
    availableOccupancy: 1,
    preferredFor: 'ANY',
    furnishing: 'SEMI_FURNISHED',
    amenities: ['Wi-Fi'],
    availableFrom: '2026-01-01',
    approxLat: 17.68,
    approxLng: 74.01,
    photos: data.rooms[0].photos.map((photo) => ({
      imageUrl: photo.imageUrl,
      label: photo.label,
      isCover: photo.isCover,
    })),
    idempotencyKey: '70000000-0000-4000-8000-000000000001',
  };
}

test('room creation, idempotency, edits, ownership, occupancy and wishlist mutate isolated state', async () => {
  const h = harness();
  await h.boot();
  const before = h.api.mockSnapshot();
  const input = newRoom(before);
  const created = (await h.room.createRoomListing(input)).createRoomListing;
  assert.equal((await h.room.createRoomListing(input)).createRoomListing.id, created.id);
  assert.equal(h.api.mockSnapshot().rooms.length, 19);
  await assert.rejects(
    h.room.createRoomListing({ ...input, title: 'Different input' }),
    (error) => error.errorCode === 'DUPLICATE_REQUEST'
  );
  assert.ok(
    (await h.room.home('Satara', 'All')).homeFeed.recentlyAdded.some(
      (room) => room.id === created.id
    )
  );
  assert.ok((await h.room.myListings()).myListings.some((room) => room.id === created.id));
  await h.room.updateRoomListing(created.id, { title: 'Edited mock room', monthlyRent: 4500 });
  assert.equal((await h.room.detail(created.id)).roomDetail.listing.title, 'Edited mock room');
  await h.room.toggle(created.id);
  assert.ok((await h.room.wishlist()).myWishlist.some((room) => room.id === created.id));
  await h.room.toggle(created.id);
  assert.ok(!(await h.room.wishlist()).myWishlist.some((room) => room.id === created.id));
  await assert.rejects(
    h.room.updateRoomListing(before.rooms[1].id, { title: 'Forbidden edit' }),
    (error) => error.errorCode === 'FORBIDDEN'
  );
  await assert.rejects(
    h.room.updateRoomOccupancy(created.id, 3, 2),
    (error) => error.errorCode === 'VALIDATION_ERROR'
  );
  assert.equal((await h.room.detail(created.id)).roomDetail.listing.availableOccupancy, 1);
  await h.room.markRoomUnavailable(created.id);
  assert.equal((await h.room.detail(created.id)).roomDetail.listing.status, 'BOOKED_UNAVAILABLE');
  assert.ok(
    !(await h.room.home('Satara', 'All')).homeFeed.exploreNearYou.some(
      (room) => room.id === created.id
    )
  );
  assert.equal(h.requests.length, 0);
  assert.deepEqual(h.storageCalls, []);
});

test('profile changes, history and map operations use in-memory data through current APIs', async () => {
  const h = harness();
  await h.boot();
  const authApi = h.load('src/features/auth/api/authApi.ts').authApi;
  const changed = await authApi.updateProfile({ name: 'Updated Test User', preferredCity: 'Pune' });
  h.auth.getState().setUser(changed);
  assert.equal((await authApi.me()).name, 'Updated Test User');
  assert.equal(h.load('src/store/cityStore.ts').useCityStore.getState().city, 'Pune');
  assert.ok((await h.room.areas('Pune')).popularAreas.length > 0);
  assert.ok((await h.room.mapRooms('Pune', 3)).mapRooms.every((room) => room.distanceKm <= 3));
  assert.ok((await h.room.history()).recentSearches.length > 0);
  await h.room.clearHistory();
  assert.equal((await h.room.history()).recentSearches.length, 0);
  assert.equal(h.requests.length, 0);
});

test('uploads return validated local-preview metadata; no FormData/server upload or remote image needed', async () => {
  const h = harness();
  await h.boot();
  const file = {
    uri: 'file:///mock/selected-photo.jpg',
    name: 'selected.jpg',
    mimeType: 'image/jpeg',
    size: 1000,
  };
  const room = await h.upload.uploadRoomPhotos([file]);
  assert.equal(room.count, 1);
  assert.match(room.photos[0].imageUrl, /^https:\/\/roommitra\.mock\.invalid\//);
  assert.equal(h.api.mockImageUri(room.photos[0].imageUrl), file.uri);
  const images = h.load('src/mocks/mockImages.ts');
  assert.deepEqual(plain(images.mockImageSource(room.photos[0].imageUrl)), { uri: file.uri });
  assert.equal(images.mockImageSource(h.api.mockSnapshot().rooms[0].photos[0].imageUrl), 777);
  assert.equal(images.mockImageSource('https://some-real-image.invalid/photo.jpg'), 777);
  assert.ok((await h.upload.uploadMessPhotos([file])).photos[0].mediaId);
  assert.ok((await h.upload.uploadProfilePhoto(file)).mediaId);
  const bill = await h.upload.uploadElectricityBill({ ...file, mimeType: 'application/pdf' });
  assert.equal(bill.verificationStatus, 'VERIFIED');
  assert.ok(Date.parse(bill.expiresAt) > Date.now());
  await assert.rejects(h.upload.uploadRoomPhotos([{ ...file, size: 0 }]));
  assert.equal(h.requests.length, 0);
});

test('all error/empty/slow scenarios are configurable, targeted and do not fall through to network', async () => {
  const h = harness();
  await h.boot();
  const initial = h.api.mockSnapshot().rooms.length;
  h.config.mockConfig.operations = ['searchMesses'];
  h.config.mockConfig.scenario = 'empty';
  assert.equal((await h.mess.search({})).length, 0);
  assert.ok((await h.room.myListings()).myListings.length > 0);
  for (const [scenario, code] of [
    ['network', undefined],
    ['validation', 'VALIDATION_ERROR'],
    ['not-found', 'NOT_FOUND'],
    ['forbidden', 'FORBIDDEN'],
  ]) {
    h.config.mockConfig.scenario = scenario;
    await assert.rejects(h.mess.search({}), (error) =>
      scenario === 'network' ? error.isNetworkError : error.errorCode === code
    );
  }
  h.config.mockConfig.scenario = 'slow';
  let settled = false;
  const pending = h.mess.search({}).then(() => {
    settled = true;
  });
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(settled, false);
  await pending;
  h.config.mockConfig.scenario = 'unauthorized';
  await assert.rejects(h.mess.search({}), (error) => error.errorCode === 'UNAUTHENTICATED');
  assert.equal(h.auth.getState().isAuthenticated, false);
  assert.equal(h.routes.at(-1), '/login');
  assert.equal(h.api.mockSnapshot().rooms.length, initial);
  assert.equal(h.requests.length, 0);
  assert.deepEqual(h.storageCalls, []);
});

test('reset restores fixtures and blocks stale mock mutations already in flight', async () => {
  const h = harness();
  await h.boot();
  const room = (await h.room.myListings()).myListings[0];
  await h.room.updateRoomListing(room.id, { title: 'Before reset' });
  h.config.mockConfig.delayMs = 20;
  const pending = h.room.updateRoomListing(room.id, { title: 'Stale after reset' });
  // Attach rejection handling before invalidating the request generation.
  const rejected = assert.rejects(pending, (error) => error.errorCode === 'INTERNAL_ERROR');
  await new Promise((resolve) => setTimeout(resolve, 5));
  h.api.resetMockDatabase();
  await rejected;
  assert.equal(h.api.mockSnapshot().rooms.length, 18);
  assert.notEqual(
    h.api.mockSnapshot().rooms.find((item) => item.id === room.id).title,
    'Before reset'
  );
  assert.equal(h.requests.length, 0);
});

test('local messaging simulates incoming/outgoing records, rejects invalid senders and resets without sockets', async () => {
  const h = harness();
  await h.boot();
  const messaging = h.load('src/mocks/mockMessaging.ts');
  const data = h.api.mockSnapshot(),
    conversation = data.conversations[0];
  await messaging.simulateMockMessage(conversation.id, data.users[0].id, 'Outgoing test');
  await messaging.simulateMockMessage(conversation.id, data.users[1].id, 'Incoming test');
  assert.equal(messaging.mockMessages().length, 4);
  assert.equal(messaging.mockMessages().at(-1).read, false);
  await assert.rejects(messaging.simulateMockMessage(conversation.id, 'unknown', 'Bad sender'));
  h.api.resetMockDatabase();
  assert.equal(messaging.mockMessages().length, 2);
  assert.equal(h.requests.length, 0);
});

test('disabled/production modes use original authentication and real transport, with no mock fallback', async () => {
  for (const options of [
    { dev: true, flag: 'false' },
    { dev: false, flag: 'true' },
  ]) {
    const h = harness(options);
    const user = {
      id: 'real-session-id',
      name: 'Real-service response',
      preferredCity: 'Satara',
      phoneVerified: true,
    };
    h.setReply(async () => ({ ok: true, status: 200, json: async () => ({ data: { me: user } }) }));
    await h.boot();
    assert.equal(h.auth.getState().user.name, 'Real-service response');
    assert.equal(h.requests.length, 1);
    assert.equal(h.requests[0][1].headers.Authorization, 'Bearer real-preserved-access');
    h.setReply(async () => {
      throw new Error('Real network down');
    });
    await assert.rejects(h.mess.search({}), (error) => error.isNetworkError);
    assert.equal(h.requests.length, 2);
  }
});

test('logout in Mock Mode leaves real persisted sessions untouched; real mode rejects mock credentials', async () => {
  const h = harness();
  await h.boot();
  await h.auth.getState().logout();
  assert.equal(h.auth.getState().isAuthenticated, false);
  assert.deepEqual(h.storageCalls, []);
  assert.equal(h.persisted.get('roommitra.auth.refresh_token'), 'real-preserved-refresh');
  h.env.EXPO_PUBLIC_MOCK_MODE = 'false';
  const storage = h.load('src/lib/tokenStorage.ts').tokenStorage;
  await assert.rejects(
    storage.saveTokens('roommitra-dev-mock-access', 'roommitra-dev-mock-refresh'),
    /cannot be persisted/
  );
  h.persisted.set('roommitra.auth.access_token', 'roommitra-dev-mock-access');
  await assert.rejects(h.mess.search({}), /Fully reload/);
  assert.equal(h.requests.length, 0);
  assert.deepEqual(h.storageCalls, []);
});

test('unsupported production features fail explicitly instead of inventing operations or mutating data', async () => {
  const h = harness();
  await h.boot();
  const client = h.load('src/lib/graphqlClient.ts');
  for (const operation of [
    'deleteRoomListing',
    'conversations',
  ]) {
    await assert.rejects(
      client.graphqlRequest(`mutation { ${operation} }`, {}, { requiresAuth: true }),
      (error) => error.errorCode === 'NOT_FOUND'
    );
  }
  assert.equal(h.api.mockSnapshot().messes.length, 12);
  assert.equal(h.requests.length, 0);
});

test('registration, OTP, login and account deletion validate input and isolate mock users', async () => {
  const h = harness();
  await h.boot();
  const api = h.load('src/features/auth/api/authApi.ts').authApi;
  const originalSaved = (await h.room.wishlist()).myWishlist.length;
  await assert.rejects(
    api.login('tester@roommitra.example', 'wrong-password'),
    (error) => error.errorCode === 'VALIDATION_ERROR'
  );
  const payload = await api.register({
    name: 'Another Demo',
    email: 'another@roommitra.example',
    phone: '9000000005',
    password: 'MockPassword123',
    role: 'TENANT',
    preferredCity: 'Satara',
  });
  await h.auth.getState().applyAuthPayload(payload);
  assert.equal((await h.room.wishlist()).myWishlist.length, 0);
  assert.equal((await h.room.myListings()).myListings.length, 0);
  await assert.rejects(
    api.verifyPhoneOtp('9000000005', '000000'),
    (error) => error.errorCode === 'VALIDATION_ERROR'
  );
  assert.equal(await api.verifyPhoneOtp('9000000005', '123456'), true);
  assert.equal((await api.me()).phoneVerified, true);
  await h.auth.getState().logout();
  const login = await api.login('another@roommitra.example', 'MockPassword123');
  await h.auth.getState().applyAuthPayload(login);
  assert.equal(h.auth.getState().user.id, payload.user.id);
  assert.equal(await h.auth.getState().deleteAccount('Mock deletion test'), true);
  assert.equal(h.auth.getState().isAuthenticated, false);
  await assert.rejects(api.login('another@roommitra.example', 'MockPassword123'));
  await h.auth.getState().applyAuthPayload(await api.login('tester@roommitra.example', '12345678'));
  assert.equal((await h.room.wishlist()).myWishlist.length, originalSaved);
  assert.deepEqual(h.storageCalls, []);
  assert.equal(h.requests.length, 0);
});

test('pending mock uploads and mutations cannot cross a logout/login session change', async () => {
  const h = harness();
  await h.boot();
  const data = h.api.mockSnapshot();
  h.config.mockConfig.delayMs = 25;
  const pending = h.room.createRoomListing(newRoom(data));
  const rejected = assert.rejects(pending, (error) => error.errorCode === 'INTERNAL_ERROR');
  const tokens = h.load('src/mocks/mockAuth.ts').mockTokens;
  const pendingUpload = h.upload.uploadRoomPhotos([
    { uri: 'file:///local.jpg', name: 'local.jpg', mimeType: 'image/jpeg', size: 1000 },
  ]);
  const uploadRejected = assert.rejects(pendingUpload, /session changed/);
  tokens.clear();
  tokens.save(data.mockAccessToken, data.mockRefreshToken);
  await Promise.all([rejected, uploadRejected]);
  assert.equal(h.api.mockSnapshot().rooms.length, 18);
  assert.equal(h.requests.length, 0);
});

test('existing root route guard redirects a hydrated mock user past welcome and permits authenticated routes', async () => {
  let segments = ['(auth)', 'welcome'];
  const jsx = (type, props) => ({ type, props });
  const h = harness({
    overrides: {
      react: { useEffect: (fn) => fn() },
      'react/jsx-runtime': { jsx, jsxs: jsx },
      'expo-router/react-navigation': { ThemeProvider: 'ThemeProvider' },
      '@rn-primitives/portal': { PortalHost: 'PortalHost' },
      'expo-splash-screen': { preventAutoHideAsync: async () => {}, hideAsync: async () => {} },
      'expo-status-bar': { StatusBar: 'StatusBar' },
      nativewind: { useColorScheme: () => ({ colorScheme: 'light' }) },
      '@/src/lib/theme': { NAV_THEME: { light: {} } },
      '@/src/components/modals/CityPickerModal': { CityPickerModal: 'CityPickerModal' },
      '@/src/components/modals/HoverPhotoPeekModal': { HoverPhotoPeekModal: 'HoverPhotoPeekModal' },
      '@/src/components/modals/MessDetailModal': { MessDetailModal: 'MessDetailModal' },
      '@/src/components/modals/RatingOverlayModal': { RatingOverlayModal: 'RatingOverlayModal' },
    },
  });
  await h.boot();
  const selector = (select) => select(h.auth.getState());
  selector.getState = h.auth.getState;
  h.overrides['@/src/store/authStore'] = { useAuthStore: selector };
  h.overrides['expo-router'] = {
    Stack: 'Stack',
    router: { replace: (route) => h.routes.push(route) },
    useRootNavigationState: () => ({ key: 'nav' }),
    useSegments: () => segments,
  };
  const Root = h.load('src/app/_layout.tsx').default;
  Root();
  assert.equal(h.routes.at(-1), '/');
  h.routes.length = 0;
  segments = ['(provider)', 'post-mess'];
  Root();
  assert.equal(h.routes.length, 0);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(h.requests.length, 0);
  assert.deepEqual(h.storageCalls, []);
});

test('PublicImage resolves fixture URLs to bundled sources and map adapters do not mount a native provider', async () => {
  const jsx = (type, props) => ({ type, props });
  const react = { useState: (value) => [value, () => {}], useEffect() {} };
  const h = harness({
    overrides: {
      react,
      'react/jsx-runtime': { jsx, jsxs: jsx },
      'lucide-react-native': { ImageOff: 'ImageOff', User: 'User', MapPin: 'MapPin' },
      'react-native-maps': { default: 'RealNativeMap', Circle: 'Circle', Marker: 'Marker' },
    },
  });
  await h.boot();
  const uri = h.api.mockSnapshot().rooms[0].photos[0].imageUrl;
  const tree = h.load('src/components/media/PublicImage.tsx').PublicImage({ uri });
  function nodes(value) {
    if (!value || typeof value !== 'object') return [];
    if (Array.isArray(value)) return value.flatMap(nodes);
    return [value, ...nodes(value.props?.children)];
  }
  assert.equal(nodes(tree).find((node) => node.type === 'Image').props.source, 777);
  const props = {
    region: { latitude: 17.68, longitude: 74.01, latitudeDelta: 0.1, longitudeDelta: 0.1 },
  };
  for (const file of ['RoomMapCanvas.tsx', 'RoomMapCanvas.native.tsx']) {
    const map = h.load(`src/features/rooms/components/${file}`).RoomMapCanvas(props);
    assert.equal(map.type.name, 'MockMapCanvas');
    assert.ok(!nodes(map).some((node) => node.type === 'RealNativeMap'));
  }
  assert.equal(h.requests.length, 0);
});

test('LoginScreen manually accepts 12345678 before and after reset and rejects incorrect passwords', async () => {
  const runner = hookRunner();
  const jsx = (type, props) => ({ type, props });
  const h = harness({
    overrides: {
      react: runner.react,
      'react/jsx-runtime': { jsx, jsxs: jsx },
      'lucide-react-native': { Mail: 'Mail', Lock: 'Lock' },
      '../components/AuthButton': { AuthButton: 'AuthButton' },
      '../components/AuthHeader': { AuthHeader: 'AuthHeader' },
      '../components/AuthInput': { AuthInput: 'AuthInput' },
      '../components/AuthLayout': { AuthLayout: 'AuthLayout' },
      '../components/AuthSegmentedControl': { AuthSegmentedControl: 'AuthSegmentedControl' },
    },
  });
  await h.boot();
  // Only native views and React lifecycle are simulated; all login services/stores are real modules.
  h.overrides['@/src/store/authStore'] = { useAuthStore: (select) => select(h.auth.getState()) };
  const { LoginScreen } = h.load('src/features/auth/screens/LoginScreen.tsx');
  const storage = h.load('src/lib/tokenStorage.ts').tokenStorage;
  const render = () => runner.run(() => LoginScreen());
  function nodes(value) {
    if (!value || typeof value !== 'object') return [];
    if (Array.isArray(value)) return value.flatMap(nodes);
    return [value, ...nodes(value.props?.children)];
  }
  const input = (label) =>
    nodes(runner.value).find((node) => node.type === 'AuthInput' && node.props.label === label);
  const button = () => nodes(runner.value).find((node) => node.type === 'AuthButton');

  for (const afterReset of [false, true]) {
    await h.auth.getState().logout();
    if (afterReset) h.api.resetMockDatabase();
    h.routes.length = 0;
    render();
    input('Email Address').props.onChangeText('tester@roommitra.example');
    render();
    input('Password').props.onChangeText('wrong-password');
    render();
    await button().props.onPress();
    render();
    assert.equal(h.auth.getState().isAuthenticated, false);
    assert.equal(await storage.getAccessToken(), null);
    assert.equal(h.routes.length, 0);
    assert.ok(
      nodes(runner.value).some(
        (node) => node.type === 'Text' && node.props.children === 'Invalid mock login credentials.'
      )
    );
    assert.equal(button().props.label, 'Log In');

    input('Password').props.onChangeText('12345678');
    render();
    await button().props.onPress();
    render();
    assert.equal(
      h.auth.getState().isAuthenticated,
      true,
      afterReset ? 'manual login after reset' : 'manual login before reset'
    );
    assert.equal(h.auth.getState().user.email, 'tester@roommitra.example');
    assert.equal(h.auth.getState().pendingPhoneVerification, false);
    assert.equal(await storage.getAccessToken(), 'roommitra-dev-mock-access');
    assert.equal(await storage.getRefreshToken(), 'roommitra-dev-mock-refresh');
    assert.equal(h.routes.at(-1), '/');
    assert.equal(button().props.label, 'Log In');
  }
  assert.equal(h.requests.length, 0);
  assert.deepEqual(h.storageCalls, []);
  runner.unmount();
});

async function mockMessInput(h) {
  const files = [
    { uri: 'file:///trial-thali.jpg', name: 'thali.jpg', mimeType: 'image/jpeg', size: 1200 },
    { uri: 'file:///monthly-tiffin.jpg', name: 'tiffin.jpg', mimeType: 'image/jpeg', size: 1400 },
  ];
  const uploaded = await h.upload.uploadMessPhotos(files);
  return {
    postedByRole: 'CUSTOMER',
    name: ' Published mock mess ',
    city: ' Satara ',
    locality: ' Sadar Bazar ',
    dietType: 'VEG',
    timings: ' 12–3 PM ',
    dailyRate: 90,
    monthlyTiffinRate: 2700,
    menuHighlight: ' Thali and dal ',
    mealPlans: ' Lunch and dinner ',
    subscriptionDetails: ' ',
    contactPhone: '9876543210',
    photos: uploaded.photos.map((photo, i) => ({
      imageUrl: photo.imageUrl,
      label: i ? 'Tiffin' : 'Thali',
      isCover: i === 1,
    })),
    idempotencyKey: '70000000-0000-4000-8000-000000000099',
  };
}

test('mock mess publication is discoverable, detail-readable, cover-first, owned and locally renderable; reset removes it', async () => {
  const h = harness();
  await h.boot();
  const value = await mockMessInput(h);
  const created = await h.mess.create(value);
  assert.match(created.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  assert.equal(created.name, 'Published mock mess');
  assert.equal(created.contactPhone, '+919876543210');
  assert.equal(created.avgRating, 0);
  assert.equal(created.reviewCount, 0);
  assert.equal(created.subscriptionDetails, null);
  assert.equal(created.photos[0].imageUrl, value.photos[1].imageUrl);
  assert.equal(created.photos[0].uploadedBy, 'CUSTOMER');
  assert.deepEqual(plain(created.photos.map((photo) => photo.displayOrder)), [0, 1]);
  assert.equal(h.api.mockSnapshot().messOwners[created.id], h.auth.getState().user.id);
  assert.equal(h.api.mockImageUri(created.photos[0].imageUrl), 'file:///monthly-tiffin.jpg');
  assert.ok(
    (await h.mess.search({ city: 'Satara', query: 'Published mock', dietType: 'VEG' })).some(
      (mess) => mess.id === created.id
    )
  );
  assert.ok(
    !(await h.mess.search({ city: 'Pune', dietType: 'VEG' })).some((mess) => mess.id === created.id)
  );
  assert.ok(
    !(await h.mess.search({ city: 'Satara', dietType: 'NON_VEG' })).some(
      (mess) => mess.id === created.id
    )
  );
  assert.equal((await h.mess.detail(created.id)).photos[0].label, 'Tiffin');
  h.api.resetMockDatabase();
  assert.equal(h.api.mockSnapshot().messes.length, 12);
  await assert.rejects(h.mess.detail(created.id), (error) => error.errorCode === 'NOT_FOUND');
  assert.equal(h.api.mockImageUri(created.photos[0].imageUrl), undefined);
  assert.equal(h.requests.length, 0);
  assert.deepEqual(h.storageCalls, []);
});

test('mock mess idempotency returns the same listing and rejects different payloads or users for the same key', async () => {
  const h = harness();
  await h.boot();
  const value = await mockMessInput(h);
  const first = await h.mess.create(value),
    retry = await h.mess.create(value);
  assert.equal(retry.id, first.id);
  assert.equal(h.api.mockSnapshot().messes.length, 13);
  await assert.rejects(
    h.mess.create({ ...value, dailyRate: 100 }),
    (error) => error.errorCode === 'DUPLICATE_REQUEST'
  );
  const api = h.load('src/features/auth/api/authApi.ts').authApi;
  const user = await api.register({
    name: 'Another Poster',
    email: 'poster@roommitra.example',
    phone: '9000000005',
    password: 'MockPassword123',
    role: 'TENANT',
  });
  await h.auth.getState().applyAuthPayload(user);
  await assert.rejects(h.mess.create(value), (error) => error.errorCode === 'DUPLICATE_REQUEST');
  assert.equal(h.api.mockSnapshot().messes.length, 13);
  assert.equal(h.requests.length, 0);
});

test('mock creation validates raw GraphQL input and honors configured failures without inserting listings', async () => {
  const h = harness();
  await h.boot();
  const value = await mockMessInput(h);
  const client = h.load('src/lib/graphqlClient.ts');
  const query = h.load('src/features/mess/messApi.ts').CREATE_MESS_LISTING_MUTATION;
  for (const bad of [
    { dietType: 'ALL' },
    { postedByRole: 'OWNER' },
    { dailyRate: 2147483648 },
    { photos: [] },
    {
      photos: [
        {
          ...value.photos[0],
          isCover: true,
          imageUrl: 'https://roommitra.mock.invalid/uploads/not-uploaded.png',
        },
      ],
    },
  ]) {
    await assert.rejects(
      client.graphqlRequest(query, { input: { ...value, ...bad } }, { requiresAuth: true }),
      (error) => error.errorCode === 'VALIDATION_ERROR'
    );
  }
  h.config.mockConfig.operations = ['createMessListing'];
  for (const [scenario, code] of [
    ['validation', 'VALIDATION_ERROR'],
    ['forbidden', 'FORBIDDEN'],
    ['network', 'NETWORK_ERROR'],
  ]) {
    h.config.mockConfig.scenario = scenario;
    await assert.rejects(h.mess.create(value), (error) =>
      scenario === 'network' ? error.isNetworkError : error.errorCode === code
    );
    assert.equal(h.api.mockSnapshot().messes.length, 12);
  }
  h.config.mockConfig.scenario = 'success';
  await h.auth.getState().logout();
  await assert.rejects(h.mess.create(value), (error) => error.errorCode === 'UNAUTHENTICATED');
  assert.equal(h.api.mockSnapshot().messes.length, 12);
  assert.equal(h.requests.length, 0);
});

test('lost mock publication response retries through the submission hook without creating a second mess', async () => {
  const h = harness();
  await h.boot();
  const runner = hookRunner();
  h.overrides.react = runner.react;
  const value = await mockMessInput(h);
  const photos = value.photos.map((photo, i) => ({
    ...photo,
    localId: `local-${i}`,
    mediaId: new URL(photo.imageUrl).pathname.split('/').pop().replace('.png', ''),
  }));
  const v = h.load('src/features/mess/postMessValidation.ts');
  const form = {
    ...v.createInitialPostMessForm('Satara'),
    ...value,
    dailyRate: String(value.dailyRate),
    monthlyTiffinRate: String(value.monthlyTiffinRate),
  };
  const payload = { form, photos, input: v.validatePostMessForm({ form, photos }).input };
  const filter = h.load('src/store/filterStore.ts').useFilterStore;
  filter.setState({ messDietFilter: 'Veg', messSearchQuery: 'Published mock' });
  const before = filter.getState().messDiscoveryRevision;
  const original = h.mess.create;
  const submitted = [];
  let loseResponse = true;
  const client = h.load('src/lib/graphqlClient.ts');
  h.mess.create = async (input) => {
    submitted.push(input);
    const created = await original(input);
    if (loseResponse) {
      loseResponse = false;
      throw new client.GraphQLApiError('Response lost after insertion', { isNetworkError: true });
    }
    return created;
  };
  const { usePostMessSubmission } = h.load('src/features/mess/usePostMessSubmission.ts');
  const submit = runner.run(() => usePostMessSubmission());
  await assert.rejects(submit(payload), /could not be confirmed/);
  assert.equal(h.api.mockSnapshot().messes.length, 13);
  assert.equal(filter.getState().messDiscoveryRevision, before);
  const summary = await submit(payload);
  assert.equal(h.api.mockSnapshot().messes.length, 13);
  assert.equal(submitted[0].idempotencyKey, submitted[1].idempotencyKey);
  assert.equal(filter.getState().messDiscoveryRevision, before + 1);
  assert.equal(filter.getState().messDietFilter, 'Veg');
  assert.equal(filter.getState().messSearchQuery, 'Published mock');
  assert.equal(
    summary.id,
    (await h.mess.search({ city: 'Satara', query: 'Published mock', dietType: 'VEG' }))[0].id
  );
  assert.equal(h.requests.length, 0);
  runner.unmount();
});

function enquiryVariables(h, extra = {}) {
  return {messId:h.api.mockSnapshot().messes[0].id, enquiryType:'TRIAL_MEAL',
    idempotencyKey:'90000000-0000-4000-8000-000000000777', ...extra};
}

test('mock enquiries store both types with exact public receipt, internal ownership, idempotency and fixture reset; zero network', async () => {
  const h=harness(); await h.boot();
  const before=plain(h.api.mockSnapshot().enquiries);
  for (const [index,enquiryType] of ['TRIAL_MEAL','MONTHLY_TIFFIN'].entries()) {
    const input=enquiryVariables(h,{enquiryType,idempotencyKey:`90000000-0000-4000-8000-00000000077${index}`,message:'  Lunch please  '});
    const result=await h.mess.enquire(input), retry=await h.mess.enquire(input);
    assert.deepEqual(plain(retry),plain(result));
    assert.deepEqual(Object.keys(result).sort(),['createdAt','enquiryType','id','messId','message'].sort());
    assert.match(result.id,/^[0-9a-f-]{36}$/);
    assert.equal(result.message,'Lunch please');
    const stored=h.api.mockSnapshot().enquiries.find(e=>e.id===result.id);
    assert.equal(stored.userId,h.auth.getState().user.id);
    assert.equal(stored.enquiryType,enquiryType);
    await assert.rejects(h.mess.enquire({...input,message:'Changed'}),e=>e.errorCode==='DUPLICATE_REQUEST');
  }
  assert.equal(h.api.mockSnapshot().enquiries.length,before.length+2);
  h.api.resetMockDatabase();
  assert.deepEqual(plain(h.api.mockSnapshot().enquiries),before);
  await h.mess.enquire(enquiryVariables(h));
  assert.equal(h.api.mockSnapshot().enquiries.length,before.length+1);
  assert.equal(h.requests.length,0);
});

test('mock enquiry requires active session, validates raw scalar variables and rejects another user key', async () => {
  const h=harness(); await h.boot();
  const client=h.load('src/lib/graphqlClient.ts');
  const query=h.load('src/features/mess/messApi.ts').ENQUIRE_MESS_MUTATION;
  const input=enquiryVariables(h);
  for(const changes of [{messId:'bad'},{idempotencyKey:'bad'},{enquiryType:'OTHER'},{message:'x'.repeat(1001)},{message:42}])
    await assert.rejects(client.graphqlRequest(query,{...input,...changes},{requiresAuth:true}),e=>e.errorCode==='VALIDATION_ERROR');
  await h.mess.enquire(input);
  const authApi=h.load('src/features/auth/api/authApi.ts').authApi;
  const next=await authApi.register({name:'Enquirer',email:'enquirer@roommitra.example',phone:'9000000005',password:'MockPassword123',role:'TENANT'});
  await h.auth.getState().applyAuthPayload(next);
  await assert.rejects(h.mess.enquire(input),e=>e.errorCode==='DUPLICATE_REQUEST');
  await h.auth.getState().logout();
  await assert.rejects(client.graphqlRequest(query,input,{requiresAuth:true}),e=>e.errorCode==='UNAUTHENTICATED');
  assert.equal(h.api.mockSnapshot().enquiries.length,3);
  assert.equal(h.requests.length,0);
});

test('mock enquiry rejects missing/unavailable listings and scenarios without mutations or network fallback', async () => {
  const h=harness(); await h.boot();
  const seed=h.load('src/mocks/mockData.js').mockData;
  const input=enquiryVariables(h), count=h.api.mockSnapshot().enquiries.length;
  await assert.rejects(h.mess.enquire({...input,messId:'90000000-0000-4000-8000-000000009999'}),e=>e.errorCode==='NOT_FOUND');
  seed.messStatuses[input.messId]='SUSPENDED';
  h.api.resetMockDatabase();
  await assert.rejects(h.mess.enquire(input),e=>e.errorCode==='NOT_FOUND');
  seed.messStatuses[input.messId]='AVAILABLE';
  h.api.resetMockDatabase();
  h.config.mockConfig.operations=['enquireMess'];
  for(const [scenario,code] of [['network','NETWORK_ERROR'],['validation','VALIDATION_ERROR'],['not-found','NOT_FOUND'],['forbidden','FORBIDDEN'],['empty','INTERNAL_ERROR'],['unauthorized','UNAUTHENTICATED']]) {
    h.config.mockConfig.scenario=scenario;
    await assert.rejects(h.mess.enquire(input),e=>e.errorCode===code);
    assert.equal(h.api.mockSnapshot().enquiries.length,count);
  }
  assert.equal(h.requests.length,0);
});

test('lost mock enquiry response retries actual hook/client/mock path with same key and one stored enquiry', async () => {
  const h=harness(); await h.boot();
  const runner=hookRunner(); h.overrides.react=runner.react;
  const filter=h.load('src/store/filterStore.ts').useFilterStore;
  const input=enquiryVariables(h), {idempotencyKey,...payload}=input;
  filter.getState().openMessDetail(input.messId);
  const original=h.mess.enquire, submitted=[];
  let lose=true;
  const client=h.load('src/lib/graphqlClient.ts');
  h.mess.enquire=async value=>{
    submitted.push(value);
    const response=await original(value);
    if(lose){lose=false;throw new client.GraphQLApiError('Response lost',{isNetworkError:true});}
    return response;
  };
  const {useMessEnquirySubmission}=h.load('src/features/mess/useMessEnquirySubmission.ts');
  const submit=runner.run(()=>useMessEnquirySubmission(input.messId,true));
  await assert.rejects(submit(payload),/could not be confirmed/);
  assert.equal(h.api.mockSnapshot().enquiries.length,3);
  await submit(payload);
  assert.equal(h.api.mockSnapshot().enquiries.length,3);
  assert.equal(submitted[0].idempotencyKey,submitted[1].idempotencyKey);
  assert.equal(filter.getState().selectedMessId,input.messId);
  assert.equal(h.requests.length,0);
  runner.unmount();
});

test('actual enquiry sheet submission through hook, authenticated API and mock preserves draft on failure then closes only on confirmation', async () => {
  const h=harness(); await h.boot();
  const runner=hookRunner(), jsx=(type,props)=>({type,props});
  h.overrides.react=runner.react;
  h.overrides['react/jsx-runtime']={jsx,jsxs:jsx};
  h.overrides['react-native']={Platform:{OS:'android'},StyleSheet:{create:x=>x},
    ...Object.fromEntries(['ActivityIndicator','KeyboardAvoidingView','Modal','Pressable','ScrollView','Text','TextInput','View','Image'].map(n=>[n,n]))};
  h.overrides['@/src/components/common/Icons']={CloseIcon:'CloseIcon'};
  const {useMessEnquirySubmission}=h.load('src/features/mess/useMessEnquirySubmission.ts');
  const {MessEnquirySheet}=h.load('src/features/mess/MessEnquirySheet.tsx');
  const {acknowledgeMessEnquiry}=h.load('src/features/mess/useMessEnquirySubmission.ts');
  const filter=h.load('src/store/filterStore.ts').useFilterStore;
  const mess=h.api.mockSnapshot().messes[0];
  filter.getState().openMessDetail(mess.id);
  let visible=true,toast=null,closes=0;
  const render=()=>runner.run(()=>{
    const submit=useMessEnquirySubmission(mess.id,visible);
    return MessEnquirySheet({visible,mess,onSubmit:submit,onClose:()=>{visible=false;closes++;},onSuccess:payload=>{acknowledgeMessEnquiry(payload);toast=`Enquiry sent to ${mess.name}!`;}});
  });
  const flatten=node=>!node||typeof node!=='object'?[]:Array.isArray(node)?node.flatMap(flatten):[node,...flatten(node.props?.children)];
  const find=(type,test=()=>true)=>flatten(runner.value).find(n=>n.type===type&&test(n.props));
  const send=()=>find('Pressable',p=>p.accessibilityLabel==='Send Enquiry');
  const texts=node=>node==null?'':typeof node!=='object'?String(node):Array.isArray(node)?node.map(texts).join(''):texts(node.props?.children);
  render();
  find('Pressable',p=>p.accessibilityRole==='radio').props.onPress();
  await runner.settle();
  find('TextInput').props.onChangeText('  Lunch today?  ');
  await runner.settle();
  h.config.mockConfig.operations=['enquireMess'];h.config.mockConfig.scenario='network';
  await send().props.onPress(); await runner.settle();
  assert.equal(visible,true);assert.equal(toast,null);assert.equal(closes,0);
  assert.equal(find('TextInput').props.value,'  Lunch today?  ');
  assert.match(texts(runner.value),/could not be confirmed/);
  h.config.mockConfig.scenario='slow';
  const sending=send().props.onPress();
  const duplicate=send().props.onPress();
  await Promise.all([sending,duplicate]); await runner.settle();
  assert.equal(visible,false);assert.equal(closes,1);assert.equal(toast,`Enquiry sent to ${mess.name}!`);
  assert.equal(h.api.mockSnapshot().enquiries.length,3);
  assert.equal(h.api.mockSnapshot().enquiries.at(-1).message,'Lunch today?');
  assert.equal(filter.getState().selectedMessId,mess.id);
  visible=true;render();
  assert.equal(find('TextInput').props.value,'');assert.equal(send().props.disabled,true);
  assert.equal(h.requests.length,0);
  runner.unmount();
});

test('remount during a pending enquiry joins the same real mock request without a duplicate; old view remains cancelled', async () => {
  const h=harness(); await h.boot();
  let runner=hookRunner();
  h.overrides.react={useRef:(...args)=>runner.react.useRef(...args),useEffect:(...args)=>runner.react.useEffect(...args)};
  const {useMessEnquirySubmission}=h.load('src/features/mess/useMessEnquirySubmission.ts');
  const input=enquiryVariables(h), {idempotencyKey,...payload}=input;
  h.load('src/store/filterStore.ts').useFilterStore.getState().openMessDetail(input.messId);
  h.config.mockConfig.operations=['enquireMess'];h.config.mockConfig.scenario='slow';
  let calls=0;const original=h.mess.enquire;
  h.mess.enquire=value=>{calls++;return original(value);};
  const submit=runner.run(()=>useMessEnquirySubmission(input.messId,true));
  const stale=assert.rejects(submit(payload));
  runner.unmount();
  runner=hookRunner();
  const newSubmit=runner.run(()=>useMessEnquirySubmission(input.messId,true));
  await newSubmit(payload);await stale;
  assert.equal(calls,1);assert.equal(h.api.mockSnapshot().enquiries.length,3);assert.equal(h.requests.length,0);
  runner.unmount();
});

test('reset invalidates a pending mock enquiry before storage and restores fixtures', async () => {
  const h=harness();await h.boot();
  h.config.mockConfig.operations=['enquireMess'];h.config.mockConfig.scenario='slow';
  const before=plain(h.api.mockSnapshot().enquiries);
  const pending=h.mess.enquire(enquiryVariables(h));
  await new Promise(resolve=>setTimeout(resolve,5));
  h.api.resetMockDatabase();
  await assert.rejects(pending,e=>e.errorCode==='INTERNAL_ERROR');
  assert.deepEqual(plain(h.api.mockSnapshot().enquiries),before);
  assert.equal(h.requests.length,0);
});
