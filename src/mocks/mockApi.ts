import { validateBooking } from '../features/rooms/visitValidation';
import type { BookVisitVariables, VisitBookingPayload } from '../features/rooms/visitTypes';
import type { ApiRoom, CreateRoomInput, UpdateRoomInput, Cost } from '../features/rooms/roomApi';
import type { UserProfile } from '../features/auth/types';
import type { UploadFile } from '../lib/uploadClient';
import type { MockSeed } from './mockTypes';
import { mockData } from './mockData';
import { mockConfig, requireMockMode } from './mockConfig';
import { mockTokens } from './mockAuth';
import {
  bindMockMessaging,
  emitMockNotification,
  isMockMessageRead,
  markMockMessagesRead,
  recordMockSystemMessage,
  resetMockMessages,
} from './mockMessaging';
import type {
  CreateMessInput,
  CreatedMessListing,
  MessDetailListing,
  MessEnquiry,
  MessEnquiryVariables,
  MyMessListing,
  UpdateMessInput,
} from '../features/mess/types';
import { GRAPHQL_INT_MAX, normalizeCreateMessInput } from '../features/mess/messPublication';
import { normalizeMessEnquiry } from '../features/mess/messEnquiry';
import {
  MAX_REPORT_DETAILS_LENGTH,
  type ReportReason,
  type ReportRecord,
  type ReportTargetType,
} from '../features/reports/types';
import type {
  NotificationPreferences,
  NotificationType,
} from '../features/notifications/notificationApi';
import type { ReviewRecord, ReviewSummaryResult } from '../features/reviews/reviewApi';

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
const enquiryIdempotency = new Map<string, { ownerId: string; signature: string; result: MessEnquiry }>();
const bookingKeys = new Map<string, { owner: string; signature: string; result: VisitBookingPayload }>();
const chatKeys=new Map<string,{owner:string;signature:string;message:import('./mockTypes').MockMessage}>();
const selectedImages = new Map<string, string>();
const billTokens = new Map<string, number>();
const passwords = new Map<string, string>();
const savedByUser = new Map<string, string[]>();
const historyByUser = new Map<string, string[]>();
const notificationPrefs = new Map<string, NotificationPreferences>();
const submittedMockReviews = new Map<string, ReviewRecord[]>();
const mockReviewOwners = new Map<string, Set<string>>();
const mockReports: Array<ReportRecord & { reporterUserId: string }> = [];

