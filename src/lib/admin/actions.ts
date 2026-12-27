'use server';
import { refresh, updateTag } from 'next/cache';
import { z } from 'zod';
import { getUser } from '@/lib/auth';
import type { Result } from '@/lib/commerce/actions';
import { canMove, orderLabel } from '@/lib/commerce/status';
import { TAGS } from '@/lib/data/catalogue';
import { asUser, type Tx } from '@/lib/db';
import type { OrderStatus } from '@/lib/types';

/**
 * Every change runs as the signed-in administrator, so the database checks the role again, and writes a line to the
 * append-only activity log in the same transaction. A change that cannot be logged is not made.
 */
class Refused extends Error {}
type Log = (action: string, entity: string, id: string, detail?: object) => Promise<unknown>;
async function admin(work: (t: Tx, log: Log, me: string) => Promise<void>, tags: string[] = []): Promise<Result> {
  const me = await getUser();
  if (me?.role !== 'admin') return { ok: false, error: 'You need an administrator account for that.' };
  try {
    await asUser(me.id, (t) => work(t, (action, entity, id, detail = {}) => t.q(`insert into audit_log (actor, action, entity, entity_id, detail) values ($1, $2, $3, $4, $5::text::jsonb)`, [me.id, action, entity, id, JSON.stringify(detail)]), me.id));
  } catch (e) {
    if (e instanceof Refused) return { ok: false, error: e.message };
    console.error('[admin]', e);
    return { ok: false, error: 'The database refused that change. Nothing was saved.' };
  }
  tags.forEach((t) => updateTag(t));
  refresh();
  return { ok: true };
}
const read = <T extends z.ZodType>(schema: T, f: FormData) => {
  const r = schema.safeParse(Object.fromEntries([...f].filter(([, v]) => typeof v === 'string')));
  if (!r.success) throw new Refused(`${String(r.error.issues[0].path[0] ?? 'Form')}: ${r.error.issues[0].message}`);
  return r.data;
};
const text = (max: number, min = 1) => z.string().trim().min(min, 'This cannot be empty.').max(max, `Keep this under ${max} characters.`);
const blank = <T extends z.ZodType>(s: T) => z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), s.nullable());
const whole = (min: number, max: number) => z.coerce.number('Enter a number.').int('Use a whole number.').min(min).max(max);
const on = z.preprocess((v) => v === 'on' || v === 'true', z.boolean());
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date.');
const web = z.url({ protocol: /^https$/, message: 'Paste a full https:// link.' }).max(500);
const id = z.string().min(1).max(80);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #a1b2c3.');
const one = async <T extends object>(t: Tx, sql: string, p: Parameters<Tx['q']>[1], missing: string) => { const r = await t.one<T>(sql, p); if (!r) throw new Refused(missing); return r; };

export async function savePrice(f: FormData) {
  return admin(async (t, log) => {
    const v = read(z.object({ slug: id, priceLow: blank(whole(10_000, 5_000_000)), priceHigh: blank(whole(10_000, 5_000_000)), priceSourceUrl: web, priceCapturedAt: date, priceNote: blank(text(300)) }), f);
    if ((v.priceLow === null) !== (v.priceHigh === null)) throw new Refused('Give both a lowest and a highest price, or leave both empty.');
    if (v.priceLow !== null && v.priceHigh! < v.priceLow) throw new Refused('The highest price is below the lowest.');
    if (v.priceCapturedAt > new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)) throw new Refused('The date you read the price cannot be in the future.');
    const was = await one<{ low: number | null; high: number | null }>(t, `select price_low low, price_high high from motorcycles where slug = $1 for update`, [v.slug], 'That motorcycle was not found.');
    await t.q(`update motorcycles set price_low = $2, price_high = $3, price_source_url = $4, price_captured_at = $5::text::date, price_note = $6, updated_at = now() where slug = $1`, [v.slug, v.priceLow, v.priceHigh, v.priceSourceUrl, v.priceCapturedAt, v.priceNote]);
    await log('price changed', 'motorcycle', v.slug, { from: [was.low, was.high], to: [v.priceLow, v.priceHigh], source: v.priceSourceUrl });
  }, [TAGS.catalogue]);
}

