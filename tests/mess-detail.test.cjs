const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, types, plain, deferred, apiHarness, hookRunner } = require('./mess-test-helpers.cjs');

const A = 'a7f2c9d1-4b3e-4e11-9c2a-8b1f4a3c2d10';
const B = 'b7f2c9d1-4b3e-4e11-9c2a-8b1f4a3c2d10';
function listing(id = A) {
  return {
    id,
    name: 'Complete API Mess',
    city: 'Pune',
    locality: 'Camp',
    postedByRole: 'MESS_OWNER',
    dietType: 'VEG',
    timings: '12–3 and 7–10',
    dailyRate: 90,
    monthlyTiffinRate: 2700,
    mealPlans: 'Lunch and dinner',
    menuHighlight: 'Chapati, rice, dal',
    subscriptionDetails: 'Advance monthly payment',
    contactPhone: '+919822014567',
    avgRating: 4.8,
    reviewCount: 64,
    createdAt: '2026-12-10T09:15:00Z',
    photos: [
      {
        id: 'first',
        imageUrl: 'https://example.invalid/first.jpg',
        label: 'Thali',
        uploadedBy: 'CUSTOMER',
        displayOrder: 0,
      },
      {
        id: 'second',
        imageUrl: 'https://example.invalid/second.jpg',
        label: 'Dining',
        uploadedBy: 'MESS_OWNER',
        displayOrder: 1,
      },
    ],
  };
}

test('exact contracted detail query, UUID variables and authenticated shared transport', async () => {
  const h = apiHarness();
  const data = listing();
  data.photos.reverse();
  h.setReply(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ data: { messDetail: data } }),
  }));
  const result = await h.messApi.detail(A);
  const request = h.requests[0],
    body = JSON.parse(request.body);
  assert.deepEqual(body.variables, { id: A });
  assert.equal(
    body.query.replace(/\s+/g, ' ').trim(),
    'query MessDetail($id: ID!) { messDetail(id: $id) { id name city locality postedByRole dietType timings dailyRate monthlyTiffinRate mealPlans menuHighlight subscriptionDetails contactPhone avgRating reviewCount photos { id imageUrl label uploadedBy displayOrder } createdAt } }'
  );
  assert.equal(request.headers.Authorization, 'Bearer access-token');
  assert.equal(request.headers.Accept, 'application/json');
  assert.deepEqual(plain(result.photos.map((photo) => photo.id)), ['first', 'second']);
  assert.equal(data.photos[0].id, 'second', 'response array must not be mutated');
});

test('invalid listing IDs are rejected before transport', async () => {
  const h = apiHarness();
  for (const id of ['', 'ms-1', 'not-a-uuid', A + 'x', ` ${A}`, null, undefined]) {
    await assert.rejects(h.messApi.detail(id), (error) => error.errorCode === 'VALIDATION_ERROR');
  }
  assert.equal(h.requests.length, 0);
  assert.equal(types.isMessListingId(A.toUpperCase()), true);
});

test('detail authentication failures clear session for GraphQL errors and HTTP 401', async () => {
  for (const graphQL of [true, false]) {
    const h = apiHarness();
    h.setReply(async () => ({
      ok: graphQL,
      status: graphQL ? 200 : 401,
      json: async () =>
        graphQL ? { errors: [{ extensions: { errorCode: 'UNAUTHENTICATED' } }] } : {},
    }));
    await assert.rejects(h.messApi.detail(A));
    assert.equal(h.cleared, 1);
    assert.deepEqual(h.routes, ['/login']);
  }
});

test('late detail authentication rejection cannot clear a new session', async () => {
  const h = apiHarness(),
    response = deferred();
  h.setReply(() => response.promise);
  const pending = h.messApi.detail(A);
  await Promise.resolve();
  await Promise.resolve();
  h.setUser({ id: 'user-b' });
  response.resolve({ ok: false, status: 401, json: async () => ({}) });
  await assert.rejects(pending);
  assert.equal(h.cleared, 0);
  assert.equal(h.routes.length, 0);
});

