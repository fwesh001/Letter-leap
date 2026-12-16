import { useState } from 'react';
import type { FormEvent } from 'react';
import { useProgress } from './progress/ProgressProvider';
import { supabase } from './progress/supabase';

export function AccountPanel() {
  const { account, resolving, sync, retry } = useProgress();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'sign-in' | 'create'>('sign-in');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  if (!supabase) return null;
  const client = supabase;
  const clearMessages = () => { setNotice(''); setError(''); };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    clearMessages();
    try {
      if (mode === 'create') {
        const { error } = await client.auth.signUp({
          email: email.trim(), password, options: { emailRedirectTo: window.location.origin + '/' },
        });
        if (error) throw error;
        setNotice('Check your email for a confirmation link, then sign in.');
      } else {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
      setPassword('');
    } catch {
      setError(mode === 'create' ? 'Couldn’t create the account. Check your details or try again later.'
        : 'Couldn’t sign in. Check your email and password and confirm your email if needed.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    clearMessages();
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw error;
      setEmail('');
      setPassword('');
      setMode('sign-in');
    } catch {
      setError('Couldn’t sign out yet. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="account-panel">
      <summary>{account ? 'Your account' : 'Account (optional)'}</summary>
      {resolving ? <p role="status">Checking sign-in… Guest play is available.</p> : account ? (
        <div>
          <p>Signed in as <strong>{account.email ?? 'player'}</strong>.</p>
          <p role="status">{sync === 'synced' ? 'Personal bests synced.' : sync === 'offline'
            ? 'Sync unavailable. Bests are saved for this account in this browser.' : 'Syncing personal bests…'}</p>
          <div className="account-actions">
            {sync === 'offline' && <button type="button" onClick={retry}>Retry sync</button>}
            <button type="button" disabled={busy} onClick={() => void signOut()}>Sign out</button>
          </div>
        </div>
      ) : (
        <>
          <p>Sign in to sync your Classic and Survival personal bests across devices. You can keep playing as a guest without an account.</p>
          <p>Guest bests stay on this browser and are kept separate from account bests.</p>
          <form className="account-form" onSubmit={submit}>
            <label htmlFor="account-email">Email</label>
            <input id="account-email" type="email" required autoComplete="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} />
            <label htmlFor="account-password">Password</label>
            <input id="account-password" type="password" required minLength={mode === 'create' ? 12 : undefined}
              maxLength={72} autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
              value={password} onChange={e => setPassword(e.target.value)} />
            {mode === 'create' && <small>Use at least 12 characters.</small>}
            <div className="account-actions">
              <button type="submit" disabled={busy}>{mode === 'create' ? 'Create account' : 'Sign in'}</button>
              <button type="button" disabled={busy} onClick={() => {
                setMode(mode === 'sign-in' ? 'create' : 'sign-in');
                setPassword('');
                clearMessages();
              }}>{mode === 'sign-in' ? 'New player? Create an account' : 'Back to sign in'}</button>
            </div>
          </form>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
