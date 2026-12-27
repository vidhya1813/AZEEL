import Anthropic from '@anthropic-ai/sdk';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEALER, memoryDb } from './setup';
import { converse, textOnly, Unavailable } from '@/lib/companion/engine';
import { findBikes, guide, readWish } from '@/lib/companion/guide';
import type { Event } from '@/lib/companion/tools';
import { getMotorcycles } from '@/lib/data/catalogue';

let db: Awaited<ReturnType<typeof memoryDb>>;
beforeAll(async () => { db = await memoryDb(); });
afterAll(() => db.close());

const ask = async (text: string, ctx = {}) => { const out: Event[] = []; const next = await guide(text, ctx, null, (e) => out.push(e)); return { next, out, text: out.flatMap((e) => (e.t === 'text' ? [e.v] : [])).join('') }; };

describe('built-in guide', () => {
  it('recognises motorcycles by their everyday names', async () => {
    const bikes = await getMotorcycles(), named = (s: string) => findBikes(s, bikes).map((b) => b.slug);
    expect(named('Compare the Hunter 350 with the Classic 350').sort()).toEqual(['classic-350', 'hunter-350']);
    expect(named('is the goan classic 350 nice')).toEqual(['goan-classic-350']);
    expect(named('super meteor 650 or meteor 350').sort()).toEqual(['meteor-350', 'super-meteor-650']);
    expect(named('good morning')).toEqual([]);
  });
  it('reads height, budget and riding from a sentence', () => {
    expect(readWish('I am 5 ft 4 and new to riding')).toMatchObject({ maxSeatMm: 805, use: 'beginner' });
    expect(readWish('touring under 3 lakh')).toMatchObject({ maxPrice: 300_000, use: 'touring' });
    expect(readWish('2.4 lakh on road').maxPrice).toBeCloseTo(200_000);
    expect(readWish('6 ft 2').maxSeatMm).toBeUndefined();
  });
  it('knows a budget on the road is not an ex-showroom budget', () => {
    expect(readWish('Something under 3 lakh on the road').maxPrice).toBeCloseTo(250_000, -1);
    expect(readWish('Something under 3 lakh').maxPrice).toBe(300_000);
  });
  it('never claims stock nobody has confirmed', async () => {
    const r = await ask('Is the Hunter 350 in stock in Madurai?');
    expect(r.text).toMatch(/No showroom in Madurai has confirmed stock/);
    expect(r.next).toEqual({ slug: 'hunter-350', town: 'Madurai' });
  });
  it('calls samples samples', async () => {
    await db.tx('service', (t) => t.q(`update settings set value = 'true' where key = 'demo_mode'`));
    const town = (await db.tx('service', (t) => t.one<{ c: string }>(`select d.city c from demo_inventory i join dealers d on d.id = i.dealer_id where i.motorcycle_slug = 'classic-350' limit 1`)))!.c;
    expect((await ask(`Is the Classic 350 in stock in ${town}?`)).text).toMatch(/invented samples/);
    await db.tx('service', (t) => t.q(`update settings set value = 'false' where key = 'demo_mode'`));
  });
  it('remembers what was being discussed', async () => { expect((await ask('What does it cost on the road?', { slug: 'classic-350' })).text).toMatch(/Classic 350.*on the road in Tamil Nadu \(an estimate\)/s); });
  it('settles a follow-up about the ones just compared, whichever page is open', async () => {
    const pair = { slug: 'classic-350', among: ['continental-gt-650', 'interceptor-650'] };
    expect((await ask('Which one is cheaper on the road?', pair)).text).toMatch(/Interceptor 650\*\* costs less: about ₹.* on the road, against ₹.*Continental GT 650.*estimates/s);
    expect((await ask('And which is lighter?', pair)).text).toMatch(/Continental GT 650\*\* is lighter: 214 kg, against 218 kg/);
    expect((await ask('Which has the lower seat?', pair)).text).toMatch(/does not list the seat height of the \*\*Interceptor 650/);
    expect((await ask('Which is the cheapest?', { among: ['classic-350', 'hunter-350', 'classic-650'] })).text).toMatch(/^The \*\*Hunter 350\*\* costs less: .*Classic 350.* and .*Classic 650/s);
  });
  it('admits it when it does not follow', async () => { expect((await ask('Write me a poem about cheese')).text).toMatch(/did not follow/); });
});

