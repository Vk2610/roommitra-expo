const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const plain = (value) => JSON.parse(JSON.stringify(value));

function createHarness() {
  const cache = new Map();
  let stateIndex = 0;
  const stateSlots = [];
  let refIndex = 0;
  const refSlots = [];
  let effectIndex = 0;
  const effectDeps = [];
  let memoIndex = 0;
  const memoSlots = [];
  let activeRerender = null;
  let pendingEffects = [];
  const routerCalls = [];

  const jsx = (type, props, key) => ({ type, props, key });

  const react = {
    useState(initial) {
      const idx = stateIndex++;
      if (!(idx in stateSlots)) {
        stateSlots[idx] = typeof initial === 'function' ? initial() : initial;
      }
      const setState = (next) => {
        const nextVal = typeof next === 'function' ? next(stateSlots[idx]) : next;
        if (Object.is(nextVal, stateSlots[idx])) return;
        stateSlots[idx] = nextVal;
        activeRerender?.();
      };
      return [stateSlots[idx], setState];
    },
    useRef(initial) {
      const idx = refIndex++;
      if (!(idx in refSlots)) {
        refSlots[idx] = { current: initial };
      }
      return refSlots[idx];
    },
    useEffect(fn, deps) {
      const idx = effectIndex++;
      const prev = effectDeps[idx];
      const changed =
        !prev ||
        !deps ||
        deps.length !== prev.length ||
        deps.some((d, i) => !Object.is(d, prev[i]));
      if (changed) {
        effectDeps[idx] = deps ? [...deps] : undefined;
        pendingEffects.push(fn);
      }
    },
    useMemo(fn, deps) {
      const idx = memoIndex++;
      const prev = memoSlots[idx];
      if (!prev || !deps || deps.length !== prev.deps.length || deps.some((d, i) => !Object.is(d, prev.deps[i]))) {
        memoSlots[idx] = { value: fn(), deps: deps ? [...deps] : [] };
      }
      return memoSlots[idx].value;
    },
    useCallback(fn, deps) {
      return react.useMemo(() => fn, deps);
    },
  };

  const createZustandStub = (initializer) => {
    let state;
    const listeners = new Set();
    const setState = (partial) => {
      const prev = state;
      const next = typeof partial === 'function' ? partial(state) : partial;
      state = { ...state, ...next };
      listeners.forEach((listener) => listener(state, prev));
    };
    const getState = () => state;
    state = initializer(setState, getState);
    const useStore = (selector = (s) => s) => selector(state);
    useStore.getState = getState;
    useStore.setState = setState;
    useStore.subscribe = (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    };
    return useStore;
  };
  const zustand = { create: createZustandStub };
  const iconStub = (name) => name;
  let routeParams = {};

  const overrides = {
    react,
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
    'react-native': {
      ActivityIndicator: 'ActivityIndicator',
      FlatList: 'FlatList',
      KeyboardAvoidingView: 'KeyboardAvoidingView',
      Modal: 'Modal',
      Platform: { OS: 'android' },
      Pressable: 'Pressable',
      RefreshControl: 'RefreshControl',
      ScrollView: 'ScrollView',
      StyleSheet: { create: (styles) => styles },
      Text: 'Text',
      TextInput: 'TextInput',
      View: 'View',
    },
    'react-native-safe-area-context': {
      SafeAreaView: 'SafeAreaView',
    },
    'expo-router': {
      router: {
        push: (target) => routerCalls.push({ action: 'push', target }),
        back: () => routerCalls.push({ action: 'back' }),
        replace: (target) => routerCalls.push({ action: 'replace', target }),
      },
      useLocalSearchParams: () => routeParams,
    },
    'lucide-react-native': new Proxy({}, { get: (_, prop) => iconStub(String(prop)) }),
    zustand,
    'expo-constants': { default: {} },
    'expo-image-picker': {},
    'expo-document-picker': {},
    'expo-secure-store': {
      getItemAsync: async () => null,
      setItemAsync: async () => {},
      deleteItemAsync: async () => {},
    },
    '@/src/components/media/PublicImage': { PublicImage: 'PublicImage' },
    '@/src/lib/mediaPickers': {
      registerSensitiveDraftClear: () => () => {},
    },
    '@/src/features/auth/components/AuthButton': { AuthButton: 'AuthButton' },
  };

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
      if (name.startsWith('.') || name.startsWith('@/')) {
        const resolved = name.startsWith('@/')
          ? path.join(root, name.slice(2))
          : path.resolve(path.dirname(absolute), name);
        const found = [
          resolved,
          ...['.ts', '.tsx', '.js', '.cjs'].map((ext) => resolved + ext),
        ].find((item) => fs.existsSync(item) && fs.statSync(item).isFile());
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
        __DEV__: true,
        process: { env: { EXPO_PUBLIC_MOCK_MODE: 'true' } },
        URL,
        AbortController,
        setTimeout,
        clearTimeout,
        setInterval,
        clearInterval,
      },
      { filename: file }
    );
    return module.exports;
  }

  return {
    load,
    routerCalls,
    setRouteParams(next) {
      routeParams = next;
    },
    resetHooks(rerenderFn) {
      stateIndex = 0;
      refIndex = 0;
      effectIndex = 0;
      memoIndex = 0;
      activeRerender = rerenderFn;
    },
    renderComponent(Component, initialProps) {
      let props = initialProps;
      let tree = null;
      const expand = (el) => {
        if (!el || typeof el !== 'object') return el;
        if (Array.isArray(el)) return el.map(expand);
        if (typeof el.type === 'function') return expand(el.type(el.props));
        if (!el.props) return el;
        const nextProps = { ...el.props };
        for (const key of ['children', 'ListHeaderComponent', 'ListEmptyComponent']) {
          if (key in nextProps && nextProps[key] !== undefined) {
            nextProps[key] = expand(nextProps[key]);
          }
        }
        if (Array.isArray(nextProps.data) && typeof nextProps.renderItem === 'function') {
          nextProps.__renderedItems = nextProps.data.map((item, index) =>
            expand(nextProps.renderItem({ item, index }))
          );
        }
        return { ...el, props: nextProps };
      };
      let rendering = false;
      let needsRerender = false;
      const runEffects = () => {
        const effects = pendingEffects;
        pendingEffects = [];
        for (const fn of effects) fn();
      };
      const render = () => {
        if (rendering) {
          needsRerender = true;
          return tree;
        }
        rendering = true;
        try {
          do {
            needsRerender = false;
            stateIndex = 0;
            refIndex = 0;
            effectIndex = 0;
            memoIndex = 0;
            pendingEffects = [];
            activeRerender = render;
            tree = expand(Component(props));
            runEffects();
          } while (needsRerender);
        } finally {
          rendering = false;
        }
        return tree;
      };
      render();
      return {
        get tree() {
          return tree;
        },
        rerender: render,
        setProps(nextProps) {
          props = nextProps;
          return render();
        },
      };
    },
  };
}

