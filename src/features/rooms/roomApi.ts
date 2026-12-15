import { GraphQLApiError, graphqlRequest } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import type { RoomListing, PropertyCategory } from '@/src/data/sataraData';
import type { RoomFilters, CategoryFilter, SortMode } from '@/src/store/filterStore';
export type CreateRoomCategory = 'ROOMS' | 'FLAT' | 'PG' | 'HOSTEL';
export type CreateRoomType =
  | 'ONE_RK'
  | 'SINGLE_ROOM'
  | 'ONE_BHK'
  | 'TWO_BHK'
  | 'SINGLE_PG'
  | 'DOUBLE_SHARING'
  | 'TRIPLE_SHARING'
  | 'HOSTEL_BED';
export type CreateRoomPricingMode = 'PER_HEAD' | 'TOTAL_UNIT';
export type CreateRoomPreferredFor = 'ANY' | 'BOYS' | 'GIRLS' | 'CO_LIVING' | 'FAMILY';
export type CreateRoomFurnishing = 'FULLY_FURNISHED' | 'SEMI_FURNISHED' | 'UNFURNISHED';

export interface CreateRoomPhotoInput {
  imageUrl: string;
  label: string;
  isCover?: boolean;
}

export interface CreateRoomInput {
  isOwner: boolean;
  electricityBillToken?: string;
  title: string;
  category: CreateRoomCategory;
  roomType: CreateRoomType;
  city: string;
  locality: string;
  nearCollege?: string;
  pricingMode: CreateRoomPricingMode;
  totalMonthlyRent?: number;
  monthlyRent?: number;
  securityDeposit: number;
  brokerageCharge?: number;
  maintenanceCharge?: number;
  otherCharges?: number;
  maxOccupancy: number;
  availableOccupancy: number;
  preferredFor: CreateRoomPreferredFor;
  furnishing: CreateRoomFurnishing;
  amenities: string[];
  landmarks?: string[];
  houseRules?: string[];
  availableFrom: string;
  minRentalMonths?: number;
  approxLat: number;
  approxLng: number;
  exactAddress: string;
  photos: CreateRoomPhotoInput[];
  idempotencyKey: string;
}

export interface UpdateRoomInput {
  title?: string;
  pricingMode?: CreateRoomPricingMode;
  totalMonthlyRent?: number;
  monthlyRent?: number;
  securityDeposit?: number;
  brokerageCharge?: number;
  maintenanceCharge?: number;
  maxOccupancy?: number;
  availableOccupancy?: number;
  furnishing?: CreateRoomFurnishing;
  amenities?: string[];
  availableFrom?: string;
  houseRules?: string[];
}

export interface Cost { firstMonthRent:number; securityDeposit:number; brokerageCharge:number; maintenanceCharge:number; otherCharges:number; estimatedTotalUpfront:number; disclaimer:string }
export interface MapRoomPin {
 id:string; title:string; roomType:string; locality:string; pricingMode:CreateRoomPricingMode;
 totalMonthlyRent:number; perHeadRent:number; monthlyRent:number; maxOccupancy:number; availableOccupancy:number;
 distanceKm:number; approxLat:number; approxLng:number; coverPhotoUrl:string;
}
export interface ApiRoom {
 id:string; title:string; category:'ROOMS'|'FLAT'|'PG'|'HOSTEL'; roomType:string; postedByRole?:'OWNER'|'TENANT'|null; city:string; locality:string; nearCollege:string|null;
 pricingMode:'PER_HEAD'|'TOTAL_UNIT'; totalMonthlyRent:number; perHeadRent:number; monthlyRent:number; securityDeposit:number; brokerageCharge:number; maintenanceCharge:number; otherCharges:number;
 maxOccupancy:number; availableOccupancy:number; preferredFor:string; furnishing:string; amenities:string[]; landmarks:string[]; houseRules:string[]; availableFrom:string; minRentalMonths:number|null; approxLat?:number|null; approxLng?:number|null; exactAddress:string|null; distanceKm:number|null; verified:boolean; verificationNote:string; avgRating:number; reviewCount:number; status:string; isSaved:boolean; createdAt:string; updatedAt?:string|null;
 owner:{id:string;name:string;responseTimeLabel:string|null;phoneVerified:boolean;contactPhone:string|null};
 photos:{id:string;imageUrl:string;label:string;uploadedBy:'OWNER'|'TENANT';isCover:boolean;displayOrder:number}[];
}
const fields = `id title category roomType postedByRole city locality nearCollege pricingMode totalMonthlyRent perHeadRent monthlyRent securityDeposit brokerageCharge maintenanceCharge otherCharges maxOccupancy availableOccupancy preferredFor furnishing amenities landmarks houseRules availableFrom minRentalMonths approxLat approxLng exactAddress distanceKm verified verificationNote avgRating reviewCount status isSaved createdAt updatedAt owner { id name responseTimeLabel phoneVerified contactPhone } photos { id imageUrl label uploadedBy isCover displayOrder }`;
const costFields = 'firstMonthRent securityDeposit brokerageCharge maintenanceCharge otherCharges estimatedTotalUpfront disclaimer';
const hybrid = () => ({requiresAuth:useAuthStore.getState().isAuthenticated});
export const category = (c: CategoryFilter) =>
  ({ All: 'ALL', Rooms: 'ROOMS', Flat: 'FLAT', PG: 'PG', Hostel: 'HOSTEL' }[c]);

