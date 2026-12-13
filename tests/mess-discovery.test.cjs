const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, types, plain, deferred, apiHarness } = require('./mess-test-helpers.cjs');

// Minimal deterministic hook runner: state/effect lifecycle plus virtual timers.
function hookHarness() {
  const slots = [],
    timers = new Map(),
    requests = [];
  let cursor = 0,
    dirty = true,
    pendingEffects = [],
    timerId = 0,
    now = 0;
  let args = ['Satara', '', 'All'],
    userId = 'user-a',
    result;
  let discoveryRevision = 0;
  const filterStore = (select) => select({ messDiscoveryRevision: discoveryRevision });
  filterStore.getState = () => ({
    setMessDietFilter(value) {
      args[2] = value;
      dirty = true;
    },
  });
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!slots[index])
        slots[index] = { value: typeof initial === 'function' ? initial() : initial };
      return [
        slots[index].value,
        (value) => {
          const next = typeof value === 'function' ? value(slots[index].value) : value;
          if (!Object.is(next, slots[index].value)) {
            slots[index].value = next;
            dirty = true;
          }
        },
      ];
    },
    useRef(value) {
      const index = cursor++;
      return (slots[index] ??= { current: value });
    },
    useEffect(effect, deps) {
      const index = cursor++;
      const previous = slots[index];
      if (!previous || deps.some((dep, i) => !Object.is(dep, previous.deps[i]))) {
        pendingEffects.push(() => {
          previous?.cleanup?.();
          slots[index] = { deps, cleanup: effect() };
        });
      }
    },
  };
  const { useMessDiscovery } = load(
    'src/features/mess/useMessDiscovery.ts',
    {
      react,
      './types': types,
      '@/src/lib/graphqlClient': { isGraphQLApiError: (error) => Boolean(error?.apiError) },
      '@/src/store/authStore': {
        useAuthStore: (select) => select({ user: userId ? { id: userId } : null }),
      },
      '@/src/store/filterStore': { useFilterStore: filterStore },
      './messApi': {
        messApi: {
          search(variables) {
            const request = { variables: plain(variables), ...deferred() };
            requests.push(request);
            return request.promise;
          },
        },
      },
    },
    {
      setTimeout(fn, delay) {
        const id = ++timerId;
        timers.set(id, { at: now + delay, fn });
        return id;
      },
      clearTimeout(id) {
        timers.delete(id);
      },
    }
  );
  function render() {
    for (let count = 0; dirty; count++) {
      if (count > 20) throw new Error('Render loop');
      dirty = false;
      cursor = 0;
      pendingEffects = [];
      result = useMessDiscovery(...args);
      pendingEffects.forEach((effect) => effect());
    }
  }
  render();
  return {
    requests,
    get result() {
      return result;
    },
    update(...next) {
      args = next;
      dirty = true;
      render();
    },
    session(next) {
      userId = next;
      dirty = true;
      render();
    },
    refresh() {
      result.refresh();
      render();
    },
    invalidateDiscovery() {
      discoveryRevision++;
      dirty = true;
      render();
    },
    get selectedDiet() {
      return args[2];
    },
    advance(ms) {
      now += ms;
      for (const [id, timer] of timers)
        if (timer.at <= now) {
          timers.delete(id);
          timer.fn();
        }
      render();
    },
    async settle() {
      for (let i = 0; i < 4; i++) {
        await Promise.resolve();
        render();
      }
    },
    unmount() {
      slots.forEach((slot) => slot?.cleanup?.());
    },
  };
}

test('all four diet chips map to exact contracted enums', () => {
  assert.deepEqual(plain(types.DIET_FILTER_VALUES), {
    All: 'ALL',
    Veg: 'VEG',
    'Non-Veg': 'NON_VEG',
    'Veg & Non-Veg': 'VEG_AND_NON_VEG',
  });
});

