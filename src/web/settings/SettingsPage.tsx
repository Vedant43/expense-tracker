import { useSignOut } from '../auth/useSession.ts';
import { PageHeader } from '../components/PageHeader.tsx';

export function SettingsPage({ username }: { username: string }) {
  const signOut = useSignOut();

  return (
    <>
      <PageHeader title="Settings" />
      <p>Signed in as {username}</p>
      {signOut.isError && (
        <p className="problem" role="alert">
          {signOut.error.message}
        </p>
      )}
      <button className="button" onClick={() => signOut.mutate()} disabled={signOut.isPending}>
        Sign out
      </button>
    </>
  );
}
