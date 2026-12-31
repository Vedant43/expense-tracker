import { Link } from 'react-router';
import { useSignOut } from '../auth/useSession.ts';
import { ChoiceChips } from '../components/ChoiceChips.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { CATEGORY_KINDS } from './categoryKinds.ts';
import { useTheme, type Theme } from '../theme/useTheme.ts';

const THEMES: { id: Theme; name: string }[] = [
  { id: 'dark', name: 'Dark' },
  { id: 'light', name: 'Light' },
];

const LINKS = [
  { path: '/settings/accounts', name: 'Accounts' },
  ...CATEGORY_KINDS.map(({ kind, title }) => ({
    path: `/settings/categories/${kind}`,
    name: title,
  })),
  { path: '/loans', name: 'Loans and EMIs' },
];

export function SettingsPage({ username }: { username: string }) {
  const signOut = useSignOut();
  const [theme, setTheme] = useTheme();

  return (
    <>
      <PageHeader title="Settings" />
      <ChoiceChips label="Appearance" choices={THEMES} selectedId={theme} onSelect={setTheme} />
      <ul className="settings-list">
        {LINKS.map(({ path, name }) => (
          <li key={path}>
            <Link className="settings-name" to={path}>
              {name}
            </Link>
          </li>
        ))}
      </ul>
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
