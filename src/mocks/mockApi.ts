import type { ApiRoom, CreateRoomInput, UpdateRoomInput, Cost } from '../features/rooms/roomApi';
import type { UserProfile } from '../features/auth/types';
import type { UploadFile } from '../lib/uploadClient';
import type { MockSeed } from './mockTypes';
import { mockData } from './mockData';
import { mockConfig, requireMockMode } from './mockConfig';
import { mockTokens } from './mockAuth';
import { resetMockMessages } from './mockMessaging';
import type { CreateMessInput, CreatedMessListing } from '../features/mess/types';
import { normalizeCreateMessInput } from '../features/mess/messPublication';

export class MockApiError extends Error {
  constructor(
    message: string,
    public errorCode: string,
    public httpStatus = 200,
    public isNetworkError = false
  ) {
    super(message);
  }
}
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
let database: MockSeed | undefined;
let activeUserId: string | undefined;
let nextId = 1000;
let generation = 0;
const idempotency = new Map<string, { signature: string; result: ApiRoom }>();
const messIdempotency = new Map<string, { ownerId: string; signature: string; result: CreatedMessListing }>();
const selectedImages = new Map<string, string>();
const billTokens = new Map<string, number>();
const passwords = new Map<string, string>();
const savedByUser = new Map<string, string[]>();
const historyByUser = new Map<string, string[]>();

function db(): MockSeed {
  requireMockMode();
  if (!database) {
    database = clone(mockData);
    activeUserId = database.users[0].id;
    passwords.set(database.credentials.email, database.credentials.password);
  }
  return database;
}
function uuid(): string {
  return `90000000-0000-4000-8000-${String(nextId++).padStart(12, '0')}`;
}
function isUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}
function fail(code: string, message: string): never {
  throw new MockApiError(message, code);
}
function validate(condition: unknown, message: string): asserts condition {
  if (!condition) fail('VALIDATION_ERROR', message);
}
function currentUser(): UserProfile {
  const user = db().users.find((item) => item.id === activeUserId);
  if (!user) fail('UNAUTHENTICATED', 'Mock session expired. Reset Mock Mode.');
  return user;
}
function switchUser(id: string): void {
  const data = db();
  if (activeUserId) {
    savedByUser.set(activeUserId, data.savedRoomIds);
    historyByUser.set(activeUserId, data.recentSearches);
  }
  activeUserId = id;
  data.savedRoomIds = savedByUser.get(id) ?? [];
  data.recentSearches = historyByUser.get(id) ?? [];
}

// Shared scenarios apply before any mutation. They never cause a real-network fallback.
export async function mockDelay(
  operation: string,
  requestEpoch = mockTokens.epoch()
): Promise<boolean> {
  requireMockMode();
  const requestGeneration = generation;
  const scenario =
    !mockConfig.operations.length || mockConfig.operations.includes(operation)
      ? mockConfig.scenario
      : 'success';
  await new Promise((resolve) =>
    setTimeout(resolve, scenario === 'slow' ? mockConfig.slowDelayMs : mockConfig.delayMs)
  );
  requireMockMode();
  if (requestGeneration !== generation)
    throw new MockApiError('Mock data was reset. Retry.', 'INTERNAL_ERROR');
  if (requestEpoch !== mockTokens.epoch()) fail('INTERNAL_ERROR', 'Mock session changed. Retry.');
  if (scenario === 'network')
    throw new MockApiError('Simulated network failure.', 'NETWORK_ERROR', 0, true);
  if (scenario === 'validation') fail('VALIDATION_ERROR', 'Simulated validation failure.');
  if (scenario === 'not-found') fail('NOT_FOUND', 'Simulated record not found.');
  if (scenario === 'unauthorized')
    throw new MockApiError('Simulated expired session.', 'UNAUTHENTICATED', 401);
  if (scenario === 'forbidden')
    throw new MockApiError('Simulated permission denied.', 'FORBIDDEN', 403);
  return scenario === 'empty';
}

