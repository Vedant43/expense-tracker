import { useState, type SubmitEvent } from 'react';
import { useSignIn } from './useSession.ts';

export function SignInPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const signIn = useSignIn();

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    signIn.mutate({ username, password });
  }

  return (
    <main className="page">
      <h1>Hisaab</h1>
      <form className="form" onSubmit={handleSubmit}>
        <label className="field">
          Name
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            required
          />
        </label>
        <label className="field">
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        {signIn.isError && (
          <p className="problem" role="alert">
            {signIn.error.message}
          </p>
        )}
        <button className="button" disabled={signIn.isPending}>
          {signIn.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