test('shared transport sends exact query/variables, bearer token and JSON headers; consumes records', async () => {
  const h = apiHarness();
  const rows = [{ id: 'mess-1' }];
  h.setReply(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ data: { searchMesses: rows } }),
  }));
  const variables = { city: 'Satara', query: 'thali', dietType: 'VEG' };
  assert.deepEqual(await h.messApi.search(variables), rows);
  const request = h.requests[0];
  assert.equal(request.headers.Authorization, 'Bearer access-token');
  assert.equal(request.headers.Accept, 'application/json');
  assert.equal(request.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(request.body).variables, variables);
  assert.equal(
    JSON.parse(request.body).query.replace(/\s+/g, ' ').trim(),
    'query SearchMesses($city: String, $query: String, $dietType: DietType) { searchMesses(city: $city, query: $query, dietType: $dietType) { id name city locality postedByRole dietType timings dailyRate monthlyTiffinRate menuHighlight avgRating reviewCount photos { id imageUrl label uploadedBy displayOrder } createdAt } }'
  );
});

test('both GraphQL authentication errors and non-JSON HTTP 401 clear session and route to login', async () => {
  for (const transport401 of [false, true]) {
    const h = apiHarness();
    h.setReply(async () =>
      transport401
        ? {
            ok: false,
            status: 401,
            json: async () => {
              throw new Error('not JSON');
            },
          }
        : {
            ok: true,
            status: 200,
            json: async () => ({ errors: [{ extensions: { errorCode: 'UNAUTHENTICATED' } }] }),
          }
    );
    await assert.rejects(h.messApi.search({}));
    assert.equal(h.cleared, 1);
    assert.deepEqual(h.routes, ['/login']);
  }
});

test('late authentication rejection cannot clear a replacement user session', async () => {
  const h = apiHarness(),
    response = deferred();
  h.setReply(() => response.promise);
  const pending = h.messApi.search({});
  await Promise.resolve();
  await Promise.resolve();
  h.setUser({ id: 'user-b' });
  response.resolve({ ok: false, status: 401, json: async () => ({}) });
  await assert.rejects(pending);
  assert.equal(h.cleared, 0);
  assert.deepEqual(h.routes, []);
});

test('mount, city, each diet and pull-to-refresh fetch; empty search becomes null', () => {
  const h = hookHarness();
  assert.deepEqual(h.requests[0].variables, { city: 'Satara', query: null, dietType: 'ALL' });
  h.update(' Pune ', '', 'All');
  assert.equal(h.requests.at(-1).variables.city, 'Pune');
  for (const [label, value] of Object.entries(types.DIET_FILTER_VALUES)) {
    h.update('Pune', '', label);
    assert.equal(h.requests.at(-1).variables.dietType, value);
  }
  const before = h.requests.length;
  h.refresh();
  assert.equal(h.requests.length, before + 1);
  h.invalidateDiscovery();
  assert.equal(h.requests.length, before + 2, 'unavailable details must refetch discovery');
  h.unmount();
});

test('search waits 300ms, cancels earlier timers and preserves trimmed letter case', () => {
  const h = hookHarness();
  h.update('Satara', 'Sa', 'All');
  h.advance(200);
  h.update('Satara', ' Sadar Bazar ', 'All');
  h.advance(299);
  assert.equal(h.requests.length, 1);
  h.advance(1);
  assert.equal(h.requests.length, 2);
  assert.equal(h.requests[1].variables.query, 'Sadar Bazar');
  h.unmount();
});

test('stale responses and failures cannot replace current results, including during debounce', async () => {
  const h = hookHarness();
  h.update('Pune', '', 'Veg');
  h.requests[1].resolve([{ id: 'current' }]);
  await h.settle();
  h.requests[0].resolve([{ id: 'old-city' }]);
  await h.settle();
  assert.equal(h.result.items[0].id, 'current');
  h.refresh();
  h.update('Pune', 'new search', 'Veg');
  h.requests[2].reject(new Error('stale'));
  await h.settle();
  assert.equal(h.result.error, null);
  assert.equal(h.result.loading, true);
  h.advance(300);
  h.requests.at(-1).resolve([]);
  await h.settle();
  assert.equal(h.result.loading, false);
  assert.equal(h.result.items.length, 0);
  h.unmount();
});

test('session changes discard results and unmount ignores pending results', async () => {
  const h = hookHarness();
  h.session('user-b');
  h.requests[0].resolve([{ id: 'private-old' }]);
  await h.settle();
  assert.equal(h.result.items.length, 0);
  h.unmount();
  h.requests[1].resolve([{ id: 'after-unmount' }]);
  await h.settle();
  assert.equal(h.result.items.length, 0);
});