function detailHarness(initialId = A) {
  const runner = hookRunner(),
    requests = [],
    notices = [];
  let id = initialId,
    selectedId = initialId,
    user = { id: 'user-a' };
  const auth = (select) => select({ user });
  auth.getState = () => ({ user });
  const store = (select) => select(store.getState());
  store.getState = () => ({
      messDiscoveryRevision: 0,
      selectedMessId: selectedId,
      openMessDetail(next) {
        selectedId = next;
        id = next;
      },
      refreshMessDiscovery(notice) {
        notices.push(notice);
      },
    });
  const { useMessDetail } = load('src/features/mess/useMessDetail.ts', {
    react: runner.react,
    './types': types,
    '@/src/store/authStore': { useAuthStore: auth },
    '@/src/store/filterStore': { useFilterStore: store },
    '@/src/lib/graphqlClient': { isGraphQLApiError: (error) => Boolean(error?.apiError) },
    './messApi': {
      messApi: {
        detail(target) {
          const request = { id: target, ...deferred() };
          requests.push(request);
          return request.promise;
        },
      },
    },
  });
  const render = () => runner.run(() => useMessDetail(id));
  render();
  return {
    requests,
    notices,
    get result() {
      return runner.value;
    },
    get selectedId() {
      return selectedId;
    },
    select(next) {
      selectedId = next;
      id = next;
      render();
    },
    closeBeforeRender() {
      selectedId = null;
    },
    session(next) {
      user = next;
      render();
    },
    retry() {
      runner.value.retry();
      render();
    },
    async settle() {
      await runner.settle();
      render();
    },
    unmount() {
      runner.unmount();
    },
  };
}

test('detail loads only for valid open IDs, closes without fetching and refetches on reopen', async () => {
  const h = detailHarness(null);
  assert.equal(h.requests.length, 0);
  h.select('ms-1');
  assert.equal(h.requests.length, 0);
  assert.equal(h.result.invalid, true);
  h.select(A);
  assert.equal(h.result.loading, true);
  assert.equal(h.requests[0].id, A);
  h.requests[0].resolve(listing());
  await h.settle();
  assert.equal(h.result.data.mealPlans, 'Lunch and dinner');
  h.select(null);
  assert.equal(h.result.data, undefined);
  h.select(A);
  assert.equal(h.requests.length, 2);
  h.unmount();
});

test('detail network, internal and validation failures expose retry without search-result fallback', async () => {
  for (const failure of [
    { isNetworkError: true },
    { errorCode: 'INTERNAL_ERROR', errorId: 'error-1' },
    { errorCode: 'VALIDATION_ERROR' },
  ]) {
    const h = detailHarness();
    h.requests[0].reject({ apiError: true, ...failure });
    await h.settle();
    assert.equal(h.result.loading, false);
    assert.ok(h.result.error);
    assert.equal(h.result.data, undefined);
    h.retry();
    assert.equal(h.result.loading, true);
    h.requests[1].resolve(listing());
    await h.settle();
    assert.equal(h.result.error, undefined);
    assert.equal(h.result.data.id, A);
    h.unmount();
  }
});

test('NOT_FOUND closes the current listing and invalidates discovery with an unavailable notice', async () => {
  const h = detailHarness();
  h.requests[0].reject({ apiError: true, errorCode: 'NOT_FOUND' });
  await h.settle();
  assert.equal(h.selectedId, null);
  assert.deepEqual(h.notices, ['Mess listing unavailable']);
  assert.equal(h.result.data, undefined);
  h.unmount();
});

