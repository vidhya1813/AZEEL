'use server';
import { z } from 'zod';
import { asUser } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { getDealers, getMotorcycles } from '@/lib/data/catalogue';
import { allow } from '@/lib/rate';
import { cancelMyOrder, placeOrder, recordPayment, UserError } from './orders';
import { checkoutSignatureOk } from './razorpay';

const item = z.object({ slug: z.string().max(60), colourId: z.string().max(60) });
export type GarageItem = z.infer<typeof item>;
export interface Garage { cart: GarageItem[]; wishlist: GarageItem[] }
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; field?: string };

const fail = (error: string, field?: string) => ({ ok: false as const, error, field });
const SIGN_IN = 'Sign in to continue.';
const phone = z.string().trim().transform((s) => s.replace(/[\s-]/g, '').replace(/^\+?91(?=\d{10}$)/, '')).pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number.'));
const fullName = z.string().trim().min(2, 'Enter your full name.').max(120, 'That name is too long.');
const bad = (e: z.ZodError) => fail(e.issues[0].message, String(e.issues[0].path.at(-1) ?? ''));

async function guard<T extends object>(work: () => Promise<Result<T>>): Promise<Result<T>> {
  try { return await work(); } catch (e) {
    if (e instanceof UserError) return fail(e.message);
    console.error('[action]', e);
    return fail('Something went wrong on our side. Nothing was saved. Try again in a moment.');
  }
}

/** Merges what a visitor collected before signing in with what their account already holds, then returns the result. */
export async function syncGarage(local: Garage): Promise<Garage | null> {
  const user = await getUser();
  if (!user) return null;
  const parsed = z.object({ cart: z.array(item).max(20), wishlist: z.array(item).max(60) }).safeParse(local);
  const known = new Set((await getMotorcycles()).flatMap((m) => m.colours.map((c) => `${m.slug}|${c.id}`)));
  const add = parsed.success ? parsed.data : { cart: [], wishlist: [] };
  return asUser(user.id, async (t) => {
    for (const [table, list] of [['cart_items', add.cart], ['wishlist_items', add.wishlist]] as const) {
      for (const i of list) if (known.has(`${i.slug}|${i.colourId}`)) {
        await t.q(`insert into ${table} (user_id, motorcycle_slug, colour_id) values ($1, $2, $3) on conflict do nothing`, [user.id, i.slug, i.colourId]);
      }
    }
    const read = (table: string) => t.q<GarageItem>(`select motorcycle_slug slug, colour_id "colourId" from ${table} order by created_at`);
    return { cart: await read('cart_items'), wishlist: await read('wishlist_items') };
  });
}

export async function setGarageItem(list: 'cart' | 'wishlist', raw: GarageItem, present: boolean) {
  const user = await getUser(), i = item.safeParse(raw);
  if (!user || !i.success) return;
  const table = list === 'cart' ? 'cart_items' : 'wishlist_items';
  await asUser(user.id, (t) => present
    ? t.q(`insert into ${table} (user_id, motorcycle_slug, colour_id) select $1, motorcycle_slug, id from motorcycle_colours where motorcycle_slug = $2 and id = $3 on conflict do nothing`, [user.id, i.data.slug, i.data.colourId])
    : t.q(`delete from ${table} where user_id = $1 and motorcycle_slug = $2 and colour_id = $3`, [user.id, i.data.slug, i.data.colourId]));
}

const checkout = z.object({
  items: z.array(item).min(1, 'Your cart is empty.').max(5, 'Book up to five motorcycles at a time.'),
  dealerId: z.string().min(1, 'Choose a showroom.').max(40), idempotencyKey: z.uuid(),
  fullName, phone, city: z.string().trim().min(2, 'Choose a town.').max(60),
  understood: z.literal(true, 'Tick the box to show you have read this.'),
});
export async function checkoutAction(input: unknown) {
  return guard(async (): Promise<Result<{ id: string; number: string; pay: { keyId: string; orderId: string; amount: number } | null }>> => {
    const user = await getUser();
    if (!user) return fail(SIGN_IN);
    const v = checkout.safeParse(input);
    if (!v.success) return bad(v.error);
    if (!(await allow('checkout', user.id, 10, 3600))) return fail('That is a lot of bookings in one hour. Try again later.');
    const { items, dealerId, idempotencyKey, fullName: name, phone: tel, city } = v.data;
    return { ok: true, ...(await placeOrder(user, { items, dealerId, idempotencyKey, contact: { fullName: name, phone: tel, city, email: user.email } })) };
  });
}

