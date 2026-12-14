import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { invalidateRoomResources } from '../rooms/useRoomResource';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { useAuthStore } from '@/src/store/authStore';
import { inboxApi } from './inboxApi';
import { useInboxResource } from './inboxResource';
import type { ApiRoom } from '../rooms/roomApi';
export function useDirectEnquiry(listing: ApiRoom | undefined, routeId: string) {
  const owner = useAuthStore((s) => s.user);
  const [loading, setLoading] = useState(false),
    [error, setError] = useState<string | null>(null);
  const busy = useRef(false),
    life = useRef(0),
    current = useRef({ owner, routeId });
  current.current = { owner, routeId };
  useEffect(() => {
    life.current++;
    busy.current = false;
    setLoading(false);
    setError(null);
    return () => {
      life.current++;
    };
  }, [owner, routeId]);
  const start = async () => {
    if (busy.current) return;
    if (!owner || !useAuthStore.getState().isAuthenticated) {
      router.push('/login');
      return;
    }
    if (!listing || listing.postedByUserId === owner.id) return;
    if (listing.status === 'SUSPENDED') {
      setError('Listing unavailable.');
      return;
    }
    const generation = life.current;
    const valid = () =>
      life.current === generation &&
      current.current.owner === owner &&
      current.current.routeId === routeId &&
      useAuthStore.getState().user === owner &&
      useAuthStore.getState().isAuthenticated;
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const conversation = await inboxApi.start(listing.id);
      if (!valid()) return;
      useInboxResource.getState().select(owner, conversation);
      useInboxResource.getState().invalidate();
      Alert.alert(
        'Conversation available in Inbox',
        'Chat Thread is not available yet. You can view this enquiry in Inbox.',
        [
          { text: 'Stay here' },
          {
            text: 'Open Inbox',
            onPress: () => {
              if (valid()) router.push('/inbox');
            },
          },
        ]
      );
    } catch (e) {
      if (valid() && isGraphQLApiError(e) && e.errorCode === 'NOT_FOUND') invalidateRoomResources();
      if (valid()) setError(e instanceof Error ? e.message : 'Unable to start enquiry.');
    } finally {
      if (valid()) {
        busy.current = false;
        setLoading(false);
      }
    }
  };
  return { start, loading, error };
}
