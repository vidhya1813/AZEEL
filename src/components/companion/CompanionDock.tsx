'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment, useEffect, useRef, useState } from 'react';
import type { Card } from '@/lib/companion/tools';
import { cx, inr } from '@/lib/format';
import { Roundel } from '../Brand';
import { Close, Send } from '../icons';
import { sideImage } from '../shop/BikeCard';
import { useCompanion } from './store';

const Bold = ({ text }: { text: string }) => <>{text.split(/\*\*(.+?)\*\*/g).map((s, i) => (i % 2 ? <strong key={i} className="font-semibold">{s}</strong> : <Fragment key={i}>{s.replace(/\*\*/g, '')}</Fragment>))}</>;

/** Paragraphs and simple lists. Everything is rendered as text, so nothing in an answer can become markup. */
function Prose({ text }: { text: string }) {
  const blocks: { list: boolean; rows: string[] }[] = [];
  for (const row of text.split('\n')) {
    const item = /^\s*(?:[-•*]|\d+\.)\s+(.*)/.exec(row), list = Boolean(item), last = blocks.at(-1);
    if (!row.trim()) { blocks.push({ list: false, rows: [] }); continue; }
    if (last && last.rows.length && last.list === list) last.rows.push(item ? item[1] : row); else blocks.push({ list, rows: [item ? item[1] : row] });
  }
  return <div className="grid gap-2.5">{blocks.filter((b) => b.rows.length).map((b, i) => (b.list ? <ul key={i} className="grid list-disc gap-1.5 pl-5 marker:text-gold">{b.rows.map((r, k) => <li key={k}><Bold text={r} /></li>)}</ul> : <p key={i}><Bold text={b.rows.join(' ')} /></p>))}</div>;
}

function CardView({ card, onGo }: { card: Card; onGo: () => void }) {
  if (card.kind === 'motorcycle') return (
    <Link href={`/motorcycles/${card.slug}`} onClick={onGo} className="group flex items-center gap-3 rounded-[3px] bg-paper pr-4 text-ink hover:bg-paper-light">
      <span className="relative block h-[4.6rem] w-[7.2rem] shrink-0"><Image src={sideImage(card.slug, card.colourId)} alt="" fill sizes="8rem" className="object-contain" /></span>
      <span className="min-w-0"><span className="block font-display text-[1.15rem] leading-tight group-hover:underline">{card.name}</span>{card.priceLow && <span className="plate block text-[1.02rem]">from {inr(card.priceLow)}</span>}</span>
    </Link>
  );
  return (
    <Link href={card.href} onClick={onGo} className="group flex items-center justify-between gap-4 rounded-[3px] bg-night-raised px-4 py-3 ring-1 ring-night-line hover:ring-gold">
      <span><span className="plate block text-[1.12rem]">{card.title}</span><span className="soft block text-[0.98rem] leading-snug">{card.detail}</span></span><span className="plate link shrink-0 text-[1.08rem] text-gold-pale">{card.action}</span>
    </Link>
  );
}

