export type PropertyCategory = 'Rooms' | 'Flat' | 'PG' | 'Hostel';
export type PhotoKind = 'room' | 'pg-beds' | 'bath' | 'exterior' | 'thali' | 'tiffin' | 'curry';

export interface ListingPhoto {
  id: string;
  label: string;
  kind: PhotoKind;
  uploadedBy: 'Owner' | 'Tenant' | 'Mess Owner' | 'Customer';
  url?: string;
}

export interface RoomListing {
  id: string;
  title: string;
  category: PropertyCategory;
  roomType: string;
  filterType: string;
  locality: string;
  nearCollege: string;
  price: number;
  deposit: number;
  brokerage: number;
  maintenance: number;
  vacancy: number;
  gender: 'Boys' | 'Girls' | 'Co-living' | 'Family';
  furnishing: 'Fully Furnished' | 'Semi-Furnished' | 'Unfurnished';
  distance: number;
  verified: boolean;
  verificationNote: string;
  rating: number;
  reviews: number;
  amenities: string[];
  availableFrom: string;
  landmarks: string[];
  houseRules: string[];
  owner: { id?: string | null; name: string; responseTime: string; verified: boolean };
  isPopular: boolean;
  isRecent: boolean;
  addedLabel: string;
  photos: ListingPhoto[];
}

export interface CityInfo {
  name: string;
  note: string;
  active: boolean;
}

export const CITIES: CityInfo[] = [
  { name: 'Satara', note: 'Active · Verified stays', active: true },
  { name: 'Karad', note: 'Coming soon', active: false },
  { name: 'Wai', note: 'Coming soon', active: false },
  { name: 'Pune', note: 'Coming soon', active: false },
  { name: 'Kolhapur', note: 'Coming soon', active: false },
];

export const POPULAR_AREAS = [
  { name: 'Sadar Bazar', subtitle: 'Near YCIS College & ST Stand' },
  { name: 'Powai Naka', subtitle: 'Central Satara & City Bus Hub' },
  { name: 'Godoli', subtitle: 'Near Yashoda Technical Campus' },
  { name: 'Shahupuri', subtitle: 'Quiet Residential & Shivaji College' },
  { name: 'Karanje', subtitle: 'Ajinkyatara View & Student Hub' },
  { name: 'Radhika Road', subtitle: 'Main Market & Coaching Classes' },
];

function defaultPhotos(id: string, roomType: string, category: PropertyCategory): ListingPhoto[] {
  const mainKind: PhotoKind = category === 'PG' ? 'pg-beds' : 'room';
  return [
    { id: `${id}-p1`, label: `${roomType} Main View`, kind: mainKind, uploadedBy: 'Owner' },
    { id: `${id}-p2`, label: 'Attached Bath & Wash', kind: 'bath', uploadedBy: 'Owner' },
    { id: `${id}-p3`, label: 'Balcony & Building Front', kind: 'exterior', uploadedBy: 'Owner' },
  ];
}

