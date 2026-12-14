// All fictional fixture values live here. No production records, credentials or remote images.
const uuid = (group, index) => `${group}0000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
const image = (kind, index) => `https://roommitra.mock.invalid/${kind}/${index}.png`;
const createdAt = '2026-12-10T09:15:00Z';
const cities = ['Satara', 'Pune', 'Kolhapur'];
const localities = [
  ['Sadar Bazar', 'Godoli', 'Shahupuri', 'Powai Naka'],
  ['Kothrud', 'Camp', 'Wakad', 'Shivajinagar'],
  ['Rajarampuri', 'Tarabai Park', 'Shahupuri', 'Rankala'],
];
const users = [
  {
    id: uuid('a', 1),
    name: 'RoomMitra Test User',
    email: 'tester@roommitra.example',
    phone: '+919000000001',
    profilePictureUrl: image('avatar', 1),
    role: 'TENANT',
    preferredCity: 'Satara',
    phoneVerified: true,
    createdAt,
  },
  {
    id: uuid('a', 2),
    name: 'Asha Demo',
    email: 'asha@roommitra.example',
    phone: '+919000000002',
    profilePictureUrl: image('avatar', 2),
    role: 'OWNER',
    preferredCity: 'Pune',
    phoneVerified: true,
    createdAt,
  },
  {
    id: uuid('a', 3),
    name: 'Kabir Demo',
    email: 'kabir@roommitra.example',
    phone: '+919000000003',
    profilePictureUrl: null,
    role: 'TENANT',
    preferredCity: 'Satara',
    phoneVerified: false,
    createdAt,
  },
];
const roomOwners = {},
  messOwners = {};