export async function saveMotorcycle(f: FormData) {
  return admin(async (t, log) => {
    const v = read(z.object({ slug: id, name: text(80), family: z.enum(['Heritage', 'Roadster', 'Adventure', 'Bobber', 'Cruiser', 'Scrambler', 'Cafe Racer']), headline: text(120), tagline: text(200), story: text(900), sort: whole(0, 999), featured: on, active: on }), f);
    await one(t, `update motorcycles set name = $2, family = $3, headline = $4, tagline = $5, story = $6, sort = $7, featured = $8, active = $9, updated_at = now() where slug = $1 returning slug`, [v.slug, v.name, v.family, v.headline, v.tagline, v.story, v.sort, v.featured, v.active], 'That motorcycle was not found.');
    await log('details changed', 'motorcycle', v.slug, { active: v.active, featured: v.featured });
  }, [TAGS.catalogue]);
}

const SPEC = z.object({
  engine: blank(text(120)), cc: whole(50, 3000), power: blank(text(60)), powerBhp: blank(z.coerce.number().min(1).max(300)), torque: blank(text(60)), torqueNm: blank(z.coerce.number().min(1).max(300)),
  gearbox: blank(text(60)), compression: blank(text(30)), bore: blank(text(40)), wheelbase: blank(whole(900, 2000)), clearance: blank(whole(50, 500)), seat: blank(whole(500, 1100)), kerb: blank(whole(80, 500)), fuel: blank(z.coerce.number().min(3).max(40)),
  front: blank(text(100)), rear: blank(text(100)), abs: blank(text(60)), suspF: blank(text(120)), suspR: blank(text(120)),
});
export async function saveSpecs(f: FormData) {
  return admin(async (t, log) => {
    const { slug } = read(z.object({ slug: id }), f), v = read(SPEC, f);
    await one(t, `update motorcycles set specs = specs || $2::text::jsonb, updated_at = now() where slug = $1 returning slug`, [slug, JSON.stringify(v)], 'That motorcycle was not found.');
    await log('specification changed', 'motorcycle', slug);
  }, [TAGS.catalogue]);
}

export async function saveColour(f: FormData) {
  return admin(async (t, log) => {
    const v = read(z.object({ slug: id, colourId: id, name: text(60), tank: hex, panel: hex, stripe: hex, matte: on, active: on }), f);
    if (!v.active && !(await t.one(`select 1 from motorcycle_colours where motorcycle_slug = $1 and id <> $2 and active limit 1`, [v.slug, v.colourId]))) throw new Refused('Keep at least one colour showing. To hide the motorcycle itself, untick “Show on the site”.');
    await one(t, `update motorcycle_colours set name = $3, tank = $4, panel = $5, stripe = $6, matte = $7, active = $8 where motorcycle_slug = $1 and id = $2 returning id`, [v.slug, v.colourId, v.name, v.tank, v.panel, v.stripe, v.matte, v.active], 'That colour was not found.');
    await log('colour changed', 'motorcycle', v.slug, { colour: v.colourId, active: v.active });
  }, [TAGS.catalogue]);
}

