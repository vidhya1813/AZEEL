import 'server-only';
import { getMyOrders } from '@/lib/commerce/orders';
import { orderLabel, stockLabel } from '@/lib/commerce/status';
import { getMotorcycles } from '@/lib/data/catalogue';
import { inrAbout, inrRange, phoneText, plural } from '@/lib/format';
import type { Motorcycle, User } from '@/lib/types';
import { onRoad, search, shopFact, showrooms, stock, type Wish } from './facts';
import type { Event } from './tools';

/**
 * Answers without a language model, straight from the database. It runs when no Claude credentials are set or the
 * service cannot be reached, and the panel says so. It understands a fixed set of questions and admits when it does not.
 */
export interface Context { slug?: string; town?: string; pair?: string; /** The motorcycles last weighed against each other. */ among?: string[] }

const clean = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}.\s]/gu, ' ').replace(/\s+/g, ' ')} `;

/** “On road”, “onroad” and “on the road” all mean the price with tax and insurance. */
const ON_ROAD = / on ?(?:the )?road /;

export function findBikes(text: string, bikes: Motorcycle[]) {
  let t = clean(text); const hit: Motorcycle[] = [];
  const take = (b: Motorcycle, words: string) => { t = t.replace(` ${words} `, ' | '); if (!hit.includes(b)) hit.push(b); };
  const order: [Motorcycle, string][] = [];
  for (const b of bikes) { const n = clean(b.name).trim(); order.push([b, n], [b, n.replace(/ \d+$/, '')]); }
  for (const [b, w] of order.sort((a, z) => z[1].length - a[1].length)) if (t.includes(` ${w} `)) take(b, w);
  for (const [w, slugPart] of [['classic', 'classic-350'], ['bullet', 'bullet-350'], ['gt', 'continental'], ['continental', 'continental'], ['interceptor', 'interceptor'], ['himalayan', 'himalayan'], ['scram', 'scram'], ['goan', 'goan'], ['bear', 'bear'], ['shotgun', 'shotgun'], ['hunter', 'hunter'], ['meteor', 'meteor'], ['guerrilla', 'guerrilla'], ['guerilla', 'guerrilla']] as const)
    if (t.includes(` ${w} `)) { const b = bikes.find((x) => x.slug.startsWith(slugPart)) ?? bikes.find((x) => x.slug.includes(slugPart)); if (b) take(b, w); }
  return hit;
}

/** Reads height, budget and riding style out of a sentence. */
export function readWish(text: string): Wish & { said: string[] } {
  const t = clean(text), said: string[] = [], w: Wish = {};
  const ft = t.match(/ (\d) ?(?:ft|feet|foot) ?(\d{1,2})? /) ?? text.match(/\b(\d)['’]\s?(\d{1,2})?/), cm = t.match(/ (1\d\d) ?cm /);
  const height = ft ? Number(ft[1]) * 30.48 + Number(ft[2] ?? 0) * 2.54 : cm ? Number(cm[1]) : null;
  if (height && height > 120 && height < 215) { w.maxSeatMm = height < 160 ? 790 : height < 168 ? 805 : undefined; if (w.maxSeatMm) said.push(`a seat no higher than ${w.maxSeatMm} mm, for your height`); }
  if (!w.maxSeatMm && / (short|shorter|low seat|not tall) /.test(t)) { w.maxSeatMm = 800; said.push('a low seat'); }
  const money = t.match(/ (\d+(?:\.\d+)?) ?(lakhs?|lacs?|l) /);
  if (money) { const n = Number(money[1]) * 1e5; w.maxPrice = ON_ROAD.test(t) ? n / 1.2 : n; said.push(`a price up to ₹${money[1]} lakh${ON_ROAD.test(t) ? ' on the road' : ' ex-showroom'}`); }
  const uses: [RegExp, string, string][] = [[/ (new to|first bike|first motorcycle|beginner|learn|learning|learner) /, 'beginner', 'someone new to riding'], [/ (tour|touring|long ride|long rides|long distance|ladakh|road trip) /, 'touring', 'long rides'], [/ (off ?road|trail|trails|mud|adventure) /, 'trail', 'rough roads'], [/ (hill|hills|mountain|mountains|ooty|kodaikanal|ghat) /, 'mountain', 'the hills'], [/ (city|office|commute|commuting|daily|traffic) /, 'city', 'daily town riding'], [/ (wife|husband|pillion|passenger|family|two people) /, 'pillion', 'carrying a passenger'], [/ (highway|highways) /, 'highway', 'the highway'], [/ (fast|sporty|sport|cafe racer) /, 'sport', 'quicker riding'], [/ (cheap|cheapest|affordable|value|budget) /, 'value', 'value for money'], [/ (vintage|old school|heritage|traditional|retro) /, 'heritage', 'a traditional look'], [/ (style|stylish|custom) /, 'style', 'style']];
  const u = uses.find(([r]) => r.test(t));
  if (u) { w.use = u[1]; said.push(u[2]); }
  return { ...w, said };
}

const townIn = async (text: string, fallback?: string) => {
  const t = clean(text), { towns } = await showrooms('');
  const direct = towns.filter((x) => t.includes(` ${x.toLowerCase()} `)).sort((a, b) => b.length - a.length)[0];
  if (direct) return direct;
  for (const w of t.trim().split(' ')) if (w.length > 4) { const r = await showrooms(w); if (r.town && !/^(where|which|there|classic|hunter|meteor|bullet|motor)/.test(w)) return r.town; }
  return fallback;
};

/** Follow-up questions about the motorcycles just compared or suggested, such as “which one is lighter?” */
const CONTESTS: { ask: RegExp; word: string; best: 'min' | 'max'; of: (b: Motorcycle) => number | null; show: (b: Motorcycle) => string; missing: string }[] = [
  { ask: / (cheaper|cheapest|less expensive|costs less) /, word: 'costs less', best: 'min', of: (b) => b.priceLow, show: (b) => `${inrRange(b.priceLow, b.priceHigh)} ex-showroom`, missing: 'price' },
  { ask: / (lighter|lightest|weighs less) /, word: 'is lighter', best: 'min', of: (b) => b.specs.kerb, show: (b) => `${b.specs.kerb} kg`, missing: 'weight' },
  { ask: / (heavier|heaviest) /, word: 'is heavier', best: 'max', of: (b) => b.specs.kerb, show: (b) => `${b.specs.kerb} kg`, missing: 'weight' },
  { ask: / (lower|lowest|shorter) /, word: 'has the lower seat', best: 'min', of: (b) => b.specs.seat, show: (b) => `${b.specs.seat} mm`, missing: 'seat height' },
  { ask: / (taller|tallest|higher seat) /, word: 'has the taller seat', best: 'max', of: (b) => b.specs.seat, show: (b) => `${b.specs.seat} mm`, missing: 'seat height' },
  { ask: / (powerful|power|stronger|quicker|faster) /, word: 'is more powerful', best: 'max', of: (b) => b.specs.powerBhp, show: (b) => b.specs.power ?? '', missing: 'power' },
  { ask: / (bigger tank|larger tank|more fuel) /, word: 'has the bigger tank', best: 'max', of: (b) => b.specs.fuel, show: (b) => `${b.specs.fuel} litres`, missing: 'tank size' },
];
const list = (parts: string[], word: string) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} ${word} ${parts.at(-1)}`);
async function settle(t: string, bikes: Motorcycle[]) {
  const c = CONTESTS.find((x) => x.ask.test(t));
  if (!c) return null;
  const unknown = bikes.filter((b) => c.of(b) === null), known = bikes.filter((b) => c.of(b) !== null).sort((a, b) => (c.of(a)! - c.of(b)!) * (c.best === 'min' ? 1 : -1));
  if (unknown.length) return `Royal Enfield’s page does not list the ${c.missing} of the ${list(unknown.map((b) => `**${b.name}**`), 'or the')}, so I cannot settle that one.${known.length ? ` For the others: ${known.map((b) => `${b.name}, ${c.show(b)}`).join('; ')}.` : ''}`;
  const [won, ...rest] = known, tied = rest.filter((b) => c.of(b) === c.of(won));
  if (tied.length) return `There is nothing between the ${list([won, ...tied].map((b) => `**${b.name}**`), 'and the')}: ${c.show(won)}.`;
  if (c.missing === 'price' && ON_ROAD.test(t)) {
    const roads = await Promise.all(known.map((b) => onRoad(b.slug)));
    if (roads.every((x) => x !== null)) { const [w, ...l] = roads.map((x) => inrAbout(x!.road.low, x!.road.high)); return `The **${won.name}** ${c.word}: about ${w} on the road, against ${list(rest.map((b, n) => `${l[n]} for the **${b.name}**`), 'and')}. These are estimates for Tamil Nadu.`; }
  }
  return `The **${won.name}** ${c.word}: ${c.show(won)}, against ${list(rest.map((b) => `${c.show(b)} for the **${b.name}**`), 'and')}.`;
}

