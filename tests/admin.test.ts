import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEALER, memoryDb, person } from './setup';
let me: unknown = null;
vi.mock('@/lib/auth', () => ({ getUser: async () => me }));
import * as act from '@/lib/admin/actions';
import { placeOrder } from '@/lib/commerce/orders';
import { getMotorcycle, getStock } from '@/lib/data/catalogue';

let db: Awaited<ReturnType<typeof memoryDb>>, admin: Awaited<ReturnType<typeof person>>, rider: typeof admin;
beforeAll(async () => { db = await memoryDb(); admin = await person(db, 'admin@example.test', 'admin'); rider = await person(db, 'rider@example.test'); });
afterAll(() => db.close());
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const log = () => db.tx('service', (t) => t.q<{ action: string; actor: string }>('select action, actor from audit_log order by id'));
const price = (low: string) => form({ slug: 'hunter-350', priceLow: low, priceHigh: '169804', priceSourceUrl: 'https://www.royalenfield.com/in/en/motorcycles/hunter-350/', priceCapturedAt: '2026-12-27', priceNote: '' });
const stock = (over: Record<string, string> = {}) => form({ dealerId: DEALER, variant: 'hunter-350|rebel-blue', status: 'in_stock', minDays: '3', maxDays: '7', testRide: 'yes', exShowroom: '', source: 'Phone call with the sales desk', days: '7', ...over });

describe('admin actions', () => {
  it('are refused to visitors and customers', async () => {
    for (const who of [null, rider]) { me = who; expect(await act.savePrice(price('1'))).toMatchObject({ ok: false, error: expect.stringMatching(/administrator/) }); }
    expect(await log()).toEqual([]);
  });
  it('are refused by the database even if the page check were wrong', async () => {
    me = { ...rider, role: 'admin' };
    expect(await act.savePrice(price('140000'))).toMatchObject({ ok: false });
    expect((await getMotorcycle('hunter-350'))!.priceLow).toBe(137_640);
  });
  it('change a price and record who did it', async () => {
    me = admin;
    expect(await act.savePrice(price('140000'))).toEqual({ ok: true });
    expect((await getMotorcycle('hunter-350'))!.priceLow).toBe(140_000);
    expect(await log()).toEqual([{ action: 'price changed', actor: admin.id }]);
    expect(await act.savePrice(price('999999'))).toMatchObject({ ok: false, error: 'The highest price is below the lowest.' });
  });
  it('need a source before stock is shown', async () => {
    expect(await act.saveStock(stock({ source: 'ok' }))).toMatchObject({ ok: false });
    expect(await getStock({ slug: 'hunter-350' })).toEqual([]);
    expect(await act.saveStock(stock())).toEqual({ ok: true });
    expect(await getStock({ slug: 'hunter-350' })).toMatchObject([{ kind: 'verified', status: 'in_stock', testRide: true, deliveryMinDays: 3 }]);
  });
  it('need evidence before a showroom can take deposits', async () => {
    const d = (await db.tx('service', (t) => t.one<Record<string, string>>('select id, name, type, city, area, address, lat::text lat, lng::text lng, source_url "sourceUrl" from dealers where id = $1', [DEALER])))!;
    const f = (evidence: string) => form({ ...d, phone: '', active: 'on', paymentsAuthorised: 'on', evidence });
    expect(await act.saveDealer(f(''))).toMatchObject({ ok: false, error: expect.stringMatching(/written authorisation/) });
    expect(await act.saveDealer(f('Signed letter, office folder 3'))).toEqual({ ok: true });
  });
  it('move an order one step at a time and tell the customer why it was cancelled', async () => {
    const { id } = await placeOrder(rider, { items: [{ slug: 'hunter-350', colourId: 'rebel-blue' }], dealerId: DEALER, idempotencyKey: randomUUID(), contact: { fullName: 'R', phone: '9840000000', email: 'r@example.test', city: 'Madurai' } });
    expect(await act.moveOrder(form({ id, to: 'delivered', note: '' }))).toMatchObject({ ok: false });
    expect(await act.moveOrder(form({ id, to: 'dealer_contacted', note: '' }))).toEqual({ ok: true });
    expect(await act.moveOrder(form({ id, to: 'cancelled', note: '' }))).toMatchObject({ ok: false, error: 'Tell the customer why it was cancelled.' });
  });
  it('reject settings that would break every estimate', async () => {
    expect(await act.saveSettings(form({ deposit: '5000', rules: '{' }))).toMatchObject({ ok: false, error: expect.stringMatching(/JSON/) });
    expect(await act.saveSettings(form({ deposit: '5000', rules: '{"lifeTax":[]}' }))).toMatchObject({ ok: false });
  });
});
