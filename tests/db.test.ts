import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { memoryDb } from './setup';
import type { localDriver } from '@/lib/db';

type Driver = Awaited<ReturnType<typeof localDriver>>;
let db: Driver;
let asha: string, bala: string, admin: string;
const dealer = '9113052690';

const person = (email: string) => db.tx('service', async (t) =>
  (await t.one<{ id: string }>(`insert into auth.users (email, encrypted_password, raw_user_meta_data) values ($1, 'x', '{"full_name":"Test"}') returning id`, [email]))!.id);

beforeAll(async () => {
  db = await memoryDb();
  [asha, bala, admin] = [await person('asha@example.test'), await person('bala@example.test'), await person('admin@example.test')];
  await db.tx('service', (t) => t.q(`update public.profiles set role = 'admin' where id = $1`, [admin]));
});
afterAll(() => db.close());

const order = (user: string) => db.tx('service', async (t) =>
  (await t.one<{ id: string }>(`insert into public.orders (user_id, dealer_id, contact, deposit, idempotency_key) values ($1, $2, '{}', 5000, gen_random_uuid()) returning id`, [user, dealer]))!.id);

describe('seed', () => {
  it('loads the published catalogue and directory', async () => {
    const r = await db.tx('anon', (t) => t.one<{ m: number; d: number }>('select (select count(*)::int from motorcycles) m, (select count(*)::int from dealers) d'));
    expect(r).toEqual({ m: 17, d: 342 });
  });
  it('never seeds a stock claim', async () => {
    const r = await db.tx('service', (t) => t.one<{ n: number }>('select count(*)::int n from inventory'));
    expect(r!.n).toBe(0);
  });
  it('gives every price and dealer a source', async () => {
    const r = await db.tx('service', (t) => t.one<{ n: number }>(`select (select count(*) from motorcycles where price_source_url !~ '^https://www\\.royalenfield\\.com/')::int
      + (select count(*) from dealers where source_url !~ '^https://(dealers|www)\\.royalenfield\\.com/')::int n`));
    expect(r!.n).toBe(0);
  });
});

describe('stock honesty', () => {
  const insert = (by: string | null, source: string) => db.tx({ user: admin }, (t) => t.q(
    `insert into inventory (dealer_id, motorcycle_slug, colour_id, status, source, verified_by, valid_until) values ($1, 'classic-350', 'emerald', 'in_stock', $2, $3, now() + interval '3 days')`, [dealer, source, by]));
  it('refuses a stock row nobody confirmed', async () => { await expect(insert(null, 'Phone call')).rejects.toThrow(/verified_by/); });
  it('refuses a stock row with no source', async () => { await expect(insert(admin, ' ')).rejects.toThrow(/source/); });
  it('accepts one that says who and how', async () => { await expect(insert(admin, 'Phone call with showroom')).resolves.toBeDefined(); });
});

describe('row-level security', () => {
  it('shows each person only their own orders', async () => {
    const [a] = [await order(asha), await order(bala)];
    const seen = await db.tx({ user: asha }, (t) => t.q<{ id: string }>('select id from orders'));
    expect(seen.map((o) => o.id)).toEqual([a]);
  });
  it('stops customers writing orders, payments or statuses', async () => {
    const id = await order(asha);
    await expect(db.tx({ user: asha }, (t) => t.q(`insert into orders (user_id, dealer_id, contact, deposit, idempotency_key) values ($1, $2, '{}', 1, gen_random_uuid())`, [asha, dealer]))).rejects.toThrow(/row-level security/);
    const changed = await db.tx({ user: asha }, (t) => t.q(`update orders set payment_status = 'paid' where id = $1 returning id`, [id]));
    expect(changed).toEqual([]);
  });
  it('stops a customer promoting themselves', async () => {
    await expect(db.tx({ user: asha }, (t) => t.q(`update profiles set role = 'admin' where id = $1`, [asha]))).rejects.toThrow(/permission denied/);
  });
  it('stops a customer confirming their own test ride', async () => {
    const ride = (status: string) => db.tx({ user: asha }, (t) => t.q(
      `insert into test_rides (user_id, motorcycle_slug, dealer_id, preferred_date, preferred_slot, full_name, phone, status) values ($1, 'classic-350', $2, current_date + 2, 'morning', 'Asha', '9000000000', $3)`, [asha, dealer, status]));
    await expect(ride('confirmed')).rejects.toThrow(/row-level security/);
    await expect(ride('requested')).resolves.toBeDefined();
  });
  it('keeps private tables from visitors', async () => {
    for (const t of ['profiles', 'orders', 'inventory', 'demo_inventory', 'companion_sessions', 'audit_log', 'settings', 'rate_limits']) {
      await expect(db.tx('anon', (x) => x.q(`select 1 from ${t}`)), t).rejects.toThrow(/permission denied/);
    }
  });
  it('keeps companion transcripts from signed-in people too, administrators included', async () => {
    await expect(db.tx({ user: admin }, (t) => t.q('select 1 from companion_sessions'))).rejects.toThrow(/permission denied/);
  });
  it('lets administrators see all orders but not rewrite the audit trail', async () => {
    const seen = await db.tx({ user: admin }, (t) => t.q('select id from orders'));
    expect(seen.length).toBeGreaterThanOrEqual(3);
    await expect(db.tx({ user: admin }, (t) => t.q('delete from audit_log'))).rejects.toThrow(/permission denied/);
  });
  it('does not leak a role into the next transaction', async () => {
    await db.tx('anon', (t) => t.q('select 1'));
    const r = await db.tx('service', (t) => t.one<{ u: string }>('select current_user::text u'));
    expect(r!.u).not.toBe('anon');
  });
});