export const INITIAL_ROOM_LISTINGS: RoomListing[] = [
  {
    id: 'rm-1',
    title: 'Shahu Pride 1 RK Studio',
    category: 'Rooms',
    roomType: '1 RK',
    filterType: 'Room / 1 RK',
    locality: 'Sadar Bazar',
    nearCollege: 'YCIS College',
    price: 4500,
    deposit: 9000,
    brokerage: 0,
    maintenance: 0,
    vacancy: 2,
    gender: 'Boys',
    furnishing: 'Semi-Furnished',
    distance: 0.7,
    verified: true,
    verificationNote: 'Phone verified · Electricity bill submitted by owner',
    rating: 4.8,
    reviews: 34,
    amenities: ['Wi-Fi', 'Attached Bath', '24x7 Water', 'Parking'],
    availableFrom: 'Immediate',
    landmarks: ['450m from YCIS College Gate', '600m from Sadar Bazar Chowk', '1.1 km from Satara ST Stand'],
    houseRules: ['Entry before 10:30 PM', 'No smoking inside rooms', '1 month notice period'],
    owner: { name: 'Rajesh Deshmukh', responseTime: '~10 mins', verified: true },
    isPopular: true,
    isRecent: false,
    addedLabel: '1d ago',
    photos: defaultPhotos('rm-1', '1 RK', 'Rooms'),
  },
  {
    id: 'rm-2',
    title: 'Sahyadri Heights 1 BHK',
    category: 'Flat',
    roomType: '1 BHK',
    filterType: '1 BHK Flat',
    locality: 'Shahupuri',
    nearCollege: 'Shivaji College',
    price: 8500,
    deposit: 20000,
    brokerage: 0,
    maintenance: 500,
    vacancy: 3,
    gender: 'Co-living',
    furnishing: 'Semi-Furnished',
    distance: 1.4,
    verified: true,
    verificationNote: 'Phone verified · Electricity bill submitted by owner',
    rating: 4.7,
    reviews: 28,
    amenities: ['Wi-Fi', 'Attached Bath', '24x7 Water', 'Parking', 'Power Backup'],
    availableFrom: '1 Dec',
    landmarks: ['500m from Shahupuri Market', '900m from Shivaji College', '1.4 km from Powai Naka'],
    houseRules: ['Family & working bachelors welcome', 'Society parking sticker included', 'No loud music after 10 PM'],
    owner: { name: 'Sunita Kulkarni', responseTime: '~15 mins', verified: true },
    isPopular: true,
    isRecent: false,
    addedLabel: '2d ago',
    photos: defaultPhotos('rm-2', '1 BHK', 'Flat'),
  },
  {
    id: 'rm-3',
    title: 'Shree Residency Girls PG',
    category: 'PG',
    roomType: 'Triple Sharing',
    filterType: 'Triple Sharing',
    locality: 'Powai Naka',
    nearCollege: 'YCIS College',
    price: 3800,
    deposit: 4000,
    brokerage: 0,
    maintenance: 0,
    vacancy: 2,
    gender: 'Girls',
    furnishing: 'Fully Furnished',
    distance: 0.6,
    verified: true,
    verificationNote: 'Phone verified · Electricity bill submitted by owner',
    rating: 4.9,
    reviews: 52,
    amenities: ['Wi-Fi', 'Tiffin / Mess', '24x7 Water', 'Power Backup'],
    availableFrom: 'Immediate',
    landmarks: ['300m from Powai Naka Circle', '550m from YCIS College', '200m from City Bus Stop'],
    houseRules: ['Biometric entry & CCTV', 'Home-style Veg mess included', 'Visitors allowed in lobby till 7 PM'],
    owner: { name: 'Meena Patil', responseTime: '~5 mins', verified: true },
    isPopular: true,
    isRecent: false,
    addedLabel: '1d ago',
    photos: defaultPhotos('rm-3', 'Triple Sharing', 'PG'),
  },
  {
    id: 'rm-4',
    title: 'Pratap Enclave Student Room',
    category: 'Rooms',
    roomType: 'Single Room',
    filterType: 'Room / 1 RK',
    locality: 'Godoli',
    nearCollege: 'Yashoda Technical Campus',
    price: 4200,
    deposit: 8000,
    brokerage: 0,
    maintenance: 0,
    vacancy: 1,
    gender: 'Boys',
    furnishing: 'Unfurnished',
    distance: 2.2,
    verified: true,
    verificationNote: 'Phone verified · Electricity bill submitted by owner',
    rating: 4.5,
    reviews: 19,
    amenities: ['Attached Bath', '24x7 Water', 'Parking'],
    availableFrom: 'Immediate',
    landmarks: ['800m from Godoli Naka', '1.8 km from Yashoda Technical Campus', '350m from D-Mart Road'],
    houseRules: ['Two-wheeler parking free', 'Electricity metered separately', 'Students preferred'],
    owner: { name: 'Vikram Jadhav', responseTime: '~20 mins', verified: true },
    isPopular: false,
    isRecent: true,
    addedLabel: '3h ago',
    photos: defaultPhotos('rm-4', 'Single Room', 'Rooms'),
  },
  {
    id: 'rm-6',
    title: "Scholar's Nest Double PG",
    category: 'PG',
    roomType: 'Double Sharing',
    filterType: 'Double Sharing',
    locality: 'Sadar Bazar',
    nearCollege: 'YCIS College',
    price: 5200,
    deposit: 5000,
    brokerage: 0,
    maintenance: 0,
    vacancy: 2,
    gender: 'Boys',
    furnishing: 'Fully Furnished',
    distance: 0.8,
    verified: true,
    verificationNote: 'Phone verified · Electricity bill submitted by owner',
    rating: 4.7,
    reviews: 41,
    amenities: ['Wi-Fi', 'Attached Bath', 'Tiffin / Mess', '24x7 Water', 'Power Backup'],
    availableFrom: 'Immediate',
    landmarks: ['250m from YCIS Library', '500m from Sadar Bazar Bus Stop', '400m from Study Hall'],
    houseRules: ['Study table & locker per bed', 'High-speed fiber Wi-Fi included', 'Quiet hours after 11 PM'],
    owner: { name: 'Sandeep Pawar', responseTime: '~8 mins', verified: true },
    isPopular: false,
    isRecent: true,
    addedLabel: '2h ago',
    photos: defaultPhotos('rm-6', 'Double Sharing', 'PG'),
  },
  {
    id: 'rm-7',
    title: 'Kshitij Corner 1 BHK',
    category: 'Flat',
    roomType: '1 BHK',
    filterType: '1 BHK Flat',
    locality: 'Powai Naka',
    nearCollege: 'Shivaji College',
    price: 9200,
    deposit: 18000,
    brokerage: 0,
    maintenance: 400,
    vacancy: 2,
    gender: 'Co-living',
    furnishing: 'Fully Furnished',
    distance: 1.0,
    verified: true,
    verificationNote: 'Phone verified · Electricity bill submitted by owner',
    rating: 4.6,
    reviews: 16,
    amenities: ['Wi-Fi', 'Attached Bath', '24x7 Water', 'Parking'],
    availableFrom: 'Immediate',
    landmarks: ['400m from Powai Naka Statue', '650m from Shivaji College', '300m from Main Market'],
    houseRules: ['Zero brokerage direct owner', 'Washing machine & fridge included', 'No sub-letting'],
    owner: { name: 'Prakash Shinde', responseTime: '~15 mins', verified: true },
    isPopular: false,
    isRecent: true,
    addedLabel: '5h ago',
    photos: defaultPhotos('rm-7', '1 BHK', 'Flat'),
  },
];
export type MessDiet = 'Veg' | 'Non-Veg' | 'Veg & Non-Veg';