export async function guide(text: string, ctx: Context, user: User | null, emit: (e: Event) => void): Promise<Context> {
  const bikes = await getMotorcycles(), t = clean(text), named = findBikes(text, bikes);
  const next: Context = { ...ctx }, say = (v: string) => emit({ t: 'text', v });
  const card = (b: Motorcycle) => emit({ t: 'card', v: { kind: 'motorcycle', slug: b.slug, name: b.name, colourId: b.colours[0].id, priceLow: b.priceLow } });
  const link = (title: string, detail: string, href: string, action: string) => emit({ t: 'card', v: { kind: 'link', title, detail, href, action } });
  const bike = named[0] ?? bikes.find((b) => b.slug === ctx.slug), town = await townIn(text, ctx.town);
  if (bike) next.slug = bike.slug;
  if (town) next.town = town;
  const has = (r: RegExp) => r.test(t);

  if (has(/ (my|track) (booking|bookings|order|orders|request|test ride) /) || has(/ (track|tracking) /)) {
    if (!user) { say('Sign in and I can look up your bookings.'); link('Sign in', 'Your bookings and requests', '/sign-in?next=/account', 'Open'); return next; }
    const o = await getMyOrders(user);
    say(o.length ? o.slice(0, 3).map((x) => `- **${x.number}**: ${x.items.map((i) => i.name).join(', ')} at ${x.dealer.name}. ${orderLabel(x.status)}${x.isDemo ? ' (demonstration booking)' : ''}.`).join('\n') : 'You have no bookings yet.');
    link('Your account', 'Bookings, test rides and questions', '/account', 'Open'); return next;
  }
  if (named.length > 1 || (has(/ (compare|versus|vs|difference|better) /) && bike)) {
    const other = named[1] ?? bikes.filter((b) => b.slug !== bike!.slug).sort((a, b) => Math.abs((a.priceLow ?? 0) - (bike!.priceLow ?? 0)) - Math.abs((b.priceLow ?? 0) - (bike!.priceLow ?? 0)))[0], pair = [bike!, other];
    say(pair.map((b) => `- **${b.name}**: ${inrRange(b.priceLow, b.priceHigh)} ex-showroom, ${b.specs.power ?? 'power not listed'}, seat ${b.specs.seat ? `${b.specs.seat} mm` : 'height not listed'}, ${b.specs.kerb ? `${b.specs.kerb} kg` : 'weight not listed'}. ${b.tagline}`).join('\n'));
    pair.forEach(card); link('Side by side', pair.map((b) => b.name).join(' and '), `/compare?m=${pair.map((b) => b.slug).join(',')}`, 'Compare'); next.pair = other.slug; next.among = pair.map((b) => b.slug); return next;
  }
  const among = bikes.filter((b) => ctx.among?.includes(b.slug));
  if (named.length) next.among = undefined;
  else if (among.length > 1) {
    const verdict = await settle(t, among);
    if (verdict) { say(verdict); link('Side by side', list(among.map((b) => b.name), 'and'), `/compare?m=${among.map((b) => b.slug).join(',')}`, 'Compare'); return next; }
  }
  if (has(/ (test ride|test rides|try it|test drive) /)) {
    say(bike ? `You can ask for a test ride on the **${bike.name}**. Pick a showroom and a date, and the showroom confirms with you.` : 'Pick a motorcycle, a showroom and a date. The showroom confirms with you.');
    link(bike ? `Test ride: ${bike.name}` : 'Request a test ride', 'Choose a date and send the request', `/test-ride${bike ? `?m=${bike.slug}` : ''}`, 'Fill in'); return next;
  }
  if (bike && has(/ (stock|available|availability|delivery|deliver|waiting|wait) /)) {
    if (!town) { say(`Which town are you in? I can check who has confirmed stock of the **${bike.name}** there.`); return next; }
    const r = await stock(bike.slug, town);
    say(r.rows.length ? `${r.rows.some((x) => x.sample) ? 'These rows are invented samples for a demonstration, not real stock.\n' : ''}${r.rows.slice(0, 5).map((x) => `- **${x.showroom.name}**, ${x.colour}: ${stockLabel[x.status].toLowerCase()}${x.days ? `, about ${x.days[0]} to ${x.days[1]} days` : ''}`).join('\n')}` : `No showroom in ${town} has confirmed stock of the **${bike.name}** to us, so I cannot say whether it is there. The quickest way to find out is to call.`);
    link(`${bike.name} in ${town}`, `${plural(r.unknown, 'showroom')} still to confirm`, `/tamil-nadu?city=${encodeURIComponent(town)}&m=${bike.slug}`, 'Open'); return next;
  }
  if (has(/ (showroom|showrooms|dealer|dealers|dealership|open|near|nearest|where|shop) /) || (town && town !== ctx.town && !bike)) {
    if (!town) { say(`Which town? I have Royal Enfield’s showrooms in ${(await showrooms('')).towns.length} towns across Tamil Nadu.`); link('Find a showroom', 'All towns, on a map', '/tamil-nadu', 'Open'); return next; }
    const r = await showrooms(town), all = r.list.map(shopFact), openOnly = has(/ (open|now) /), list = openOnly ? all.filter((d) => d.openNow) : all;
    say(openOnly && !list.length ? `None of the ${plural(all.length, 'showroom')} listed in ${town} is open right now.` : `${openOnly ? `Open now in ${town}` : `${plural(all.length, 'showroom')} in ${town}`}:\n${list.slice(0, 5).map((d) => `- **${d.name}**${d.area ? `, ${d.area}` : ''}: ${d.today}${d.phone ? `, ${phoneText(d.phone)}` : ''}`).join('\n')}${list.length > 5 ? `\nand ${list.length - 5} more.` : ''}`);
    link(`Showrooms in ${town}`, 'Addresses, directions and hours', `/tamil-nadu?city=${encodeURIComponent(town)}${bike ? `&m=${bike.slug}` : ''}`, 'Open'); return next;
  }
  if (bike && has(/ (book|buy|purchase|order) /)) {
    say(`You can book the **${bike.name}** through a showroom you choose. You will see every detail before you confirm.`); link(`Book: ${bike.name}`, 'Review everything before you confirm', `/checkout?m=${bike.slug}&c=${bike.colours[0].id}`, 'Review'); return next;
  }
  if (bike && has(/ (price|cost|costs|on road|on the road|onroad|rate|much|emi|tax|insurance) /)) {
    const r = await onRoad(bike.slug);
    say(r ? `The **${bike.name}** comes to about ${r.summary}` : `Royal Enfield has not published a price for the **${bike.name}**.`); card(bike); return next;
  }
  if (bike && has(/ (mileage|kmpl|fuel economy|average) /)) { say(`Royal Enfield’s page for the **${bike.name}** does not state a mileage figure, so I will not guess. Its tank holds ${bike.specs.fuel ?? 'an unlisted number of'} litres.`); card(bike); return next; }
  if (bike && has(/ (colour|colours|color|colors|shade) /)) { say(`The **${bike.name}** comes in ${bike.colours.map((c) => c.name).join(', ')}.`); card(bike); return next; }
  const wish = readWish(text);
  if (wish.said.length || has(/ (recommend|suggest|suits|suit|which (one|bike|motorcycle)|best) /) && !named.length) {
    if (!wish.said.length) { say('Tell me one thing first: is it mostly for town, for long rides, or for rough roads? Your height and budget help too.'); return next; }
    let r = await search(wish); const strict = r.length > 0;
    if (!strict) r = await search({ maxPrice: wish.maxPrice, maxSeatMm: wish.maxSeatMm });
    const pick = r.sort((a, b) => (wish.use === 'beginner' || wish.maxSeatMm ? (a.specs.kerb ?? 999) - (b.specs.kerb ?? 999) : Number(b.featured) - Number(a.featured)) || (a.priceLow ?? 0) - (b.priceLow ?? 0)).slice(0, 3);
    if (!pick.length) { say(`Nothing in the range matches ${wish.said.join(' and ')}. Try a higher budget, or ask me about one motorcycle.`); return next; }
    say(`${strict ? 'Going by' : 'Nothing matches everything, so I kept only the limits you gave. You asked for'} ${wish.said.join(' and ')}, look at these:\n${pick.map((b) => `- **${b.name}**: ${b.specs.seat ? `${b.specs.seat} mm seat, ` : ''}${b.specs.kerb ? `${b.specs.kerb} kg, ` : ''}from ${inrRange(b.priceLow, b.priceLow)}. ${b.tagline}`).join('\n')}\nSit on each one before you decide. Seat height is only part of the fit.`);
    pick.forEach(card); next.slug = pick[0].slug; next.pair = pick[1]?.slug; next.among = pick.map((b) => b.slug); return next;
  }
  if (bike && (named.length || has(/ (it|this|spec|specs|seat|weight|heavy|power|engine|tank|tall|tell) /))) {
    const s = bike.specs;
    say(`**${bike.name}**. ${bike.story}\n- Engine: ${s.cc} cc, ${s.power ?? 'power not listed'}\n- Seat: ${s.seat ? `${s.seat} mm` : 'not listed'}\n- Weight: ${s.kerb ? `${s.kerb} kg` : 'not listed'}\n- Tank: ${s.fuel ? `${s.fuel} litres` : 'not listed'}\n- Ex-showroom: ${inrRange(bike.priceLow, bike.priceHigh)}`); card(bike); return next;
  }
  if (has(/ (hi|hello|hey|vanakkam|namaste|help|thanks|thank) /)) { say('Hello. Tell me your height, your budget and where you ride, and I will suggest a motorcycle. I can also compare two, estimate an on-road price or find a showroom.'); return next; }
  say('I did not follow that. I can suggest a motorcycle from your height, budget and riding, compare two, estimate an on-road price, find showrooms in a town, or open a test ride form.'); return next;
}

export async function suggestions(c: Context): Promise<string[]> {
  const bikes = await getMotorcycles(), b = bikes.find((x) => x.slug === c.slug), p = bikes.find((x) => x.slug === c.pair && x.slug !== c.slug);
  if (!b) return c.town ? [`Which showrooms are open in ${c.town} now?`, 'Which one suits a new rider?', 'Something for long rides under 3 lakh'] : ['I am 5 ft 4 and new to riding. What suits me?', 'Something for long rides under 3 lakh', 'Find a showroom near me'];
  const near = p ?? bikes.filter((x) => x.slug !== b.slug && x.family !== b.family).sort((x, y) => Math.abs((x.priceLow ?? 0) - (b.priceLow ?? 0)) - Math.abs((y.priceLow ?? 0) - (b.priceLow ?? 0)))[0];
  return [`What does the ${b.name} cost on the road?`, `Compare the ${b.name} with the ${near.name}`, c.town ? `Is the ${b.name} in stock in ${c.town}?` : `Book a test ride on the ${b.name}`];
}
