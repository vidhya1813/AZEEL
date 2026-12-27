import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { localMode } from '@/lib/env';
import { asAnon, asService, type Tx } from '@/lib/db';
import type { Colour, Dealer, Motorcycle, SiteSettings, Stock } from '@/lib/types';

/** Admin edits clear these tags, so a published change is visible on the next page load. */
export const TAGS = { catalogue: 'catalogue', dealers: 'dealers', settings: 'settings' } as const;

const BIKE = `m.slug, m.name, m.family, m.headline, m.tagline, m.story, m.price_low "priceLow", m.price_high "priceHigh", m.price_basis "priceBasis",
  m.price_source_url "priceSourceUrl", m.price_captured_at::text "priceCapturedAt", m.price_note "priceNote", m.specs, m.tyres,
  m.tyres_listed "tyresListed", to_jsonb(m.uses) uses, m.featured, m.active,
  coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'tank', c.tank, 'panel', c.panel, 'stripe', c.stripe, 'matte', c.matte, 'engine', c.engine) order by c.sort)
    from motorcycle_colours c where c.motorcycle_slug = m.slug and c.active), '[]'::jsonb) colours`;
export const readMotorcycles = (tx: Tx) => tx.q<Motorcycle>(`select ${BIKE} from motorcycles m order by m.sort`);

const DEALER = `id, name, type, city, area, address, pincode, lat, lng, phone, hours, source_url "sourceUrl", map_url "mapUrl",
  captured_at::text "capturedAt", active, payments_authorised "paymentsAuthorised"`;
export const readDealers = (tx: Tx) => tx.q<Dealer>(`select ${DEALER} from dealers order by city, type, name`);

export async function readSettings(tx: Tx): Promise<SiteSettings> {
  const s = Object.fromEntries((await tx.q<{ key: string; value: unknown }>('select key, value from settings')).map((r) => [r.key, r.value]));
  return { demoMode: s.demo_mode === true, bookingDeposit: Number(s.booking_deposit ?? 0), onRoad: s.on_road as SiteSettings['onRoad'] };
}

// Next keeps this cache on disk, where it would outlive a deleted .data folder. So the local database is always read directly.
const kept: typeof unstable_cache = localMode ? (read) => read : unstable_cache;
export const getMotorcycles = cache(kept(() => asAnon(readMotorcycles), ['motorcycles-v1'], { tags: [TAGS.catalogue], revalidate: 3600 }));
export const getDealers = cache(kept(() => asAnon(readDealers), ['dealers-v1'], { tags: [TAGS.dealers], revalidate: 3600 }));
export const getSettings = cache(kept(() => asService(readSettings), ['settings-v1'], { tags: [TAGS.settings], revalidate: 3600 }));

export const getMotorcycle = async (slug: string) => (await getMotorcycles()).find((m) => m.slug === slug) ?? null;
export const findColour = (m: Motorcycle, id: string | null | undefined): Colour => m.colours.find((c) => c.id === id) ?? m.colours[0];

/**
 * The only way stock reaches a page. Confirmed rows that have expired are left out rather than shown as old news,
 * and invented rows are returned only while demo mode is on, carrying kind: 'demo' so they are always labelled.
 */
export async function getStock(filter: { slug?: string; colourId?: string; dealerIds?: string[] }): Promise<Stock[]> {
  const { demoMode } = await getSettings();
  const where = `($1::text is null or motorcycle_slug = $1) and ($2::text is null or colour_id = $2)
    and ($3::text is null or dealer_id in (select jsonb_array_elements_text($3::text::jsonb)))`;
  const params = [filter.slug ?? null, filter.colourId ?? null, filter.dealerIds ? JSON.stringify(filter.dealerIds) : null];
  const cols = `dealer_id "dealerId", motorcycle_slug slug, colour_id "colourId", status, delivery_min_days "deliveryMinDays", delivery_max_days "deliveryMaxDays", test_ride "testRide"`;
  return asService(async (tx) => {
    const verified = await tx.q<Stock>(`select 'verified' kind, ${cols}, ex_showroom "exShowroom", source, verified_at::text "verifiedAt" from inventory where valid_until > now() and ${where}`, params);
    if (!demoMode) return verified;
    const known = new Set(verified.map((s) => `${s.dealerId}|${s.slug}|${s.colourId}`));
    const demo = await tx.q<Stock>(`select 'demo' kind, ${cols}, null::int "exShowroom", null::text source, null::text "verifiedAt" from demo_inventory where ${where}`, params);
    return [...verified, ...demo.filter((s) => !known.has(`${s.dealerId}|${s.slug}|${s.colourId}`))];
  });
}
