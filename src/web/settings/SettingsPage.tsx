import { Link } from 'react-router';
import { useSignOut } from '../auth/useSession.ts';
import { ChoiceChips } from '../components/ChoiceChips.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { useTheme, type Theme } from '../theme/useTheme.ts';

const THEMES: { id: Theme; name: string }[] = [
  { id: 'dark', name: 'Dark' },
  { id: 'light', name: 'Light' },
];

export function SettingsPage({ username }: { username: string }) {
  const signOut = useSignOut();
  const [theme, setTheme] = useTheme();

  return (
    <>
      <PageHeader title="Settings" />
      <ChoiceChips label="Appearance" choices={THEMES} selectedId={theme} onSelect={setTheme} />
      <p>
        <Link to="/loans">Loans and EMIs</Link>
      </p>
      <p>Signed in as {username}</p>
      {signOut.isError && (
        <p className="problem" role="alert">
          {signOut.error.message}
        </p>
      )}
      <button className="button" onClick={() => signOut.mutate()} disabled={signOut.isPending}>
        Sign out
      </button>
      <p className="muted">
        Icons: <a href="https://pepicons.com">Pepicons Print</a> by CyCraft, CC BY 4.0.
      </p>
    </>
  );
}
