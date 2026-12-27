'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { changePassword, requestReset, signIn, signUp, type AuthState } from '@/lib/auth/actions';

export function AuthForm({ mode, next }: { mode: 'in' | 'up'; next: string }) {
  const up = mode === 'up';
  const [s, act, busy] = useActionState<AuthState, FormData>(up ? signUp : signIn, {});
  const other = `/sign-${up ? 'in' : 'up'}${next ? `?next=${encodeURIComponent(next)}` : ''}`;
  if (s.notice) return <div className="sheet p-8" role="status"><h2 className="t-3">Check your email</h2><p className="mt-2">{s.notice}</p></div>;
  return (
    <form action={act} noValidate className="grid gap-5">
      <input type="hidden" name="next" value={next} />
      {up && <div className="field"><label htmlFor="fullName">Full name</label><input id="fullName" name="fullName" className="input" autoComplete="name" defaultValue={s.fullName} /></div>}
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" autoComplete="email" defaultValue={s.email} /></div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" className="input" autoComplete={up ? 'new-password' : 'current-password'} aria-describedby={up ? 'pw' : undefined} />{up && <p id="pw" className="hint">At least 10 characters.</p>}</div>
      {s.error && <p className="error" role="alert">{s.error}</p>}
      <button className="btn justify-self-start" disabled={busy} aria-busy={busy}>{busy ? 'One moment' : up ? 'Create account' : 'Sign in'}</button>
      {!up && <p><Link href="/reset-password" className="link">Forgot your password?</Link></p>}
      <p>{up ? 'Already have an account?' : 'New here?'} <Link href={other} className="link">{up ? 'Sign in' : 'Create an account'}</Link></p>
    </form>
  );
}

/** Asks for a reset link, or sets the new password once the link has been opened. */
export function PasswordForm({ step }: { step: 'ask' | 'set' }) {
  const ask = step === 'ask', [s, act, busy] = useActionState<AuthState, FormData>(ask ? requestReset : changePassword, {});
  if (s.notice) return <div className="sheet p-8" role="status"><h2 className="t-3">{ask ? 'Check your email' : 'Done'}</h2><p className="mt-2">{s.notice}</p>{!ask && <Link href="/account" className="btn mt-5">Go to your account</Link>}</div>;
  return (
    <form action={act} noValidate className="grid gap-5">
      {ask ? <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" autoComplete="email" defaultValue={s.email} /></div>
        : <div className="field"><label htmlFor="password">New password</label><input id="password" name="password" type="password" className="input" autoComplete="new-password" aria-describedby="pw" /><p id="pw" className="hint">At least 10 characters.</p></div>}
      {s.error && <p className="error" role="alert">{s.error}</p>}
      <button className="btn justify-self-start" disabled={busy} aria-busy={busy}>{busy ? 'One moment' : ask ? 'Send the link' : 'Change password'}</button>
    </form>
  );
}
