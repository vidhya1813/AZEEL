import { describe, expect, it, vi } from 'vitest';
import { persist } from '@/lib/persist';

/** Fails the first `n` times, like a connection that keeps dropping. */
const flaky = (n: number) => { let left = n; return vi.fn((url: string, ok: (d: string) => void, _p?: unknown, bad?: (e: unknown) => void) => { if (left-- > 0) bad?.(new Error('reset')); else ok(url); }); };
const run = (n: number, waits = [1, 1]) => { const load = flaky(n); return new Promise<{ got?: string; error?: unknown; calls: number }>((r) => { persist(load, waits)('/a.glb', (got) => r({ got, calls: load.mock.calls.length }), undefined, (error) => r({ error, calls: load.mock.calls.length })); }); };

describe('persist', () => {
  it('asks once when all is well', async () => expect(await run(0)).toEqual({ got: '/a.glb', calls: 1 }));
  it('gets the file after dropped connections', async () => expect(await run(2)).toEqual({ got: '/a.glb', calls: 3 }));
  it('reports the failure in the end', async () => { const r = await run(9); expect(r.error).toBeInstanceOf(Error); expect(r.calls).toBe(3); });
});