test('stale listing success and NOT_FOUND cannot replace or close a newly selected listing', async () => {
  const h = detailHarness();
  h.select(B);
  h.requests[1].resolve(listing(B));
  await h.settle();
  h.requests[0].reject({ apiError: true, errorCode: 'NOT_FOUND' });
  await h.settle();
  assert.equal(h.result.data.id, B);
  assert.equal(h.selectedId, B);
  assert.equal(h.notices.length, 0);
  h.select(A);
  h.select(B);
  h.requests[2].resolve(listing(A));
  await h.settle();
  assert.equal(h.result.data, undefined);
  h.unmount();
});

test('close, unmount and replacement sessions (including the same user ID) isolate pending responses', async () => {
  const h = detailHarness();
  h.session({ id: 'user-a' });
  assert.equal(h.result.data, undefined);
  assert.equal(h.requests.length, 2);
  h.requests[0].resolve(listing());
  await h.settle();
  assert.equal(h.result.data, undefined);
  h.closeBeforeRender();
  h.requests[1].reject({ apiError: true, errorCode: 'NOT_FOUND' });
  await h.settle();
  assert.equal(h.notices.length, 0);
  h.select(B);
  h.unmount();
  h.requests[2].resolve(listing(B));
  await h.settle();
  assert.equal(h.result.data, undefined);
});

const jsx = (type, props, key) => ({ type, props, key });
function flatten(tree) {
  if (!tree || typeof tree !== 'object') return [];
  if (Array.isArray(tree)) return tree.flatMap(flatten);
  return [tree, ...flatten(tree.props?.children)];
}
function text(tree) {
  if (tree == null || typeof tree === 'boolean') return '';
  if (typeof tree !== 'object') return String(tree);
  if (Array.isArray(tree)) return tree.map(text).join('');
  return text(tree.props?.children);
}
function modalHarness(detailState) {
  const runner = hookRunner(),
    calls = [],
    closed = [];
  let state = detailState,
    selectedId = state.data?.id ?? A,
    content;
  const { MessDetailModal } = load('src/components/modals/MessDetailModal.tsx', {
    react: runner.react,
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
    'react-native': {
      Modal: 'Modal',
      View: 'View',
      Text: 'Text',
      Pressable: 'Pressable',
      ScrollView: 'ScrollView',
      Linking: {
        openURL: async (uri) => {
          calls.push(uri);
        },
      },
      StyleSheet: { create: (value) => value },
    },
    '../../theme/colors': { gray: {} },
    '../../theme/brandVariables': { brand: {} },
    '../../store/filterStore': {
      useFilterStore: () => ({
        selectedMessId: selectedId,
        openMessDetail: (value) => closed.push(value),
      }),
    },
    '../../lib/currency': { formatINR: (value) => `INR ${value}` },
    '../common/Icons': {
      ChevronLeftIcon: 'Left',
      ChevronRightIcon: 'Right',
      ClockIcon: 'Clock',
      CloseIcon: 'Close',
    },
    '../media/PublicImage': { PublicImage: 'PublicImage' },
    '../../features/mess/types': types,
    '../../features/mess/MessEnquirySheet': { MessEnquirySheet: 'MessEnquirySheet' },
    '../../features/mess/useMessDetail': { useMessDetail: () => state },
    '../../features/mess/useMessEnquirySubmission': { useMessEnquirySubmission: () => async () => {}, acknowledgeMessEnquiry() {} },
  });
  function render() {
    const outer = MessDetailModal();
    const element = flatten(outer).find((node) => typeof node.type === 'function');
    content = element ? runner.run(() => element.type(element.props)) : null;
    return { outer, content, element };
  }
  let rendered = render();
  return {
    calls,
    closed,
    get view() {
      return rendered;
    },
    rerender() {
      rendered = render();
    },
    state(next) {
      state = next;
      selectedId = next.data?.id ?? A;
      rendered = render();
    },
  };
}