function renderWithSubcomponents(element) {
  if (!element || typeof element !== 'object') return element;
  if (Array.isArray(element)) return element.map(renderWithSubcomponents);
  if (typeof element.type === 'function') {
    return renderWithSubcomponents(element.type(element.props));
  }
  const props = element.props ? { ...element.props } : undefined;
  if (props) {
    for (const key of ['children', 'ListHeaderComponent', 'ListEmptyComponent']) {
      if (key in props && props[key] !== undefined) {
        props[key] = renderWithSubcomponents(props[key]);
      }
    }
    if (Array.isArray(props.data) && typeof props.renderItem === 'function') {
      props.__renderedItems = props.data.map((item, index) =>
        renderWithSubcomponents(props.renderItem({ item, index }))
      );
    }
  }
  return { ...element, props };
}

function flatten(tree) {
  if (!tree || typeof tree !== 'object') return [];
  if (Array.isArray(tree)) return tree.flatMap(flatten);
  return [
    tree,
    ...flatten(tree.props?.children),
    ...flatten(tree.props?.ListHeaderComponent),
    ...flatten(tree.props?.ListEmptyComponent),
    ...flatten(tree.props?.__renderedItems),
  ];
}

function text(tree, insideText = false) {
  if (tree == null || typeof tree === 'boolean') return '';
  if (typeof tree !== 'object') return String(tree);
  if (Array.isArray(tree)) return tree.map((child) => text(child, insideText)).join(insideText ? '' : ' ');
  const nextInsideText = insideText || tree.type === 'Text';
  return [
    text(tree.props?.children, nextInsideText),
    text(tree.props?.ListHeaderComponent, nextInsideText),
    text(tree.props?.ListEmptyComponent, nextInsideText),
    text(tree.props?.__renderedItems, nextInsideText),
    tree.props?.label ?? '',
  ]
    .filter(Boolean)
    .join(nextInsideText ? '' : ' ');
}