// A stand-in for the API: it records each request and streams back a scripted reply.
type Block = { type: 'text'; text: string } | { type: 'tool_use'; id: string; name: string; input: object };
const stream = (blocks: Block[], stop: string) => {
  const ev = (type: string, d: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`;
  const body = ev('message_start', { message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } })
    + blocks.map((b, index) => ev('content_block_start', { index, content_block: b.type === 'text' ? { type: 'text', text: '' } : { ...b, input: {} } })
      + ev('content_block_delta', { index, delta: b.type === 'text' ? { type: 'text_delta', text: b.text } : { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } }) + ev('content_block_stop', { index })).join('')
    + ev('message_delta', { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 5 } }) + ev('message_stop', {});
  return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
};
const fake = (...replies: (() => Response)[]) => {
  const requests: { url: string; beta: string | null; body: Record<string, any> }[] = [];
  const api = new Anthropic({ apiKey: 'not-a-real-key', maxRetries: 0, fetch: async (url, o) => { requests.push({ url: String(url), beta: new Headers(o?.headers).get('anthropic-beta'), body: JSON.parse(String(o?.body)) }); return replies.shift()!(); } });
  return { api, requests };
};
const run = async (api: Anthropic, text = 'Hello', history: Parameters<typeof converse>[0] = []) => { const out: Event[] = [], slugs: string[] = []; const messages = await converse(history, text, null, (e) => out.push(e), (s) => slugs.push(s), new AbortController().signal, api); return { out, slugs, messages, text: out.flatMap((e) => (e.t === 'text' ? [e.v] : [])).join('') }; };

describe('AI engine', () => {
  it('looks facts up in our database, then answers', async () => {
    const { api, requests } = fake(() => stream([{ type: 'tool_use', id: 'tu_1', name: 'find_showrooms', input: { town: 'Madurai' } }], 'tool_use'), () => stream([{ type: 'text', text: 'There are nine.' }], 'end_turn'));
    const r = await run(api, 'Showrooms in Madurai?');
    expect(r.text).toBe('There are nine.');
    expect(requests).toHaveLength(2);
    expect(requests[0].body).toMatchObject({ model: 'claude-opus-5-6', stream: true, thinking: { type: 'adaptive' }, output_config: { effort: 'low' }, fallbacks: 'default' });
    expect(requests[0].beta).toContain('server-side-fallback-2026-07-01');
    const result = JSON.stringify(requests[1].body.messages.at(-1));
    expect(result).toContain('tool_result'); expect(result).toContain(DEALER);
    // The second request only ever adds to the first.
    expect(requests[1].body.messages.slice(0, requests[0].body.messages.length).map((m: { role: string }) => m.role)).toEqual(requests[0].body.messages.map((m: { role: string }) => m.role));
    expect(r.messages.length).toBeGreaterThanOrEqual(3);
    expect(r.out.some((e) => e.t === 'card')).toBe(true);
  });
  it('gives no booking details to somebody who is not signed in', async () => {
    const { api, requests } = fake(() => stream([{ type: 'tool_use', id: 'tu_1', name: 'my_bookings', input: {} }], 'tool_use'), () => stream([{ type: 'text', text: 'Please sign in.' }], 'end_turn'));
    await run(api, 'My bookings?');
    expect(JSON.stringify(requests[1].body.messages.at(-1))).toContain('not signed in');
  });
  it('hands over to the guide when the AI declines, is busy or has no access', async () => {
    const why = (reply: () => Response) => run(fake(reply).api).then(() => 'answered', (e) => (e instanceof Unavailable ? e.why : String(e)));
    const error = (status: number, type: string) => () => Response.json({ type: 'error', error: { type, message: 'x' } }, { status });
    expect(await why(() => stream([], 'refusal'))).toBe('declined');
    expect(await why(error(401, 'authentication_error'))).toBe('credentials');
    expect(await why(error(529, 'overloaded_error'))).toBe('busy');
    expect(await why(error(400, 'invalid_request_error'))).toBe('history');
  });
  it('keeps only the words when an old conversation is carried on', () => {
    expect(textOnly([{ role: 'user', content: 'Hi' }, { role: 'assistant', content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: 'Hello' }] }, { role: 'user', content: 'Unanswered' }])).toEqual([{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hello' }]);
  });
});