test('complete detail rendering includes plans, terms, ratings, timing, prices, phone and real gallery', async () => {
  const h = modalHarness({ loading: false, data: listing() });
  for (const value of [
    'Complete API Mess',
    'Camp, Pune',
    'Lunch and dinner',
    'Advance monthly payment',
    'Chapati, rice, dal',
    '12–3 and 7–10',
    'INR 90',
    'INR 2700',
    '4.8 (64)',
    '+919822014567',
    'Uploaded by Customer',
  ]) {
    assert.ok(text(h.view.content).includes(value), `Missing ${value}`);
  }
  assert.ok(flatten(h.view.outer).some((node) => node.type === 'ScrollView'));
  const image = flatten(h.view.content).find((node) => node.type === 'PublicImage');
  assert.equal(image.props.uri, listing().photos[0].imageUrl);
  const call = flatten(h.view.content).find(
    (node) => node.props?.accessibilityLabel === 'Call mess'
  );
  await call.props.onPress();
  assert.deepEqual(h.calls, ['tel:+919822014567']);
  const enquiry = flatten(h.view.content).find(
    (node) => node.type === 'Pressable' && text(node).includes('Enquire')
  );
  assert.equal(text(enquiry).trim(), 'Enquire Now');
  assert.equal(Boolean(enquiry.props.disabled), false);
  assert.equal(typeof enquiry.props.onPress, 'function');
});

test('nullable/blank fields and invalid contact numbers are omitted', () => {
  for (const value of [null, '', ' ', 'javascript:alert(1)', '+911234567890']) {
    const h = modalHarness({
      loading: false,
      data: { ...listing(), mealPlans: value, subscriptionDetails: value, contactPhone: value },
    });
    // Nonempty non-phone strings remain valid text for the two optional prose fields.
    if (!value?.trim()) {
      assert.ok(!text(h.view.content).includes('Meal Plans:'));
      assert.ok(!text(h.view.content).includes('Subscription Details:'));
    }
    assert.ok(
      !flatten(h.view.content).some((node) => node.props?.accessibilityLabel === 'Call mess')
    );
  }
});

test('gallery controls move photos and a different listing gets a new component key and initial position', () => {
  const h = modalHarness({ loading: false, data: listing() });
  flatten(h.view.content)
    .find((node) => node.props?.accessibilityLabel === 'Next meal photo')
    .props.onPress();
  h.rerender();
  assert.equal(
    flatten(h.view.content).find((node) => node.type === 'PublicImage').props.uri,
    listing().photos[1].imageUrl
  );
  assert.ok(text(h.view.content).includes('Uploaded by Mess Owner'));
  flatten(h.view.content)
    .find((node) => node.props?.accessibilityLabel === 'Previous meal photo')
    .props.onPress();
  h.rerender();
  assert.ok(text(h.view.content).includes('1/2'));
  const next = modalHarness({ loading: false, data: listing(B) });
  assert.notEqual(h.view.element.key, next.view.element.key);
  assert.ok(text(next.view.content).includes('1/2'));
});

test('modal displays loading, inline failure, Retry and invalid-ID back action', () => {
  const h = modalHarness({ loading: true });
  assert.ok(
    flatten(h.view.outer).some((node) => node.props?.accessibilityLabel === 'Loading mess details')
  );
  let retries = 0;
  h.state({ loading: false, error: 'Network failed', retry: () => retries++ });
  assert.ok(text(h.view.outer).includes('Network failed'));
  flatten(h.view.outer)
    .find((node) => node.type === 'Pressable' && text(node) === 'Retry')
    .props.onPress();
  assert.equal(retries, 1);
  h.state({ loading: false, invalid: true, error: 'Invalid ID' });
  assert.ok(
    !flatten(h.view.outer).some((node) => node.type === 'Pressable' && text(node) === 'Retry')
  );
  flatten(h.view.outer)
    .find((node) => node.type === 'Pressable' && text(node) === 'Back to Mess List')
    .props.onPress();
  assert.deepEqual(h.closed, [null]);
});