const OWNED_MESS = {
  id: 'c0000000-0000-4000-8000-000000000001',
  name: 'Annapurna Gharghuti Mess',
  city: 'Pune',
  locality: 'Kothrud',
  postedByRole: 'CUSTOMER',
  dietType: 'VEG',
  timings: 'Lunch 12:30 PM - 2:30 PM, Dinner 8:00 PM - 10:00 PM',
  dailyRate: 120,
  monthlyTiffinRate: 3200,
  menuHighlight: '4 chapatis, 2 veg sabzis, dal rice, curd',
  mealPlans: '1-time and 2-time tiffins',
  subscriptionDetails: 'Sunday feast special',
  contactPhone: '+919876543210',
  avgRating: 4.5,
  reviewCount: 18,
  photos: [
    {
      id: 'd0000000-0000-4000-8000-000000000001',
      imageUrl: 'https://roommitra.mock.invalid/uploads/mess1.png',
      label: 'Meal / Thali',
      uploadedBy: 'CUSTOMER',
      displayOrder: 0,
    },
  ],
  createdAt: '2026-04-10T10:00:00.000Z',
  isOwnedByCurrentUser: true,
};

test('editMessValidation pre-fills, validates bounds, and submits only changed fields', () => {
  const h = createHarness();
  const validation = h.load('src/features/mess/editMessValidation.ts');

  const initial = validation.createEditMessForm(OWNED_MESS);
  assert.deepEqual(plain(initial), {
    timings: 'Lunch 12:30 PM - 2:30 PM, Dinner 8:00 PM - 10:00 PM',
    dailyRate: '120',
    monthlyTiffinRate: '3200',
    menuHighlight: '4 chapatis, 2 veg sabzis, dal rice, curd',
  });

  assert.equal(validation.areEditMessFormsEqual(initial, { ...initial, timings: `  ${initial.timings}  ` }), true);
  assert.deepEqual(plain(validation.buildUpdateMessInput(initial, initial)), { noChanges: true });

  const changedOnlyRate = validation.buildUpdateMessInput(
    { ...initial, dailyRate: '140', timings: ` ${initial.timings} ` },
    initial
  );
  assert.deepEqual(plain(changedOnlyRate), { input: { dailyRate: 140 } });

  const changedMultiple = validation.buildUpdateMessInput(
    {
      timings: '  12:00 PM - 2:30 PM  ',
      dailyRate: '130',
      monthlyTiffinRate: '3400',
      menuHighlight: '  Upgraded paneer thali  ',
    },
    initial
  );
  assert.deepEqual(plain(changedMultiple), {
    input: {
      timings: '12:00 PM - 2:30 PM',
      dailyRate: 130,
      monthlyTiffinRate: 3400,
      menuHighlight: 'Upgraded paneer thali',
    },
  });

  const invalid = validation.buildUpdateMessInput(
    {
      timings: '   ',
      dailyRate: '0',
      monthlyTiffinRate: '-50',
      menuHighlight: 'x'.repeat(501),
    },
    initial
  );
  assert.equal(Boolean(invalid.fieldErrors.timings), true);
  assert.equal(Boolean(invalid.fieldErrors.dailyRate), true);
  assert.equal(Boolean(invalid.fieldErrors.monthlyTiffinRate), true);
  assert.equal(Boolean(invalid.fieldErrors.menuHighlight), true);
});

