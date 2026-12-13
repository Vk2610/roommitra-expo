import { useEffect, useState } from 'react';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { useFilterStore } from '@/src/store/filterStore';
import { messApi } from './messApi';
import { DIET_FILTER_VALUES, type MessDietFilter, type MessSearchListing } from './types';

interface DiscoveryState {
  key: string;
  items: MessSearchListing[];
  loading: boolean;
  error: string | null;
  validationError: boolean;
}

export function useMessDiscovery(city: string, query: string, diet: MessDietFilter) {
  const session = useAuthStore((s) => s.user?.id ?? null);
  const discoveryRevision = useFilterStore((s) => s.messDiscoveryRevision);
  const search = query.trim();
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [revision, setRevision] = useState(0);
  const key = JSON.stringify([session, city.trim(), search, diet]);
  const [state, setState] = useState<DiscoveryState>({
    key,
    items: [],
    loading: true,
    error: null,
    validationError: false,
  });

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    setState({ key, items: [], loading: true, error: null, validationError: false });

    // Invalidate the previous request immediately on input changes, even during debounce.
    if (search !== debouncedSearch)
      return () => {
        active = false;
      };

    void messApi
      .search({
        city: city.trim() || null,
        query: debouncedSearch || null,
        dietType: DIET_FILTER_VALUES[diet],
      })
      .then((items) => {
        if (active) setState({ key, items, loading: false, error: null, validationError: false });
      })
      .catch((error) => {
        if (!active) return;
        let message = 'Unable to load mess listings';
        let validationError = false;
        if (isGraphQLApiError(error)) {
          if (error.errorCode === 'VALIDATION_ERROR') {
            validationError = true;
            message = 'Please adjust your search text. Retry will select All diets.';
          } else if (error.errorCode === 'UNAUTHENTICATED' || error.httpStatus === 401) {
            message = 'Your session has expired. Please log in again.';
          } else if (error.isNetworkError) {
            message = 'Unable to load mess listings. Check your connection and retry.';
          }
        }
        setState({ key, items: [], loading: false, error: message, validationError });
      });
    return () => {
      active = false;
    };
  }, [key, city, search, diet, debouncedSearch, revision, discoveryRevision]);

  // Do not render records from the previous city/filter/session before the effect runs.
  const current =
    state.key === key
      ? state
      : { key, items: [], loading: true, error: null, validationError: false };
  return {
    ...current,
    refresh: () => {
      if (current.validationError) useFilterStore.getState().setMessDietFilter('All');
      setRevision((value) => value + 1);
    },
  };
}