test('network/internal failures have retry states without mock fallback or changed filters', async () => {
  for (const failure of [
    { isNetworkError: true },
    { errorCode: 'INTERNAL_ERROR', errorId: 'abc' },
  ]) {
    const h = hookHarness();
    h.update('Pune', 'thali', 'Non-Veg');
    h.advance(300);
    h.requests.at(-1).reject({ apiError: true, ...failure });
    await h.settle();
    assert.match(h.result.error, /Unable to load mess listings/);
    assert.equal(h.result.items.length, 0);
    assert.equal(h.result.loading, false);
    h.refresh();
    assert.deepEqual(h.requests.at(-1).variables, {
      city: 'Pune',
      query: 'thali',
      dietType: 'NON_VEG',
    });
    h.requests.at(-1).resolve([]);
    await h.settle();
    assert.equal(h.result.error, null);
    h.unmount();
  }
});

test('validation Retry selects All visibly and preserves search text; next filter uses its own enum', async () => {
  const h = hookHarness();
  h.update('Satara', 'thali', 'Veg');
  h.advance(300);
  h.requests.at(-1).reject({ apiError: true, errorCode: 'VALIDATION_ERROR' });
  await h.settle();
  assert.match(h.result.error, /adjust your search text/);
  h.refresh();
  assert.deepEqual(h.requests.at(-1).variables, {
    city: 'Satara',
    query: 'thali',
    dietType: 'ALL',
  });
  h.requests.at(-1).resolve([]);
  await h.settle();
  assert.equal(h.selectedDiet, 'All');
  h.update('Satara', 'thali', 'Non-Veg');
  assert.equal(h.requests.at(-1).variables.dietType, 'NON_VEG');
  assert.equal(h.selectedDiet, 'Non-Veg');
  h.unmount();
});

const jsx = (type, props) => ({ type, props });
const native = {
  View: 'View',
  Text: 'Text',
  TextInput: 'TextInput',
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  RefreshControl: 'RefreshControl',
  StyleSheet: { create: (value) => value },
};
const colors = { gray: new Proxy({}, { get: (_, key) => String(key) }) };
function nodes(tree) {
  if (!tree || typeof tree !== 'object') return [];
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (typeof tree.type === 'function') return nodes(tree.type(tree.props));
  return [tree, ...nodes(tree.props?.children)];
}
function words(tree) {
  if (tree == null || typeof tree === 'boolean') return '';
  if (typeof tree !== 'object') return String(tree);
  if (Array.isArray(tree)) return tree.map(words).join('');
  if (typeof tree.type === 'function') return words(tree.type(tree.props));
  return words(tree.props?.children);
}
function screenHarness(state) {
  const actions = [];
  const store = {
    messDietFilter: 'Veg',
    messSearchQuery: 'thali',
    setMessDietFilter: (value) => actions.push(['diet', value]),
    setMessSearchQuery: (value) => actions.push(['search', value]),
    openMessDetail: (...args) => actions.push(['detail', ...args]),
  };
  const { MessScreen } = load('src/features/mess/MessScreen.tsx', {
    react: {},
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
    'react-native': native,
    'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
    'expo-router': { router: { push: (value) => actions.push(['route', value]), replace() {} } },
    '../../theme/colors': colors,
    '../../theme/brandVariables': { brand: {} },
    './useMessDiscovery': { useMessDiscovery: () => ({ usingAllDiets: false, ...state }) },
    '../../store/cityStore': { useCityStore: (select) => select({ city: 'Satara' }) },
    '../../store/filterStore': { useFilterStore: () => store },
    '../../components/common/LocationHeader': { LocationHeader: 'LocationHeader' },
    '../../components/common/RoomMessSwitcher': { RoomsMessSwitcher: 'RoomsMessSwitcher' },
    '../../components/common/Icons': {
      CloseIcon: 'CloseIcon',
      PlusIcon: 'PlusIcon',
      SearchIcon: 'SearchIcon',
    },
    './MessCard': { MessCard: 'MessCard' },
  });
  const tree = MessScreen();
  return { tree, actions, all: nodes(tree) };
}

