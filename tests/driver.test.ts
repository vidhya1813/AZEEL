import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seeded } from './setup';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { openLocal, plain, postgresDriver, tls } from '@/lib/db';
// @ts-expect-error a plain script without types
import { push } from '../scripts/push-db.mjs';
import { readMotorcycles } from '@/lib/data/catalogue';

/** The driver used with Supabase, talking real Postgres protocol over a socket to the same schema. */
let pg: Awaited<ReturnType<typeof openLocal>>, server: PGLiteSocketServer, db: Awaited<ReturnType<typeof postgresDriver>>;
beforeAll(async () => {
  pg = await openLocal(undefined, await seeded());
  server = new PGLiteSocketServer({ db: pg, host: '127.0.0.1', port: 0, maxConnections: 5 });
  await server.start();
  const [, port] = server.getServerConn().split(':');
  db = await postgresDriver(`postgres://postgres:postgres@127.0.0.1:${port}/postgres`);
});
afterAll(async () => { await db?.close(); await server?.stop(); await pg?.close(); });

describe('postgres driver', () => {
  it('reads the same shapes as the local one', async () => {
    const bikes = await db.tx('anon', readMotorcycles), b = bikes.find((x) => x.slug === 'hunter-350')!;
    expect(bikes).toHaveLength(17);
    expect(b).toMatchObject({ priceLow: 137_640, priceCapturedAt: '2026-12-27', active: true });
    expect(Array.isArray(b.uses)).toBe(true);
    expect(typeof b.specs.cc).toBe('number');
    expect(b.colours.length).toBeGreaterThan(1);
  });
  it('writes JSON as objects, not as quoted text', async () => {
    const r = await db.tx('service', (t) => t.one<{ v: unknown; kind: string }>(`select $1::text::jsonb v, jsonb_typeof($1::text::jsonb) kind`, [JSON.stringify({ a: [1, null] })]));
    expect(r).toEqual({ v: { a: [1, null] }, kind: 'object' });
  });
  it('obeys row-level security and hands the role back afterwards', async () => {
    await expect(db.tx('anon', (t) => t.q('select 1 from orders'))).rejects.toThrow(/permission denied/);
    expect((await db.tx('service', (t) => t.one<{ u: string }>('select current_user::text u')))!.u).toBe('postgres');
  });
  it('undoes everything when a step fails', async () => {
    await expect(db.tx('service', async (t) => { await t.q(`update motorcycles set price_low = 1 where slug = 'hunter-350'`); throw new Error('stop'); })).rejects.toThrow('stop');
    expect((await db.tx('service', (t) => t.one<{ p: number }>(`select price_low p from motorcycles where slug = 'hunter-350'`)))!.p).toBe(137_640);
  });
});

describe('going online', () => {
  it('always encrypts the connection to a database elsewhere', () => {
    expect(tls('postgres://u:p@aws-1-ap-south-1.pooler.supabase.com:6543/postgres')).toEqual({ ssl: 'require' });
    expect(tls('postgres://u:p@db.example.com/postgres?sslmode=disable')).toEqual({ ssl: 'require' });
    expect(tls('postgres://u:p@db.example.com/postgres?sslmode=verify-full')).toEqual({});
    expect(tls('postgres://u:p@127.0.0.1:5432/postgres')).toEqual({ ssl: false });
  });
  it('accepts the address Supabase sends to Vercel, password intact', () => {
    expect(plain('postgres://postgres.abc:p%40ss%2Fw@aws-1-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require&supa=base-pooler.x'))
      .toBe('postgres://postgres.abc:p%40ss%2Fw@aws-1-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require');
    expect(tls(plain('postgres://u:p@db.example.com/postgres?supa=base-pooler.x'))).toEqual({ ssl: 'require' });
  });
  const empty = async (before: string, use: (url: string, at: PGlite) => Promise<void>) => {
    const at = await PGlite.create(); await at.exec(before);
    const s = new PGLiteSocketServer({ db: at, host: '127.0.0.1', port: 0, maxConnections: 2 }); await s.start();
    try { await use(`postgres://postgres:postgres@127.0.0.1:${s.getServerConn().split(':')[1]}/postgres`, at); } finally { await s.stop(); await at.close(); }
  };
  it('fills an empty project, twice without harm, and sends no stock', async () => {
    await empty(readFileSync('src/lib/db/local-shim.sql', 'utf8'), async (url, at) => {
      const said: string[] = [], first = await push(url, (l: string) => said.push(l));
      expect(first).toMatchObject({ motorcycles: 17, colours: 94, stock: 0 });
      await at.exec(`update public.motorcycles set price_low = 1 where slug = 'classic-350'`);
      expect(await push(url, () => {})).toEqual(first);
      expect((await at.query<{ price_low: number }>(`select price_low from public.motorcycles where slug = 'classic-350'`)).rows[0].price_low).toBe(1);
      expect((await at.query<{ n: number }>('select count(*)::int as n from public.demo_inventory')).rows[0].n).toBe(0);
      expect(said.join(' ')).not.toContain('postgres:postgres');
    });
  });
  it('recognises a database that was set up through Supabase itself', async () => {
    await empty(readFileSync('src/lib/db/local-shim.sql', 'utf8'), async (url, at) => {
      await push(url, () => {});
      await at.exec(`update supabase_migrations.schema_migrations set version = '2026122705' || version`);
      const said: string[] = [];
      await push(url, (l: string) => said.push(l));
      expect(said.filter((l) => l.startsWith('Already there'))).toHaveLength(2);
    });
  });
  it('refuses a database that belongs to something else', async () => {
    await empty('create table public.appointments (id int)', async (url, at) => {
      await expect(push(url, () => {})).rejects.toThrow(/appointments.*nothing was changed/);
      expect((await at.query<{ n: number }>(`select count(*)::int as n from information_schema.tables where table_schema = 'public'`)).rows[0].n).toBe(1);
    });
  });
});
