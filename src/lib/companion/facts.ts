import 'server-only';
import { getDealers, getMotorcycles, getSettings, getStock } from '@/lib/data/catalogue';
import { clock, day, inr, inrAbout, openNow } from '@/lib/format';
import { estimateOnRoad } from '@/lib/onroad';
import type { Dealer, Motorcycle } from '@/lib/types';

/** Plain functions over the site's own database. The model and the built-in guide both answer from these. */
export interface Wish { family?: string; use?: string; maxPrice?: number; maxSeatMm?: number; minCc?: number; maxCc?: number; maxWeightKg?: number }

export const brief = (b: Motorcycle) => ({ slug: b.slug, name: b.name, type: b.family, cc: b.specs.cc, bhp: b.specs.powerBhp, seatMm: b.specs.seat, kerbKg: b.specs.kerb, exShowroom: b.priceLow && [b.priceLow, b.priceHigh], goodFor: b.uses, line: b.tagline });

export async function search(w: Wish) {
  return (await getMotorcycles()).filter((b) => (!w.family || b.family.toLowerCase() === w.family.toLowerCase()) && (!w.use || b.uses.includes(w.use)) && (!w.maxPrice || (b.priceLow !== null && b.priceLow <= w.maxPrice))
    && (!w.maxSeatMm || (b.specs.seat !== null && b.specs.seat <= w.maxSeatMm)) && (!w.minCc || b.specs.cc >= w.minCc) && (!w.maxCc || b.specs.cc <= w.maxCc) && (!w.maxWeightKg || (b.specs.kerb !== null && b.specs.kerb <= w.maxWeightKg)));
}

export async function onRoad(slug: string) {
  const [bikes, s] = await Promise.all([getMotorcycles(), getSettings()]);
  const b = bikes.find((x) => x.slug === slug);
  if (!b?.priceLow || !b.priceHigh) return null;
  const r = estimateOnRoad(b.priceLow, b.priceHigh, b.specs.cc, s.onRoad);
  return { bike: b, road: r, summary: `${inrAbout(r.low, r.high)} on the road in Tamil Nadu (an estimate). That covers ${inr(b.priceLow)} to ${inr(b.priceHigh)} ex-showroom, about ${inrAbout(r.lines[1].low, r.lines[1].high)} life tax, ${inrAbout(r.lines[2].low, r.lines[2].high)} insurance and up to ${inrAbout(r.lines[3].high, r.lines[3].high)} in registration and handling.` };
}

export const shopFact = (d: Dealer) => {
  const o = openNow(d.hours);
  return { id: d.id, name: d.name, area: d.area, address: d.address, phone: d.phone, today: o?.today ? `${clock(o.today[0])} to ${clock(o.today[1])}` : o ? 'closed today' : 'hours not listed', openNow: o?.open ?? null };
};
export async function showrooms(town: string) {
  const all = (await getDealers()).filter((d) => d.type === 'sales'), towns = [...new Set(all.map((d) => d.city))];
  const alias: Record<string, string> = { trichy: 'Tiruchirappalli', tuticorin: 'Thoothukudi', kovai: 'Coimbatore', tanjore: 'Thanjavur', udhagamandalam: 'Ooty', madras: 'Chennai', sivagangai: 'Sivaganga', nellai: 'Tirunelveli', tiruvarur: 'Thiruvarur' };
  const t = town.trim().toLowerCase(), name = towns.find((x) => x.toLowerCase() === t) ?? alias[t] ?? towns.find((x) => t.length > 3 && (x.toLowerCase().startsWith(t) || t.includes(x.toLowerCase())));
  return { town: name ?? null, towns, list: name ? all.filter((d) => d.city === name) : [] };
}

export async function stock(slug: string, town: string, colourId?: string) {
  const [bikes, s] = await Promise.all([getMotorcycles(), showrooms(town)]);
  const b = bikes.find((x) => x.slug === slug);
  if (!b || !s.town) return { bike: b ?? null, town: s.town, rows: [], unknown: 0 };
  const found = await getStock({ slug, colourId, dealerIds: s.list.map((d) => d.id) });
  const rows = found.map((r) => ({ showroom: s.list.find((d) => d.id === r.dealerId)!, colour: b.colours.find((c) => c.id === r.colourId)?.name ?? r.colourId, status: r.status, days: r.deliveryMinDays !== null ? [r.deliveryMinDays, r.deliveryMaxDays] : null,
    basis: r.kind === 'demo' ? 'INVENTED SAMPLE DATA for a demonstration, not real stock' : `confirmed ${day(r.verifiedAt!)}, ${r.source}`, sample: r.kind === 'demo' }));
  return { bike: b, town: s.town, rows, unknown: s.list.length - new Set(rows.map((r) => r.showroom.id)).size };
}
