'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { env, localMode } from '@/lib/env';
import { allow, clientIp } from '@/lib/rate';
import { getUser, safeNext } from './index';
import { endSession, localSetPassword, localSignIn, localSignUp, startSession } from './local';
import { supabase } from './supabase';

export interface AuthState { error?: string; notice?: string; email?: string; fullName?: string }
const newPassword = z.string().min(10, 'Use at least 10 characters for your password.').max(200, 'That password is too long.');
const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'));

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const typed = String(form.get('email') ?? '');
  const e = email.safeParse(typed), password = String(form.get('password') ?? '');
  if (!e.success) return { error: e.error.issues[0].message, email: typed };
  if (!password) return { error: 'Enter your password.', email: typed };
  const [byIp, byEmail] = [await allow('signin-ip', await clientIp(), 30, 900), await allow('signin', e.data, 8, 900)];
  if (!byIp || !byEmail) return { error: 'Too many attempts. Wait 15 minutes and try again.', email: typed };
  if (localMode) {
    const id = await localSignIn(e.data, password);
    if (!id) return { error: 'That email and password do not match.', email: typed };
    await startSession(id);
  } else {
    const { error } = await (await supabase()).auth.signInWithPassword({ email: e.data, password });
    if (error) return { error: error.code === 'email_not_confirmed' ? 'Confirm your email first. The link is in your inbox.' : 'That email and password do not match.', email: typed };
  }
  redirect(safeNext(form.get('next')));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const raw = { email: String(form.get('email') ?? ''), fullName: String(form.get('fullName') ?? '') };
  const v = z.object({
    fullName: z.string().trim().min(2, 'Enter your full name.').max(120, 'That name is too long.'), email,
    password: newPassword,
  }).safeParse({ ...raw, password: form.get('password') });
  if (!v.success) return { error: v.error.issues[0].message, ...raw };
  if (!(await allow('signup-ip', await clientIp(), 10, 3600))) return { error: 'Too many new accounts from this connection. Try again in an hour.', ...raw };
  const next = safeNext(form.get('next'));
  if (localMode) {
    const id = await localSignUp(v.data.email, v.data.password, v.data.fullName);
    if (!id) return { error: 'There is already an account for that email. Sign in instead.', ...raw };
    await startSession(id);
    redirect(next);
  }
  const { data, error } = await (await supabase()).auth.signUp({
    email: v.data.email, password: v.data.password,
    options: { data: { full_name: v.data.fullName }, emailRedirectTo: `${env.siteUrl}/auth/confirm?next=${encodeURIComponent(next)}` },
  });
  if (error) return { error: error.code === 'weak_password' ? 'Choose a stronger password.' : 'We could not create that account. Check the email and try again.', ...raw };
  if (data.session) redirect(next);
  return { notice: `We sent a link to ${v.data.email}. Open it to finish creating your account.` };
}

/** Always gives the same answer, so nobody can use it to find out who has an account. */
export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  const typed = String(form.get('email') ?? ''), e = email.safeParse(typed);
  if (!e.success) return { error: e.error.issues[0].message, email: typed };
  if (localMode) return { error: 'This copy of AZEEL runs on one computer and cannot send email. Create a new account instead.', email: typed };
  if (!(await allow('reset-ip', await clientIp(), 10, 3600)) || !(await allow('reset', e.data, 3, 3600))) return { error: 'Too many attempts. Wait an hour and try again.', email: typed };
  await (await supabase()).auth.resetPasswordForEmail(e.data, { redirectTo: `${env.siteUrl}/auth/confirm?next=/account/password` });
  return { notice: `If there is an account for ${e.data}, a link to choose a new password is on its way.` };
}

export async function changePassword(_: AuthState, form: FormData): Promise<AuthState> {
  const user = await getUser(), v = newPassword.safeParse(form.get('password'));
  if (!user) return { error: 'That link has expired. Ask for a new one.' };
  if (!v.success) return { error: v.error.issues[0].message };
  if (localMode) await localSetPassword(user.id, v.data);
  else {
    const { error } = await (await supabase()).auth.updateUser({ password: v.data });
    if (error) return { error: error.code === 'same_password' ? 'Choose a password you have not used here before.' : error.code === 'weak_password' ? 'Choose a stronger password.' : 'We could not change your password. Ask for a new link and try again.' };
  }
  return { notice: 'Your password has been changed.' };
}

export async function signOut() {
  if (localMode) await endSession();
  else await (await supabase()).auth.signOut();
  redirect('/');
}