export interface MessListing {
  id: string;
  name: string;
  locality: string;
  postedBy: 'Mess Owner' | 'Customer';
  diet: MessDiet;
  timings: string;
  dailyRate: number;
  tiffinRate: number;
  menuHighlight: string;
  rating: number;
  reviews: number;
  addedLabel: string;
  photos: ListingPhoto[];
}

export const FILTER_ROOM_TYPES = [
  'Room / 1 RK',
  '1 BHK Flat',
  '2 BHK Flat',
  'Single PG',
  'Double Sharing',
  'Triple Sharing',
];
export const FILTER_PREFERRED = ['Any', 'Boys', 'Girls', 'Co-living', 'Family'];
export const FILTER_FURNISHING = ['Fully Furnished', 'Semi-Furnished', 'Unfurnished'];
export const FILTER_DISTANCES: Array<{ label: string; val: number | 'Any' }> = [
  { label: 'Within 1 km', val: 1 },
  { label: 'Within 3 km', val: 3 },
  { label: 'Within 5 km', val: 5 },
  { label: 'Any', val: 'Any' },
];
export const FILTER_AMENITIES = [
  'Wi-Fi',
  'Attached Bath',
  'Tiffin / Mess',
  '24x7 Water',
  'Parking',
  'Power Backup',
];
export const BUDGET_STEPS = [3500, 5000, 7500, 10000, 13000, 16000];
export const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];
export const RATING_TAGS = [
  'Clean Room',
  'Verified Owner',
  '24x7 Water',
  'Safe Locality',
  'Value for Money',
  'Quiet Area',
];

