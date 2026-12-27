import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(process.env, { PAYMENT_PROVIDER: 'razorpay', RAZORPAY_KEY_ID: 'rzp_test_unit', RAZORPAY_KEY_SECRET: 'unit-secret', RAZORPAY_WEBHOOK_SECRET: 'unit-hook', COMMERCE_AUTHORISED: '1' }));
import { DEALER, memoryDb, person } from './setup';
import { POST } from '@/app/api/payments/razorpay/route';
import { cancelMyOrder, getMyOrder, placeOrder, recordPayment } from '@/lib/commerce/orders';
import { checkoutSignatureOk, sign, webhookSignatureOk } from '@/lib/commerce/razorpay';

let db: Awaited<ReturnType<typeof memoryDb>>, asha: Awaited<ReturnType<typeof person>>, n = 0;
const sent: { amount: number; receipt: string }[] = [];
beforeAll(async () => {
  db = await memoryDb(); asha = await person(db, 'asha@example.test');
  vi.stubGlobal('fetch', async (url: string, o: RequestInit) => { expect(url).toBe('https://api.razorpay.com/v1/orders'); sent.push(JSON.parse(String(o.body))); return Response.json({ id: `order_${++n}` }); });
});
afterAll(() => { vi.unstubAllGlobals(); return db.close(); });
const allowDealer = (on: boolean) => db.tx('service', (t) => t.q('update dealers set payments_authorised = $2 where id = $1', [DEALER, on]));
const buy = (key: string = randomUUID()) => placeOrder(asha, { items: [{ slug: 'hunter-350', colourId: 'rebel-blue' }], dealerId: DEALER, idempotencyKey: key, contact: { fullName: 'Asha', phone: '9840000000', email: 'a@example.test', city: 'Madurai' } });
const hook = (body: object, secret = 'unit-hook') => { const raw = JSON.stringify(body); return POST(new Request('http://localhost/api/payments/razorpay', { method: 'POST', body: raw, headers: { 'x-razorpay-signature': sign(raw, secret) } })); };

describe('real payments', () => {
  it('still take nothing for a showroom that has not authorised us', async () => {
    expect((await buy()).pay).toBeNull();
    expect(sent).toEqual([]);
  });
  it('charge the deposit from our own records, once', async () => {
    await allowDealer(true);
    const key = randomUUID(), r = await buy(key), again = await buy(key);
    expect(r.pay).toEqual({ keyId: 'rzp_test_unit', orderId: 'order_1', amount: 500_000 });
    expect(again.pay!.orderId).toBe('order_1');
    expect(sent).toHaveLength(1);
    expect(await getMyOrder(asha, r.id)).toMatchObject({ isDemo: false, paymentStatus: 'pending' });
  });
  it('accept only properly signed webhooks, and count each payment once', async () => {
    const r = await buy(), paid = { event: 'payment.captured', payload: { payment: { entity: { id: `pay_${r.id}`, order_id: r.pay!.orderId, amount: 500_000 } } } };
    expect((await hook(paid, 'wrong')).status).toBe(400);
    expect((await getMyOrder(asha, r.id))!.paymentStatus).toBe('pending');
    expect((await hook(paid)).status).toBe(200); expect((await hook(paid)).status).toBe(200);
    const o = (await getMyOrder(asha, r.id))!;
    expect(o.paymentStatus).toBe('paid');
    expect(o.events.filter((e) => e.note === 'Deposit received.')).toHaveLength(1);
    await expect(cancelMyOrder(asha, r.id)).rejects.toThrow(/refund/);
    const back = (amount_refunded: number) => ({ event: 'refund.processed', payload: { payment: { entity: { ...paid.payload.payment.entity, amount_refunded } }, refund: { entity: { payment_id: `pay_${r.id}` } } } });
    await hook(back(100)); expect((await getMyOrder(asha, r.id))!.paymentStatus).toBe('paid');
    await hook(back(500_000)); expect((await getMyOrder(asha, r.id))!.paymentStatus).toBe('refunded');
  });
  it('refuse a payment of the wrong amount', async () => {
    const r = await buy();
    await expect(recordPayment(r.pay!.orderId, 'pay_short', 100)).rejects.toThrow(/amount/);
    expect((await getMyOrder(asha, r.id))!.paymentStatus).toBe('pending');
  });
});
describe('signatures', () => {
  it('match only the exact order and payment', () => {
    const s = sign('order_1|pay_1', 'unit-secret');
    expect(checkoutSignatureOk('order_1', 'pay_1', s)).toBe(true);
    expect(checkoutSignatureOk('order_1', 'pay_2', s)).toBe(false);
    expect(webhookSignatureOk('{}', '')).toBe(false);
  });
});