/** Records what a showroom has told us. Who said it and until when it holds are part of the entry, not an afterthought. */
export async function saveStock(f: FormData) {
  return admin(async (t, log, me) => {
    const v = read(z.object({ dealerId: id, variant: z.string().regex(/^[a-z0-9-]+\|[a-z0-9-]+$/, 'Choose a motorcycle and colour.'), status: z.enum(['in_stock', 'on_order', 'not_available']), minDays: blank(whole(0, 365)), maxDays: blank(whole(0, 365)), testRide: z.enum(['', 'yes', 'no']), exShowroom: blank(whole(10_000, 5_000_000)), source: text(200, 8), days: whole(1, 30) }), f);
    if (v.maxDays !== null && v.minDays === null) throw new Refused('Give the shortest delivery time as well.');
    if (v.minDays !== null && v.maxDays !== null && v.maxDays < v.minDays) throw new Refused('The longest delivery time is below the shortest.');
    const [slug, colour] = v.variant.split('|');
    await one(t, `select 1 from dealers where id = $1 and type = 'sales' and active`, [v.dealerId], 'Choose a showroom that is open for sales.');
    await one(t, `select 1 from motorcycle_colours where motorcycle_slug = $1 and id = $2`, [slug, colour], 'That colour does not exist.');
    await t.q(`insert into inventory (dealer_id, motorcycle_slug, colour_id, status, delivery_min_days, delivery_max_days, test_ride, ex_showroom, source, verified_by, verified_at, valid_until)
      values ($1, $2, $3, $4::text::stock_status, $5, $6, $7, $8, $9, $10, now(), now() + make_interval(days => $11::int))
      on conflict (dealer_id, motorcycle_slug, colour_id) do update set status = excluded.status, delivery_min_days = excluded.delivery_min_days, delivery_max_days = excluded.delivery_max_days, test_ride = excluded.test_ride,
        ex_showroom = excluded.ex_showroom, source = excluded.source, verified_by = excluded.verified_by, verified_at = excluded.verified_at, valid_until = excluded.valid_until`,
      [v.dealerId, slug, colour, v.status, v.minDays, v.maxDays ?? v.minDays, v.testRide === '' ? null : v.testRide === 'yes', v.exShowroom, v.source, me, v.days]);
    await log('stock confirmed', 'dealer', v.dealerId, { slug, colour, status: v.status, source: v.source, days: v.days });
  });
}
export async function removeStock(f: FormData) {
  return admin(async (t, log) => {
    const { id: row } = read(z.object({ id: z.uuid() }), f);
    const was = await one<{ dealer: string; slug: string; colour: string }>(t, `delete from inventory where id = $1 returning dealer_id dealer, motorcycle_slug slug, colour_id colour`, [row], 'That entry is already gone.');
    await log('stock entry removed', 'dealer', was.dealer, was);
  });
}

export async function saveDealer(f: FormData) {
  return admin(async (t, log) => {
    const v = read(z.object({ id, name: text(120), type: z.enum(['sales', 'service', 'spares']), city: text(60), area: z.string().trim().max(80), address: text(300), phone: blank(z.string().transform((s) => s.replace(/[\s-]/g, '').replace(/^(?:\+?91|0)(?=\d{10}$)/, '')).pipe(z.string().regex(/^\d{8,11}$/, 'Use digits only, with the area code for a landline.'))), lat: z.coerce.number().min(7.9).max(13.7), lng: z.coerce.number().min(76).max(80.5), sourceUrl: web, active: on, paymentsAuthorised: on, evidence: z.string().trim().max(200) }), f);
    const was = await t.one<{ pay: boolean }>(`select payments_authorised pay from dealers where id = $1 for update`, [v.id]);
    if (v.paymentsAuthorised && !was?.pay && v.evidence.length < 8) throw new Refused('Say where the written authorisation is kept before you allow deposits for this showroom.');
    if (!was) { if (!/^[a-z0-9-]{3,60}$/.test(v.id)) throw new Refused('Use small letters, numbers and dashes for the reference.'); }
    await t.q(`insert into dealers (id, name, type, city, area, address, phone, lat, lng, source_url, captured_at, active, payments_authorised) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, current_date, $11, $12)
      on conflict (id) do update set name = excluded.name, type = excluded.type, city = excluded.city, area = excluded.area, address = excluded.address, phone = excluded.phone, lat = excluded.lat, lng = excluded.lng, source_url = excluded.source_url, active = excluded.active, payments_authorised = excluded.payments_authorised, updated_at = now()`,
      [v.id, v.name, v.type, v.city, v.area, v.address, v.phone, v.lat, v.lng, v.sourceUrl, v.active, v.paymentsAuthorised]);
    await log(was ? 'showroom changed' : 'showroom added', 'dealer', v.id, { active: v.active, ...(was?.pay !== v.paymentsAuthorised && { paymentsAuthorised: v.paymentsAuthorised, evidence: v.evidence }) });
  }, [TAGS.dealers]);
}

