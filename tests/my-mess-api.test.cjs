// Authored for later authorized execution. No tests/checks were run for this task.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { apiHarness, plain } = require('./mess-test-helpers.cjs');

const ID = 'b8c3d4e5-1122-4334-8990-abcdef123456';
const OTHER = 'b8c3d4e5-1122-4334-8990-abcdef123457';
const listing = (changes = {}) => ({
  id: ID,
  name: 'My mess',
  city: 'Satara',
  locality: 'Sadar Bazar',
  postedByRole: 'CUSTOMER',
  dietType: 'VEG',
  timings: '12 PM - 3 PM',
  dailyRate: 80,
  monthlyTiffinRate: 2500,
  menuHighlight: 'Chapati, bhaji, dal and rice',
  avgRating: 0,
  reviewCount: 0,
  createdAt: '2026-12-13T09:40:00Z',
  mealPlans: null,
  subscriptionDetails: null,
  contactPhone: null,
  photos: [],
  isOwnedByCurrentUser: true,
  ...changes,
});
const compact = (value) => value.replace(/\s/g, '');
function reply(h, field, value) {
  h.setReply(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ data: { [field]: value } }),
  }));
}

test('proposed MyMessListings uses exact selection, empty variables and authenticated shared transport', async () => {
  const h = apiHarness();
  const expected = `query MyMessListings { myMessListings {
    id name city locality postedByRole dietType timings dailyRate monthlyTiffinRate
    menuHighlight mealPlans subscriptionDetails contactPhone avgRating reviewCount
    photos { id imageUrl label uploadedBy displayOrder } createdAt isOwnedByCurrentUser } }`;
  assert.equal(compact(h.MY_MESS_LISTINGS_QUERY), compact(expected));
  reply(h, 'myMessListings', [listing()]);
  assert.deepEqual(plain(await h.messApi.myListings()), [listing()]);
  const request = h.requests[0];
  assert.equal(request.headers.Authorization, 'Bearer access-token');
  assert.deepEqual(JSON.parse(request.body).variables, {});
  reply(h, 'myMessListings', []);
  assert.deepEqual(plain(await h.messApi.myListings()), []);
});

test('My Mess rejects missing ownership, unowned records, malformed records and duplicate IDs', async () => {
  const h = apiHarness();
  for (const response of [
    null,
    {},
    [listing({ isOwnedByCurrentUser: undefined })],
    [listing({ isOwnedByCurrentUser: false })],
    [listing({ photos: null })],
    [listing({ mealPlans: undefined })],
    [listing({ dailyRate: '80' })],
    [listing({ id: 'bad' })],
    [listing(), listing()],
  ]) {
    reply(h, 'myMessListings', response);
    await assert.rejects(h.messApi.myListings());
  }
});

test('My Mess sorts newest first with stable ID ties and orders photos by displayOrder', async () => {
  const h = apiHarness();
  const photo = (id, displayOrder) => ({
    id,
    displayOrder,
    imageUrl: 'https://example.invalid/meal.jpg',
    label: 'Meal',
    uploadedBy: 'CUSTOMER',
  });
  reply(h, 'myMessListings', [
    listing({ createdAt: '2026-12-12T00:00:00Z' }),
    listing({ id: OTHER, photos: [photo(ID, 2), photo(OTHER, 0)] }),
  ]);
  const result = await h.messApi.myListings();
  assert.deepEqual(plain(result.map((item) => item.id)), [OTHER, ID]);
  assert.deepEqual(plain(result[0].photos.map((item) => item.displayOrder)), [0, 2]);
});

test('UpdateMessListing preserves documented scalar contract and sends only the supplied changed fields', async () => {
  const h = apiHarness();
  const expected = `mutation UpdateMessListing($id: ID!, $timings: String, $dailyRate: Int,
    $monthlyTiffinRate: Int, $menuHighlight: String) {
    updateMessListing(id: $id, timings: $timings, dailyRate: $dailyRate,
      monthlyTiffinRate: $monthlyTiffinRate, menuHighlight: $menuHighlight) {
      id name city locality postedByRole dietType timings dailyRate monthlyTiffinRate
      menuHighlight avgRating reviewCount createdAt } }`;
  assert.equal(compact(h.UPDATE_MESS_LISTING_MUTATION), compact(expected));
  reply(h, 'updateMessListing', listing({ dailyRate: 90, menuHighlight: 'New menu' }));
  const result = await h.messApi.update(ID, { dailyRate: 90, menuHighlight: '  New menu  ' });
  const request = h.requests[0];
  assert.equal(request.headers.Authorization, 'Bearer access-token');
  assert.deepEqual(JSON.parse(request.body).variables, {
    id: ID,
    dailyRate: 90,
    menuHighlight: 'New menu',
  });
  assert.equal(result.dailyRate, 90);
  assert.equal('isOwnedByCurrentUser' in result, false, 'API 4 must not manufacture ownership');
  assert.equal('photos' in result, false, 'the response contains only the documented selection');
});

test('invalid update ID, unsupported fields, blank strings and invalid rates fail before transport', async () => {
  const h = apiHarness();
  await assert.rejects(h.messApi.update('bad', { dailyRate: 90 }));
  for (const patch of [
    {},
    { name: 'No' },
    { isOwnedByCurrentUser: true },
    { timings: '  ' },
    { menuHighlight: ' ' },
    { dailyRate: 0 },
    { monthlyTiffinRate: -1 },
    { dailyRate: 2147483648 },
    { dailyRate: 1.5 },
    { dailyRate: '90' },
  ])
    await assert.rejects(h.messApi.update(ID, patch), (e) => e.errorCode === 'VALIDATION_ERROR');
  assert.equal(h.requests.length, 0);
});

test('missing, mismatched or unapplied update response cannot confirm success', async () => {
  const h = apiHarness();
  for (const response of [
    undefined,
    null,
    {},
    listing({ id: OTHER }),
    listing({ dailyRate: 80 }),
    listing({ createdAt: 'invalid' }),
  ]) {
    reply(h, 'updateMessListing', response);
    await assert.rejects(h.messApi.update(ID, { dailyRate: 90 }));
  }
});

test('management auth failures use existing login handling and permission errors remain distinguishable', async () => {
  for (const errorCode of [
    'UNAUTHORIZED',
    'UNAUTHENTICATED',
    'FORBIDDEN',
    'NOT_FOUND',
    'VALIDATION_ERROR',
  ]) {
    const h = apiHarness();
    h.setReply(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ errors: [{ message: 'Request rejected', extensions: { errorCode } }] }),
    }));
    await assert.rejects(h.messApi.update(ID, { dailyRate: 90 }), (e) => e.errorCode === errorCode);
    assert.equal(h.cleared, ['UNAUTHORIZED', 'UNAUTHENTICATED'].includes(errorCode) ? 1 : 0);
  }
});
