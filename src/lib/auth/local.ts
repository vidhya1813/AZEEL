import 'server-only';
import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { asService } from '@/lib/db';
import { env } from '@/lib/env';

/** Accounts for local mode only. On a deployed site Supabase Auth owns passwords and sessions, and nothing here runs. */
const scrypt = promisify(scryptCb) as (p: string, salt: Buffer, len: number) => Promise<Buffer>;
const COOKIE = 'azeel_local_session';
const WEEK = 7 * 24 * 3600;

let secret: Promise<Buffer> | undefined;
function key() {
  return (secret ??= (async () => {
    const file = path.join(/* turbopackIgnore: true */ process.cwd(), '.data', 'session-key');
    try { return await readFile(file); } catch {
      const k = randomBytes(32);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, k, { flag: 'wx', mode: 0o600 }).catch(() => {});
      return readFile(file);
    }
  })());
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}.${(await scrypt(password, salt, 64)).toString('base64')}`;
}
export async function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split('.').map((s) => Buffer.from(s, 'base64'));
  const got = await scrypt(password, salt, 64);
  return hash?.length === got.length && timingSafeEqual(hash, got);
}

const mac = async (body: string) => createHmac('sha256', await key()).update(body).digest('base64url');

export async function startSession(userId: string) {
  const body = `${userId}.${Math.floor(Date.now() / 1000) + WEEK}`;
  (await cookies()).set(COOKIE, `${body}.${await mac(body)}`, {
    httpOnly: true, sameSite: 'lax', secure: env.siteUrl.startsWith('https'), path: '/', maxAge: WEEK,
  });
}
export async function endSession() { (await cookies()).delete(COOKIE); }

export async function sessionUserId() {
  const [id, exp, sig] = ((await cookies()).get(COOKIE)?.value ?? '').split('.');
  if (!id || !exp || !sig || Number(exp) * 1000 < Date.now()) return null;
  const want = Buffer.from(await mac(`${id}.${exp}`)), got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? id : null;
}

export async function localSignUp(email: string, password: string, fullName: string) {
  const hash = await hashPassword(password);
  const row = await asService((t) => t.one<{ id: string }>(
    `insert into auth.users (email, encrypted_password, raw_user_meta_data) values ($1, $2, jsonb_build_object('full_name', $3::text)) on conflict (email) do nothing returning id`, [email, hash, fullName]));
  return row?.id ?? null;
}

export async function localSetPassword(userId: string, password: string) {
  const hash = await hashPassword(password);
  await asService((t) => t.q('update auth.users set encrypted_password = $2 where id = $1', [userId, hash]));
}

const DUMMY = `${Buffer.alloc(16).toString('base64')}.${Buffer.alloc(64).toString('base64')}`;
export async function localSignIn(email: string, password: string) {
  const row = await asService((t) => t.one<{ id: string; encrypted_password: string }>('select id, encrypted_password from auth.users where email = $1', [email]));
  // Always do the slow comparison, so response time does not reveal which emails have accounts.
  const ok = await checkPassword(password, row?.encrypted_password ?? DUMMY);
  return row && ok ? row.id : null;
}