// Authored for later execution; this task explicitly prohibits running tests.
test('My Mess retrieval and scalar updates use the authenticated mock GraphQL path without ownership inference', async () => {
  const h = createHarness();
  const { useAuthStore } = h.load('src/store/authStore.ts');
  await useAuthStore.getState().hydrateSession();
  const { messApi } = h.load('src/features/mess/messApi.ts');
  const mockApi = h.load('src/mocks/mockApi.ts');
  const before = await messApi.myListings();
  const own = before[0];
  assert.ok(own && own.isOwnedByCurrentUser === true);
  const updated = await messApi.update(own.id, { dailyRate: own.dailyRate + 1 });
  assert.equal(updated.dailyRate, own.dailyRate + 1);
  assert.equal('isOwnedByCurrentUser' in updated, false);
  assert.equal((await messApi.detail(own.id)).dailyRate, updated.dailyRate);
  const other = mockApi.mockSnapshot().messes.find(item => !before.some(owned => owned.id === item.id));
  await assert.rejects(messApi.update(other.id, {dailyRate:100}), error => error.errorCode === 'FORBIDDEN');
  mockApi.resetMockDatabase();
  assert.equal((await messApi.myListings()).find(item => item.id === own.id).dailyRate, own.dailyRate);
});

test('Mock Mode isolates mess ownership, forbids cross-user edits, syncs Discovery/Details, and resets', async () => {
  const h = createHarness();
  const mockAuth = h.load('src/mocks/mockAuth.ts');
  const mockApi = h.load('src/mocks/mockApi.ts');

  mockApi.resetMockDatabase();
  const loginRes = await mockApi.mockGraphql(
    'mutation Login($email: String!, $password: String!) { login(email: $email, password: $password) { accessToken } }',
    { email: 'tester@roommitra.example', password: '12345678' },
    false
  );
  mockAuth.mockTokens.save(loginRes.login.accessToken, 'refresh-1');

  const snapshot = mockApi.mockSnapshot();
  const user1Id = snapshot.users[0].id;
  const myMesses = await mockApi.mockMyMesses();
  assert.equal(myMesses.length > 0, true);
  assert.equal(
    myMesses.every(
      (mess) => snapshot.messOwners[mess.id] === user1Id && mess.isOwnedByCurrentUser === true
    ),
    true
  );

  // Even when a non-owned mess has postedByRole === 'MESS_OWNER', it must be excluded and forbidden from edit.
  const otherOwnedMess = snapshot.messes.find(
    (mess) => snapshot.messOwners[mess.id] !== user1Id && mess.postedByRole === 'MESS_OWNER'
  );
  assert.ok(otherOwnedMess);
  assert.equal(
    myMesses.some((mess) => mess.id === otherOwnedMess.id),
    false
  );

  await assert.rejects(
    () => mockApi.mockUpdateMessListing(otherOwnedMess.id, { dailyRate: 150 }),
    (err) => err.errorCode === 'FORBIDDEN'
  );

  const ownedMess = myMesses[0];
  await assert.rejects(
    () => mockApi.mockUpdateMessListing(ownedMess.id, { name: 'Hacked Name' }),
    (err) => err.errorCode === 'VALIDATION_ERROR'
  );

  const originalDailyRate = ownedMess.dailyRate;
  const updated = await mockApi.mockUpdateMessListing(ownedMess.id, {
    timings: '11:30 AM - 2:30 PM & 7:30 PM - 10:00 PM',
    dailyRate: 165,
    monthlyTiffinRate: 3950,
    menuHighlight: 'Updated homemade thali with chaas',
  });
  assert.equal(updated.dailyRate, 165);
  assert.equal(updated.monthlyTiffinRate, 3950);
  assert.equal(updated.isOwnedByCurrentUser, true);

  // Reflected immediately in mockMyMesses, searchMesses, and messDetail
  const refreshedMine = await mockApi.mockMyMesses();
  const mineEntry = refreshedMine.find((item) => item.id === ownedMess.id);
  assert.equal(mineEntry.dailyRate, 165);
  assert.equal(mineEntry.menuHighlight, 'Updated homemade thali with chaas');

  const discovery = await mockApi.mockGraphql(
    'query SearchMesses($input: MessSearchInput!) { searchMesses(input: $input) { id dailyRate monthlyTiffinRate timings menuHighlight } }',
    { input: { city: ownedMess.city } },
    false
  );
  const discoveryMatch = discovery.searchMesses.find((item) => item.id === ownedMess.id);
  assert.equal(discoveryMatch.dailyRate, 165);
  assert.equal(discoveryMatch.monthlyTiffinRate, 3950);

  const detail = await mockApi.mockGraphql(
    'query MessDetail($id: UUID!) { messDetail(id: $id) { id dailyRate monthlyTiffinRate timings menuHighlight } }',
    { id: ownedMess.id },
    false
  );
  assert.equal(detail.messDetail.dailyRate, 165);
  assert.equal(detail.messDetail.timings, '11:30 AM - 2:30 PM & 7:30 PM - 10:00 PM');

  // The documented mutation is now supported, but an update with no changed fields is invalid.
  await assert.rejects(
    () =>
      mockApi.mockGraphql(
        'mutation UpdateMessListing($id: ID!) { updateMessListing(id: $id) { id } }',
        { id: ownedMess.id },
        true
      ),
    (err) => err.errorCode === 'VALIDATION_ERROR'
  );

  // Registering/switching to a second mock user isolates ownership completely
  await mockApi.mockGraphql(
    'mutation Register($input: RegisterInput!) { register(input: $input) { accessToken user { id } } }',
    {
      input: {
        name: 'Second Tester',
        email: 'second@roommitra.example',
        password: 'Password123!',
        phone: '+919876501234',
        role: 'TENANT',
      },
    },
    false
  );
  const user2Login = await mockApi.mockGraphql(
    'mutation Login($email: String!, $password: String!) { login(email: $email, password: $password) { accessToken } }',
    { email: 'second@roommitra.example', password: 'Password123!' },
    false
  );
  mockAuth.mockTokens.save(user2Login.login.accessToken, 'refresh-2');
  const user2Messes = await mockApi.mockMyMesses();
  assert.equal(user2Messes.length, 0);
  await assert.rejects(
    () => mockApi.mockUpdateMessListing(ownedMess.id, { dailyRate: 111 }),
    (err) => err.errorCode === 'FORBIDDEN'
  );

  // Reset restores fixtures
  mockApi.resetMockDatabase();
  const relogin = await mockApi.mockGraphql(
    'mutation Login($email: String!, $password: String!) { login(email: $email, password: $password) { accessToken } }',
    { email: 'tester@roommitra.example', password: '12345678' },
    false
  );
  mockAuth.mockTokens.save(relogin.login.accessToken, 'refresh-3');
  const resetMine = await mockApi.mockMyMesses();
  assert.equal(resetMine.find((item) => item.id === ownedMess.id).dailyRate, originalDailyRate);
});

