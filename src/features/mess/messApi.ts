import { router } from 'expo-router';
import { GraphQLApiError, graphqlRequest, isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import {
  isMessListingId,
  type MessDetailListing,
  type MessSearchListing,
  type SearchMessesVariables,
} from './types';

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

async function authenticatedMessRequest<TData, TVariables extends object>(
  query: string,
  variables: TVariables
): Promise<TData> {
  const session = useAuthStore.getState().user;
  try {
    return await graphqlRequest<TData, TVariables>(
      query,
      variables,
      // Handle both GraphQL UNAUTHENTICATED and pre-GraphQL HTTP 401 here.
      { requiresAuth: true, skipUnauthenticatedHandler: true }
    );
  } catch (error) {
    if (
      isGraphQLApiError(error) &&
      (error.errorCode === 'UNAUTHENTICATED' || error.httpStatus === 401) &&
      useAuthStore.getState().user === session
    ) {
      try {
        await useAuthStore.getState().clearSessionLocal();
      } finally {
        router.replace('/login');
      }
    }
    throw error;
  }
}

export const messApi = {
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