export function CompanionDock() {
  const { open, busy, step, mode, lines, ideas, setOpen, ask, stop, restart } = useCompanion();
  const [draft, setDraft] = useState(''), field = useRef<HTMLTextAreaElement>(null), launch = useRef<HTMLButtonElement>(null), log = useRef<HTMLDivElement>(null);
  const path = usePathname(), was = useRef(false);
  useEffect(() => { void useCompanion.persist.rehydrate(); }, []);
  useEffect(() => {
    if (open) { was.current = true; if (matchMedia('(pointer: fine)').matches) field.current?.focus(); }
    else if (was.current) launch.current?.focus({ preventScroll: true });
  }, [open]);
  // Follow the answer as it is written, unless the reader has scrolled back.
  useEffect(() => { const el = log.current; if (el && (busy ? el.scrollHeight - el.scrollTop - el.clientHeight < 260 : true)) el.scrollTop = el.scrollHeight; }, [lines, step, open, busy, ideas]);
  const send = () => { if (!draft.trim() || busy) return; void ask(draft); setDraft(''); };
  const leave = () => { if (matchMedia('(max-width: 639px)').matches) setOpen(false); };
  if (path.startsWith('/admin')) return null;
  return (
    <>
      <button ref={launch} type="button" onClick={() => setOpen(true)} hidden={open} aria-haspopup="dialog" className="plate night group fixed right-4 bottom-4 z-40 flex items-center gap-2.5 rounded-full p-1.5 text-[1.18rem] sm:pr-5 shadow-[0_8px_30px_rgb(0_0_0/.35)] ring-1 ring-gold/60 transition-colors hover:bg-night-raised sm:right-6 sm:bottom-6">
        <Roundel className="size-11 text-gold" /><span className="max-sm:sr-only">Ask AZEEL</span>
      </button>
      {open && (
        <section role="dialog" aria-label="AZEEL Companion" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
          className="night grain rise fixed inset-0 z-50 flex flex-col shadow-[0_20px_70px_rgb(0_0_0/.5)] sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(44rem,calc(100dvh-3rem))] sm:w-[27rem] sm:rounded-[3px] sm:ring-1 sm:ring-gold/45">
          <header className="relative flex items-center gap-3 border-b border-night-line px-4 py-3">
            <Roundel className="size-10 text-gold" /><h2 className="flex-1 text-[1.4rem]">AZEEL Companion</h2>
            {lines.length > 0 && <button type="button" onClick={restart} className="plate link px-2 py-2 text-[1.05rem]">Start over</button>}
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid size-11 place-items-center rounded-[3px] hover:bg-paper/10"><Close /></button>
          </header>
          <div ref={log} role="log" aria-live="polite" aria-busy={busy} tabIndex={0} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 text-[1.08rem] leading-[1.5]">
            {!lines.length && <p className="t-lead">Tell me how you ride, how tall you are and what you want to spend. I will find the motorcycle, the price and the showroom.</p>}
            <ol className="grid gap-5">
              {lines.map((l, i) => l.from === 'you' ? <li key={l.id} className="ml-10 justify-self-end rounded-[3px] bg-paper px-4 py-2.5 text-ink"><span className="sr-only">You: </span>{l.text}</li> : (
                <li key={l.id} className="grid gap-3"><span className="sr-only">AZEEL: </span>
                  {l.text ? <div className={cx(l.failed && 'text-[#f0a79c]')}><Prose text={l.text} /></div> : null}
                  {busy && i === lines.length - 1 && (!l.text || step) && <p className="soft flex items-center gap-2.5"><span className="size-2.5 rounded-full bg-gold [animation:breathe_1.1s_ease-in-out_infinite]" />{step || 'Thinking'}</p>}
                  {l.cards.length > 0 && <div className="grid gap-2">{l.cards.map((c, k) => <CardView key={k} card={c} onGo={leave} />)}</div>}
                  {l.note && <p className="hint">{l.note}</p>}
                </li>))}
            </ol>
            {!busy && ideas.length > 0 && <div className="mt-6 grid justify-items-start gap-2"><p className="sr-only">Suggested questions</p>{ideas.map((t) => <button key={t} type="button" onClick={() => void ask(t)} className="rounded-[3px] px-3.5 py-2 text-left leading-snug text-gold-pale ring-1 ring-gold/45 hover:bg-gold/15">{t}</button>)}</div>}
          </div>
          <form className="relative border-t border-night-line p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <div className="flex items-end gap-2">
              <label htmlFor="companion-text" className="sr-only">Your question</label>
              <textarea ref={field} id="companion-text" rows={1} maxLength={800} value={draft} placeholder="Ask about a motorcycle, price or town" enterKeyHint="send" onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} className="input no-bar max-h-36 resize-none [field-sizing:content]" />
              {busy ? <button type="button" onClick={stop} className="btn btn-line shrink-0 px-4">Stop</button> : <button className="btn btn-plain shrink-0 px-4" disabled={!draft.trim()} aria-label="Send"><Send /></button>}
            </div>
            <p className="hint mt-2 text-[0.92rem] leading-snug">{mode === 'guide' ? 'Built-in guide. Answers come straight from AZEEL’s records.' : 'AI answers can be wrong. Confirm prices and stock with the showroom.'} <Link href="/privacy#companion" onClick={leave} className="link">What we keep</Link></p>
          </form>
        </section>
      )}
    </>
  );
}