function defaultMockPreferences(): NotificationPreferences {
  return {
    inquiryAlertsEnabled: true,
    listingChangeAlertsEnabled: true,
    newListingAlertsEnabled: false,
  };
}
function userNotificationPrefs(userId: string): NotificationPreferences {
  let prefs = notificationPrefs.get(userId);
  if (!prefs) {
    prefs = defaultMockPreferences();
    notificationPrefs.set(userId, prefs);
  }
  return clone(prefs);
}
function shouldDeliverMockNotification(userId: string, type: NotificationType): boolean {
  const prefs = userNotificationPrefs(userId);
  switch (type) {
    case 'VISIT_REQUEST':
    case 'VISIT_CONFIRMED':
    case 'VISIT_RESPONSE':
    case 'VISIT_FOLLOWUP':
    case 'NEW_MESSAGE':
      return prefs.inquiryAlertsEnabled;
    case 'LISTING_UPDATED':
    case 'REPORT_REVIEWED':
      return prefs.listingChangeAlertsEnabled;
    case 'NEW_LISTING_ALERT':
      return prefs.newListingAlertsEnabled;
  }
}
export function pushMockNotification(
  entry: Omit<import('../features/notifications/notificationApi').Notification, 'visitId'> &
    { visitId?: string | null; userId: string }
): void {
  requireMockMode();
  const data = db();
  if (!shouldDeliverMockNotification(entry.userId, entry.type)) return;
  if (data.notifications.some((n) => n.id === entry.id)) return;
  const notification = { ...entry, visitId: entry.visitId ?? null };
  data.notifications.push(clone(notification));
  emitMockNotification(notification);
}
function emptyMockReviewSummary(): ReviewSummaryResult {
  return {
    avgRating: 0.0,
    totalCount: 0,
    distribution: ([5, 4, 3, 2, 1] as const).map((stars) => ({
      stars,
      count: 0,
      percentage: 0,
    })),
    reviews: [],
  };
}
function buildMockReviews(
  targetType: 'ROOM' | 'MESS',
  targetId: string,
  avgRating: number,
  totalCount: number
): ReviewSummaryResult {
  if (totalCount <= 0) return emptyMockReviewSummary();
  const c5 = Math.max(1, Math.round(totalCount * 0.6));
  const c4 = Math.max(0, Math.round(totalCount * 0.25));
  const c3 = Math.max(0, Math.round(totalCount * 0.1));
  const c2 = Math.max(0, Math.min(totalCount - c5 - c4 - c3, Math.floor(totalCount * 0.03)));
  const c1 = Math.max(0, totalCount - c5 - c4 - c3 - c2);
  const counts: Array<[1 | 2 | 3 | 4 | 5, number]> = [
    [5, c5],
    [4, c4],
    [3, c3],
    [2, c2],
    [1, c1],
  ];
  const distribution = counts.map(([stars, count]) => ({
    stars,
    count,
    percentage: Math.round((count / totalCount) * 100),
  }));
  const seed = Number.parseInt(targetId.slice(-4), 16) || 1;
  const suffix = targetId.slice(-4).toLowerCase();
  const baseDate = Date.UTC(2026, 10, 20, 12, 0, 0);
  const sampleReviews =
    targetType === 'ROOM'
      ? [
          {
            id: `70000000-0000-4000-8000-00000001${suffix}`,
            targetType: 'ROOM' as const,
            targetId,
            reviewerName: 'Rohan Kulkarni',
            stars: 5,
            feedbackTags: ['Clean Room', '24x7 Water', 'Safe Locality'],
            note: 'Quiet street near the college road, water supply is reliable and owner responds quickly.',
            isVerifiedStay: true,
            createdAt: new Date(baseDate - (seed % 5) * 86400000).toISOString(),
          },
          {
            id: `70000000-0000-4000-8000-00000002${suffix}`,
            targetType: 'ROOM' as const,
            targetId,
            reviewerName: 'Sneha Joshi',
            stars: 4,
            feedbackTags: ['Value for Money', 'Verified Owner'],
            note: 'Good natural light and ventilation. Exactly matched the listing photos.',
            isVerifiedStay: false,
            createdAt: new Date(baseDate - ((seed % 5) + 4) * 86400000).toISOString(),
          },
        ]
      : [
          {
            id: `71000000-0000-4000-8000-00000001${suffix}`,
            targetType: 'MESS' as const,
            targetId,
            reviewerName: 'Aditya Deshpande',
            stars: 5,
            feedbackTags: ['Home-style Food', 'Hygienic', 'On-time Tiffin'],
            note: 'Consistent taste and clean dining space. Sunday special thali is great value.',
            isVerifiedStay: false,
            createdAt: new Date(baseDate - (seed % 4) * 86400000).toISOString(),
          },
          {
            id: `71000000-0000-4000-8000-00000002${suffix}`,
            targetType: 'MESS' as const,
            targetId,
            reviewerName: 'Pooja Patil',
            stars: 4,
            feedbackTags: ['Good Quantity', 'Value for Money'],
            note: 'Fresh rotis served hot during lunch hours.',
            isVerifiedStay: false,
            createdAt: new Date(baseDate - ((seed % 4) + 5) * 86400000).toISOString(),
          },
        ];

  const extraReviews = submittedMockReviews.get(`${targetType}:${targetId}`) ?? [];
  const mergedReviews = [...extraReviews, ...sampleReviews].slice(
    0,
    Math.min(totalCount, extraReviews.length + sampleReviews.length)
  );

  return {
    avgRating: Number(avgRating.toFixed(1)),
    totalCount,
    distribution,
    reviews: mergedReviews,
  };
}
function mockSubmitReview(rawInput: Record<string, unknown>): ReviewRecord {
  const data = db();
  const user = currentUser();
  const targetType = rawInput.targetType;
  const targetId = rawInput.targetId;
  validate(targetType === 'ROOM' || targetType === 'MESS', 'Invalid review target type.');
  validate(isUuid(targetId), 'A valid listing UUID is required.');
  const stars = rawInput.stars;
  validate(
    typeof stars === 'number' && Number.isInteger(stars) && stars >= 1 && stars <= 5,
    'Select a rating from 1 to 5 stars.'
  );
  const rawTags = rawInput.feedbackTags;
  const feedbackTags: string[] = [];
  if (rawTags !== undefined && rawTags !== null) {
    validate(Array.isArray(rawTags), 'Feedback tags must be a list.');
    const seenTags = new Set<string>();
    for (const tag of rawTags as unknown[]) {
      validate(typeof tag === 'string' && tag.trim().length > 0, 'Feedback tags cannot be blank.');
      const trimmed = (tag as string).trim();
      validate(trimmed.length <= 40, 'Feedback tag cannot exceed 40 characters.');
      if (!seenTags.has(trimmed)) {
        seenTags.add(trimmed);
        feedbackTags.push(trimmed);
      }
    }
    validate(feedbackTags.length <= 8, 'Select at most 8 feedback tags.');
  }
  let note: string | null = null;
  if (rawInput.note !== undefined && rawInput.note !== null) {
    validate(typeof rawInput.note === 'string', 'Review note must be text.');
    const trimmedNote = String(rawInput.note).trim();
    validate(trimmedNote.length <= 1000, 'Review note cannot exceed 1000 characters.');
    note = trimmedNote.length > 0 ? trimmedNote : null;
  }

  let ownerId: string | undefined;
  let targetTitle = '';
  let prevAvg = 0;
  let prevCount = 0;
  let targetRecord: { avgRating: number; reviewCount: number };

  if (targetType === 'ROOM') {
    const room = data.rooms.find((r) => r.id === targetId);
    if (!room) fail('NOT_FOUND', 'Mock room not found.');
    ownerId = data.roomOwners[room.id];
    if (ownerId === user.id) fail('FORBIDDEN', 'You cannot review your own listing.');
    targetTitle = room.title;
    prevAvg = room.avgRating;
    prevCount = room.reviewCount;
    targetRecord = room;
  } else {
    const mess = data.messes.find((m) => m.id === targetId);
    if (!mess) fail('NOT_FOUND', 'Mock mess not found.');
    ownerId = data.messOwners[mess.id];
    if (ownerId === user.id) fail('FORBIDDEN', 'You cannot review your own listing.');
    targetTitle = mess.name;
    prevAvg = mess.avgRating;
    prevCount = mess.reviewCount;
    targetRecord = mess;
  }

  const key = `${targetType}:${targetId}`;
  let owners = mockReviewOwners.get(key);
  if (!owners) {
    owners = new Set<string>();
    mockReviewOwners.set(key, owners);
  }
  if (owners.has(user.id)) {
    fail('DUPLICATE_REQUEST', 'You have already reviewed this listing.');
  }

  const isVerifiedStay =
    targetType === 'ROOM' &&
    data.visits.some(
      (v) =>
        v.listingId === targetId &&
        v.visitorUserId === user.id &&
        ['CONFIRMED', 'ACCEPTED', 'COMPLETED'].includes(v.status)
    );

  const review: ReviewRecord = {
    id: uuid(),
    targetType,
    targetId,
    reviewerName: user.name,
    stars,
    feedbackTags,
    note,
    isVerifiedStay,
    createdAt: new Date().toISOString(),
  };

  owners.add(user.id);
  const existing = submittedMockReviews.get(key) ?? [];
  submittedMockReviews.set(key, [review, ...existing]);

  const nextCount = prevCount + 1;
  const nextAvg = Math.round(((prevAvg * prevCount + stars) / nextCount) * 10) / 10;
  targetRecord.reviewCount = nextCount;
  targetRecord.avgRating = nextAvg;

  if (ownerId && ownerId !== user.id) {
    pushMockNotification({
      id: uuid(),
      userId: ownerId,
      audience: 'LISTER',
      type: 'LISTING_UPDATED',
      title: `New ${stars}★ review on ${targetTitle}`,
      body: `${user.name} left a ${stars}-star review.`,
      listingId: targetType === 'ROOM' ? targetId : null,
      conversationId: null,
      isRead: false,
      createdAt: review.createdAt,
    });
  }

  return clone(review);
}

