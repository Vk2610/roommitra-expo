const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, types, plain, deferred, apiHarness, hookRunner } = require('./mess-test-helpers.cjs');
const publication = load('src/features/mess/messPublication.ts', { './types': types });
const validation = load('src/features/mess/postMessValidation.ts', {
  './types': types,
  './messPublication': publication,
  '@/src/mocks/mockConfig': { isMockMode: () => false },
});
const key = '70000000-0000-4000-8000-000000000001';
function payload() {
  const form = {
    ...validation.createInitialPostMessForm(' Satara '),
    name: ' Annapurna Mess ',
    locality: ' Sadar Bazar ',
    timings: ' 12 PM–3 PM ',
    dailyRate: ' 85 ',
    monthlyTiffinRate: '2600',
    menuHighlight: ' Chapati and dal ',
    contactPhone: '+91 98765-43210',
    mealPlans: ' Lunch and dinner ',
    subscriptionDetails: '  ',
  };
  const photos = [
    {
      localId: 'local-1',
      mediaId: 'media-1',
      imageUrl: 'https://cdn.example.invalid/meal.jpg',
      label: ' Thali ',
      isCover: true,
    },
  ];
  return { form, photos, input: validation.validatePostMessForm({ form, photos }).input };
}
function input() {
  return { ...payload().input, idempotencyKey: key };
}
function created(value = input()) {
  return {
    id: 'c0000000-0000-4000-8000-000000000099',
    ...value,
    avgRating: 0,
    reviewCount: 0,
    mealPlans: value.mealPlans ?? null,
    subscriptionDetails: value.subscriptionDetails ?? null,
    contactPhone: value.contactPhone ?? null,
    createdAt: '2026-12-14T09:00:00Z',
    photos: value.photos.map((photo, displayOrder) => ({
      id: `photo-${displayOrder}`,
      imageUrl: photo.imageUrl,
      label: photo.label,
      uploadedBy: value.postedByRole,
      displayOrder,
    })),
  };
}

test('CreateMessListing uses the exact contract mutation, variables, shared client and bearer authentication', async () => {
  const h = apiHarness();
  h.setReply(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ data: { createMessListing: created() } }),
  }));
  const result = await h.messApi.create(input());
  assert.equal(result.id, created().id);
  const request = h.requests[0],
    body = JSON.parse(request.body);
  assert.equal(request.headers.Authorization, 'Bearer access-token');
  assert.equal(
    body.query.replace(/\s+/g, ' ').trim(),
    'mutation CreateMessListing($input: CreateMessInput!) { createMessListing(input: $input) { id name city locality postedByRole dietType timings dailyRate monthlyTiffinRate mealPlans menuHighlight subscriptionDetails contactPhone avgRating reviewCount photos { id imageUrl label uploadedBy displayOrder } createdAt } }'
  );
  assert.deepEqual(body.variables, plain({ input: input() }));
  assert.equal(body.variables.input.contactPhone, '+919876543210');
  assert.deepEqual(Object.keys(body.variables.input.photos[0]), ['imageUrl', 'label', 'isCover']);
});

test('normalization trims, omits blank optional fields and strips client-only metadata', () => {
  const raw = {
    ...input(),
    name: ' Mess ',
    mealPlans: ' ',
    contactPhone: '9876543210',
    photos: [
      { ...input().photos[0], label: ' Thali ', localId: 'client-only', mediaId: 'client-only' },
    ],
    ignored: 'client-only',
  };
  const normalized = publication.normalizeCreateMessInput(raw, false);
  assert.equal(normalized.name, 'Mess');
  assert.equal(normalized.contactPhone, '+919876543210');
  assert.ok(!('mealPlans' in normalized));
  assert.ok(!('subscriptionDetails' in normalized));
  assert.ok(!('ignored' in normalized));
  assert.deepEqual(plain(normalized.photos[0]), {
    imageUrl: raw.photos[0].imageUrl,
    label: 'Thali',
    isCover: true,
  });
});

test('invalid roles/diets/Int bounds/photos/phones/keys are rejected before any real request', async () => {
  const h = apiHarness();
  const invalid = [
    { name: ' ' },
    { city: '' },
    { locality: ' ' },
    { timings: '' },
    { menuHighlight: '' },
    { postedByRole: 'OWNER' },
    { dietType: 'ALL' },
    { dailyRate: 0 },
    { monthlyTiffinRate: 0 },
    { dailyRate: 2147483648 },
    { monthlyTiffinRate: 2.5 },
    { contactPhone: '+915123456789' },
    { idempotencyKey: 'bad' },
    { photos: [] },
    { photos: Array(5).fill(input().photos[0]) },
    { photos: [{ ...input().photos[0], label: '' }] },
    { photos: [{ ...input().photos[0], isCover: false }] },
    { photos: [input().photos[0], input().photos[0]] },
    ...[
      'file:///meal.jpg',
      'content://meal',
      'blob:meal',
      'data:image/png;base64,AA',
      'https://roommitra.mock.invalid/uploads/fake.png',
    ].map((imageUrl) => ({ photos: [{ ...input().photos[0], imageUrl }] })),
  ];
  for (const change of invalid)
    await assert.rejects(
      h.messApi.create({ ...input(), ...change }),
      (error) => error.errorCode === 'VALIDATION_ERROR'
    );
  assert.equal(h.requests.length, 0);
  assert.equal(validation.parsePositiveInteger('2147483647'), 2147483647);
  assert.equal(validation.parsePositiveInteger('2147483648'), null);
  assert.ok(
    publication.isHostedMessPhoto('https://roommitra.mock.invalid/uploads/valid.png', true)
  );
});

