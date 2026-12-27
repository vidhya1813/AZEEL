import 'server-only';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { asService } from '@/lib/db';

/** Counts attempts in the database so the limit holds across server instances. Returns false when over the limit. */
export async function allow(what: string, who: string, limit: number, windowSeconds: number) {
  const bucket = `${what}:${createHash('sha256').update(who).digest('hex').slice(0, 32)}`;
  const start = new Date(Math.floor(Date.now() / 1000 / windowSeconds) * windowSeconds * 1000).toISOString();
  return asService(async (t) => {
    if (Math.random() < 0.02) await t.q(`delete from rate_limits where window_start < now() - interval '2 days'`);
    const r = await t.one<{ hits: number }>(`insert into rate_limits (bucket, window_start) values ($1, $2::text::timestamptz) on conflict (bucket, window_start) do update set hits = rate_limits.hits + 1 returning hits`, [bucket, start]);
    return r!.hits <= limit;
  });
}
/** Vercel sets x-forwarded-for itself, so the first entry can be trusted there. */
export const clientIp = async () => (await headers()).get('x-forwarded-for')?.split(',')[0].trim() || 'local';
