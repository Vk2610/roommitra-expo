import { useEffect } from 'react';
import { type Href, router } from 'expo-router';
import { canAccessMessPosting } from '@/src/features/mess/messAuthorization';
import { PostMessScreen } from '@/src/features/mess/PostMessScreen';
import { usePostMessSubmission } from '@/src/features/mess/usePostMessSubmission';
import { useAuthStore } from '@/src/store/authStore';

export default function PostMessRoute() {
  const submit = usePostMessSubmission();
  const isHydrated = useAuthStore(s => s.isHydrated);
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const isGuest = useAuthStore(s => s.isGuest);
  const session = useAuthStore(s => s.user?.id ?? 'signed-out');

  const access = canAccessMessPosting({
    isHydrated,
    isAuthenticated,
    isGuest,
  });

  useEffect(() => {
    if (access.redirectTo) {
      router.replace(access.redirectTo as Href);
    }
  }, [access.redirectTo]);

  if (!access.allowed) {
    return null;
  }

  return <PostMessScreen key={session} onSubmit={submit} />;
}