export const INITIAL_MESSES: MessListing[] = [
  {
    id: 'ms-1',
    name: 'Annapurna Gharghuti Mess',
    locality: 'Sadar Bazar',
    postedBy: 'Mess Owner',
    diet: 'Veg',
    timings: '12:00 PM – 3:00 PM · 7:30 PM – 10:00 PM',
    dailyRate: 85,
    tiffinRate: 2600,
    menuHighlight: '3 Chapati, 2 Bhaji, Varun-Bhat, Papad, Salad',
    rating: 4.8,
    reviews: 64,
    addedLabel: 'Verified',
    photos: [
      { id: 'ms1-p1', label: 'Daily Pure Veg Thali', kind: 'thali', uploadedBy: 'Mess Owner' },
      { id: 'ms1-p2', label: '3-Box Monthly Tiffin', kind: 'tiffin', uploadedBy: 'Mess Owner' },
    ],
  },
  {
    id: 'ms-2',
    name: 'Satari Swad Khanaval & Mess',
    locality: 'Powai Naka',
    postedBy: 'Mess Owner',
    diet: 'Veg & Non-Veg',
    timings: '11:30 AM – 3:30 PM · 7:00 PM – 10:30 PM',
    dailyRate: 110,
    tiffinRate: 3200,
    menuHighlight: 'Bhakri / Chapati, Veg & Wed/Sun Chicken Thali',
    rating: 4.7,
    reviews: 49,
    addedLabel: 'Popular',
    photos: [
      { id: 'ms2-p1', label: 'Special Satari Thali', kind: 'curry', uploadedBy: 'Mess Owner' },
      { id: 'ms2-p2', label: 'Regular Veg Plate', kind: 'thali', uploadedBy: 'Mess Owner' },
    ],
  },
  {
    id: 'ms-3',
    name: 'YCIS Student Tiffin Center',
    locality: 'Sadar Bazar',
    postedBy: 'Customer',
    diet: 'Veg',
    timings: '12:30 PM – 2:30 PM · 8:00 PM – 9:45 PM',
    dailyRate: 75,
    tiffinRate: 2300,
    menuHighlight: 'Unlimited Rice, 4 Phulka, Dry & Gravy Sabzi',
    rating: 4.6,
    reviews: 31,
    addedLabel: '2h ago',
    photos: [
      { id: 'ms3-p1', label: 'Packed Student Tiffin', kind: 'tiffin', uploadedBy: 'Customer' },
      { id: 'ms3-p2', label: 'Lunch Thali Today', kind: 'thali', uploadedBy: 'Customer' },
    ],
  },
  {
    id: 'ms-4',
    name: 'Sahyadri Non-Veg & Egg Mess',
    locality: 'Godoli',
    postedBy: 'Mess Owner',
    diet: 'Non-Veg',
    timings: '12:00 PM – 3:00 PM · 7:30 PM – 10:30 PM',
    dailyRate: 130,
    tiffinRate: 3600,
    menuHighlight: 'Egg Curry / Chicken Rassa, 2 Jowar Bhakri, Indrayani Rice',
    rating: 4.8,
    reviews: 42,
    addedLabel: '1d ago',
    photos: [
      { id: 'ms4-p1', label: 'Non-Veg Curry & Bhakri', kind: 'curry', uploadedBy: 'Mess Owner' },
      { id: 'ms4-p2', label: 'Tiffin Box Delivery', kind: 'tiffin', uploadedBy: 'Mess Owner' },
    ],
  },
  {
    id: 'ms-5',
    name: 'Mauli Pure Veg Dining Hall',
    locality: 'Shahupuri',
    postedBy: 'Customer',
    diet: 'Veg',
    timings: '12:00 PM – 2:45 PM · 7:30 PM – 9:45 PM',
    dailyRate: 90,
    tiffinRate: 2750,
    menuHighlight: 'Home-style Maharashtrian Thali + Sunday Sweet',
    rating: 4.9,
    reviews: 58,
    addedLabel: 'Top Rated',
    photos: [
      { id: 'ms5-p1', label: 'Sunday Sweet Thali', kind: 'thali', uploadedBy: 'Customer' },
      { id: 'ms5-p2', label: 'Steel Tiffin Service', kind: 'tiffin', uploadedBy: 'Customer' },
    ],
  },
];