const rooms = Array.from({ length: 18 }, (_, i) => {
  const cityIndex = Math.floor(i / 6),
    id = uuid('b', i + 1),
    owned = i % 3 === 0;
  roomOwners[id] = users[owned ? 0 : 1].id;
  const maxOccupancy = 1 + (i % 4),
    availableOccupancy = i % 5 === 4 ? 0 : 1 + (i % maxOccupancy);
  const perHeadRent = 3000 + i * 450,
    category = ['ROOMS', 'FLAT', 'PG', 'HOSTEL'][i % 4];
  return {
    id,
    title: `${['Bright single room', 'Spacious 1 BHK flat', 'Student sharing PG', 'Quiet hostel bed'][i % 4]} ${i + 1}`,
    category,
    roomType: ['SINGLE_ROOM', 'ONE_BHK', 'DOUBLE_SHARING', 'HOSTEL_BED'][i % 4],
    postedByRole: owned ? 'OWNER' : 'TENANT',
    city: cities[cityIndex],
    locality: localities[cityIndex][i % 4],
    nearCollege: i % 2 ? null : 'YCIS College',
    pricingMode: i % 2 ? 'TOTAL_UNIT' : 'PER_HEAD',
    totalMonthlyRent: perHeadRent * maxOccupancy,
    perHeadRent,
    monthlyRent: i % 2 ? perHeadRent * maxOccupancy : perHeadRent,
    securityDeposit: perHeadRent * 2,
    brokerageCharge: i % 2 ? 500 : 0,
    maintenanceCharge: 200,
    otherCharges: 0,
    maxOccupancy,
    availableOccupancy,
    preferredFor: ['ANY', 'BOYS', 'GIRLS', 'FAMILY', 'CO_LIVING'][i % 5],
    furnishing: ['FULLY_FURNISHED', 'SEMI_FURNISHED', 'UNFURNISHED'][i % 3],
    amenities:
      i % 2 ? ['Wi-Fi', '24x7 Water'] : ['Wi-Fi', 'Parking', 'Attached Bath', '24x7 Water'],
    landmarks: ['Bus stop', 'College road'],
    houseRules: ['No smoking', 'Quiet after 10 PM'],
    availableFrom: '2026-01-01',
    minRentalMonths: i % 2 ? null : 3,
    approxLat: [17.6805, 18.5204, 16.705][cityIndex] + (i % 6) * 0.003,
    approxLng: [74.0183, 73.8567, 74.2433][cityIndex] + (i % 6) * 0.002,
    exactAddress: owned ? `Demo Building ${i + 1}, College Road` : null,
    distanceKm: 0.5 + (i % 6) * 0.8,
    verified: i % 2 === 0,
    verificationNote: 'Fictional mock verification for UI testing',
    avgRating: 4 + (i % 9) / 10,
    reviewCount: 10 + i * 3,
    status: availableOccupancy ? 'AVAILABLE' : 'BOOKED_UNAVAILABLE',
    isSaved: i === 1 || i === 3,
    createdAt: new Date(Date.parse(createdAt) - i * 86400000).toISOString(),
    updatedAt: null,
    owner: {
      name: users[owned ? 0 : 1].name,
      responseTimeLabel: i % 2 ? null : 'Usually within an hour',
      phoneVerified: true,
      contactPhone: owned ? users[0].phone : users[1].phone,
    },
    photos: Array.from({ length: 2 + (i % 3) }, (_, p) => ({
      id: uuid('d', i * 4 + p + 1),
      imageUrl: image('room', i * 4 + p),
      label: ['Room', 'Kitchen', 'Bathroom', 'Exterior'][p],
      uploadedBy: owned ? 'OWNER' : 'TENANT',
      isCover: p === 0,
      displayOrder: p,
    })),
  };
});
const messes = Array.from({ length: 12 }, (_, i) => {
  const cityIndex = Math.floor(i / 4),
    id = uuid('c', i + 1),
    postedByRole = i % 2 ? 'CUSTOMER' : 'MESS_OWNER';
  messOwners[id] = users[i % 3 === 0 ? 0 : 1].id;
  return {
    id,
    name: `${['Annapurna Thali', 'Satari Swad', 'Student Tiffin', 'Mauli Dining'][i % 4]} ${i + 1}`,
    city: cities[cityIndex],
    locality: localities[cityIndex][i % 4],
    postedByRole,
    dietType: ['VEG', 'NON_VEG', 'VEG_AND_NON_VEG'][i % 3],
    timings: '12:00–3:00 PM · 7:00–10:00 PM',
    dailyRate: 70 + i * 10,
    monthlyTiffinRate: 2200 + i * 150,
    mealPlans: i % 3 === 0 ? null : 'Lunch only or lunch and dinner',
    menuHighlight: [
      'Chapati, dal, rice and seasonal vegetables',
      'Chicken curry, bhakri and rice',
      'Veg thali daily; egg/chicken options',
    ][i % 3],
    subscriptionDetails: i % 4 === 0 ? null : 'Monthly advance payment; Sundays optional',
    contactPhone: i % 4 === 0 ? null : users[1].phone,
    avgRating: i === 0 ? 0 : 4 + (i % 9) / 10,
    reviewCount: i === 0 ? 0 : 12 + i,
    createdAt,
    photos: Array.from({ length: 1 + (i % 4) }, (_, p) => ({
      id: uuid('e', i * 4 + p + 1),
      imageUrl: image('mess', i * 4 + p),
      label: ['Daily thali', 'Dining area', 'Menu', 'Kitchen'][p],
      uploadedBy: postedByRole,
      displayOrder: p,
    })),
  };
});
const conversations = [
  { id: uuid('f', 1), participantIds: [users[0].id, users[1].id], listingId: rooms[1].id },
];
export const mockData = {
  users,
  visits: [],
  rooms,
  messes,
  roomOwners,
  messOwners,
  messStatuses: Object.fromEntries(messes.map(mess => [mess.id, 'AVAILABLE'])),
  cities: cities.map((name) => ({ name, isActive: true, note: 'Mock listings available' })),
  savedRoomIds: rooms.filter((room) => room.isSaved).map((room) => room.id),
  recentSearches: ['Sadar Bazar', 'YCIS College'],
  conversations,
  messages: [
    {
      id: uuid('f', 2),
      conversationId: conversations[0].id,
      senderId: users[0].id,
      text: 'Is the room available for a visit?',
      read: true,
      createdAt,
    },
    {
      id: uuid('f', 3),
      conversationId: conversations[0].id,
      senderId: users[1].id,
      text: 'Yes, we can arrange a visit tomorrow.',
      read: false,
      createdAt,
    },
  ],
  notifications: [
    {
      id: uuid('f', 4),
      userId: users[0].id,
      title: 'Your demo listing is available',
      read: false,
      createdAt,
    },
  ],
  enquiries: [
    {
      id: uuid('f', 5),
      messId: messes[0].id,
      userId: users[0].id,
      enquiryType: 'TRIAL_MEAL',
      message: null,
      createdAt,
    },
    {
      id: uuid('f', 6),
      messId: messes[1].id,
      userId: users[0].id,
      enquiryType: 'MONTHLY_TIFFIN',
      message: 'Lunch and dinner, please.',
      createdAt,
    },
  ],
  roomEnquiries: [
    {
      id: uuid('f', 7),
      listingId: rooms[1].id,
      userId: users[0].id,
      message: 'Can I visit this week?',
    },
  ],
  credentials: { email: users[0].email, password: '12345678', otp: '123456' },
  mockAccessToken: 'roommitra-dev-mock-access',
  mockRefreshToken: 'roommitra-dev-mock-refresh',
};