test('MyMessCard renders required details and respects authoritative ownership indicator', () => {
  const h = createHarness();
  const { MyMessCard } = h.load('src/features/mess/MyMessCard.tsx');

  const viewed = [];
  const edited = [];

  const ownedTree = MyMessCard({
    listing: OWNED_MESS,
    onViewDetails: (item) => viewed.push(item.id),
    onEditMess: (item) => edited.push(item.id),
  });
  const ownedText = text(ownedTree);
  assert.equal(ownedText.includes('Annapurna Gharghuti Mess'), true);
  assert.equal(ownedText.includes('Kothrud, Pune'), true);
  assert.equal(ownedText.includes('Veg'), true);
  assert.equal(ownedText.includes('120/day'), true);
  assert.equal(ownedText.includes('3,200/mo tiffin'), true);
  assert.equal(ownedText.includes('Lunch 12:30 PM - 2:30 PM'), true);

  const buttons = flatten(ownedTree).filter((n) => n.type === 'Pressable');
  assert.equal(buttons.length, 2);
  buttons[0].props.onPress();
  buttons[1].props.onPress();
  assert.deepEqual(plain(viewed), [OWNED_MESS.id]);
  assert.deepEqual(plain(edited), [OWNED_MESS.id]);

  // Even with postedByRole === 'MESS_OWNER', isOwnedByCurrentUser === false hides Edit Mess
  const unownedTree = MyMessCard({
    listing: { ...OWNED_MESS, postedByRole: 'MESS_OWNER', isOwnedByCurrentUser: false },
    onViewDetails: (item) => viewed.push(item.id),
    onEditMess: (item) => edited.push(item.id),
  });
  const unownedButtons = flatten(unownedTree).filter((n) => n.type === 'Pressable');
  assert.equal(unownedButtons.length, 1);
  assert.equal(text(unownedTree).includes('Edit Mess'), false);
});