export async function moveOrder(f: FormData) {
  return admin(async (t, log) => {
    const v = read(z.object({ id: z.uuid(), to: z.enum(['placed', 'dealer_contacted', 'confirmed', 'allocated', 'ready', 'delivered', 'cancelled']), note: z.string().trim().max(300) }), f);
    const o = await one<{ status: OrderStatus; number: string; pay: string; demo: boolean }>(t, `select status::text status, number, payment_status::text pay, is_demo demo from orders where id = $1 for update`, [v.id], 'That order was not found.');
    if (!canMove(o.status, v.to)) throw new Refused(`This order is at “${orderLabel(o.status)}”. It cannot go to “${orderLabel(v.to)}” from there.`);
    if (!o.demo && o.pay !== 'paid' && v.to !== 'cancelled') throw new Refused('The deposit has not been received, so this order cannot move on yet.');
    if (v.to === 'cancelled' && v.note.length < 5) throw new Refused('Tell the customer why it was cancelled.');
    await t.q(`update orders set status = $2::text::order_status, updated_at = now() where id = $1`, [v.id, v.to]);
    await t.q(`insert into order_events (order_id, status, note) values ($1, $2::text::order_status, $3)`, [v.id, v.to, v.note]);
    await log('order moved', 'order', o.number, { from: o.status, to: v.to, ...(v.to === 'cancelled' && o.pay === 'paid' && { refundDue: true }) });
  });
}

export async function answerRequest(f: FormData) {
  return admin(async (t, log) => {
    const v = read(z.object({ id: z.uuid(), kind: z.enum(['ride', 'stock']), status: z.enum(['requested', 'confirmed', 'completed', 'declined']), reply: z.string().trim().max(500) }), f);
    if (v.status !== 'requested' && v.reply.length < 5) throw new Refused('Write a short reply. The customer reads it in their account.');
    await one(t, `update ${v.kind === 'ride' ? 'test_rides' : 'availability_requests'} set status = $2::text::request_status, dealer_reply = $3 where id = $1 returning id`, [v.id, v.status, v.reply || null], 'That request was not found.');
    await log('request answered', v.kind === 'ride' ? 'test ride' : 'stock question', v.id, { status: v.status });
  });
}

const RULES = z.object({
  effective: date, lifeTax: z.array(z.object({ upTo: z.number().nullable(), rate: z.number().min(0).max(1) })).min(1), thirdParty5yr: z.array(z.object({ upToCc: z.number().nullable(), premium: z.number().min(0) })).min(1),
  ownDamageRate: z.tuple([z.number().min(0).max(0.2), z.number().min(0).max(0.2)]), personalAccident: z.number().min(0), gstOnInsurance: z.number().min(0).max(1), registration: z.tuple([z.number().min(0), z.number().min(0)]), handling: z.tuple([z.number().min(0), z.number().min(0)]),
}).refine((r) => r.lifeTax.at(-1)!.upTo === null && r.thirdParty5yr.at(-1)!.upToCc === null, 'The last tax and insurance bands need null as their limit, so every motorcycle falls into one.');
export async function saveSettings(f: FormData) {
  return admin(async (t, log) => {
    const v = read(z.object({ demoMode: on, deposit: whole(0, 100_000), rules: z.string().max(4000) }), f);
    let raw: unknown; try { raw = JSON.parse(v.rules); } catch { throw new Refused('The on-road rules are not valid JSON. Check the commas and brackets.'); }
    const rules = RULES.safeParse(raw);
    if (!rules.success) throw new Refused(`On-road rules, ${rules.error.issues[0].path.join('.') || 'bands'}: ${rules.error.issues[0].message}`);
    for (const [k, val] of [['demo_mode', v.demoMode], ['booking_deposit', v.deposit], ['on_road', rules.data]] as const) await t.q(`insert into settings (key, value) values ($1, $2::text::jsonb) on conflict (key) do update set value = excluded.value, updated_at = now()`, [k, JSON.stringify(val)]);
    await log('settings changed', 'site', 'settings', { demoMode: v.demoMode, deposit: v.deposit });
  }, [TAGS.settings]);
}
