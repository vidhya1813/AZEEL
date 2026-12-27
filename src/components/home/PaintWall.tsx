'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Colour } from '@/lib/types';
import { useSeen } from '../motion/useSeen';
import { TankChip } from '../ui';

export interface Coat extends Pick<Colour, 'tank' | 'stripe' | 'panel'> { slug: string; bike: string; id: string; name: string }
const REACH = 95;

/** Every colour on the site as a painted tank, in the order of a paint maker's card. The ones near your hand swell toward it. */
export function PaintWall({ coats, first }: { coats: Coat[]; first: number }) {
  const [at, setAt] = useState(first), [shown, setShown] = useState(first);
  const wall = useRef<HTMLUListElement>(null), seen = useSeen(wall, 0.15);
  const now = coats[at], pic = coats[shown];
  // The name answers at once. The picture waits a moment, so a quick sweep across the wall does not fetch forty of them.
  useEffect(() => { const t = setTimeout(() => setShown(at), 110); return () => clearTimeout(t); }, [at]);

  useEffect(() => {
    const el = wall.current;
    if (!el || !matchMedia('(hover: hover)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let mids: { a: HTMLElement; x: number; y: number }[] = [], id = 0, px = 0, py = 0;
    const measure = () => { const o = el.getBoundingClientRect(); mids = [...el.querySelectorAll<HTMLElement>('a')].map((a) => { const p = a.parentElement!; return { a, x: p.offsetLeft + p.offsetWidth / 2, y: p.offsetTop + p.offsetHeight / 2 }; }); return o; };
    const swell = () => { id = 0; for (const { a, x, y } of mids) { const g = Math.exp(-((x - px) ** 2 + (y - py) ** 2) / (REACH * REACH)); a.style.scale = g > 0.02 ? (1 + g * 0.62).toFixed(3) : ''; a.style.zIndex = g > 0.5 ? '2' : g > 0.1 ? '1' : ''; } };
    const move = (e: PointerEvent) => { const o = el.getBoundingClientRect(); px = e.clientX - o.left; py = e.clientY - o.top; if (!id) id = requestAnimationFrame(swell); };
    const leave = () => { cancelAnimationFrame(id); id = 0; for (const { a } of mids) { a.style.scale = ''; a.style.zIndex = ''; } };
    measure();
    const size = new ResizeObserver(measure); size.observe(el);
    el.addEventListener('pointermove', move, { passive: true }); el.addEventListener('pointerleave', leave);
    return () => { size.disconnect(); cancelAnimationFrame(id); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, []);

  /** One stop for the Tab key, then arrows. Ninety-four stops would be a wall of another kind. */
  const walk = (e: React.KeyboardEvent) => {
    const row = Math.max(1, getComputedStyle(wall.current!).gridTemplateColumns.split(' ').length);
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: row, ArrowUp: -row }[e.key];
    if (!step) return;
    e.preventDefault();
    const to = at + step;
    if (to >= 0 && to < coats.length) { setAt(to); wall.current!.querySelectorAll('a')[to].focus(); }
  };

  return (
    <section className="paint-wall relative overflow-clip" style={{ '--paint': now.tank } as CSSProperties}>
      <span className="flood" />
      <div className="shell relative grid grid-cols-1 items-end gap-x-10 pt-[clamp(4rem,8vw,7rem)] lg:grid-cols-[1fr_minmax(0,40rem)]">
        <div className="lg:pb-10">
          <h2 className="t-1 lit">{coats.length} coats <br className="max-sm:hidden" />of paint</h2>
          <p className="t-lead mt-5 max-w-[27rem]">Every colour Royal Enfield lists, on one wall. Pick a tank to see the motorcycle wearing it.</p>
        </div>
        <div className="relative">
          <div className="relative aspect-[1400/860]"><Image key={`${pic.slug}${pic.id}`} src={`/images/bikes/${pic.slug}-${pic.id}-side.webp`} alt={`${pic.bike} in ${pic.name}`} fill sizes="(min-width: 1024px) 40rem, 92vw" className="paint-ride object-contain" /></div>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pb-7">
            <p aria-live="polite"><span className="block font-display text-[clamp(1.7rem,2.6vw,2.4rem)] leading-tight">{now.name}</span><span className="soft">{now.bike}</span></p>
            <Link href={`/motorcycles/${now.slug}?colour=${now.id}`} className="btn">See it in 3D</Link>
          </div>
        </div>
      </div>
      <div className="shell relative pb-[clamp(4rem,8vw,7rem)]">
        <ul ref={wall} className="coats" data-seen={seen || undefined} aria-label="All colours. Use the arrow keys to move between them." onKeyDown={walk}>
          {coats.map((c, i) => (
            <li key={`${c.slug}${c.id}`} style={{ '--i': i } as CSSProperties}>
              <Link href={`/motorcycles/${c.slug}?colour=${c.id}`} prefetch={false} tabIndex={i === at ? 0 : -1} aria-label={`${c.name}, ${c.bike}`} data-on={i === at || undefined} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setAt(i); }} onFocus={() => setAt(i)}
                onClick={(e) => { if (matchMedia('(hover: none)').matches && shown !== i) { e.preventDefault(); setAt(i); } }}><TankChip colour={c} /></Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
