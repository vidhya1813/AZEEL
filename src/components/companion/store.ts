'use client';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Card, Event } from '@/lib/companion/tools';
import { useGarageStore } from '../garage';

export interface Line { id: number; from: 'you' | 'azeel'; text: string; cards: Card[]; note?: string; failed?: boolean }
interface State {
  open: boolean; busy: boolean; step: string; mode: 'ai' | 'guide' | null; session: string | null; lines: Line[]; ideas: string[];
  setOpen: (v: boolean) => void; ask: (text: string) => Promise<void>; stop: () => void; restart: () => void;
}
export const FIRST = ['I am 5 ft 4 and new to riding. What suits me?', 'Compare the Hunter 350 with the Classic 350', 'Which showrooms are open in Madurai now?'];
let abort: AbortController | null = null;

export const useCompanion = create<State>()(persist((set, get) => ({
  open: false, busy: false, step: '', mode: null, session: null, lines: [], ideas: FIRST,
  setOpen: (open) => set({ open }),
  stop: () => abort?.abort(),
  restart: () => { abort?.abort(); const old = get().session; if (old) fetch(`/api/companion?session=${old}`, { method: 'DELETE', keepalive: true }).catch(() => {}); set({ session: null, lines: [], ideas: FIRST, mode: null, busy: false, step: '' }); },
  ask: async (raw) => {
    const text = raw.trim().slice(0, 800);
    set({ open: true });
    if (!text || get().busy) return;
    const me = Date.now(), id = me + 1, mine = new AbortController(); abort = mine;
    set((s) => ({ busy: true, step: '', ideas: [], lines: [...s.lines.slice(-38), { id: me, from: 'you', text, cards: [] }, { id, from: 'azeel', text: '', cards: [] }] }));
    const edit = (f: (l: Line) => Partial<Line>) => set((s) => ({ lines: s.lines.map((l) => (l.id === id ? { ...l, ...f(l) } : l)) }));
    const fail = (v: string) => edit((l) => ({ text: l.text ? `${l.text}\n\n${v}` : v, failed: true }));
    const on = (e: Event) => {
      if (e.t === 'text') { edit((l) => ({ text: l.text + e.v })); set({ step: '' }); }
      else if (e.t === 'step') set({ step: e.v });
      else if (e.t === 'card') edit((l) => (l.cards.some((c) => JSON.stringify(c) === JSON.stringify(e.v)) ? {} : { cards: [...l.cards, e.v] }));
      else if (e.t === 'clear') edit(() => ({ text: '', cards: [] }));
      else if (e.t === 'mode') { set({ mode: e.v }); edit(() => ({ note: e.why })); }
      else if (e.t === 'suggest') set({ ideas: e.v });
      else if (e.t === 'session') set({ session: e.v });
      else if (e.t === 'error') fail(e.v);
    };
    try {
      const r = await fetch('/api/companion', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: mine.signal, body: JSON.stringify({ text, session: get().session, path: (location.pathname + location.search).slice(0, 200), city: useGarageStore.getState().city }) });
      if (!r.ok || !r.body) { const b = (await r.json().catch(() => null)) as { error?: string } | null; fail(b?.error ?? 'I could not answer that. Please try again.'); return; }
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const parts = (rest + value).split('\n'); rest = parts.pop()!;
        for (const p of parts) if (p) on(JSON.parse(p) as Event);
      }
    } catch { if (mine.signal.aborted) edit((l) => ({ text: l.text || 'Stopped.' })); else fail('The connection dropped. Check your internet and ask again.'); }
    finally { if (abort === mine) set((s) => ({ busy: false, step: '', ideas: s.ideas.length ? s.ideas : FIRST })); }
  },
}), {
  name: 'azeel-companion', storage: createJSONStorage(() => sessionStorage), skipHydration: true,
  partialize: ({ session, lines, ideas, mode }) => ({ session, lines, ideas, mode }),
}));
