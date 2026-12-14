// Mocked transport and deterministic React lifecycle tests; no live API/device calls.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, types, plain, deferred, apiHarness, hookRunner } = require('./mess-test-helpers.cjs');
const A = 'c7f2c9d1-4b3e-4e11-9c2a-8b1f4a3c2d10';
const B = 'c7f2c9d1-4b3e-4e11-9c2a-8b1f4a3c2d11';
const KEY = '90000000-0000-4000-8000-000000000001';
const variables = (extra = {}) => ({
  messId: A,
  enquiryType: 'TRIAL_MEAL',
  idempotencyKey: KEY,
  ...extra,
});
const receipt = (input = variables()) => ({
  id: B,
  messId: input.messId,
  enquiryType: input.enquiryType,
  message: input.message ?? null,
  createdAt: '2026-12-14T00:00:00Z',
});
const expectedQuery = `mutation EnquireMess($messId: ID! $enquiryType: MessEnquiryType! $message: String $idempotencyKey: String!) {
 enquireMess(messId: $messId enquiryType: $enquiryType message: $message idempotencyKey: $idempotencyKey) {
 id messId enquiryType message createdAt } }`;
const compact = (s) => s.replace(/\s/g, '');

test('EnquireMess exact scalar contract, bearer authentication, both types and normalized optional message', async () => {
  const h = apiHarness();
  assert.equal(compact(h.ENQUIRE_MESS_MUTATION), compact(expectedQuery));
  for (const enquiryType of ['TRIAL_MEAL', 'MONTHLY_TIFFIN']) {
    for (const message of [undefined, null, '   ', '  Lunch please  ']) {
      const input = variables({ enquiryType, message });
      const normalized = { ...input, ...(message?.trim() ? { message: message.trim() } : {}) };
      if (!message?.trim()) delete normalized.message;
      h.setReply(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ data: { enquireMess: receipt(normalized) } }),
      }));
      assert.deepEqual(plain(await h.messApi.enquire(input)), receipt(normalized));
      const request = h.requests.at(-1);
      assert.equal(request.headers.Authorization, 'Bearer access-token');
      assert.equal(JSON.parse(request.body).query, h.ENQUIRE_MESS_MUTATION);
      assert.deepEqual(JSON.parse(request.body).variables, normalized);
    }
  }
});

test('invalid listing/key UUID, type and message fail before transport; trimmed 1000 chars permitted', async () => {
  const h = apiHarness();
  for (const changes of [
    { messId: '' },
    { messId: 'bad' },
    { idempotencyKey: 'bad' },
    { enquiryType: 'OTHER' },
    { message: 'x'.repeat(1001) },
    { message: 12 },
  ])
    await assert.rejects(
      h.messApi.enquire(variables(changes)),
      (e) => e.errorCode === 'VALIDATION_ERROR'
    );
  assert.equal(h.requests.length, 0);
  const normalizer = load('src/features/mess/messEnquiry.ts', { './types': types });
  assert.equal(
    normalizer.normalizeMessEnquiry(variables({ message: '  ' + 'x'.repeat(1000) + '  ' })).message
      .length,
    1000
  );
});

test('missing, malformed and mismatched responses cannot confirm an enquiry', async () => {
  const h = apiHarness();
  for (const value of [
    null,
    {},
    { ...receipt(), id: 'bad' },
    { ...receipt(), messId: B },
    { ...receipt(), enquiryType: 'OTHER' },
    { ...receipt(), message: undefined },
    { ...receipt(), createdAt: 'bad' },
    { ...receipt(), createdAt: undefined },
  ]) {
    h.setReply(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ data: { enquireMess: value } }),
    }));
    await assert.rejects(h.messApi.enquire(variables()), (e) => e.errorCode === 'INTERNAL_ERROR');
  }
});

test('enquiry UNAUTHORIZED and expiry follow existing session clear/login flow; replacement sessions isolated', async () => {
  for (const errorCode of ['UNAUTHORIZED', 'UNAUTHENTICATED']) {
    const h = apiHarness();
    h.setReply(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ errors: [{ message: 'expired', extensions: { errorCode } }] }),
    }));
    await assert.rejects(h.messApi.enquire(variables()));
    assert.equal(h.cleared, 1);
    assert.deepEqual(h.routes, ['/login']);
  }
  const h = apiHarness(),
    pending = deferred();
  h.setReply(() => pending.promise);
  const result = h.messApi.enquire(variables());
  await new Promise((r) => setTimeout(r, 0));
  h.setUser({ id: 'new-session' });
  pending.resolve({
    ok: true,
    status: 200,
    json: async () => ({
      errors: [{ message: 'expired', extensions: { errorCode: 'UNAUTHORIZED' } }],
    }),
  });
  await assert.rejects(result);
  assert.equal(h.cleared, 0);
});

