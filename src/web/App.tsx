import { SignInPage } from './auth/SignInPage.tsx';
import { useSession, useSignOut } from './auth/useSession.ts';

export function App() {
  const session = useSession();

  if (session.isPending) return <main className="page">Loading…</main>;
  if (session.isError) {
    return (
      <main className="page">
        <p role="alert">{session.error.message}</p>
        <button className="button" onClick={() => void session.refetch()}>
          Try again
        </button>
      </main>
    );
  }
  if (!session.data) return <SignInPage />;
  return <SignedInPage username={session.data.username} />;
}

/** Holds the place of the Home screen. */
function SignedInPage({ username }: { username: string }) {
  const signOut = useSignOut();
  return (
    <main className="page">
      <h1>Hisaab</h1>
      <p>Signed in as {username}</p>
      {signOut.isError && (
        <p className="problem" role="alert">
          {signOut.error.message}
        </p>
      )}
      <button className="button" onClick={() => signOut.mutate()} disabled={signOut.isPending}>
        Sign out
      </button>
    </main>
  );
}