function submissionHarness(create) {
  const runner = hookRunner(),
    notices = [],
    calls = [];
  let user = { id: 'owner-a' };
  const { usePostMessSubmission } = load('src/features/mess/usePostMessSubmission.ts', {
    react: runner.react,
    '@/src/store/authStore': {
      useAuthStore: { getState: () => ({ user, isAuthenticated: Boolean(user) }) },
    },
    '@/src/store/filterStore': {
      useFilterStore: {
        getState: () => ({ refreshMessDiscovery: (message) => notices.push(message) }),
      },
    },
    '@/src/lib/graphqlClient': {
      isGraphQLApiError: (error) => Boolean(error?.errorCode || error?.isNetworkError),
    },
    './messApi': {
      messApi: {
        create(value) {
          calls.push(value);
          return create(value);
        },
      },
    },
    './postMessValidation': validation,
    './messPublication': publication,
  });
  const submit = runner.run(() => usePostMessSubmission());
  return {
    runner,
    submit,
    calls,
    notices,
    session(next) {
      user = next;
    },
  };
}

test('uncertain retry reuses identical input/key, blocks concurrent taps and refreshes only on confirmed success', async () => {
  const pending = deferred();
  let first = true;
  const h = submissionHarness(async (value) => {
    if (first) {
      first = false;
      throw { isNetworkError: true };
    }
    return pending.promise;
  });
  const data = payload();
  await assert.rejects(h.submit(data), /could not be confirmed/);
  assert.equal(h.notices.length, 0);
  const retry = h.submit(data);
  assert.equal(await h.submit(data), undefined);
  assert.equal(h.calls.length, 2);
  assert.equal(h.calls[0], h.calls[1]);
  assert.match(
    h.calls[0].idempotencyKey,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
  );
  pending.resolve({ ...created(), name: 'Returned API name' });
  const summary = await retry;
  assert.equal(summary.name, 'Returned API name');
  assert.deepEqual(h.notices, ['Mess listing published']);
  assert.equal(await h.submit(data), undefined);
  assert.equal(h.calls.length, 2, 'confirmed publication cannot publish again');
  assert.equal(data.form.name, ' Annapurna Mess ');
  h.runner.unmount();
});

test('edited payload uses a new UUID; duplicate errors preserve the original key and draft', async () => {
  const h = submissionHarness(async () => {
    throw { errorCode: 'DUPLICATE_REQUEST' };
  });
  const data = payload();
  await assert.rejects(h.submit(data), /may already exist/);
  await assert.rejects(h.submit(data), /may already exist/);
  assert.equal(h.calls[0].idempotencyKey, h.calls[1].idempotencyKey);
  await assert.rejects(
    h.submit({ ...data, form: { ...data.form, name: 'New logical post' } }),
    /may already exist/
  );
  assert.notEqual(h.calls[1].idempotencyKey, h.calls[2].idempotencyKey);
  assert.equal(data.photos[0].mediaId, 'media-1');
  assert.equal(h.notices.length, 0);
  h.runner.unmount();
});

test('stale success and error after session change or unmount do not confirm or refresh', async () => {
  for (const unmount of [false, true])
    for (const reject of [false, true]) {
      const pending = deferred();
      const h = submissionHarness(() => pending.promise);
      const result = h.submit(payload());
      if (unmount) h.runner.unmount();
      else h.session({ id: 'owner-b' });
      if (reject) pending.reject(new Error('Late failure'));
      else pending.resolve(created());
      assert.equal(await result, undefined);
      assert.equal(h.notices.length, 0);
      if (!unmount) h.runner.unmount();
    }
});

test('invalid form and unauthenticated publication never invoke mutation', async () => {
  const h = submissionHarness(async (value) => created(value));
  await assert.rejects(h.submit({ ...payload(), form: validation.createInitialPostMessForm() }));
  h.session(null);
  await assert.rejects(h.submit(payload()), /log in/);
  assert.equal(h.calls.length, 0);
  h.runner.unmount();
});