const ROOM_TYPE_ENUM_MAP: Record<string, CreateRoomType> = {
  'Room / 1 RK': 'ONE_RK',
  ONE_RK: 'ONE_RK',
  'Single Room': 'SINGLE_ROOM',
  SINGLE_ROOM: 'SINGLE_ROOM',
  '1 BHK Flat': 'ONE_BHK',
  ONE_BHK: 'ONE_BHK',
  '2 BHK Flat': 'TWO_BHK',
  TWO_BHK: 'TWO_BHK',
  'Single PG': 'SINGLE_PG',
  SINGLE_PG: 'SINGLE_PG',
  'Double Sharing': 'DOUBLE_SHARING',
  DOUBLE_SHARING: 'DOUBLE_SHARING',
  'Triple Sharing': 'TRIPLE_SHARING',
  TRIPLE_SHARING: 'TRIPLE_SHARING',
  'Hostel Bed': 'HOSTEL_BED',
  HOSTEL_BED: 'HOSTEL_BED',
};

const PREFERRED_FOR_ENUM_MAP: Record<string, CreateRoomPreferredFor> = {
  Any: 'ANY',
  ANY: 'ANY',
  Boys: 'BOYS',
  BOYS: 'BOYS',
  Girls: 'GIRLS',
  GIRLS: 'GIRLS',
  Family: 'FAMILY',
  FAMILY: 'FAMILY',
  'Co-living': 'CO_LIVING',
  CO_LIVING: 'CO_LIVING',
};

const FURNISHING_ENUM_MAP: Record<string, CreateRoomFurnishing> = {
  'Fully Furnished': 'FULLY_FURNISHED',
  FULLY_FURNISHED: 'FULLY_FURNISHED',
  'Semi-Furnished': 'SEMI_FURNISHED',
  SEMI_FURNISHED: 'SEMI_FURNISHED',
  Unfurnished: 'UNFURNISHED',
  UNFURNISHED: 'UNFURNISHED',
};

const SORT_BY_ENUM_MAP: Record<SortMode, 'RELEVANCE' | 'NEWEST' | 'PRICE_ASC' | 'PRICE_DESC' | 'TOP_RATED'> = {
  relevance: 'RELEVANCE',
  newest: 'NEWEST',
  'price-asc': 'PRICE_ASC',
  'price-desc': 'PRICE_DESC',
  rating: 'TOP_RATED',
};