function mockReportContent(rawInput: Record<string, unknown>): ReportRecord {
  const data = db();
  const user = currentUser();
  const targetType = rawInput.targetType;
  const targetId = rawInput.targetId;
  const reason = rawInput.reason;

  validate(
    targetType === 'ROOM_LISTING' ||
      targetType === 'MESS_LISTING' ||
      targetType === 'REVIEW',
    'Invalid report target type.'
  );
  validate(isUuid(targetId), 'A valid target UUID is required.');
  validate(
    reason === 'FAKE_LISTING' ||
      reason === 'INCORRECT_INFO' ||
      reason === 'NO_LONGER_AVAILABLE' ||
      reason === 'ABUSIVE_REVIEW' ||
      reason === 'MISLEADING',
    'Please select a valid report reason.'
  );
  if (rawInput.details !== undefined && rawInput.details !== null) {
    validate(typeof rawInput.details === 'string', 'Report details must be text.');
    validate(
      String(rawInput.details).trim().length <= MAX_REPORT_DETAILS_LENGTH,
      `Report details cannot exceed ${MAX_REPORT_DETAILS_LENGTH} characters.`
    );
  }

  if (targetType === 'ROOM_LISTING') {
    if (!data.rooms.some((r) => r.id === targetId)) {
      fail('NOT_FOUND', 'Mock room listing not found.');
    }
  } else if (targetType === 'MESS_LISTING') {
    if (!data.messes.some((m) => m.id === targetId)) {
      fail('NOT_FOUND', 'Mock mess listing not found.');
    }
  } else {
    const inSubmitted = Array.from(submittedMockReviews.values()).some((list) =>
      list.some((r) => r.id === targetId)
    );
    const inRooms =
      !inSubmitted &&
      data.rooms.some(
        (room) =>
          room.reviewCount > 0 &&
          buildMockReviews('ROOM', room.id, room.avgRating, room.reviewCount).reviews.some(
            (r) => r.id === targetId
          )
      );
    const inMesses =
      !inSubmitted &&
      !inRooms &&
      data.messes.some(
        (mess) =>
          mess.reviewCount > 0 &&
          buildMockReviews('MESS', mess.id, mess.avgRating, mess.reviewCount).reviews.some(
            (r) => r.id === targetId
          )
      );
    if (!inSubmitted && !inRooms && !inMesses) {
      fail('NOT_FOUND', 'Mock review not found.');
    }
  }

  const hasOpenReport = mockReports.some(
    (entry) =>
      entry.reporterUserId === user.id &&
      entry.targetType === targetType &&
      entry.targetId === targetId &&
      entry.status === 'OPEN'
  );
  if (hasOpenReport) {
    fail('DUPLICATE_REQUEST', 'You already have an open report for this item.');
  }

  const record: ReportRecord = {
    id: uuid(),
    targetType: targetType as ReportTargetType,
    targetId,
    reason: reason as ReportReason,
    status: 'OPEN',
    createdAt: new Date().toISOString(),
  };
  mockReports.push({ ...record, reporterUserId: user.id });
  return clone(record);
}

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
  db();
  const requestUserId = activeUserId;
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
  if (requestEpoch !== mockTokens.epoch() || requestUserId !== activeUserId)
    fail('INTERNAL_ERROR', 'Mock session changed. Retry.');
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
  bookingKeys.clear();
  chatKeys.clear();
  messIdempotency.clear();
  enquiryIdempotency.clear();
  selectedImages.clear();
  billTokens.clear();
  passwords.clear();
  savedByUser.clear();
  historyByUser.clear();
  notificationPrefs.clear();
  submittedMockReviews.clear();
  mockReviewOwners.clear();
  mockReports.length = 0;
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
function messById(id: unknown): MessDetailListing {
  validate(isUuid(id), 'A mess listing UUID is required.');
  const mess = db().messes.find((item) => item.id === id);
  if (!mess) fail('NOT_FOUND', 'Mock mess not found.');
  return mess;
}
function ownedMess(id: unknown): MessDetailListing {
  const mess = messById(id);
  if (db().messOwners[mess.id] !== currentUser().id)
    fail('FORBIDDEN', 'You do not own this mock mess listing.');
  return mess;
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
    updatedAt: new Date().toISOString(),
    owner: {
      id: user.id,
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
  db().messStatuses[listing.id] = 'AVAILABLE';
  messIdempotency.set(input.idempotencyKey, { ownerId: user.id, signature, result: clone(listing) });
  return listing;
}

function enquireMess(raw: MessEnquiryVariables): MessEnquiry {
  let input: MessEnquiryVariables;
  try { input = normalizeMessEnquiry(raw); }
  catch (error) { fail('VALIDATION_ERROR', error instanceof Error ? error.message : 'Invalid enquiry.'); }
  const user = currentUser();
  const signature = JSON.stringify(input);
  const previous = enquiryIdempotency.get(input.idempotencyKey);
  if (previous) {
    if (previous.ownerId !== user.id || previous.signature !== signature)
      fail('DUPLICATE_REQUEST', 'Submission key already belongs to another enquiry.');
    return clone(previous.result);
  }
  if (!db().messes.some(mess => mess.id === input.messId) || db().messStatuses[input.messId] !== 'AVAILABLE')
    fail('NOT_FOUND', 'Mess listing unavailable.');
  const result: MessEnquiry = {
    id: uuid(), messId: input.messId, enquiryType: input.enquiryType,
    message: input.message ?? null, createdAt: new Date().toISOString(),
  };
  db().enquiries.push({ ...result, userId: user.id });
  enquiryIdempotency.set(input.idempotencyKey, { ownerId: user.id, signature, result: clone(result) });
  return result;
}

function bookMockVisit(input: BookVisitVariables): VisitBookingPayload {
 const data=db(), user=currentUser(), signature=JSON.stringify([input.listingId,input.visitDate,input.visitTimeSlot,input.idempotencyKey]), previous=bookingKeys.get(input.idempotencyKey);
 if(previous){if(previous.owner!==user.id||previous.signature!==signature)fail('DUPLICATE_REQUEST','Booking key is already in use.');return clone(previous.result);}
 try { validateBooking(input); } catch(error) { fail('VALIDATION_ERROR', error instanceof Error ? error.message : 'Invalid booking.'); }
 const room=data.rooms.find(item=>item.id===input.listingId);if(!room)fail('NOT_FOUND','Room listing unavailable.');
 const owner=data.roomOwners[room.id];
 validate(owner!==user.id,'You cannot book your own listing.');
 validate(room.status==='AVAILABLE'&&room.availableOccupancy>0,'Room is unavailable for visits.');
 if(data.visits.some(visit=>visit.visitorUserId===user.id&&visit.listingId===room.id&&visit.visitDate===input.visitDate&&visit.visitTimeSlot===input.visitTimeSlot&&['PENDING','CONFIRMED','ACCEPTED','RESCHEDULE_REQUESTED'].includes(visit.status)))fail('DUPLICATE_REQUEST','An active booking already exists for this slot.');
 let conversation=data.conversations.find(item=>item.listingId===room.id&&item.participantIds.includes(user.id)&&item.participantIds.includes(owner));
 if(!conversation){conversation={id:uuid(),listingId:room.id,participantIds:[user.id,owner]};data.conversations.push(conversation);}
 conversation.hasVisitRequest=true;conversation.visitStatus='PENDING';
 const now=new Date().toISOString();
 const visit={id:uuid(),listingId:room.id,propertyTitle:room.title,locality:room.locality,visitorUserId:user.id,visitorName:user.name,listerUserId:owner,visitDate:input.visitDate,visitTimeSlot:input.visitTimeSlot,status:'PENDING' as const,outcome:'PENDING' as const,createdAt:now,updatedAt:now};
 const result={conversationId:conversation.id,nextStepsMessage:'Your visit request has been sent to the lister. Acceptance is pending.',visit};
 const message={id:uuid(),conversationId:conversation.id,senderId:'',senderType:'SYSTEM' as const,text:'Visit requested',visitCard:clone(visit),read:false,createdAt:now};
 data.visits.push(visit);recordMockSystemMessage(message);
 pushMockNotification({id:uuid(),userId:owner,audience:'LISTER',type:'VISIT_REQUEST',title:'Visit request received',body:`${user.name} requested a visit for ${input.visitDate}.`,listingId:room.id,conversationId:conversation.id,visitId:visit.id,isRead:false,createdAt:now});
 bookingKeys.set(input.idempotencyKey,{owner:user.id,signature,result:clone(result)});return result;
}

function updateMockVisit(visitId: unknown, action: unknown, cancel = false) {
 validate(isUuid(visitId),'A valid visit UUID is required.');
 const data=db(),user=currentUser(),visit=data.visits.find(v=>v.id===visitId);
 if(!visit)fail('NOT_FOUND','Visit not found.');
 if(cancel ? ![visit.visitorUserId,visit.listerUserId].includes(user.id) : visit.listerUserId!==user.id)fail('FORBIDDEN','You cannot perform this visit action.');
 validate(!['CANCELLED','COMPLETED'].includes(visit.status),'This visit is closed.');
 validate(cancel||action==='ACCEPT'||action==='RESCHEDULE','Unsupported visit action.');
 const conversation=data.conversations.find(c=>c.listingId===visit.listingId&&c.participantIds.includes(visit.visitorUserId)&&c.participantIds.includes(visit.listerUserId));
 if(!conversation)fail('INTERNAL_ERROR','Visit conversation unavailable.');
 visit.status=cancel?'CANCELLED':action==='ACCEPT'?'ACCEPTED':'RESCHEDULE_REQUESTED';visit.updatedAt=new Date().toISOString();
 const latest=data.visits.filter(v=>v.listingId===visit.listingId&&v.visitorUserId===visit.visitorUserId).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id))[0];
 conversation.hasVisitRequest=true;conversation.visitStatus=latest.status;
 const message={id:uuid(),conversationId:conversation.id,senderId:'',senderType:'SYSTEM' as const,text:`Visit status: ${visit.status}`,visitCard:clone(visit),read:false,createdAt:visit.updatedAt};
 recordMockSystemMessage(message);
 return clone(visit);
}

