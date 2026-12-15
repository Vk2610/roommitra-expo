import { GraphQLApiError, graphqlRequest } from '@/src/lib/graphqlClient';
import {
  isMessListingId,
  type MessDetailListing,
  type MessSearchListing,
  type SearchMessesVariables,
  type CreateMessInput,
  type CreateMessRequestInput,
  type PostingDietType,
  type CreatedMessListing,
  type MessEnquiry,
  type MessEnquiryVariables,
  type MyMessListing,
  type UpdatedMessListing,
  type UpdateMessInput,
  type UpdateMessVariables,
} from './types';
import { isMockMode } from '@/src/mocks/mockConfig';
import { normalizeCreateMessInput, MessPublicationValidationError } from './messPublication';
import { getSessionRevision } from '@/src/lib/tokenStorage';
import { useAuthStore } from '@/src/store/authStore';
import { normalizeMessEnquiry } from './messEnquiry';
import {
  MessManagementResponseError,
  normalizeUpdateMessInput,
  readMyMessListing,
  readUpdatedMessListing,
} from './messManagement';

export const MY_MESS_LISTINGS_QUERY = `
  query MyMessListings {
    myMessListings {
      id name city locality postedByRole dietType timings dailyRate monthlyTiffinRate
      menuHighlight mealPlans subscriptionDetails contactPhone avgRating reviewCount
      photos { id imageUrl label uploadedBy displayOrder }
      createdAt
    }
  }
`;

// API 4: keep the documented scalar arguments and response selection unchanged.
export const UPDATE_MESS_LISTING_MUTATION = `
  mutation UpdateMessListing(
    $id: ID!, $timings: String, $dailyRate: Int,
    $monthlyTiffinRate: Int, $menuHighlight: String
  ) {
    updateMessListing(
      id: $id, timings: $timings, dailyRate: $dailyRate,
      monthlyTiffinRate: $monthlyTiffinRate, menuHighlight: $menuHighlight
    ) {
      id name city locality postedByRole dietType timings dailyRate monthlyTiffinRate
      menuHighlight avgRating reviewCount createdAt
    }
  }
`;

export const ENQUIRE_MESS_MUTATION = `
  mutation EnquireMess(
    $messId: ID!
    $enquiryType: MessEnquiryType!
    $message: String
    $idempotencyKey: String!
  ) {
    enquireMess(
      messId: $messId
      enquiryType: $enquiryType
      message: $message
      idempotencyKey: $idempotencyKey
    ) {
      id
      messId
      enquiryType
      message
      createdAt
    }
  }
`;

export const SEARCH_MESSES_QUERY = `
  query SearchMesses($city: String, $query: String, $dietType: DietType) {
    searchMesses(city: $city, query: $query, dietType: $dietType) {
      id name city locality postedByRole dietType timings dailyRate
      monthlyTiffinRate menuHighlight avgRating reviewCount
      photos { id imageUrl label uploadedBy displayOrder }
      createdAt
    }
  }
`;

export const MESS_DETAIL_QUERY = `
  query MessDetail($id: ID!) {
    messDetail(id: $id) {
      id name city locality postedByRole dietType timings dailyRate monthlyTiffinRate
      mealPlans menuHighlight subscriptionDetails contactPhone avgRating reviewCount
      photos { id imageUrl label uploadedBy displayOrder }
      createdAt
    }
  }
`;

export const CREATE_MESS_LISTING_MUTATION = `
  mutation CreateMessListing($input: CreateMessInput!) {
    createMessListing(input: $input) {
      id name city locality postedByRole dietType timings dailyRate monthlyTiffinRate
      mealPlans menuHighlight subscriptionDetails contactPhone avgRating reviewCount
      photos { id imageUrl label uploadedBy displayOrder }
      createdAt
    }
  }
`;

async function authenticatedMessRequest<TData, TVariables extends object>(
  query: string,
  variables: TVariables
): Promise<TData> {
  return graphqlRequest<TData, TVariables>(query, variables, { requiresAuth: true });
}