function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function searchInput(
  city: string,
  query: string,
  cat: CategoryFilter,
  f: RoomFilters,
  sort: SortMode
) {
  const cleanCity = city.trim();
  const cleanQuery = query.trim();

  const mappedRoomTypes = Array.from(
    new Set(f.roomTypes.map(x => ROOM_TYPE_ENUM_MAP[x]).filter(Boolean))
  );
  const mappedFurnishing = Array.from(
    new Set(f.furnishing.map(x => FURNISHING_ENUM_MAP[x]).filter(Boolean))
  );
  const mappedAmenities = Array.from(
    new Set(f.amenities.map(x => x.trim()).filter(Boolean))
  );

  const availableByDate =
    f.availability === 'Available Now'
      ? formatLocalIsoDate(new Date())
      : /^\d{4}-\d{2}-\d{2}$/.test(f.availability)
        ? f.availability
        : undefined;

  return {
    city: cleanCity || undefined,
    query: cleanQuery || undefined,
    category: category(cat),
    maxMonthlyRent:
      f.maxBudget > 0 && f.maxBudget < 15000 ? Math.round(f.maxBudget) : undefined,
    maxSecurityDeposit:
      f.maxSecurityDeposit !== null && f.maxSecurityDeposit >= 0
        ? Math.round(f.maxSecurityDeposit)
        : undefined,
    maxBrokerage:
      f.maxBrokerage !== null && f.maxBrokerage >= 0
        ? Math.round(f.maxBrokerage)
        : undefined,
    roomTypes: mappedRoomTypes.length > 0 ? mappedRoomTypes : undefined,
    preferredFor: PREFERRED_FOR_ENUM_MAP[f.preferredFor] ?? 'ANY',
    furnishing: mappedFurnishing.length > 0 ? mappedFurnishing : undefined,
    maxDistanceKm: f.maxDistance === 'Any' ? undefined : f.maxDistance,
    amenities: mappedAmenities.length > 0 ? mappedAmenities : undefined,
    verifiedOnly: Boolean(f.verifiedOnly),
    availableOnly: Boolean(f.availableOnly),
    availableByDate,
    sortBy: SORT_BY_ENUM_MAP[sort] ?? 'RELEVANCE',
    limit: 20,
    offset: 0,
  };
}
export const roomApi = {
 home:(city:string,cat:CategoryFilter)=>graphqlRequest<{homeFeed:{within3KmCount:number;totalActiveCount:number;exploreNearYou:ApiRoom[];popularListings:ApiRoom[];recentlyAdded:ApiRoom[]}}>(`query($city:String!,$category:PropertyCategory){homeFeed(city:$city,category:$category){within3KmCount totalActiveCount exploreNearYou{${fields}} popularListings{${fields}} recentlyAdded{${fields}}}}`,{city,category:category(cat)},hybrid()),
 search:(input:ReturnType<typeof searchInput>)=>graphqlRequest<{searchRooms:{items:ApiRoom[];totalCount:number;hasMore:boolean}}>(`query($input:RoomSearchInput!){searchRooms(input:$input){items{${fields}} totalCount hasMore}}`,{input},hybrid()),
 detail:(id:string)=>graphqlRequest<{roomDetail:{listing:ApiRoom;movingInCost:Cost}}>(`query($id:ID!){roomDetail(id:$id){listing{${fields}} movingInCost{${costFields}}}}`,{id},hybrid()),
 movingInCostEstimate:(listingId:string)=>graphqlRequest<{movingInCostEstimate:Cost},{listingId:string}>(`query MovingInCostEstimate($listingId:ID!){movingInCostEstimate(listingId:$listingId){${costFields}}}`,{listingId},hybrid()),
 areas:(city:string)=>graphqlRequest<{popularAreas:{name:string;subtitle:string;activeListingCount:number}[]}>('query($city:String!){popularAreas(city:$city){name subtitle activeListingCount}}',{city}),
 mapRooms:(city:string,radiusKm=3.0,filters?:ReturnType<typeof searchInput>)=>graphqlRequest<{mapRooms:MapRoomPin[]},{city:string;radiusKm:number;filters?:ReturnType<typeof searchInput>}>('query MapRooms($city:String!,$radiusKm:Float,$filters:RoomSearchInput){mapRooms(city:$city,radiusKm:$radiusKm,filters:$filters){id title roomType locality pricingMode totalMonthlyRent perHeadRent monthlyRent maxOccupancy availableOccupancy distanceKm approxLat approxLng coverPhotoUrl}}',{city,radiusKm,...(filters?{filters}:{})},{requiresAuth:false}),
 history:()=>graphqlRequest<{recentSearches:string[]}>('query{recentSearches}',undefined,{requiresAuth:true}),
 clearHistory:()=>graphqlRequest<{clearRecentSearches:boolean}>('mutation{clearRecentSearches}',undefined,{requiresAuth:true}),
 wishlist:()=>graphqlRequest<{myWishlist:ApiRoom[]}>(`query{myWishlist{${fields}}}`,undefined,{requiresAuth:true}),
 myListings:()=>graphqlRequest<{myListings:ApiRoom[]}>(`query MyListings{myListings{${fields}}}`,undefined,{requiresAuth:true}),
 toggle:(listingId:string)=>graphqlRequest<{toggleWishlist:{listingId:string;isSaved:boolean;totalSavedCount:number}}>('mutation($listingId:ID!){toggleWishlist(listingId:$listingId){listingId isSaved totalSavedCount}}',{listingId},{requiresAuth:true}),
 createRoomListing:(input:CreateRoomInput)=>graphqlRequest<{createRoomListing:ApiRoom},{input:CreateRoomInput}>(`mutation CreateRoomListing($input:CreateRoomInput!){createRoomListing(input:$input){${fields}}}`,{input},{requiresAuth:true}),
 updateRoomListing:(id:string,input:UpdateRoomInput)=>graphqlRequest<{updateRoomListing:ApiRoom},{id:string;input:UpdateRoomInput}>(`mutation UpdateRoomListing($id:ID!,$input:UpdateRoomInput!){updateRoomListing(id:$id,input:$input){${fields}}}`,{id,input},{requiresAuth:true}),
 updateRoomOccupancy:(id:string,availableOccupancy:number,maxOccupancy?:number)=>graphqlRequest<{updateRoomOccupancy:ApiRoom},{id:string;availableOccupancy:number;maxOccupancy?:number}>(`mutation UpdateRoomOccupancy($id:ID!,$availableOccupancy:Int!,$maxOccupancy:Int){updateRoomOccupancy(id:$id,availableOccupancy:$availableOccupancy,maxOccupancy:$maxOccupancy){${fields}}}`,{id,availableOccupancy,...(maxOccupancy!==undefined?{maxOccupancy}:{})},{requiresAuth:true}),
 markRoomUnavailable:(id:string)=>graphqlRequest<{markRoomUnavailable:ApiRoom},{id:string}>(`mutation MarkRoomUnavailable($id:ID!){markRoomUnavailable(id:$id){${fields}}}`,{id},{requiresAuth:true}),
};
const TO_ROOM_CATEGORY: Record<ApiRoom['category'], PropertyCategory> = {
  ROOMS: 'Rooms',
  FLAT: 'Flat',
  PG: 'PG',
  HOSTEL: 'Hostel',
};