function confirmMockVisitOutcome(visitId: unknown, joined: unknown, markListingCompleted: unknown) {
 validate(isUuid(visitId) && typeof joined === 'boolean' && (markListingCompleted === undefined || typeof markListingCompleted === 'boolean'), 'Invalid visit outcome request.');
 const data = db(), user = currentUser(), visit = data.visits.find(v => v.id === visitId);
 if (!visit) fail('NOT_FOUND', 'Visit request not found.');
 if (visit.listerUserId !== user.id) fail('FORBIDDEN', 'Only the property lister can confirm visit outcome.');
 validate(visit.status !== 'CANCELLED' && visit.status !== 'COMPLETED', 'This visit is already closed.');
 const markFull = markListingCompleted === true;
 if (joined || markFull) {
   const room = data.rooms.find(r => r.id === visit.listingId);
   if (!room) fail('NOT_FOUND', 'Room listing not found.');
   room.availableOccupancy = markFull ? 0 : Math.max(0, room.availableOccupancy - 1);
   occupancy(room);
 }
 visit.status = 'COMPLETED';
 visit.outcome = joined || markFull ? 'JOINED' : 'NOT_JOINED';
 visit.updatedAt = new Date().toISOString();
 const conversation = data.conversations.find(c => c.listingId === visit.listingId && c.participantIds.includes(visit.visitorUserId) && c.participantIds.includes(visit.listerUserId));
 if (!conversation) fail('INTERNAL_ERROR', 'Visit conversation unavailable.');
 conversation.hasVisitRequest = true;
 conversation.visitStatus = visit.status;
 recordMockSystemMessage({id:uuid(),conversationId:conversation.id,senderId:'',senderType:'SYSTEM',text:visit.outcome === 'JOINED' ? 'Lister confirmed move-in.' : 'Visit completed without move-in.',visitCard:clone(visit),read:false,createdAt:visit.updatedAt});
 return clone(visit);
}

