import 'server-only';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { assertRunnable, env, localMode } from '@/lib/env';

export interface Tx {
  q<T = Record<string, unknown>>(text: string, params?: Param[]): Promise<T[]>;
  one<T = Record<string, unknown>>(text: string, params?: Param[]): Promise<T | null>;
}
/** Scalars only. Pass objects as `JSON.stringify(x)` and write `$1::text::jsonb`, which behaves the same on both drivers. */
export type Param = string | number | boolean | null;
type Role = 'service' | 'anon' | { user: string };
interface Driver { tx<T>(role: Role, fn: (tx: Tx) => Promise<T>): Promise<T>; close(): Promise<void> }

const wrap = (run: (text: string, params: Param[]) => Promise<unknown[]>): Tx => ({
  q: async <T,>(text: string, params: Param[] = []) => (await run(text, params)) as T[],
  one: async <T,>(text: string, params: Param[] = []) => ((await run(text, params))[0] as T) ?? null,
});

/** Drops to the caller's own database role for the length of one transaction, so row-level security decides what they see. */
async function assume(run: (text: string, params: Param[]) => Promise<unknown[]>, role: Role) {
  if (role === 'service') return;
  const claims = role === 'anon' ? { role: 'anon' } : { role: 'authenticated', sub: role.user };
  await run(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
  await run(`set local role ${role === 'anon' ? 'anon' : 'authenticated'}`, []);
}

/** The library connects in the clear unless told otherwise. Anything beyond this machine must be encrypted. */
export function tls(url: string): { ssl?: 'require' | false } {
  const { hostname, searchParams } = new URL(url);
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(hostname)) return { ssl: false };
  return /^verify-/.test(searchParams.get('sslmode') ?? '') ? {} : { ssl: 'require' };
}

/** Supabase adds notes for other tools to its addresses. This library would pass them on to the server as settings it does not know. */
export function plain(url: string) {
  const at = new URL(url);
  for (const note of ['supa', 'workaround', 'pgbouncer', 'connection_limit']) at.searchParams.delete(note);
  return at.href;
}

export async function postgresDriver(url: string): Promise<Driver> {
  const { default: postgres } = await import('postgres');
  // Supabase's transaction pooler does not keep prepared statements between transactions.
  const sql = postgres(plain(url), { prepare: false, max: 5, idle_timeout: 20, connect_timeout: 15, ...tls(url) });
  return {
    tx: async <T,>(role: Role, fn: (tx: Tx) => Promise<T>) => {
      let out!: T;
      await sql.begin(async (t) => {
        const run = async (text: string, params: Param[]) => [...(await t.unsafe(text, params))];
        await assume(run, role);
        out = await fn(wrap(run));
      });
      return out;
    },
    close: () => sql.end({ timeout: 5 }),
  };
}

const ROOT = process.cwd();
const sqlFile = (p: string) => readFile(path.join(/* turbopackIgnore: true */ ROOT, p), 'utf8');

/** A real Postgres engine compiled to WebAssembly, saved to `dir`. The same migrations and policies run here as on Supabase. */
export async function openLocal(dir?: string, copyOf?: Blob) {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dir) await mkdir(path.dirname(dir), { recursive: true });
  const db = await PGlite.create({ ...(dir && { dataDir: dir }), ...(copyOf && { loadDataDir: copyOf }) });
  await db.exec('create table if not exists public._local_migrations (name text primary key, at timestamptz not null default now())');
  const done = new Set((await db.query<{ name: string }>('select name from public._local_migrations')).rows.map((r) => r.name));
  const files = (await readdir(path.join(/* turbopackIgnore: true */ ROOT, 'supabase/migrations'))).filter((f) => f.endsWith('.sql')).sort();
  if (dir && !done.size) console.info('Setting up the local database. This happens once and takes a few seconds.');
  const steps = [['shim', 'src/lib/db/local-shim.sql'], ...files.map((f) => [f, `supabase/migrations/${f}`]), ['seed', 'supabase/seed.sql'], ['seed-demo', 'supabase/seed-demo.sql']];
  for (const [name, file] of steps) {
    if (done.has(name)) continue;
    const text = await sqlFile(file);
    await db.transaction(async (t) => {
      await t.exec(text);
      await t.query('insert into public._local_migrations (name) values ($1)', [name]);
    });
  }
  await db.exec('revoke all on public._local_migrations from anon, authenticated');
  return db;
}

export async function localDriver(dir?: string, copyOf?: Blob): Promise<Driver> {
  const db = await openLocal(dir, copyOf);
  return {
    tx: (role, fn) => db.transaction(async (t) => {
      const run = async (text: string, params: Param[]) => (await t.query(text, params)).rows as unknown[];
      await assume(run, role);
      return fn(wrap(run));
    }),
    close: () => db.close(),
  };
}

const store = globalThis as typeof globalThis & { __azeelDb?: Promise<Driver> };
function driver(): Promise<Driver> {
  if (!store.__azeelDb) {
    assertRunnable();
    store.__azeelDb = localMode ? localDriver(path.join(ROOT, '.data', 'pg')) : postgresDriver(env.databaseUrl!);
    // A failed start must not be remembered, or every later request would fail with it.
    store.__azeelDb.catch(() => { store.__azeelDb = undefined; });
  }
  return store.__azeelDb;
}

/** Opens the database ahead of the first request. */
export const warmUp = async () => { await driver(); };

/** Full access. Only for work the server has already authorised or that no single user owns. */
export const asService = async <T,>(fn: (tx: Tx) => Promise<T>) => (await driver()).tx('service', fn);
/** Runs as a signed-in person: they can reach only what the policies allow. */
export const asUser = async <T,>(userId: string, fn: (tx: Tx) => Promise<T>) => (await driver()).tx({ user: userId }, fn);
export const asAnon = async <T,>(fn: (tx: Tx) => Promise<T>) => (await driver()).tx('anon', fn);