const uuid = (value: unknown): value is string => typeof value === 'string' &&
 /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

// OwnerSummary.id is ID! in the backend. Invalid/missing runtime identity stays unknown.
export function roomOwnerId(room: Pick<ApiRoom, 'owner'> | null | undefined): string | null {
 const id = room?.owner?.id;
 return uuid(id) ? id : null;
}

export function readCreatedRoom(value: unknown, expectedOwnerId: string | null): ApiRoom {
 const invalid = (): never => {
  throw new GraphQLApiError('Publication could not be confirmed. Retry with the same listing details.', {
   errorCode: 'INTERNAL_ERROR',
  });
 };
 const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
 const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
 const integer = (v: unknown): v is number => number(v) && Number.isInteger(v) && v >= 0 && v <= 2147483647;
 const textOrNull = (v: unknown) => v === null || typeof v === 'string';
 const texts = (v: unknown) => Array.isArray(v) && v.every(s => typeof s === 'string');
 const timestamp = (v: unknown) => typeof v === 'string' && Number.isFinite(Date.parse(v));
 if (!record(value)) return invalid();
 const r = value;
 if (!uuid(r.id) || !uuid(expectedOwnerId) ||
  !['title','city','locality','verificationNote'].every(k => typeof r[k] === 'string') ||
  !['ROOMS','FLAT','PG','HOSTEL'].includes(r.category as string) ||
  !['ONE_RK','SINGLE_ROOM','ONE_BHK','TWO_BHK','SINGLE_PG','DOUBLE_SHARING','TRIPLE_SHARING','HOSTEL_BED'].includes(r.roomType as string) ||
  !['OWNER','TENANT'].includes(r.postedByRole as string) ||
  !['PER_HEAD','TOTAL_UNIT'].includes(r.pricingMode as string) ||
  !['ANY','BOYS','GIRLS','CO_LIVING','FAMILY'].includes(r.preferredFor as string) ||
  !['FULLY_FURNISHED','SEMI_FURNISHED','UNFURNISHED'].includes(r.furnishing as string) ||
  !['AVAILABLE','BOOKED_UNAVAILABLE','SUSPENDED','DELETED'].includes(r.status as string) ||
  !['totalMonthlyRent','perHeadRent','monthlyRent','securityDeposit','brokerageCharge','maintenanceCharge','otherCharges','maxOccupancy','availableOccupancy','reviewCount'].every(k => integer(r[k])) ||
  (r.maxOccupancy as number) < 1 || (r.availableOccupancy as number) > (r.maxOccupancy as number) ||
  !number(r.avgRating) || r.avgRating < 0 || r.avgRating > 5 ||
  !number(r.approxLat) || !number(r.approxLng) ||
  !(r.distanceKm === null || number(r.distanceKm)) ||
  !textOrNull(r.nearCollege) || !textOrNull(r.exactAddress) ||
  !(r.minRentalMonths === null || (integer(r.minRentalMonths) && r.minRentalMonths >= 1)) ||
  typeof r.availableFrom !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.availableFrom) ||
  !timestamp(r.availableFrom) || !timestamp(r.createdAt) || !timestamp(r.updatedAt) ||
  typeof r.verified !== 'boolean' || typeof r.isSaved !== 'boolean' ||
  !texts(r.amenities) || !texts(r.landmarks) || !texts(r.houseRules) ||
  !record(r.owner) || r.owner.id !== expectedOwnerId ||
  typeof r.owner.name !== 'string' || typeof r.owner.phoneVerified !== 'boolean' ||
  !textOrNull(r.owner.responseTimeLabel) || !textOrNull(r.owner.contactPhone) ||
  !Array.isArray(r.photos)) return invalid();
 const photoIds = new Set<string>();
 for (const photo of r.photos as unknown[]) {
  if (!record(photo) || !uuid(photo.id) || photoIds.has(photo.id) ||
   typeof photo.imageUrl !== 'string' || typeof photo.label !== 'string' ||
   !['OWNER','TENANT'].includes(photo.uploadedBy as string) ||
   typeof photo.isCover !== 'boolean' || !integer(photo.displayOrder)) return invalid();
  photoIds.add(photo.id);
 }
 return value as unknown as ApiRoom;
}