function submissionHarness(send) {
  const runner = hookRunner(),
    calls = [],
    notices = [];
  let user = { id: 'user-a' },
    id = A,
    visible = true;
  const module = load('src/features/mess/useMessEnquirySubmission.ts', {
    react: runner.react,
    '@/src/store/authStore': {
      useAuthStore: { getState: () => ({ user, isAuthenticated: Boolean(user) }) },
    },
    '@/src/store/filterStore': {
      useFilterStore: {
        getState: () => ({
          selectedMessId: id,
          openMessDetail: (next) => {
            id = next;
          },
          refreshMessDiscovery: (notice) => notices.push(notice),
        }),
      },
    },
    '@/src/lib/graphqlClient': {
      isGraphQLApiError: (e) => Boolean(e?.errorCode || e?.isNetworkError),
    },
    './messApi': {
      messApi: {
        enquire: (input) => {
          calls.push(input);
          return send(input);
        },
      },
    },
  });
  const hook = module.useMessEnquirySubmission;
  const render = () => runner.run(() => hook(id, visible));
  render();
  return {
    runner,
    calls,
    notices,
    submit: (input) => runner.value(input),
    acknowledge: module.acknowledgeMessEnquiry,
    select(next) {
      id = next;
      render();
    },
    visible(next) {
      visible = next;
      render();
    },
    session(next) {
      user = next;
    },
    get id() {
      return id;
    },
  };
}
const payload = { messId: A, enquiryType: 'TRIAL_MEAL', message: 'Lunch please' };

test('uncertain retries retain exact payload/key; concurrent taps reject; edited payload gets different UUID', async () => {
  let fail = true;
  const pending = deferred();
  const h = submissionHarness((input) =>
    fail ? Promise.reject({ isNetworkError: true }) : pending.promise
  );
  await assert.rejects(h.submit(payload), /could not be confirmed/);
  fail = false;
  const retry = h.submit(payload);
  await assert.rejects(h.submit(payload));
  assert.equal(h.calls.length, 2);
  assert.equal(h.calls[0], h.calls[1]);
  assert.match(
    h.calls[0].idempotencyKey,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
  );
  pending.resolve(receipt(h.calls[0]));
  await retry;
  fail = true;
  await assert.rejects(h.submit({ ...payload, message: 'Different' }));
  assert.notEqual(h.calls[0].idempotencyKey, h.calls.at(-1).idempotencyKey);
  h.runner.unmount();
});

test('cancel/reopen uncertain attempt retains key; stale confirmed receipt is reused without duplicate request', async () => {
  const pending = deferred();
  const h = submissionHarness(() => pending.promise);
  const result = h.submit(payload);
  h.visible(false);
  pending.resolve(receipt());
  await assert.rejects(result);
  h.visible(true);
  await h.submit(payload);
  assert.equal(h.calls.length, 1);
  h.runner.unmount();
});

test('NOT_FOUND closes listing, notifies discovery and rejects callback; forbidden/validation preserve error', async () => {
  for (const errorCode of [
    'NOT_FOUND',
    'FORBIDDEN',
    'VALIDATION_ERROR',
    'DUPLICATE_REQUEST',
    'INTERNAL_ERROR',
  ]) {
    const h = submissionHarness(() => Promise.reject({ errorCode, message: 'Relevant error' }));
    await assert.rejects(h.submit(payload));
    if (errorCode === 'NOT_FOUND') {
      assert.equal(h.id, null);
      assert.deepEqual(h.notices, ['Mess listing unavailable']);
    } else {
      assert.equal(h.id, A);
      assert.equal(h.notices.length, 0);
    }
    h.runner.unmount();
  }
});

test('logout, replacement session, listing change, close and unmount reject stale success and stale errors', async () => {
  for (const action of ['logout', 'session', 'listing', 'close', 'unmount'])
    for (const fail of [false, true]) {
      const pending = deferred(),
        h = submissionHarness(() => pending.promise);
      const result = h.submit(payload);
      if (action === 'logout') h.session(null);
      if (action === 'session') h.session({ id: 'user-a' });
      if (action === 'listing') h.select(B);
      if (action === 'close') h.visible(false);
      if (action === 'unmount') h.runner.unmount();
      if (fail) pending.reject({ errorCode: 'NOT_FOUND' });
      else pending.resolve(receipt());
      await assert.rejects(result);
      assert.equal(h.notices.length, 0);
      if (action !== 'unmount') h.runner.unmount();
    }
});

test('invalid or unauthenticated submissions never invoke enquiry transport', async () => {
  const h = submissionHarness(async () => receipt());
  await assert.rejects(h.submit({ ...payload, messId: 'bad' }));
  await assert.rejects(h.submit({ ...payload, enquiryType: 'bad' }));
  h.session(null);
  await assert.rejects(h.submit(payload), /log in/);
  assert.equal(h.calls.length, 0);
  h.runner.unmount();
});

test('confirmed receipt persists until sheet acknowledgement; next completed draft creates a new logical key', async () => {
  const h = submissionHarness(async (input) => receipt(input));
  await h.submit(payload);
  await h.submit(payload);
  assert.equal(h.calls.length, 1, 'success not yet consumed by sheet cannot duplicate');
  h.acknowledge(payload);
  await h.submit(payload);
  assert.equal(h.calls.length, 2);
  assert.notEqual(h.calls[0].idempotencyKey, h.calls[1].idempotencyKey);
  h.runner.unmount();
});
