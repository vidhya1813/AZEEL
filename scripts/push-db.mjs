/**
 * Fills a new Supabase project: tables, security rules, then the published motorcycles and showrooms.
 *
 *   node --env-file=.env.local scripts/push-db.mjs
 *
 * It reads DATABASE_URL and never prints it. Running it again is safe: finished steps are skipped, and the data step only
 * refreshes rows whose published figures are newer. Sample stock is never sent.
 */
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import postgres from 'postgres';

const ROOT = path.join(import.meta.dirname, '..');
const read = (p) => readFile(path.join(ROOT, p), 'utf8');

export async function push(url, log = console.log) {
  const here = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(url).hostname);
  const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 20, ssl: here ? false : 'require', onnotice: () => {} });
  try {
    // The same record the Supabase command line keeps, so either can carry on from the other.
    const kept = (await sql`select to_regclass('supabase_migrations.schema_migrations') is not null as yes`)[0].yes;
    // Supabase's own tools number the steps by date, so a step also counts as done when its name is there.
    const done = new Set(kept ? (await sql`select version, name from supabase_migrations.schema_migrations`).flatMap((r) => [r.version, r.name]) : []);
    const parts = (file) => { const [version, ...rest] = file.replace(/\.sql$/, '').split('_'); return { version, name: rest.join('_') }; };
    const isDone = (file) => { const { version, name } = parts(file); return done.has(version) || done.has(name); };
    const files = (await readdir(path.join(ROOT, 'supabase/migrations'))).filter((f) => f.endsWith('.sql')).sort();
    if (!files.some(isDone)) {
      const others = await sql`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`;
      if (others.length) throw new Error(`This database already holds other tables (${others.slice(0, 4).map((t) => t.table_name).join(', ')}). It looks like another project, so nothing was changed.`);
    }
    for (const file of files) {
      const { version, name } = parts(file);
      if (isDone(file)) { log(`Already there: ${file}`); continue; }
      const text = await read(`supabase/migrations/${file}`);
      await sql.begin(async (t) => {
        await t.unsafe('create schema if not exists supabase_migrations; create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)').simple();
        await t.unsafe(text).simple();
        await t`insert into supabase_migrations.schema_migrations (version, name) values (${version}, ${name})`;
      });
      log(`Added: ${file}`);
    }
    const seed = await read('supabase/seed.sql');
    await sql.begin((t) => t.unsafe(seed).simple());
    const [n] = await sql`select (select count(*)::int from public.motorcycles) as motorcycles, (select count(*)::int from public.motorcycle_colours) as colours, (select count(*)::int from public.dealers) as dealers, (select count(*)::int from public.inventory) as stock`;
    log(`Ready: ${n.motorcycles} motorcycles, ${n.colours} colours, ${n.dealers} showrooms and service centres, ${n.stock} stock rows.`);
    return n;
  } finally { await sql.end({ timeout: 5 }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is empty. Paste the transaction pooler string from Supabase into .env.local first.'); process.exit(1); }
  await push(process.env.DATABASE_URL).catch((e) => { console.error(`Stopped: ${e.message}`); process.exitCode = 1; });
}
