import { PostMessScreen } from '@/src/features/mess/PostMessScreen';
import { usePostMessSubmission } from '@/src/features/mess/usePostMessSubmission';
import { useAuthStore } from '@/src/store/authStore';

export default function PostMessRoute() {
  const submit = usePostMessSubmission();
  const session = useAuthStore(s => s.user?.id ?? 'signed-out');
  return <PostMessScreen key={session} onSubmit={submit} />;
}
