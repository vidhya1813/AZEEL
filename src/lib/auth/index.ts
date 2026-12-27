import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { asService, asUser } from '@/lib/db';
import { env, localMode } from '@/lib/env';
import type { User } from '@/lib/types';
import { sessionUserId } from './local';
import { supabase } from './supabase';

async function currentId(): Promise<{ id: string; confirmedEmail: string | null } | null> {
  if (localMode) {
    const id = await sessionUserId();
    return id ? { id, confirmedEmail: null } : null;
  }
  // getUser() asks the auth server, unlike reading the cookie, so a revoked session is caught.
  const { data } = await (await supabase()).auth.getUser();
  return data.user ? { id: data.user.id, confirmedEmail: data.user.email_confirmed_at ? (data.user.email ?? null) : null } : null;
}

/** The signed-in person, or null. Cached for the length of one request. */
export const getUser = cache(async (): Promise<User | null> => {
  const who = await currentId();
  if (!who) return null;
  const read = () => asUser(who.id, (t) => t.one<User>(`select id, email, full_name "fullName", phone, city, role from profiles where id = $1`, [who.id]));
  const user = await read();
  if (!user) return null;
  // ADMIN_EMAILS is how the first administrator is made. On Supabase the address must have been confirmed first.
  const email = localMode ? user.email : who.confirmedEmail;
  if (user.role !== 'admin' && email && env.adminEmails.includes(email.toLowerCase())) {
    await asService((t) => t.q(`update profiles set role = 'admin' where id = $1`, [who.id]));
    return read();
  }
  return user;
});

export async function requireUser(next: string): Promise<User> {
  return (await getUser()) ?? redirect(`/sign-in?next=${encodeURIComponent(next)}`);
}
/** Page guard. The database checks the role again on every admin query. */
export async function requireAdmin(next = '/admin'): Promise<User> {
  const user = await requireUser(next);
  if (user.role !== 'admin') redirect('/account?notice=admin');
  return user;
}

/** Only ever return to a page on this site. */
export const safeNext = (v: unknown, fallback = '/account') => {
  if (typeof v !== 'string' || !/^\/(?![/\\])/.test(v)) return fallback;
  try { const u = new URL(v, 'http://site.invalid'); return u.host === 'site.invalid' ? u.pathname + u.search + u.hash : fallback; } catch { return fallback; }
};
