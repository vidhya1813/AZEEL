import 'server-only';
import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { getMyOrders } from '@/lib/commerce/orders';
import { orderLabel, paymentLabel, requestLabel } from '@/lib/commerce/status';
import { getMotorcycle, getMotorcycles } from '@/lib/data/catalogue';
import { asUser } from '@/lib/db';
import type { RequestStatus, User } from '@/lib/types';
import { brief, onRoad, search, shopFact, showrooms, stock } from './facts';

/** What the browser is told while an answer is being written. Raw model messages and tool results never leave the server. */
export type Card = { kind: 'motorcycle'; slug: string; name: string; colourId: string; priceLow: number | null } | { kind: 'link'; title: string; detail: string; href: string; action: string };
export type Event = { t: 'session'; v: string } | { t: 'clear' } | { t: 'text'; v: string } | { t: 'step'; v: string } | { t: 'card'; v: Card } | { t: 'suggest'; v: string[] } | { t: 'mode'; v: 'ai' | 'guide'; why?: string } | { t: 'error'; v: string };

const slug = z.string().describe('Motorcycle slug, for example "classic-350"');
const none = 'No motorcycle has that slug. Call search_motorcycles to see the valid ones.';

export function companionTools(user: User | null, emit: (e: Event) => void, about: (slug: string) => void) {
  const showBike = async (s: string) => { const b = await getMotorcycle(s); if (b) { about(s); emit({ t: 'card', v: { kind: 'motorcycle', slug: b.slug, name: b.name, colourId: b.colours[0].id, priceLow: b.priceLow } }); } return b; };
  return [
    betaZodTool({
      name: 'search_motorcycles', eager_input_streaming: true,
      description: 'Lists Royal Enfield motorcycles on sale in India that match the given limits, with price, power, seat height and weight. Call it with no limits to see them all. Use it before recommending anything. A motorcycle whose seat height or weight is not published is left out when that limit is set.',
      inputSchema: z.object({
        family: z.enum(['Heritage', 'Roadster', 'Adventure', 'Bobber', 'Cruiser', 'Scrambler', 'Cafe Racer']).optional(),
        use: z.enum(['touring', 'highway', 'city', 'weekend', 'heritage', 'style', 'trail', 'value', 'beginner', 'sport', 'mountain', 'short-rider', 'pillion']).optional(),
        maxPrice: z.number().optional().describe('Highest ex-showroom starting price in rupees. If the rider gave an on-road budget, divide it by about 1.2 first.'),
        maxSeatMm: z.number().optional(), maxWeightKg: z.number().optional(), minCc: z.number().optional(), maxCc: z.number().optional(),
      }),
      run: async (w) => { emit({ t: 'step', v: 'Looking through the collection' }); const r = await search(w); return JSON.stringify({ count: r.length, motorcycles: r.map(brief) }); },
    }),
    betaZodTool({
      name: 'get_motorcycle', eager_input_streaming: true,
      description: 'Full published specification, colours and price for one motorcycle. A null value means Royal Enfield does not list it.',
      inputSchema: z.object({ slug }),
      run: async (i) => { const b = await getMotorcycle(i.slug); if (!b) return none; about(b.slug); emit({ t: 'step', v: `Reading the ${b.name} specification` }); return JSON.stringify({ ...brief(b), story: b.story, specs: b.specs, tyres: b.tyresListed ? b.tyres : 'not listed', colours: b.colours.map((c) => ({ id: c.id, name: c.name, matt: c.matte })), priceBasis: b.priceBasis, priceReadOn: b.priceCapturedAt, priceNote: b.priceNote }); },
    }),
    betaZodTool({
      name: 'estimate_on_road', eager_input_streaming: true,
      description: 'Estimated Tamil Nadu on-road price range for one motorcycle, with its parts: life tax, insurance, registration and handling.',
      inputSchema: z.object({ slug }),
      run: async (i) => { const r = await onRoad(i.slug); if (!r) return none; about(i.slug); emit({ t: 'step', v: 'Working out the on-road estimate' }); return JSON.stringify({ motorcycle: r.bike.name, low: r.road.low, high: r.road.high, parts: r.road.lines, note: 'Estimate only. The showroom gives the final figure.' }); },
    }),
    betaZodTool({
      name: 'find_showrooms', eager_input_streaming: true,
      description: 'Verified Royal Enfield sales showrooms in one Tamil Nadu town, with address, phone and whether each is open right now. If the town has none, it returns the towns that do.',
      inputSchema: z.object({ town: z.string() }),
      run: async (i) => { emit({ t: 'step', v: `Finding showrooms in ${i.town.slice(0, 40)}` }); const r = await showrooms(i.town); if (!r.town) return JSON.stringify({ error: 'No showroom listed in that town.', townsWithShowrooms: r.towns });
        emit({ t: 'card', v: { kind: 'link', title: `Showrooms in ${r.town}`, detail: `${r.list.length} listed, with directions and hours`, href: `/tamil-nadu?city=${encodeURIComponent(r.town)}`, action: 'Open' } }); return JSON.stringify({ town: r.town, count: r.list.length, showrooms: r.list.slice(0, 15).map(shopFact) }); },
    }),
    betaZodTool({
      name: 'check_stock', eager_input_streaming: true,
      description: 'What showrooms in one town have confirmed about stock and delivery for a motorcycle. Most have confirmed nothing, which means unknown, not unavailable. Rows with sample=true are invented demonstration data and must be described that way.',
      inputSchema: z.object({ slug, town: z.string(), colourId: z.string().optional() }),
      run: async (i) => { emit({ t: 'step', v: 'Checking confirmed stock' }); const r = await stock(i.slug, i.town, i.colourId); if (!r.bike) return none; if (!r.town) return 'No showroom listed in that town. Call find_showrooms for valid towns.'; about(i.slug);
        emit({ t: 'card', v: { kind: 'link', title: `${r.bike.name} in ${r.town}`, detail: 'Ask a showroom to confirm stock', href: `/tamil-nadu?city=${encodeURIComponent(r.town)}&m=${r.bike.slug}${i.colourId ? `&c=${encodeURIComponent(i.colourId)}` : ''}`, action: 'Open' } });
        return JSON.stringify({ town: r.town, motorcycle: r.bike.name, confirmed: r.rows.map((x) => ({ showroom: x.showroom.name, phone: x.showroom.phone, colour: x.colour, status: x.status, deliveryDays: x.days, basis: x.basis, sample: x.sample })), showroomsWithNothingConfirmed: r.unknown }); },
    }),
    betaZodTool({
      name: 'show_motorcycles', eager_input_streaming: true,
      description: 'Shows picture cards for one to three motorcycles under your answer. Call it once, when you name the ones you recommend or compare.',
      inputSchema: z.object({ slugs: z.array(z.string()).min(1).max(3) }),
      run: async (i) => { const shown = (await Promise.all(i.slugs.map(showBike))).filter(Boolean).map((b) => b!.name);
        if (shown.length > 1) emit({ t: 'card', v: { kind: 'link', title: 'Side by side', detail: shown.join(', '), href: `/compare?m=${i.slugs.map(encodeURIComponent).join(',')}`, action: 'Compare' } }); return shown.length ? `Shown: ${shown.join(', ')}` : none; },
    }),
    betaZodTool({
      name: 'offer_test_ride', eager_input_streaming: true,
      description: 'Shows a button that opens the test ride form with the motorcycle and showroom filled in. It sends nothing: the rider chooses a date, submits it, and the showroom has to confirm.',
      inputSchema: z.object({ slug, showroomId: z.string().optional().describe('The id from find_showrooms') }),
      run: async (i) => { const b = await getMotorcycle(i.slug); if (!b) return none; about(b.slug); emit({ t: 'card', v: { kind: 'link', title: `Test ride: ${b.name}`, detail: 'Choose a date and send the request', href: `/test-ride?m=${b.slug}${i.showroomId ? `&d=${encodeURIComponent(i.showroomId)}` : ''}`, action: 'Fill in' } }); return 'Button shown. Nothing has been requested yet.'; },
    }),
    betaZodTool({
      name: 'offer_booking', eager_input_streaming: true,
      description: 'Shows a button that opens the booking page for one motorcycle and colour. It books nothing and takes no payment.',
      inputSchema: z.object({ slug, colourId: z.string(), showroomId: z.string().optional() }),
      run: async (i) => { const b = await getMotorcycle(i.slug), c = b?.colours.find((x) => x.id === i.colourId); if (!b) return none; if (!c) return `Not a colour of this motorcycle. Valid ids: ${b.colours.map((x) => x.id).join(', ')}`; about(b.slug);
        emit({ t: 'card', v: { kind: 'link', title: `Book: ${b.name}, ${c.name}`, detail: 'Review everything before you confirm', href: `/checkout?m=${b.slug}&c=${c.id}${i.showroomId ? `&d=${encodeURIComponent(i.showroomId)}` : ''}`, action: 'Review' } }); return 'Button shown. Nothing has been booked.'; },
    }),
    betaZodTool({
      name: 'my_bookings', eager_input_streaming: true,
      description: 'The signed-in rider’s own bookings, test ride requests and stock questions, with their status.',
      inputSchema: z.object({}),
      run: async () => {
        if (!user) return 'The rider is not signed in. Ask them to sign in to see their bookings.';
        emit({ t: 'step', v: 'Opening your bookings' });
        const bikes = await getMotorcycles(), orders = await getMyOrders(user);
        const rides = await asUser(user.id, (t) => t.q<{ slug: string; date: string; status: RequestStatus; reply: string | null }>(`select motorcycle_slug slug, preferred_date::text date, status::text status, dealer_reply reply from test_rides where user_id = $1 order by created_at desc limit 10`, [user.id]));
        return JSON.stringify({ bookings: orders.slice(0, 10).map((o) => ({ number: o.number, items: o.items.map((x) => `${x.name}, ${x.colourName}`), status: orderLabel(o.status), payment: paymentLabel[o.paymentStatus], showroom: `${o.dealer.name}, ${o.dealer.city}`, phone: o.dealer.phone, demonstration: o.isDemo, placed: o.createdAt })), testRides: rides.map((r) => ({ motorcycle: bikes.find((b) => b.slug === r.slug)?.name, date: r.date, status: requestLabel[r.status], reply: r.reply })) });
      },
    }),
  ];
}
