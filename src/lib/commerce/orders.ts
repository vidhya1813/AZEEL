import 'server-only';
import { asService, asUser, type Tx } from '@/lib/db';
import { env } from '@/lib/env';
import { estimateOnRoad } from '@/lib/onroad';
import { getDealers, getMotorcycles, getSettings } from '@/lib/data/catalogue';
import type { Order, OrderStatus, User } from '@/lib/types';
import { createRazorpayOrder, razorpayReady } from './razorpay';

export class UserError extends Error {}

const ORDER = `o.id, o.number, o.status, o.payment_status "paymentStatus", o.is_demo "isDemo", o.deposit, o.created_at::text "createdAt", o.contact,
  jsonb_build_object('id', d.id, 'name', d.name, 'city', d.city, 'phone', d.phone, 'address', d.address, 'sourceUrl', d.source_url) dealer,
  (select coalesce(jsonb_agg(jsonb_build_object('slug', i.motorcycle_slug, 'name', i.motorcycle_name, 'colourId', i.colour_id, 'colourName', i.colour_name, 'priceLow', i.price_low,
    'priceHigh', i.price_high, 'priceCapturedAt', i.price_captured_at, 'onRoadLow', i.on_road_low, 'onRoadHigh', i.on_road_high) order by i.motorcycle_name), '[]') from order_items i where i.order_id = o.id) items,
  (select coalesce(jsonb_agg(jsonb_build_object('status', e.status, 'note', e.note, 'at', e.created_at) order by e.created_at, e.id), '[]') from order_events e where e.order_id = o.id) events`;
export const readOrders = (tx: Tx, where = 'true', params: string[] = []) =>
  tx.q<Order>(`select ${ORDER} from orders o join dealers d on d.id = o.dealer_id where ${where} order by o.created_at desc limit 200`, params);

export const getMyOrders = (user: User) => asUser(user.id, (t) => readOrders(t, 'o.user_id = $1', [user.id]));
export const getMyOrder = async (user: User, id: string) => (await asUser(user.id, (t) => readOrders(t, 'o.id = $1 and o.user_id = $2', [id, user.id])))[0] ?? null;

/** Real money needs all four: the provider, its keys, written authorisation, and a dealer marked as authorised. */
export const canTakeMoney = (dealer: { paymentsAuthorised: boolean }) =>
  env.paymentProvider === 'razorpay' && razorpayReady() && env.commerceAuthorised && dealer.paymentsAuthorised;

export interface PlaceOrder {
  items: { slug: string; colourId: string }[]; dealerId: string; idempotencyKey: string;
  contact: { fullName: string; phone: string; email: string; city: string };
}