export function resetMockDatabase(): void {
  requireMockMode();
  generation++;
  database = undefined;
  nextId = 1000;
  idempotency.clear();
  messIdempotency.clear();
  selectedImages.clear();
  billTokens.clear();
  passwords.clear();
  savedByUser.clear();
  historyByUser.clear();
  resetMockMessages();
  db();
}
export function mockSnapshot(): MockSeed {
  return clone(db());
}
export function mockImageUri(url: string): string | undefined {
  requireMockMode();
  return selectedImages.get(url);
}

type Filters = Record<string, unknown>;
function filteredRooms(input: Filters = {}, includeUnavailable = false): ApiRoom[] {
  const needle = String(input.query ?? '')
    .trim()
    .toLowerCase();
  let rooms = db()
    .rooms.filter((room) => {
      if (room.status === 'SUSPENDED') return false;
      if ((!includeUnavailable || input.availableOnly) && room.status !== 'AVAILABLE') return false;
      if (input.city && room.city.toLowerCase() !== String(input.city).trim().toLowerCase())
        return false;
      if (input.category && input.category !== 'ALL' && room.category !== input.category)
        return false;
      if (
        needle &&
        ![room.title, room.locality, room.nearCollege, ...room.landmarks]
          .join(' ')
          .toLowerCase()
          .includes(needle)
      )
        return false;
      if (typeof input.maxMonthlyRent === 'number' && room.perHeadRent > input.maxMonthlyRent)
        return false;
      if (
        typeof input.maxSecurityDeposit === 'number' &&
        room.securityDeposit > input.maxSecurityDeposit
      )
        return false;
      if (typeof input.maxBrokerage === 'number' && room.brokerageCharge > input.maxBrokerage)
        return false;
      if (typeof input.maxDistanceKm === 'number' && (room.distanceKm ?? 0) > input.maxDistanceKm)
        return false;
      if (
        Array.isArray(input.roomTypes) &&
        input.roomTypes.length &&
        !input.roomTypes.includes(room.roomType)
      )
        return false;
      if (
        input.preferredFor &&
        input.preferredFor !== 'ANY' &&
        room.preferredFor !== input.preferredFor
      )
        return false;
      if (
        Array.isArray(input.furnishing) &&
        input.furnishing.length &&
        !input.furnishing.includes(room.furnishing)
      )
        return false;
      if (
        Array.isArray(input.amenities) &&
        !input.amenities.every((value) => room.amenities.includes(String(value)))
      )
        return false;
      if (input.verifiedOnly && !room.verified) return false;
      if (input.availableByDate && room.availableFrom > String(input.availableByDate)) return false;
      return true;
    })
    .map(savedRoom);
  switch (input.sortBy) {
    case 'PRICE_ASC':
      rooms.sort((a, b) => a.perHeadRent - b.perHeadRent);
      break;
    case 'PRICE_DESC':
      rooms.sort((a, b) => b.perHeadRent - a.perHeadRent);
      break;
    case 'TOP_RATED':
      rooms.sort((a, b) => b.avgRating - a.avgRating);
      break;
    default:
      rooms.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  return rooms;
}
function savedRoom(room: ApiRoom): ApiRoom {
  return { ...room, isSaved: db().savedRoomIds.includes(room.id) };
}
function roomById(id: unknown): ApiRoom {
  validate(isUuid(id), 'A listing UUID is required.');
  const room = db().rooms.find((item) => item.id === id);
  if (!room) fail('NOT_FOUND', 'Mock room not found.');
  return room;
}
function ownedRoom(id: unknown): ApiRoom {
  const room = roomById(id);
  if (db().roomOwners[room.id] !== currentUser().id)
    fail('FORBIDDEN', 'You do not own this mock listing.');
  return room;
}
function cost(room: ApiRoom): Cost {
  return {
    firstMonthRent: room.perHeadRent,
    securityDeposit: room.securityDeposit,
    brokerageCharge: room.brokerageCharge,
    maintenanceCharge: room.maintenanceCharge,
    otherCharges: room.otherCharges,
    estimatedTotalUpfront:
      room.perHeadRent +
      room.securityDeposit +
      room.brokerageCharge +
      room.maintenanceCharge +
      room.otherCharges,
    disclaimer: 'Mock estimate for UI testing only.',
  };
}
function occupancy(room: ApiRoom): void {
  validate(
    Number.isInteger(room.maxOccupancy) &&
      room.maxOccupancy >= 1 &&
      Number.isInteger(room.availableOccupancy) &&
      room.availableOccupancy >= 0 &&
      room.availableOccupancy <= room.maxOccupancy,
    'Invalid occupancy.'
  );
  if (room.pricingMode === 'TOTAL_UNIT')
    room.perHeadRent = Math.round(room.totalMonthlyRent / room.maxOccupancy);
  else {
    room.perHeadRent = room.monthlyRent;
    room.totalMonthlyRent = room.monthlyRent * room.maxOccupancy;
  }
  room.status = room.availableOccupancy ? 'AVAILABLE' : 'BOOKED_UNAVAILABLE';
  room.updatedAt = new Date().toISOString();
}
function createRoom(input: CreateRoomInput): ApiRoom {
  const user = currentUser();
  const key = `${user.id}:${input.idempotencyKey}`;
  const signature = JSON.stringify(input);
  const previous = idempotency.get(key);
  if (previous) {
    if (previous.signature !== signature)
      fail('DUPLICATE_REQUEST', 'Idempotency key already used for different input.');
    return previous.result;
  }
  validate(isUuid(input.idempotencyKey), 'A UUID idempotency key is required.');
  validate(
    input.title?.trim().length >= 3 &&
      input.city?.trim() &&
      input.locality?.trim() &&
      input.exactAddress?.trim(),
    'Title, city, locality and address are required.'
  );
  validate(['ROOMS', 'FLAT', 'PG', 'HOSTEL'].includes(input.category), 'Invalid category.');
  validate(
    [
      'ONE_RK',
      'SINGLE_ROOM',
      'ONE_BHK',
      'TWO_BHK',
      'SINGLE_PG',
      'DOUBLE_SHARING',
      'TRIPLE_SHARING',
      'HOSTEL_BED',
    ].includes(input.roomType),
    'Invalid room type.'
  );
  validate(['PER_HEAD', 'TOTAL_UNIT'].includes(input.pricingMode), 'Invalid pricing mode.');
  validate(
    ['ANY', 'BOYS', 'GIRLS', 'CO_LIVING', 'FAMILY'].includes(input.preferredFor),
    'Invalid preference.'
  );
  validate(
    ['FULLY_FURNISHED', 'SEMI_FURNISHED', 'UNFURNISHED'].includes(input.furnishing),
    'Invalid furnishing.'
  );
  const rent = input.pricingMode === 'PER_HEAD' ? input.monthlyRent : input.totalMonthlyRent;
  validate(Number.isInteger(rent) && Number(rent) > 0, 'Positive integer rent is required.');
  for (const charge of [
    input.securityDeposit,
    input.brokerageCharge ?? 0,
    input.maintenanceCharge ?? 0,
    input.otherCharges ?? 0,
  ])
    validate(Number.isInteger(charge) && charge >= 0, 'Charges must be nonnegative integers.');
  validate(
    input.approxLat >= 6 && input.approxLat <= 38 && input.approxLng >= 68 && input.approxLng <= 98,
    'Use coordinates in India.'
  );
  validate(
    /^\d{4}-\d{2}-\d{2}$/.test(input.availableFrom) &&
      Number.isFinite(Date.parse(input.availableFrom)),
    'Invalid available-from date.'
  );
  validate(
    Array.isArray(input.photos) && input.photos.length >= 1 && input.photos.length <= 4,
    'Upload 1–4 photos.'
  );
  validate(
    input.photos.every(
      (photo) => photo.imageUrl.startsWith('https://roommitra.mock.invalid/') && photo.label?.trim()
    ),
    'Use mock uploads for listing photos.'
  );
  if (input.electricityBillToken)
    validate(
      (billTokens.get(input.electricityBillToken) ?? 0) > Date.now(),
      'Mock bill token is invalid or expired.'
    );
  const room: ApiRoom = {
    id: uuid(),
    title: input.title.trim(),
    category: input.category,
    roomType: input.roomType,
    postedByRole: input.isOwner ? 'OWNER' : 'TENANT',
    city: input.city.trim(),
    locality: input.locality.trim(),
    nearCollege: input.nearCollege ?? null,
    pricingMode: input.pricingMode,
    totalMonthlyRent: input.totalMonthlyRent ?? Number(rent) * input.maxOccupancy,
    perHeadRent: Number(rent),
    monthlyRent: Number(rent),
    securityDeposit: input.securityDeposit,
    brokerageCharge: input.brokerageCharge ?? 0,
    maintenanceCharge: input.maintenanceCharge ?? 0,
    otherCharges: input.otherCharges ?? 0,
    maxOccupancy: input.maxOccupancy,
    availableOccupancy: input.availableOccupancy,
    preferredFor: input.preferredFor,
    furnishing: input.furnishing,
    amenities: input.amenities,
    landmarks: input.landmarks ?? [],
    houseRules: input.houseRules ?? [],
    availableFrom: input.availableFrom,
    minRentalMonths: input.minRentalMonths ?? null,
    approxLat: input.approxLat,
    approxLng: input.approxLng,
    exactAddress: input.exactAddress,
    distanceKm: 0,
    verified: Boolean(input.electricityBillToken),
    verificationNote: 'Mock listing; no real verification was performed.',
    avgRating: 0,
    reviewCount: 0,
    status: 'AVAILABLE',
    isSaved: false,
    createdAt: new Date().toISOString(),
    updatedAt: null,
    owner: {
      name: user.name,
      responseTimeLabel: null,
      phoneVerified: user.phoneVerified,
      contactPhone: user.phone,
    },
    photos: input.photos.map((photo, i) => ({
      id: uuid(),
      imageUrl: photo.imageUrl,
      label: photo.label,
      isCover: photo.isCover ?? i === 0,
      uploadedBy: input.isOwner ? 'OWNER' : 'TENANT',
      displayOrder: i,
    })),
  };
  occupancy(room);
  db().rooms.unshift(room);
  db().roomOwners[room.id] = user.id;
  idempotency.set(key, { signature, result: clone(room) });
  return room;
}

function createMess(rawInput: CreateMessInput): CreatedMessListing {
  let input: CreateMessInput;
  try { input = normalizeCreateMessInput(rawInput, true); }
  catch (error) { fail('VALIDATION_ERROR', error instanceof Error ? error.message : 'Invalid mess listing.'); }
  const user = currentUser();
  const signature = JSON.stringify(input);
  const previous = messIdempotency.get(input.idempotencyKey);
  if (previous) {
    if (previous.ownerId !== user.id || previous.signature !== signature) fail('DUPLICATE_REQUEST', 'Submission key already belongs to another publication.');
    return previous.result;
  }
  validate(input.photos.every(photo => selectedImages.has(photo.imageUrl)), 'Use successfully uploaded mock meal photos.');
  const ordered = [...input.photos.filter(photo => photo.isCover), ...input.photos.filter(photo => !photo.isCover)];
  const listing: CreatedMessListing = {
    id: uuid(), name: input.name, city: input.city, locality: input.locality,
    postedByRole: input.postedByRole, dietType: input.dietType, timings: input.timings,
    dailyRate: input.dailyRate, monthlyTiffinRate: input.monthlyTiffinRate, menuHighlight: input.menuHighlight,
    mealPlans: input.mealPlans ?? null, subscriptionDetails: input.subscriptionDetails ?? null,
    contactPhone: input.contactPhone ?? null, avgRating: 0, reviewCount: 0,
    photos: ordered.map((photo, displayOrder) => ({ id: uuid(), imageUrl: photo.imageUrl, label: photo.label, uploadedBy: input.postedByRole, displayOrder })),
    createdAt: new Date().toISOString(),
  };
  db().messes.unshift(listing);
  db().messOwners[listing.id] = user.id;
  messIdempotency.set(input.idempotencyKey, { ownerId: user.id, signature, result: clone(listing) });
  return listing;
}

export async function mockGraphql(
  document: string,
  variables: object = {},
  requiresAuth = false,
  requestEpoch = mockTokens.epoch()
): Promise<unknown> {
  requireMockMode();
  db();
  const operation = document.match(/\{\s*([A-Za-z_]\w*)/)?.[1];
  if (!operation) fail('VALIDATION_ERROR', 'Unsupported mock GraphQL document.');
  const empty = await mockDelay(operation, requestEpoch);
  const privateOperation = ![
    'supportedCities',
    'register',
    'login',
    'homeFeed',
    'searchRooms',
    'roomDetail',
    'movingInCostEstimate',
    'popularAreas',
    'mapRooms',
    'searchMesses',
    'messDetail',
  ].includes(operation);
  if (mockTokens.epoch() !== requestEpoch)
    fail('INTERNAL_ERROR', 'Mock session changed. Retry the request.');
  if ((requiresAuth || privateOperation) && !mockTokens.access())
    fail('UNAUTHENTICATED', 'Please log in to the mock session.');
  const v = variables as Record<string, unknown>,
    data = db();
  let result: unknown;
  switch (operation) {
    case 'supportedCities':
      result = empty ? [] : data.cities;
      break;
    case 'me':
      result = currentUser();
      break;
    case 'login': {
      const user = data.users.find((item) => item.email === v.email);
      validate(user && passwords.get(user.email) === v.password, 'Invalid mock login credentials.');
      switchUser(user.id);
      result = {
        accessToken: data.mockAccessToken,
        refreshToken: data.mockRefreshToken,
        user: currentUser(),
      };
      break;
    }
    case 'register': {
      const input = v.input as Record<string, string>;
      validate(
        input &&
          input.name?.trim().length >= 2 &&
          /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email) &&
          input.password?.length >= 8 &&
          /^(?:\+91)?[6-9]\d{9}$/.test(input.phone),
        'Invalid mock registration.'
      );
      validate(['TENANT', 'OWNER', 'MESS_PROVIDER'].includes(input.role), 'Invalid signup role.');
      validate(!data.users.some((user) => user.email === input.email), 'Email already registered.');
      const user: UserProfile = {
        id: uuid(),
        name: input.name.trim(),
        email: input.email,
        phone: input.phone,
        role: input.role as UserProfile['role'],
        preferredCity: input.preferredCity ?? null,
        profilePictureUrl: input.profilePictureUrl ?? null,
        phoneVerified: false,
        createdAt: new Date().toISOString(),
      };
      data.users.push(user);
      passwords.set(input.email, input.password);
      switchUser(user.id);
      result = { accessToken: data.mockAccessToken, refreshToken: data.mockRefreshToken, user };
      break;
    }
    case 'updateProfile': {
      const user = currentUser();
      if (v.name !== undefined)
        validate(
          typeof v.name === 'string' && v.name.trim().length >= 2,
          'Name must contain at least two characters.'
        );
      if (v.preferredCity !== undefined)
        validate(
          typeof v.preferredCity === 'string' && Boolean(v.preferredCity.trim()),
          'Choose a city.'
        );
      if (v.profilePictureUrl !== undefined)
        validate(
          typeof v.profilePictureUrl === 'string' &&
            v.profilePictureUrl.startsWith('https://roommitra.mock.invalid/'),
          'Use a mock profile upload.'
        );
      for (const field of ['name', 'preferredCity', 'profilePictureUrl'] as const)
        if (typeof v[field] === 'string') user[field] = v[field] as string;
      result = user;
      break;
    }
    case 'verifyPhoneOtp':
      validate(
        v.otp === data.credentials.otp &&
          String(v.phone).replace(/^\+91/, '') === currentUser().phone.replace(/^\+91/, ''),
        'Invalid mock phone or OTP.'
      );
      currentUser().phoneVerified = true;
      result = true;
      break;
    case 'logout':
      mockTokens.clear();
      result = true;
      break;
    case 'requestAccountDeletion':
      data.users = data.users.filter((user) => user.id !== currentUser().id);
      mockTokens.clear();
      result = true;
      break;
    case 'homeFeed': {
      const rooms = empty ? [] : filteredRooms(v);
      result = {
        within3KmCount: rooms.filter((room) => (room.distanceKm ?? 0) <= 3).length,
        totalActiveCount: rooms.length,
        exploreNearYou: rooms.slice(0, 6),
        popularListings: [...rooms].sort((a, b) => b.avgRating - a.avgRating).slice(0, 6),
        recentlyAdded: rooms.slice(0, 6),
      };
      break;
    }
    case 'searchRooms': {
      const input = (v.input ?? {}) as Filters;
      const rooms = empty ? [] : filteredRooms(input, true);
      const offset = Math.max(0, Number(input.offset) || 0),
        limit = Math.max(1, Math.min(100, Number(input.limit) || 20));
      if (typeof input.query === 'string' && input.query.trim())
        data.recentSearches = [
          input.query.trim(),
          ...data.recentSearches.filter((item) => item !== input.query),
        ].slice(0, 5);
      result = {
        items: rooms.slice(offset, offset + limit),
        totalCount: rooms.length,
        hasMore: offset + limit < rooms.length,
      };
      break;
    }
    case 'roomDetail': {
      const room = savedRoom(roomById(v.id));
      result = { listing: room, movingInCost: cost(room) };
      break;
    }
    case 'movingInCostEstimate':
      result = cost(roomById(v.listingId));
      break;
    case 'popularAreas': {
      const rooms = empty ? [] : filteredRooms(v);
      result = [...new Set(rooms.map((room) => room.locality))].map((name) => ({
        name,
        subtitle: `Near ${v.city}`,
        activeListingCount: rooms.filter((room) => room.locality === name).length,
      }));
      break;
    }
    case 'mapRooms':
      result = (
        empty
          ? []
          : filteredRooms({
              ...((v.filters as Filters) ?? {}),
              city: v.city,
              maxDistanceKm: v.radiusKm,
            })
      ).map((room) => ({
        id: room.id,
        title: room.title,
        roomType: room.roomType,
        locality: room.locality,
        pricingMode: room.pricingMode,
        totalMonthlyRent: room.totalMonthlyRent,
        perHeadRent: room.perHeadRent,
        monthlyRent: room.monthlyRent,
        maxOccupancy: room.maxOccupancy,
        availableOccupancy: room.availableOccupancy,
        distanceKm: room.distanceKm,
        approxLat: room.approxLat,
        approxLng: room.approxLng,
        coverPhotoUrl: room.photos[0]?.imageUrl ?? '',
      }));
      break;
    case 'recentSearches':
      result = empty ? [] : data.recentSearches;
      break;
    case 'clearRecentSearches':
      data.recentSearches = [];
      result = true;
      break;
    case 'myWishlist':
      result = empty
        ? []
        : data.rooms.filter((room) => data.savedRoomIds.includes(room.id)).map(savedRoom);
      break;
    case 'myListings':
      result = empty
        ? []
        : data.rooms.filter((room) => data.roomOwners[room.id] === currentUser().id).map(savedRoom);
      break;
    case 'toggleWishlist': {
      const room = roomById(v.listingId),
        isSaved = !data.savedRoomIds.includes(room.id);
      data.savedRoomIds = isSaved
        ? [...data.savedRoomIds, room.id]
        : data.savedRoomIds.filter((id) => id !== room.id);
      result = { listingId: room.id, isSaved, totalSavedCount: data.savedRoomIds.length };
      break;
    }
    case 'createRoomListing':
      result = createRoom(v.input as CreateRoomInput);
      break;
    case 'updateRoomListing': {
      const room = ownedRoom(v.id),
        input = v.input as UpdateRoomInput;
      const allowed = [
        'title',
        'pricingMode',
        'totalMonthlyRent',
        'monthlyRent',
        'securityDeposit',
        'brokerageCharge',
        'maintenanceCharge',
        'maxOccupancy',
        'availableOccupancy',
        'furnishing',
        'amenities',
        'availableFrom',
        'houseRules',
      ];
      validate(
        input && Object.keys(input).every((key) => allowed.includes(key)),
        'Unsupported room edit field.'
      );
      const updated = { ...room, ...input };
      validate(updated.title.trim().length >= 3, 'Title is too short.');
      validate(
        ['PER_HEAD', 'TOTAL_UNIT'].includes(updated.pricingMode) &&
          ['FULLY_FURNISHED', 'SEMI_FURNISHED', 'UNFURNISHED'].includes(updated.furnishing),
        'Invalid room enum.'
      );
      for (const amount of [
        updated.monthlyRent,
        updated.totalMonthlyRent,
        updated.securityDeposit,
        updated.brokerageCharge,
        updated.maintenanceCharge,
      ])
        validate(Number.isInteger(amount) && amount >= 0, 'Invalid rent or charge.');
      validate(
        (updated.pricingMode === 'PER_HEAD' ? updated.monthlyRent : updated.totalMonthlyRent) > 0,
        'Rent must be positive.'
      );
      occupancy(updated);
      Object.assign(room, updated);
      result = savedRoom(room);
      break;
    }
    case 'updateRoomOccupancy': {
      const room = ownedRoom(v.id),
        updated = {
          ...room,
          availableOccupancy: Number(v.availableOccupancy),
          maxOccupancy: v.maxOccupancy === undefined ? room.maxOccupancy : Number(v.maxOccupancy),
        };
      occupancy(updated);
      Object.assign(room, updated);
      result = savedRoom(room);
      break;
    }
    case 'markRoomUnavailable': {
      const room = ownedRoom(v.id);
      room.availableOccupancy = 0;
      occupancy(room);
      result = savedRoom(room);
      break;
    }
    case 'createMessListing': result = createMess(v.input as CreateMessInput); break;
    case 'searchMesses': {
      validate(
        v.dietType == null ||
          ['ALL', 'VEG', 'NON_VEG', 'VEG_AND_NON_VEG'].includes(String(v.dietType)),
        'Invalid diet type.'
      );
      const needle = String(v.query ?? '')
        .trim()
        .toLowerCase();
      result = empty
        ? []
        : data.messes.filter(
            (mess) =>
              (!v.city || mess.city.toLowerCase() === String(v.city).trim().toLowerCase()) &&
              (!v.dietType || v.dietType === 'ALL' || mess.dietType === v.dietType) &&
              (!needle ||
                [mess.name, mess.locality, mess.menuHighlight]
                  .join(' ')
                  .toLowerCase()
                  .includes(needle))
          );
      break;
    }
    case 'messDetail':
      result = data.messes.find((mess) => mess.id === v.id);
      if (!result) fail('NOT_FOUND', 'Mock mess not found.');
      break;
    default:
      fail(
        'NOT_FOUND',
        `No mock adapter for ${operation}. The production feature may not exist yet.`
      );
  }
  return clone({ [operation]: result });
}

export async function mockUpload(
  path: string,
  files: UploadFile[],
  plural: boolean,
  bill: boolean,
  requestEpoch = mockTokens.epoch()
): Promise<unknown> {
  requireMockMode();
  validate(
    ['profile-photo', 'room-photos', 'mess-photos', 'electricity-bill'].includes(path),
    'Unsupported mock upload endpoint.'
  );
  const empty = await mockDelay(`upload:${path}`, requestEpoch);
  if (mockTokens.epoch() !== requestEpoch)
    fail('INTERNAL_ERROR', 'Mock upload session changed. Retry.');
  if (!mockTokens.access()) fail('UNAUTHENTICATED', 'Please log in to upload.');
  if (empty) fail('VALIDATION_ERROR', 'Empty upload scenario: no media returned.');
  if (bill) {
    const token = uuid(),
      expiry = Date.now() + 86400000;
    billTokens.set(token, expiry);
    return {
      electricityBillToken: token,
      contentType: files[0].mimeType,
      sizeBytes: files[0].size,
      verificationStatus: 'VERIFIED',
      expiresAt: new Date(expiry).toISOString(),
      privacyNote: 'Mock verification only. No document left this device.',
    };
  }
  const photos = files.map((file) => {
    const mediaId = uuid(),
      imageUrl = `https://roommitra.mock.invalid/uploads/${mediaId}.png`;
    selectedImages.set(imageUrl, file.uri);
    return {
      mediaId,
      imageUrl,
      contentType: file.mimeType,
      sizeBytes: file.size,
      width: null,
      height: null,
    };
  });
  return plural ? { count: photos.length, photos } : photos[0];
}
