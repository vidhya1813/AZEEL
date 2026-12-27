import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { createHash } from 'node:crypto';
import type { User } from '@/lib/types';
import { SYSTEM } from './prompt';
import { companionTools, type Event } from './tools';

type Msg = Anthropic.Beta.Messages.BetaMessageParam;
const MODEL = 'claude-opus-5-6';

/** Changes with the instructions or the tools, so an old conversation is never replayed under new ones. */
export const PROMPT_VERSION = createHash('sha256').update(MODEL + SYSTEM + companionTools(null, () => {}, () => {}).map((t) => JSON.stringify(t)).join()).digest('hex').slice(0, 16);

export class Unavailable extends Error { constructor(readonly why: 'credentials' | 'busy' | 'declined' | 'history') { super(why); } }

let shared: Anthropic | null = null;
const client = () => (shared ??= new Anthropic({ maxRetries: 1, timeout: 55_000 }));

/** Keeps only what was said, for continuing a conversation whose stored reasoning no longer applies. */
export const textOnly = (messages: Msg[]): Msg[] => {
  const out: Msg[] = [];
  for (const m of messages) {
    const text = typeof m.content === 'string' ? m.content : (m.content ?? []).flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n');
    if (!text.trim() || (out.at(-1)?.role === m.role)) continue;
    out.push({ role: m.role, content: text });
  }
  if (out.at(-1)?.role === 'user') out.pop();
  return out.slice(-12)[0]?.role === 'assistant' ? out.slice(-11) : out.slice(-12);
};

/** Runs one rider message to the end and returns the history to store. Throws Unavailable when the guide should answer instead. */
export async function converse(history: Msg[], text: string, user: User | null, emit: (e: Event) => void, about: (slug: string) => void, signal: AbortSignal, api: Anthropic | null = null): Promise<Msg[]> {
  try {
    const runner = (api ?? client()).beta.messages.toolRunner({
      model: MODEL, max_tokens: 8000, max_iterations: 8, stream: true,
      // The whole history goes with each request: refusal fallbacks are not dependable on a server-side thread.
      thread: false,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      thinking: { type: 'adaptive' }, output_config: { effort: 'low' }, cache_control: { type: 'ephemeral' },
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      tools: companionTools(user, emit, about),
      messages: [...history, { role: 'user', content: text }],
    }, { signal });
    let stop: string | null = null, said = '';
    for await (const stream of runner) {
      let fresh = true;
      stream.on('text', (d) => { const v = fresh && said ? `\n\n${d}` : d; emit({ t: 'text', v }); fresh = false; said += v; });
      stop = (await stream.finalMessage()).stop_reason;
    }
    if (stop === 'end_turn') return runner.params.messages;
    if (stop === 'refusal') throw new Unavailable('declined');
    if (stop === 'max_tokens' && said) { emit({ t: 'text', v: '\n\n(That answer was cut short. Ask me to go on.)' }); return textOnly([...history, { role: 'user', content: text }, { role: 'assistant', content: said }]); }
    throw new Unavailable('busy');
  } catch (e) {
    if (e instanceof Unavailable || signal.aborted) throw e;
    // Status only: the message can repeat what the rider wrote.
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    console.error('[companion]', e instanceof Error ? e.name : 'error', status ?? '');
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new Unavailable('credentials');
    if (e instanceof Anthropic.BadRequestError) throw new Unavailable('history');
    if (e instanceof Anthropic.APIError) throw new Unavailable('busy');
    if (e instanceof Anthropic.AnthropicError || /credential|api.?key|auth/i.test(String(e))) throw new Unavailable('credentials');
    throw new Unavailable('busy');
  }
}