/** The browser reports the payment; the signature proves Razorpay agreed. The webhook repeats this if the tab was closed. */
export async function confirmRazorpay(input: { orderId: string; paymentId: string; signature: string }) {
  return guard(async (): Promise<Result> => {
    const v = z.object({ orderId: z.string().max(60), paymentId: z.string().max(60), signature: z.string().max(200) }).safeParse(input);
    if (!v.success || !checkoutSignatureOk(v.data.orderId, v.data.paymentId, v.data.signature)) return fail('We could not verify that payment. If money left your account, contact us with the payment reference.');
    return (await recordPayment(v.data.orderId, v.data.paymentId)) ? { ok: true } : fail('We could not match that payment to a booking.');
  });
}

export async function cancelOrderAction(id: string) {
  return guard(async (): Promise<Result> => {
    const user = await getUser();
    if (!user) return fail(SIGN_IN);
    if (!z.uuid().safeParse(id).success) return fail('That booking was not found.');
    await cancelMyOrder(user, id);
    return { ok: true };
  });
}

const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const ride = z.object({
  slug: z.string().min(1, 'Choose a motorcycle.').max(60), dealerId: z.string().min(1, 'Choose a showroom.').max(40),
  date: z.iso.date('Choose a date.').refine((d) => d > today(), 'Choose a date from tomorrow onwards.').refine((d) => Date.parse(d) < Date.now() + 90 * 864e5, 'Choose a date in the next 90 days.'),
  slot: z.enum(['morning', 'afternoon', 'evening'], 'Choose a time of day.'), fullName, phone, note: z.string().trim().max(500, 'Keep the note under 500 characters.').default(''),
});
export async function requestTestRide(input: unknown) {
  return guard(async (): Promise<Result> => {
    const user = await getUser();
    if (!user) return fail(SIGN_IN);
    const v = ride.safeParse(input);
    if (!v.success) return bad(v.error);
    const d = v.data;
    const [bikes, dealers] = await Promise.all([getMotorcycles(), getDealers()]);
    if (!bikes.some((b) => b.slug === d.slug)) return fail('Choose a motorcycle.', 'slug');
    if (!dealers.some((x) => x.id === d.dealerId && x.type === 'sales')) return fail('Choose a showroom.', 'dealerId');
    if (!(await allow('request', user.id, 12, 3600))) return fail('That is a lot of requests in one hour. Try again later.');
    await asUser(user.id, (t) => t.q(`insert into test_rides (user_id, motorcycle_slug, dealer_id, preferred_date, preferred_slot, full_name, phone, note) values ($1,$2,$3,$4::text::date,$5,$6,$7,$8)`,
      [user.id, d.slug, d.dealerId, d.date, d.slot, d.fullName, d.phone, d.note]));
    return { ok: true };
  });
}

const ask = z.object({ slug: z.string().max(60), colourId: z.string().max(60), dealerId: z.string().max(40), fullName, phone });
export async function askAvailability(input: unknown) {
  return guard(async (): Promise<Result> => {
    const user = await getUser();
    if (!user) return fail(SIGN_IN);
    const v = ask.safeParse(input);
    if (!v.success) return bad(v.error);
    if (!(await allow('request', user.id, 12, 3600))) return fail('That is a lot of requests in one hour. Try again later.');
    const d = v.data;
    await asUser(user.id, (t) => t.q('insert into availability_requests (user_id, motorcycle_slug, colour_id, dealer_id, full_name, phone) values ($1,$2,$3,$4,$5,$6)', [user.id, d.slug, d.colourId, d.dealerId, d.fullName, d.phone]));
    return { ok: true };
  });
}

export async function updateProfile(input: unknown) {
  return guard(async (): Promise<Result> => {
    const user = await getUser();
    if (!user) return fail(SIGN_IN);
    const v = z.object({ fullName, phone: z.union([z.literal(''), phone]), city: z.string().trim().max(60) }).safeParse(input);
    if (!v.success) return bad(v.error);
    await asUser(user.id, (t) => t.q('update profiles set full_name = $2, phone = $3, city = $4 where id = $1', [user.id, v.data.fullName, v.data.phone || null, v.data.city || null]));
    return { ok: true };
  });
}
