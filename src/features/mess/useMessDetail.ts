import { useEffect, useState } from 'react';
import { useAuthStore } from '@/src/store/authStore';
import { useFilterStore } from '@/src/store/filterStore';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { messApi } from './messApi';
import { isMessListingId, type MessDetailListing } from './types';

export function useMessDetail(id: string | null) {
  const session = useAuthStore((s) => s.user);
  const messRevision = useFilterStore((s) => s.messDiscoveryRevision);
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{
    id: string | null;
    session: typeof session;
    data?: MessDetailListing;
    loading: boolean;
    error?: string;
    invalid?: boolean;
  }>({ id, session, loading: Boolean(id) });

  useEffect(() => {
    let active = true;
    const isCurrent = () =>
      active &&
      useAuthStore.getState().user === session &&
      useFilterStore.getState().messDiscoveryRevision === messRevision &&
      useFilterStore.getState().selectedMessId === id;
    if (!id) {
      setState({ id, session, loading: false });
    } else if (!isMessListingId(id)) {
      setState({
        id,
        session,
        loading: false,
        invalid: true,
        error: 'Invalid mess listing. Return to the mess list.',
      });
    } else {
      setState({ id, session, loading: true });
      void messApi
        .detail(id)
        .then((data) => {
          if (isCurrent()) setState({ id, session, data, loading: false });
        })
        .catch((error) => {
          if (!isCurrent()) return;
          if (isGraphQLApiError(error) && error.errorCode === 'NOT_FOUND') {
            const store = useFilterStore.getState();
            store.openMessDetail(null);
            store.refreshMessDiscovery('Mess listing unavailable');
            return;
          }
          let message = 'Unable to load mess details. Please retry.';
          if (isGraphQLApiError(error)) {
            if (error.errorCode === 'UNAUTHENTICATED' || error.httpStatus === 401) {
              message = 'Your session has expired. Please log in again.';
            } else if (error.isNetworkError) {
              message = 'Unable to load mess details. Check your connection and retry.';
            } else if (error.errorCode === 'VALIDATION_ERROR') {
              message = 'Invalid mess listing. Return to the mess list.';
            }
          }
          setState({ id, session, loading: false, error: message });
        });
    }
    return () => {
      active = false;
    };
  }, [id, session, revision, messRevision]);

  const current =
    state.id === id && state.session === session ? state : { id, session, loading: Boolean(id) };
  return { ...current, retry: () => setRevision((value) => value + 1) };
}