/** Everything about price is worked out here from our own records. The browser only says which motorcycle, colour and dealer. */
export async function placeOrder(user: User, input: PlaceOrder) {
  const [bikes, dealers, settings] = await Promise.all([getMotorcycles(), getDealers(), getSettings()]);
  const dealer = dealers.find((d) => d.id === input.dealerId && d.type === 'sales' && d.active);
  if (!dealer) throw new UserError('Choose a sales showroom for this booking.');
  const items = input.items.map(({ slug, colourId }) => {
    const bike = bikes.find((b) => b.slug === slug);
    const colour = bike?.colours.find((c) => c.id === colourId);
    if (!bike || !colour) throw new UserError('One of the motorcycles in your cart is no longer listed. Remove it and try again.');
    const road = bike.priceLow && bike.priceHigh ? estimateOnRoad(bike.priceLow, bike.priceHigh, bike.specs.cc, settings.onRoad) : null;
    return { bike, colour, road };
  });
  if (!items.length) throw new UserError('Your cart is empty.');
  const live = canTakeMoney(dealer);
  const deposit = settings.bookingDeposit * items.length;

  const { id, number, isNew } = await asService(async (t) => {
    const made = await t.one<{ id: string; number: string }>(
      `insert into orders (user_id, dealer_id, is_demo, payment_status, contact, deposit, idempotency_key) values ($1, $2, $3, $4::text::payment_status, $5::text::jsonb, $6, $7)
       on conflict (user_id, idempotency_key) do nothing returning id, number`,
      [user.id, dealer.id, !live, live ? 'pending' : 'demo', JSON.stringify(input.contact), deposit, input.idempotencyKey]);
    // A second click or a retried request finds the first booking instead of making another.
    if (!made) return { ...(await t.one<{ id: string; number: string }>('select id, number from orders where user_id = $1 and idempotency_key = $2', [user.id, input.idempotencyKey]))!, isNew: false };
    for (const { bike, colour, road } of items) {
      await t.q(`insert into order_items (order_id, motorcycle_slug, motorcycle_name, colour_id, colour_name, price_low, price_high, price_captured_at, on_road_low, on_road_high) values ($1,$2,$3,$4,$5,$6,$7,$8::text::date,$9,$10)`,
        [made.id, bike.slug, bike.name, colour.id, colour.name, bike.priceLow, bike.priceHigh, bike.priceCapturedAt, road?.low ?? null, road?.high ?? null]);
    }
    await t.q(`insert into order_events (order_id, status, note) values ($1, 'placed', $2)`, [made.id, live ? 'Waiting for the deposit.' : 'Demonstration booking. No money was taken and no dealer has been contacted.']);
    if (!live) await t.q(`insert into payments (order_id, provider, amount, status) values ($1, 'demo', $2, 'demo')`, [made.id, deposit]);
    await t.q('delete from cart_items where user_id = $1', [user.id]);
    return { ...made, isNew: true };
  });

  if (!live) return { id, number, pay: null };
  const existing = isNew ? null : await asService((t) => t.one<{ provider_order_id: string }>(`select provider_order_id from payments where order_id = $1 and provider = 'razorpay'`, [id]));
  const providerOrderId = existing?.provider_order_id ?? (await createRazorpayOrder(deposit, number));
  if (!existing) await asService((t) => t.q(`insert into payments (order_id, provider, provider_order_id, amount) values ($1, 'razorpay', $2, $3)`, [id, providerOrderId, deposit]));
  return { id, number, pay: { keyId: env.razorpayKeyId!, orderId: providerOrderId, amount: deposit * 100 } };
}

/** Records a payment once, whether the browser or the webhook reports it first. Callers must have checked the signature. */
export async function recordPayment(providerOrderId: string, providerPaymentId: string, amountPaise?: number) {
  return asService(async (t) => {
    const p = await t.one<{ id: string; order_id: string; amount: number; status: string }>(`select id, order_id, amount, status::text status from payments where provider_order_id = $1 for update`, [providerOrderId]);
    if (!p) return null;
    if (amountPaise !== undefined && amountPaise !== p.amount * 100) throw new Error('Payment amount does not match the booking.');
    if (p.status !== 'paid') {
      await t.q(`update payments set status = 'paid', provider_payment_id = $2, updated_at = now() where id = $1`, [p.id, providerPaymentId]);
      await t.q(`update orders set payment_status = 'paid', updated_at = now() where id = $1`, [p.order_id]);
      await t.q(`insert into order_events (order_id, status, note) select id, status, 'Deposit received.' from orders where id = $1`, [p.order_id]);
    }
    return p.order_id;
  });
}

/** Refunds are made in the Razorpay dashboard. Its webhook tells us when one has gone through. */
export async function recordRefund(providerPaymentId: string) {
  return asService(async (t) => {
    const p = await t.one<{ order_id: string }>(`update payments set status = 'refunded', updated_at = now() where provider_payment_id = $1 and status = 'paid' returning order_id`, [providerPaymentId]);
    if (!p) return;
    await t.q(`update orders set payment_status = 'refunded', updated_at = now() where id = $1`, [p.order_id]);
    await t.q(`insert into order_events (order_id, status, note) select id, status, 'Deposit refunded.' from orders where id = $1`, [p.order_id]);
  });
}

export async function cancelMyOrder(user: User, id: string) {
  return asService(async (t) => {
    const o = await t.one<{ status: OrderStatus; payment_status: string }>('select status::text status, payment_status::text payment_status from orders where id = $1 and user_id = $2 for update', [id, user.id]);
    if (!o) throw new UserError('That booking was not found.');
    if (!['placed', 'dealer_contacted', 'confirmed'].includes(o.status)) throw new UserError('This booking has gone too far to cancel here. Call the showroom.');
    if (o.payment_status === 'paid') throw new UserError('A deposit has been paid, so the showroom has to cancel this and arrange the refund. Call them on the number below.');
    await t.q(`update orders set status = 'cancelled', updated_at = now() where id = $1`, [id]);
    await t.q(`insert into order_events (order_id, status, note) values ($1, 'cancelled', 'Cancelled by you.')`, [id]);
  });
}
