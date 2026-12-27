import type Anthropic from '@anthropic-ai/sdk';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { getUser } from '@/lib/auth';
import { converse, PROMPT_VERSION, textOnly, Unavailable } from '@/lib/companion/engine';
import { guide, suggestions, type Context } from '@/lib/companion/guide';
import type { Event } from '@/lib/companion/tools';
import { getDealers, getMotorcycles } from '@/lib/data/catalogue';
import { asService } from '@/lib/db';
import { env } from '@/lib/env';
import { day } from '@/lib/format';
import { allow, clientIp } from '@/lib/rate';

export const maxDuration = 60;
type Msg = Anthropic.Beta.Messages.BetaMessageParam;
interface Session { id: string; userId: string | null; messages: Msg[]; version: string; context: Context; turns: number }
const Body = z.object({ text: z.string().trim().min(1).max(800), session: z.uuid().nullable(), path: z.string().max(200).default('/'), city: z.string().max(60).default('') });
const TURNS = 40, WHY = { credentials: 'No AI model is connected, so this comes from the built-in guide.', busy: 'The AI could not answer just now, so this comes from the built-in guide.', declined: 'The AI declined that one, so this comes from the built-in guide.', history: 'The AI could not continue that conversation, so this comes from the built-in guide.' };

const KEEP = '30 days';
const refuse = (status: number, message: string) => Response.json({ error: message }, { status });

const sameSite = (request: Request) => { const o = request.headers.get('origin'); return Boolean(o && URL.canParse(o) && new URL(o).host === request.headers.get('host')); };

/** “Start over” removes the conversation from the server as well as from the screen. */
export async function DELETE(request: Request) {
  if (!sameSite(request)) return refuse(403, 'Please use the chat on this site.');
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get('session')), visitor = (await cookies()).get('azeel_visitor')?.value;
  if (id.success && visitor) await asService((t) => t.q('delete from companion_sessions where id = $1 and visitor = $2', [id.data, visitor]));
  return new Response(null, { status: 204 });
}

export async function POST(request: Request) {
  if (!sameSite(request)) return refuse(403, 'Please use the chat on this site.');
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return refuse(400, 'Please send a message of up to 800 characters.');
  const { text, path, city } = parsed.data;

  const jar = await cookies(), user = await getUser();
  let visitor = jar.get('azeel_visitor')?.value;
  if (!visitor || !/^[0-9a-f-]{36}$/.test(visitor)) { visitor = randomUUID(); jar.set('azeel_visitor', visitor, { httpOnly: true, sameSite: 'lax', secure: env.production && !env.allowLocalInProduction, maxAge: 180 * 86400, path: '/' }); }
  const ip = await clientIp();
  if (!(await allow('companion', ip, 20, 600)) || !(await allow('companion-day', ip, 150, 86400))) return refuse(429, 'That is a lot of questions at once. Give me a few minutes, or call a showroom.');

  if (Math.random() < 0.05) await asService((t) => t.q(`delete from companion_sessions where updated_at < now() - $1::text::interval`, [KEEP]));
  const found = parsed.data.session ? await asService((t) => t.one<Session>(`select id, user_id "userId", messages, prompt_version version, context, turns from companion_sessions where id = $1 and visitor = $2 and updated_at > now() - $3::text::interval`, [parsed.data.session, visitor, KEEP])) : null;
  // A conversation belongs to whoever was signed in. It may hold their bookings, so it never carries over to somebody else.
  const usable = found && found.turns < TURNS && (found.userId === null || found.userId === user?.id) ? found : null;
  const s: Session = usable ?? (await asService((t) => t.one<Session>(`insert into companion_sessions (visitor, user_id, prompt_version) values ($1, $2, $3) returning id, user_id "userId", messages, prompt_version version, context, turns`, [visitor, user?.id ?? null, PROMPT_VERSION])))!;

  const [bikes, dealers] = await Promise.all([getMotorcycles(), getDealers()]);
  const seen = bikes.find((b) => path.startsWith(`/motorcycles/${b.slug}`)) ?? bikes.find((b) => new URLSearchParams(path.split('?')[1]).get('m') === b.slug);
  const town = dealers.some((d) => d.city === city) ? city : undefined;
  const ctx: Context = { ...s.context, ...(seen && { slug: seen.slug }), ...(town && !s.context.town && { town }) };

  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(out) {
      let open = true;
      const emit = (e: Event) => { if (open) try { out.enqueue(enc.encode(`${JSON.stringify(e)}\n`)); } catch { open = false; } };
      let messages = s.messages, next = ctx, version = s.version;
      try {
        emit({ t: 'session', v: s.id });
        try {
          if (env.companionOffline) throw new Unavailable('credentials');
          emit({ t: 'mode', v: 'ai' });
          const note = `<page>Looking at: ${seen ? `the ${seen.name} (${seen.slug})` : path.split('?')[0]}. ${ctx.town ? `Chosen town: ${ctx.town}. ` : ''}Today: ${day(new Date().toISOString())}. ${user ? 'Signed in.' : 'Not signed in.'}</page>`;
          messages = await converse(version === PROMPT_VERSION ? messages : textOnly(messages), `${note}\n${text}`, user, emit, (slug) => { next = { ...next, slug, ...(next.slug !== slug && next.slug ? { pair: next.slug } : {}) }; }, request.signal);
          version = PROMPT_VERSION;
        } catch (e) {
          if (!(e instanceof Unavailable)) throw e;
          if (e.why === 'history') messages = textOnly(messages);
          emit({ t: 'clear' }); emit({ t: 'mode', v: 'guide', why: WHY[e.why] });
          next = await guide(text, ctx, user, emit);
        }
        emit({ t: 'suggest', v: await suggestions(next) });
      } catch (e) {
        if (!request.signal.aborted) { console.error('[companion]', e instanceof Error ? e.name : 'error'); emit({ t: 'error', v: 'Something went wrong on our side. Please try again.' }); }
      } finally {
        // Two tabs could answer at once. The first to finish wins, and the other's turn is simply not remembered.
        await asService((t) => t.q(`update companion_sessions set messages = $2::text::jsonb, context = $3::text::jsonb, prompt_version = $4, user_id = coalesce(user_id, $5::uuid), turns = turns + 1, updated_at = now() where id = $1 and turns = $6`, [s.id, JSON.stringify(messages), JSON.stringify(next), version, user?.id ?? null, s.turns])).catch(() => {});
        open = false; try { out.close(); } catch { /* the reader left */ }
      }
    },
  });
  return new Response(body, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } });
}