function inboxMockRows() {
 const data=db(), user=currentUser();
 const messages=data.messages;
 return data.conversations.filter(c=>c.participantIds.includes(user.id)).map(c=>{
 const room=data.rooms.find(r=>r.id===c.listingId);if(!room)fail('INTERNAL_ERROR','Conversation listing unavailable.');
 const counterpart=data.users.find(u=>u.id===c.participantIds.find(id=>id!==user.id));if(!counterpart)fail('INTERNAL_ERROR','Conversation participant unavailable.');
 const history=messages.filter(m=>m.conversationId===c.id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));
 const visits=data.visits.filter(v=>v.listingId===c.listingId&&c.participantIds.includes(v.visitorUserId)&&c.participantIds.includes(v.listerUserId)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));
 const latest=history[0];return {id:c.id,listingId:c.listingId,propertyTitle:room.title,locality:room.locality,counterpartName:counterpart.name,hasVisitRequest:visits.length>0||c.hasVisitRequest===true,visitStatus:visits[0]?.status??c.visitStatus??null,unreadCount:history.filter(m=>!isMockMessageRead(m,user.id)&&(m.senderType==='SYSTEM'||!m.senderId||m.senderId!==user.id)).length,lastMessagePreview:latest?latest.text.length>100?latest.text.slice(0,97)+'...':latest.text:null,lastMessageAt:latest?.createdAt??c.createdAt??room.createdAt};
 }).sort((a,b)=>b.lastMessageAt.localeCompare(a.lastMessageAt)||a.id.localeCompare(b.id));
}
function startMockConversation(listingId:unknown){
 validate(isUuid(listingId),'Valid listing UUID required.');const data=db(),user=currentUser(),room=data.rooms.find(r=>r.id===listingId);
 if(!room||room.status==='SUSPENDED')fail('NOT_FOUND','Listing unavailable.');const owner=data.roomOwners[room.id];validate(owner!==user.id,'You cannot message your own listing.');
 let conversation=data.conversations.find(c=>c.listingId===listingId&&c.participantIds.includes(user.id)&&c.participantIds.includes(owner));
 if(!conversation){conversation={id:uuid(),listingId:room.id,participantIds:[user.id,owner],createdAt:new Date().toISOString(),hasVisitRequest:false};data.conversations.push(conversation);}
 return inboxMockRows().find(c=>c.id===conversation!.id)!;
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
  // Reuse the existing ownership-aware adapters, including their delay/session/reset guards.
  // Dispatch before the generic delay so updates run once and scenarios do not run twice.
  if (operation === 'myMessListings')
    return clone({ myMessListings: await mockMyMesses(requestEpoch, 'myMessListings') });
  if (operation === 'updateMessListing') {
    const { id, ...patch } = variables as Record<string, unknown>;
    return clone({ updateMessListing: await mockUpdateMessListing(id, patch, requestEpoch) });
  }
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
    case 'notifications': {
      const audience = v.audience ?? 'ALL';
      validate(['ALL', 'TENANT', 'LISTER'].includes(audience as string), 'Invalid notification audience.');
      const userId = currentUser().id;
      result = empty ? [] : data.notifications
        .filter(n => n.userId === userId && (audience === 'ALL' || n.audience === audience))
        .slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, 50)
        .map(({ userId: _owner, ...notification }) => notification);
      break;
    }
    case 'markAllNotificationsRead': {
      const userId = currentUser().id;
      data.notifications.forEach(n => { if (n.userId === userId) n.isRead = true; });
      result = true;
      break;
    }
    case 'notificationPreferences': {
      result = userNotificationPrefs(currentUser().id);
      break;
    }
    case 'updateNotificationPreferences': {
      const userId = currentUser().id;
      const input = v.input as Record<string, unknown>;
      const allowedKeys = [
        'inquiryAlertsEnabled',
        'listingChangeAlertsEnabled',
        'newListingAlertsEnabled',
      ];
      validate(
        Boolean(input) &&
          typeof input === 'object' &&
          !Array.isArray(input) &&
          Object.keys(input).length === 3 &&
          allowedKeys.every((key) => typeof input[key] === 'boolean'),
        'Invalid notification preferences input.'
      );
      const updated: NotificationPreferences = {
        inquiryAlertsEnabled: input.inquiryAlertsEnabled as boolean,
        listingChangeAlertsEnabled: input.listingChangeAlertsEnabled as boolean,
        newListingAlertsEnabled: input.newListingAlertsEnabled as boolean,
      };
      notificationPrefs.set(userId, updated);
      result = clone(updated);
      break;
    }
    case 'roomReviews': {
      validate(isUuid(v.listingId), 'A valid room listing UUID is required.');
      const room = data.rooms.find((item) => item.id === v.listingId);
      if (!room) fail('NOT_FOUND', 'Mock room not found.');
      result = empty
        ? emptyMockReviewSummary()
        : buildMockReviews('ROOM', room.id, room.avgRating, room.reviewCount);
      break;
    }
    case 'messReviews': {
      validate(isUuid(v.messId), 'A valid mess listing UUID is required.');
      const mess = data.messes.find((item) => item.id === v.messId);
      if (!mess) fail('NOT_FOUND', 'Mock mess not found.');
      result = empty
        ? emptyMockReviewSummary()
        : buildMockReviews('MESS', mess.id, mess.avgRating, mess.reviewCount);
      break;
    }
    case 'submitReview': {
      result = mockSubmitReview(v);
      break;
    }
    case 'reportContent': {
      result = mockReportContent(v);
      break;
    }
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
    case 'conversationMessages': {
      validate(isUuid(v.conversationId),'Valid conversation UUID required.');
      const conversation=data.conversations.find(c=>c.id===v.conversationId);
      if(!conversation)fail('NOT_FOUND','Conversation unavailable.');
      if(!conversation.participantIds.includes(currentUser().id))fail('FORBIDDEN','Conversation access denied.');
      validate(v.limit==null||typeof v.limit==='number'&&Number.isInteger(v.limit),'Invalid history limit.');
      const limit=typeof v.limit==='number'&&v.limit>0?Math.min(100,v.limit):50;
      result=empty?[]:data.messages.filter(m=>m.conversationId===v.conversationId).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id)).slice(-limit).map(m=>({id:m.id,conversationId:m.conversationId,senderUserId:m.senderType==='SYSTEM'||!m.senderId?null:m.senderId,senderType:m.senderType??'USER',body:m.text,isRead:isMockMessageRead(m,currentUser().id),createdAt:m.createdAt,visitCard:m.visitCard?clone(m.visitCard):null}));break;
    }
    case 'inboxConversations': {
      validate(v.tab==null||['ALL','VISITS','CHATS'].includes(String(v.tab)),'Invalid Inbox tab.');
      result=empty?[]:inboxMockRows().filter(c=>v.tab==='VISITS'?c.hasVisitRequest:v.tab==='CHATS'?!c.hasVisitRequest:true);break;
    }
    case 'startConversation': result=empty?null:startMockConversation(v.listingId);break;
    case 'myScheduledVisits': result = empty ? [] : data.visits.filter(v=>[v.visitorUserId,v.listerUserId].includes(currentUser().id)).sort((a,b)=>b.visitDate.localeCompare(a.visitDate)||b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id)); break;
    case 'respondToVisit': result = empty ? null : updateMockVisit(v.visitId,v.action); break;
    case 'cancelVisit': result = empty ? null : updateMockVisit(v.visitId,undefined,true); break;
    case 'confirmVisitOutcome': result = empty ? null : confirmMockVisitOutcome(v.visitId,v.joined,v.markListingCompleted); break;
    case 'bookVisit': result = empty ? null : bookMockVisit(v as unknown as BookVisitVariables); break;
    case 'createMessListing': result = createMess(v.input as CreateMessInput); break;
    case 'enquireMess': result = empty ? null : enquireMess(v as unknown as MessEnquiryVariables); break;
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
  if (operation === 'roomDetail' && result && typeof result === 'object') {
    const detail = result as { listing: ApiRoom };
    detail.listing = { ...detail.listing, owner: { ...detail.listing.owner, id: db().roomOwners[detail.listing.id] } };
  }
  return clone({ [operation]: result });
}