export const messApi = {
  async myListings(): Promise<MyMessListing[]> {
    const session = useAuthStore.getState();
    const revision = getSessionRevision();
    if (!session.isAuthenticated || !session.user)
      throw new GraphQLApiError('Please log in to view your mess listings.', { errorCode: 'UNAUTHENTICATED' });
    const data = await authenticatedMessRequest<{ myMessListings: unknown }, Record<string, never>>(
      MY_MESS_LISTINGS_QUERY,
      {}
    );
    if (
      revision !== getSessionRevision() ||
      !useAuthStore.getState().isAuthenticated ||
      useAuthStore.getState().user !== session.user
    )
      throw new MessManagementResponseError('Session changed. Reload your mess listings.');
    if (!Array.isArray(data?.myMessListings))
      throw new MessManagementResponseError(
        'Invalid My Mess response. Editing is disabled.'
      );
    const listings = data.myMessListings.map((value) => ({
      ...readMyMessListing(value),
      isOwnedByCurrentUser: true as const,
    }));
    if (new Set(listings.map((listing) => listing.id)).size !== listings.length)
      throw new MessManagementResponseError(
        'My Mess returned duplicate listing IDs. Please retry.'
      );
    return listings.sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id)
    );
  },
  async update(id: string, input: UpdateMessInput): Promise<UpdatedMessListing> {
    if (!isMessListingId(id))
      throw new GraphQLApiError('Invalid mess listing ID.', { errorCode: 'VALIDATION_ERROR' });
    let patch: UpdateMessInput;
    try {
      patch = normalizeUpdateMessInput(input);
    } catch (error) {
      throw new GraphQLApiError(error instanceof Error ? error.message : 'Invalid mess updates.', {
        errorCode: 'VALIDATION_ERROR',
      });
    }
    const data = await authenticatedMessRequest<
      { updateMessListing: unknown },
      UpdateMessVariables
    >(UPDATE_MESS_LISTING_MUTATION, { id, ...patch });
    return readUpdatedMessListing(data?.updateMessListing, id, patch);
  },
  async enquire(input: MessEnquiryVariables): Promise<MessEnquiry> {
    let variables: MessEnquiryVariables;
    try {
      variables = normalizeMessEnquiry(input);
    } catch (error) {
      throw new GraphQLApiError(error instanceof Error ? error.message : 'Invalid enquiry.', {
        errorCode: 'VALIDATION_ERROR',
      });
    }
    const data = await authenticatedMessRequest<{ enquireMess: MessEnquiry }, MessEnquiryVariables>(
      ENQUIRE_MESS_MUTATION,
      variables
    );
    const result = data?.enquireMess;
    if (
      !result ||
      !isMessListingId(result.id) ||
      result.messId !== variables.messId ||
      result.enquiryType !== variables.enquiryType ||
      result.message !== (variables.message ?? null) ||
      typeof result.createdAt !== 'string' ||
      !Number.isFinite(Date.parse(result.createdAt))
    ) {
      throw new GraphQLApiError('Enquiry could not be confirmed. Retry with the same message.', {
        errorCode: 'INTERNAL_ERROR',
      });
    }
    return result;
  },
  async create(input: CreateMessInput): Promise<CreatedMessListing> {
    let normalized: CreateMessInput | CreateMessRequestInput;
    try {
      normalized = isMockMode()
        ? normalizeCreateMessInput(input, true)
        : normalizeCreateMessInput(input, false);
    } catch (error) {
      if (error instanceof MessPublicationValidationError)
        throw new GraphQLApiError(error.message, { errorCode: 'VALIDATION_ERROR' });
      throw error;
    }
    const data = await authenticatedMessRequest<
      { createMessListing: unknown },
      { input: CreateMessInput | CreateMessRequestInput }
    >(CREATE_MESS_LISTING_MUTATION, { input: normalized });
    let listing: ReturnType<typeof readMyMessListing>;
    try {
      listing = readMyMessListing(data?.createMessListing);
      if (
        listing.dietType === 'ALL' ||
        (!isMockMode() && listing.postedByRole !== 'MESS_OWNER')
      ) throw new Error('Invalid publication response.');
    } catch {
      throw new GraphQLApiError(
        'Invalid publication response. Retry using the same submission key.',
        { errorCode: 'INTERNAL_ERROR' }
      );
    }
    return { ...listing, dietType: listing.dietType as PostingDietType };
  },
  async search(variables: SearchMessesVariables): Promise<MessSearchListing[]> {
    const data = await authenticatedMessRequest<
      { searchMesses: MessSearchListing[] },
      SearchMessesVariables
    >(SEARCH_MESSES_QUERY, variables);
    return data.searchMesses;
  },
  async detail(id: string): Promise<MessDetailListing> {
    if (!isMessListingId(id))
      throw new GraphQLApiError('Invalid mess listing ID.', { errorCode: 'VALIDATION_ERROR' });
    const data = await authenticatedMessRequest<{ messDetail: MessDetailListing }, { id: string }>(
      MESS_DETAIL_QUERY,
      { id }
    );
    return {
      ...data.messDetail,
      photos: [...data.messDetail.photos].sort((a, b) => a.displayOrder - b.displayOrder),
    };
  },
};
