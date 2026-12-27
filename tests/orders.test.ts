import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEALER, memoryDb, person } from './setup';
import { cancelMyOrder, getMyOrder, getMyOrders, placeOrder } from '@/lib/commerce/orders';
import { getMotorcycle, getStock } from '@/lib/data/catalogue';

let db: Awaited<ReturnType<typeof memoryDb>>, asha: Awaited<ReturnType<typeof person>>, bala: typeof asha;
beforeAll(async () => { db = await memoryDb(); asha = await person(db, 'asha@example.test'); bala = await person(db, 'bala@example.test'); });
afterAll(() => db.close());
const contact = { fullName: 'Asha', phone: '9840000000', email: 'asha@example.test', city: 'Madurai' };
const buy = (over: object = {}) => ({ items: [{ slug: 'classic-350', colourId: 'emerald' }], dealerId: DEALER, idempotencyKey: randomUUID(), contact, ...over });

describe('booking', () => {
  it('is a demonstration that takes no money unless everything is authorised', async () => {
    const r = await placeOrder(asha, buy());
    expect(r.pay).toBeNull();
    const o = (await getMyOrder(asha, r.id))!, bike = (await getMotorcycle('classic-350'))!;
    expect(o).toMatchObject({ isDemo: true, paymentStatus: 'demo', status: 'placed', deposit: 5000 });
    expect(o.items[0]).toMatchObject({ priceLow: bike.priceLow, priceHigh: bike.priceHigh });
    expect(o.events[0].note).toMatch(/No money was taken/);
  });
  it('makes one booking however often the button is pressed', async () => {
    const same = buy(), [a, b] = [await placeOrder(asha, same), await placeOrder(asha, same)];
    expect(b.id).toBe(a.id);
  });
  it('refuses colours and showrooms that do not exist', async () => {
    await expect(placeOrder(asha, buy({ items: [{ slug: 'classic-350', colourId: 'invented' }] }))).rejects.toThrow(/no longer listed/);
    await expect(placeOrder(asha, buy({ dealerId: 'nowhere' }))).rejects.toThrow(/sales showroom/);
    const service = (await db.tx('service', (t) => t.one<{ id: string }>(`select id from dealers where type = 'service' limit 1`)))!.id;
    await expect(placeOrder(asha, buy({ dealerId: service }))).rejects.toThrow(/sales showroom/);
  });
  it('cannot be seen or cancelled by anybody else', async () => {
    const { id } = await placeOrder(asha, buy());
    expect(await getMyOrder(bala, id)).toBeNull();
    expect(await getMyOrders(bala)).toEqual([]);
    await expect(cancelMyOrder(bala, id)).rejects.toThrow(/not found/);
    await cancelMyOrder(asha, id);
    expect((await getMyOrder(asha, id))!.status).toBe('cancelled');
    await expect(cancelMyOrder(asha, id)).rejects.toThrow(/too far/);
  });
});

describe('stock', () => {
  const at = { slug: 'classic-350', dealerIds: [DEALER] };
  const demo = (on: boolean) => db.tx('service', (t) => t.q(`update settings set value = $1::text::jsonb where key = 'demo_mode'`, [String(on)]));
  const confirm = (until: string) => db.tx('service', (t) => t.q(`insert into inventory (dealer_id, motorcycle_slug, colour_id, status, source, verified_by, verified_at, valid_until) values ($1, 'classic-350', 'emerald', 'in_stock', 'Phone call', $2, now() - interval '9 days', now() + $3::text::interval)
    on conflict (dealer_id, motorcycle_slug, colour_id) do update set valid_until = excluded.valid_until`, [DEALER, asha.id, until]));
  it('says nothing when nobody has confirmed anything', async () => { expect(await getStock(at)).toEqual([]); });
  it('forgets a confirmation once it expires', async () => { await confirm('-1 day'); expect(await getStock(at)).toEqual([]); });
  it('shows a current one with who said so', async () => { await confirm('2 days'); expect(await getStock(at)).toMatchObject([{ kind: 'verified', source: 'Phone call', colourId: 'emerald' }]); });
  it('marks every invented row, and never lets one replace a confirmed row', async () => {
    await demo(true);
    const rows = await getStock({ slug: 'classic-350' });
    expect(rows.filter((r) => r.kind === 'demo').length).toBeGreaterThan(0);
    expect(rows.filter((r) => r.kind === 'demo').every((r) => r.source === null && r.verifiedAt === null)).toBe(true);
    expect(rows.filter((r) => r.dealerId === DEALER && r.colourId === 'emerald')).toMatchObject([{ kind: 'verified' }]);
    await demo(false);
    expect((await getStock({ slug: 'classic-350' })).every((r) => r.kind === 'verified')).toBe(true);
  });
});