test('empty UI offers Show All and Post Mess; filter reset preserves the selected city', () => {
  const h = screenHarness({ items: [], loading: false, error: null, refresh() {} });
  assert.match(words(h.tree), /No mess found/);
  h.all
    .find((node) => node.type === 'Pressable' && words(node) === 'Show All Mess')
    .props.onPress();
  assert.deepEqual(h.actions, [
    ['diet', 'All'],
    ['search', ''],
  ]);
  h.all.find((node) => node.type === 'Pressable' && words(node) === '+ Post Mess').props.onPress();
  assert.deepEqual(h.actions.at(-1), ['route', '/post-mess']);
});

test('loading shows three skeletons with interactive filters; errors expose Retry and refresh', () => {
  let refreshed = 0;
  const state = { items: [], loading: true, error: null, refresh: () => refreshed++ };
  const loading = screenHarness(state);
  assert.equal(
    loading.all.filter((node) => node.props?.accessibilityLabel === 'Loading mess listing').length,
    3
  );
  assert.doesNotMatch(words(loading.tree), /No mess found/);
  assert.equal(loading.all.find((node) => node.type === 'TextInput').props.value, 'thali');
  loading.all
    .find((node) => node.type === 'Pressable' && words(node) === 'Non-Veg')
    .props.onPress();
  assert.deepEqual(loading.actions, [['diet', 'Non-Veg']]);
  const error = screenHarness({ ...state, loading: false, error: 'Check connection' });
  assert.match(words(error.tree), /Check connection/);
  assert.doesNotMatch(words(error.tree), /No mess found/);
  error.all.find((node) => node.type === 'Pressable' && words(node) === 'Retry').props.onPress();
  nodes(
    error.all.find((node) => node.type === 'ScrollView' && node.props.refreshControl).props
      .refreshControl
  )[0].props.onRefresh();
  assert.equal(refreshed, 2);
});

test('API record and exact selected ID reach the modal handoff', () => {
  const listing = { id: 'api-mess-id', name: 'API mess' };
  const h = screenHarness({ items: [listing], loading: false, error: null, refresh() {} });
  const card = h.all.find((node) => node.type === 'MessCard');
  assert.equal(card.props.mess, listing);
  card.props.onPress();
  assert.deepEqual(h.actions, [['detail', listing.id, listing]]);
});

test('card renders API fields, first image URL and photo count without city relabeling', () => {
  const { MessCard } = load('src/features/mess/MessCard.tsx', {
    react: {},
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': native,
    '../../theme/colors': colors,
    './types': types,
    '../../lib/currency': { formatINR: (value) => `INR ${value}` },
    '../../components/common/Icons': {
      CameraIcon: 'CameraIcon',
      ClockIcon: 'ClockIcon',
      PinIcon: 'PinIcon',
      StarIcon: 'StarIcon',
    },
    '../../components/media/PublicImage': { PublicImage: 'PublicImage' },
  });
  const tree = MessCard({
    mess: {
      name: 'API Kitchen',
      locality: 'Camp',
      city: 'Pune',
      dietType: 'VEG_AND_NON_VEG',
      postedByRole: 'CUSTOMER',
      timings: '12–3',
      dailyRate: 100,
      monthlyTiffinRate: 2500,
      menuHighlight: 'API menu',
      avgRating: 4.5,
      reviewCount: 8,
      photos: [
        { imageUrl: 'https://example.invalid/cover.jpg', label: 'Thali' },
        { imageUrl: 'second' },
      ],
    },
    onPress() {},
  });
  assert.equal(
    nodes(tree).find((node) => node.type === 'PublicImage').props.uri,
    'https://example.invalid/cover.jpg'
  );
  for (const label of [
    'API Kitchen',
    'Camp, Pune',
    'Veg & Non-Veg',
    'Posted by Customer',
    '12–3',
    'INR 100',
    'INR 2500',
    'API menu',
    '4.5 (8)',
    '2 Meal Photos',
  ]) {
    assert.ok(words(tree).includes(label), `Missing ${label}`);
  }
});