test('MyListingsScreen preserves Rooms tab and renders Mess tab with loading, error, retry, and empty states', async () => {
  const h = createHarness();
  const { useAuthStore } = h.load('src/store/authStore.ts');
  const { useMyMessesStore } = h.load('src/features/mess/myMessesStore.ts');
  const { MyListingsScreen } = h.load('src/features/rooms/MyListingsScreen.tsx');

  useAuthStore.setState({
    isAuthenticated: true,
    user: { id: 'user-1', name: 'Tester', email: 'tester@roommitra.example' },
    accessToken: 'token-1',
  });

  // Error -> Retry -> Success flow on Mess tab
  let attempt = 0;
  let viewedMess = null;
  let editedMess = null;

  const mounted = h.renderComponent(MyListingsScreen, {
    handlers: {
      onFetchListings: async () => [],
      onFetchMesses: async () => {
        attempt += 1;
        if (attempt === 1) throw new Error('Network unavailable');
        return [OWNED_MESS];
      },
      onViewMessDetails: (mess) => {
        viewedMess = mess.id;
      },
      onEditMess: (mess) => {
        editedMess = mess.id;
      },
    },
  });

  await Promise.resolve();
  // Default Rooms tab shows Rooms UI intact
  let rendered = renderWithSubcomponents(mounted.tree);
  assert.equal(text(rendered).includes('Rooms'), true);
  assert.equal(text(rendered).includes('Mess'), true);
  assert.equal(text(rendered).includes('Add Listing'), true);

  // Switch to Mess tab
  const messTab = flatten(mounted.tree).find(
    (n) => n.type === 'Pressable' && n.props?.accessibilityRole === 'tab' && text(n).includes('Mess')
  );
  messTab.props.onPress();
  assert.equal(text(mounted.tree).includes('Post Mess'), true);
  assert.equal(text(mounted.tree).includes('Loading your mess posts'), true);

  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(text(mounted.tree).includes('Network unavailable'), true);

  // Retry succeeds and filters out isOwnedByCurrentUser: false
  const retryBtn = flatten(mounted.tree).find((n) => n.type === 'Pressable' && text(n).trim() === 'Retry');
  retryBtn.props.onPress();
  await new Promise((resolve) => setTimeout(resolve, 0));

  const messTabText = text(mounted.tree);
  assert.equal(messTabText.includes('Annapurna Gharghuti Mess'), true);
  assert.equal(messTabText.includes('Other User Mess'), false);

  const viewBtn = flatten(mounted.tree).find(
    (n) => n.type === 'Pressable' && text(n).includes('View Details')
  );
  const editBtn = flatten(mounted.tree).find(
    (n) => n.type === 'Pressable' && text(n).includes('Edit Mess')
  );
  viewBtn.props.onPress();
  editBtn.props.onPress();
  assert.equal(viewedMess, OWNED_MESS.id);
  assert.equal(editedMess, OWNED_MESS.id);

  const h2 = createHarness();
  const { useAuthStore: useAuthStore2 } = h2.load('src/store/authStore.ts');
  const { MyListingsScreen: MyListingsScreenEmpty } = h2.load('src/features/rooms/MyListingsScreen.tsx');
  useAuthStore2.setState({
    isAuthenticated: true,
    user: { id: 'user-empty', name: 'Tester', email: 'empty@roommitra.example' },
    accessToken: 'token-empty',
  });
  const emptyMounted = h2.renderComponent(MyListingsScreenEmpty, {
    initialTab: 'MESS',
    handlers: {
      onFetchListings: async () => [],
      onFetchMesses: async () => [],
    },
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(text(emptyMounted.tree).includes('No mess posts yet'), true);
});

test('EditMessScreen blocks non-owned listings, validates, preserves edits on failure, and syncs updates on success', async () => {
  const h = createHarness();
  const { useAuthStore } = h.load('src/store/authStore.ts');
  useAuthStore.setState({ isAuthenticated: true, user: { id: 'user-1' } });
  const { EditMessScreen } = h.load('src/features/mess/EditMessScreen.tsx');
  const { useMyMessesStore } = h.load('src/features/mess/myMessesStore.ts');
  const { useFilterStore } = h.load('src/store/filterStore.ts');

  // Non-owned listing guard
  const unownedView = h.renderComponent(EditMessScreen, {
    listing: { ...OWNED_MESS, postedByRole: 'MESS_OWNER', isOwnedByCurrentUser: false },
  });
  assert.equal(text(unownedView.tree).includes('Editing not allowed'), true);
  assert.equal(
    flatten(unownedView.tree).filter((n) => n.type === 'TextInput').length,
    0
  );

  // Owned listing exposes only the 4 editable fields
  useMyMessesStore.getState().setMesses([OWNED_MESS], 'user-1', useAuthStore.getState().user);
  useFilterStore.getState().openMessDetail(OWNED_MESS.id, OWNED_MESS);

  let shouldFail = true;
  let capturedSubmit = null;
  let backCalled = 0;
  let successUpdated = null;

  const view = h.renderComponent(EditMessScreen, {
    listing: OWNED_MESS,
    onSubmitUpdate: async (messId, input) => {
      capturedSubmit = { messId, input };
      if (shouldFail) throw new Error('Server timeout');
      return { ...OWNED_MESS, ...input, isOwnedByCurrentUser: true };
    },
    onSuccess: (updated) => {
      successUpdated = updated;
    },
    onBack: () => {
      backCalled += 1;
    },
  });

  const inputs = flatten(view.tree).filter((n) => n.type === 'TextInput');
  assert.equal(inputs.length, 4);
  assert.deepEqual(
    plain(inputs.map((i) => i.props.accessibilityLabel)),
    ['Meal Timings', 'Daily Meal Rate', 'Monthly Tiffin Rate', 'Menu Highlights']
  );

  // Edit two fields; submit fails -> inline error shown & edits preserved
  inputs[1].props.onChangeText('155');
  inputs[3].props.onChangeText('Revised daily menu with sweet');

  let saveBtn = flatten(view.tree).find(
    (n) => n.type === 'Pressable' && text(n).includes('Save Changes')
  );
  saveBtn.props.onPress();
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.deepEqual(plain(capturedSubmit), {
    messId: OWNED_MESS.id,
    input: {
      dailyRate: 155,
      menuHighlight: 'Revised daily menu with sweet',
    },
  });
  assert.equal(text(view.tree).includes('Server timeout'), true);
  const preservedInputs = flatten(view.tree).filter((n) => n.type === 'TextInput');
  assert.equal(preservedInputs[1].props.value, '155');
  assert.equal(preservedInputs[3].props.value, 'Revised daily menu with sweet');
  assert.equal(backCalled, 0);

  // Retry succeeds -> updates store, filterStore selectedMess + discovery revision, notice, calls onSuccess & navigates back
  shouldFail = false;
  saveBtn = flatten(view.tree).find(
    (n) => n.type === 'Pressable' && text(n).includes('Save Changes')
  );
  saveBtn.props.onPress();
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(successUpdated.dailyRate, 155);
  assert.equal(useMyMessesStore.getState().messes[0].dailyRate, 155);
  assert.equal(useMyMessesStore.getState().notice, 'Mess listing updated.');
  assert.equal(useFilterStore.getState().selectedMess.dailyRate, 155);
  assert.equal(useFilterStore.getState().messDiscoveryRevision > 0, true);
  assert.equal(backCalled, 1);
});