export async function mockMyMesses(
  requestEpoch = mockTokens.epoch(),
  operation = 'myMesses'
): Promise<MyMessListing[]> {
  requireMockMode();
  const data = db();
  const empty = await mockDelay(operation, requestEpoch);
  if (mockTokens.epoch() !== requestEpoch)
    fail('INTERNAL_ERROR', 'Mock session changed. Retry the request.');
  if (!mockTokens.access()) fail('UNAUTHENTICATED', 'Please log in to the mock session.');
  const user = currentUser();
  if (empty) return [];
  return data.messes
    .filter((mess) => data.messOwners[mess.id] === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((mess) => clone(mess));
}

export async function mockUpdateMessListing(
  id: unknown,
  rawInput: unknown,
  requestEpoch = mockTokens.epoch()
): Promise<MyMessListing> {
  requireMockMode();
  db();
  await mockDelay('updateMessListing', requestEpoch);
  if (mockTokens.epoch() !== requestEpoch)
    fail('INTERNAL_ERROR', 'Mock session changed. Retry the request.');
  if (!mockTokens.access()) fail('UNAUTHENTICATED', 'Please log in to the mock session.');
  const mess = ownedMess(id);
  validate(
    Boolean(rawInput) && typeof rawInput === 'object' && !Array.isArray(rawInput),
    'Enter mess updates.'
  );
  const input = rawInput as Record<string, unknown>;
  const allowed = ['timings', 'dailyRate', 'monthlyTiffinRate', 'menuHighlight'];
  const keys = Object.keys(input);
  validate(
    keys.every((key) => allowed.includes(key)),
    'Unsupported mess edit field.'
  );
  const patch: UpdateMessInput = {};
  if ('timings' in input && input.timings !== undefined) {
    validate(typeof input.timings === 'string', 'Meal timings must be text.');
    const trimmed = String(input.timings).trim();
    validate(trimmed.length > 0 && trimmed.length <= 140, 'Meal timings must be 1 to 140 characters.');
    patch.timings = trimmed;
  }
  if ('dailyRate' in input && input.dailyRate !== undefined) {
    validate(
      typeof input.dailyRate === 'number' &&
        Number.isInteger(input.dailyRate) &&
        input.dailyRate > 0 &&
        input.dailyRate <= GRAPHQL_INT_MAX,
      'Daily meal rate must be a positive integer.'
    );
    patch.dailyRate = input.dailyRate;
  }
  if ('monthlyTiffinRate' in input && input.monthlyTiffinRate !== undefined) {
    validate(
      typeof input.monthlyTiffinRate === 'number' &&
        Number.isInteger(input.monthlyTiffinRate) &&
        input.monthlyTiffinRate > 0 &&
        input.monthlyTiffinRate <= GRAPHQL_INT_MAX,
      'Monthly tiffin rate must be a positive integer.'
    );
    patch.monthlyTiffinRate = input.monthlyTiffinRate;
  }
  if ('menuHighlight' in input && input.menuHighlight !== undefined) {
    validate(typeof input.menuHighlight === 'string', 'Menu highlights must be text.');
    const trimmed = String(input.menuHighlight).trim();
    validate(
      trimmed.length > 0 && trimmed.length <= 500,
      'Menu highlights must be 1 to 500 characters.'
    );
    patch.menuHighlight = trimmed;
  }
  validate(Object.keys(patch).length > 0, 'No mess changes were provided.');
  Object.assign(mess, patch);
  return clone(mess);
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

export async function mockRealtimePublish(destination:'/app/chat.send'|'/app/chat.read',payload:{conversationId:string;body?:string;clientMessageId?:string;upToMessageId?:string|null},requestEpoch=mockTokens.epoch()): Promise<{message?:import('../lib/realtime/realtimeTypes').MessageEvent;receipt?:import('../lib/realtime/realtimeTypes').ReadReceiptEvent;duplicate?:boolean}> {
 requireMockMode();db();validate(['/app/chat.send','/app/chat.read'].includes(destination),'Unsupported mock realtime destination.');const empty=await mockDelay(destination,requestEpoch);
 const scenario=!mockConfig.operations.length||mockConfig.operations.includes(destination)?mockConfig.scenario:'success';
 if(scenario==='transport-interruption')throw new MockApiError('Simulated transport interruption.','NETWORK_ERROR',0,true);
 if(!mockTokens.access())fail('UNAUTHENTICATED','Mock session expired.');
 const data=db(),user=currentUser(),conversation=data.conversations.find(c=>c.id===payload.conversationId);
 if(!conversation)fail('NOT_FOUND','Conversation unavailable.');
 if(!conversation.participantIds.includes(user.id))fail('FORBIDDEN','Conversation access denied.');
 if(empty)return {};
 const all=data.messages;
 if(destination==='/app/chat.send'){
 validate(typeof payload.body==='string'&&payload.body.trim().length>0&&payload.body.length<=1000,'Message must contain 1 to 1000 characters.');
 validate(isUuid(payload.clientMessageId),'Valid client message UUID required.');
 const signature=JSON.stringify([payload.conversationId,payload.body]);const previous=chatKeys.get(payload.clientMessageId);
 if(previous&&(previous.owner!==user.id||previous.signature!==signature))fail('DUPLICATE_REQUEST','Message key conflict.');
 const m=(previous?data.messages.find(m=>m.id===previous.message.id)??previous.message:undefined)??{id:uuid(),conversationId:conversation.id,senderId:user.id,senderType:'USER' as const,text:payload.body.trim(),read:false,createdAt:new Date().toISOString(),clientMessageId:payload.clientMessageId};
 if(!previous){recordMockSystemMessage(m,false);chatKeys.set(payload.clientMessageId,{owner:user.id,signature,message:m});}
 if(scenario==='unconfirmed')return {};
 return {duplicate:scenario==='duplicate-event',message:{id:m.id,conversationId:m.conversationId,senderUserId:m.senderId,senderType:'USER' as const,body:m.text,isRead:m.read,createdAt:m.createdAt,clientMessageId:m.clientMessageId,visitCard:null}};
 }
 const marker=payload.upToMessageId==null?null:all.find(m=>m.id===payload.upToMessageId&&m.conversationId===conversation.id);
 validate(payload.upToMessageId==null||marker,'Read marker unavailable.');
 const ids=all.filter(m=>m.conversationId===conversation.id&&!isMockMessageRead(m,user.id)&&(m.senderType==='SYSTEM'||m.senderId!==user.id)&&(!marker||Date.parse(m.createdAt)<=Date.parse(marker.createdAt))).map(m=>m.id);
 markMockMessagesRead(ids,user.id);
 return {receipt:ids.length?{conversationId:conversation.id,readByUserId:user.id,upToMessageId:payload.upToMessageId??null,readCount:ids.length,readAt:new Date().toISOString()}:undefined};
}

// All adapters read/write the same in-memory database; no auth or schema changes.
bindMockMessaging({messages:()=>db().messages,conversations:()=>db().conversations,nextId:uuid,session:()=>{requireMockMode();if(!mockTokens.access())fail('UNAUTHENTICATED','Mock session expired.');return {userId:currentUser().id,epoch:mockTokens.epoch()};}});