export function toRoom(r:ApiRoom):RoomListing {
 return {id:r.id,title:r.title,category:TO_ROOM_CATEGORY[r.category],roomType:r.roomType.replaceAll('_',' '),filterType:r.roomType,locality:r.locality,nearCollege:r.nearCollege??'',price:r.perHeadRent,deposit:r.securityDeposit,brokerage:r.brokerageCharge,maintenance:r.maintenanceCharge,vacancy:r.availableOccupancy,gender:({BOYS:'Boys',GIRLS:'Girls',FAMILY:'Family',CO_LIVING:'Co-living',ANY:'Co-living'} as const)[r.preferredFor as 'BOYS']??'Co-living',furnishing:({FULLY_FURNISHED:'Fully Furnished',SEMI_FURNISHED:'Semi-Furnished',UNFURNISHED:'Unfurnished'} as const)[r.furnishing as 'UNFURNISHED'],distance:r.distanceKm??0,verified:r.verified,verificationNote:r.verificationNote,rating:r.avgRating,reviews:r.reviewCount,amenities:r.amenities,availableFrom:r.availableFrom,landmarks:r.landmarks,houseRules:r.houseRules,owner:{id:roomOwnerId(r),name:r.owner.name,responseTime:r.owner.responseTimeLabel??'',verified:r.owner.phoneVerified},isPopular:false,isRecent:false,addedLabel:'',photos:r.photos.slice().sort((a,b)=>Number(b.isCover)-Number(a.isCover)||a.displayOrder-b.displayOrder).map(p=>({id:p.id,label:p.label,url:p.imageUrl,kind:'room',uploadedBy:p.uploadedBy==='OWNER'?'Owner':'Tenant'}))};
}
