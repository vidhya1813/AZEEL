'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { cx, inr } from '@/lib/format';
import { lampAt } from '@/lib/lamps';

export interface Family { name: string; text: string; bikes: string[]; from: number | null; slug: string; bike: string; colourId: string; colour: string; tank: string }
const paint = (hex: string) => ({ '--paint': hex }) as CSSProperties;
const picture = (f: Family) => `/images/bikes/${f.slug}-${f.colourId}-side.webp`;
const link = (f: Family) => `/motorcycles?family=${encodeURIComponent(f.name)}`;

/**
 * The line-up. Each kind of motorcycle rides in under its own lamp, and the whole wall takes its paint.
 * Wide screens get one stage and a list of names. Phones get one painted bay after another.
 */
export function Families({ title, items }: { title: string; items: Family[] }) {
  const [at, setAt] = useState(0), [was, setWas] = useState(-1);
  const pick = (i: number) => { if (i !== at) { setWas(at); setAt(i); } };
  const now = items[at];
  return (
    <>
      <section data-stage className="garage night grain relative overflow-clip max-lg:hidden" style={paint(now.tank)}>
        <span className="flood" />
        <div className="shell relative z-10 flex min-h-[max(100svh,44rem)] flex-col justify-center py-[calc(var(--head)+1.5rem)]">
          <h2 className="t-2 max-w-[34rem]">{title}</h2>
          <ul className="mt-6 w-fit">
            {items.map((f, i) => (
              <li key={f.name}><Link href={link(f)} className="garage-name" data-on={i === at || undefined} onPointerEnter={() => pick(i)} onFocus={() => pick(i)}>{f.name}</Link></li>
            ))}
          </ul>
        </div>
        <div className="garage-stage" aria-hidden="true">
          <span className="garage-floor" />
          {items.map((f, i) => (
            <div key={f.name} className="garage-bike" data-state={i === at ? 'on' : i === was ? 'out' : undefined} style={lampAt(f.slug) ?? undefined}>
              <Image src={picture(f)} alt="" fill sizes="60vw" className="object-contain" loading={i ? 'lazy' : undefined} />
              <span className="lamp" />
            </div>
          ))}
        </div>
        <div key={now.name} className="garage-card rise">
          <p className="t-3 font-display leading-[1.12]">{now.text}</p>
          <p className="soft mt-2">{now.bikes.join(', ')}</p>
          <div className="mt-4 flex items-center gap-6">
            {now.from && <p className="figure text-[1.9rem] text-gold-pale"><span className="font-text text-[1rem] text-paper/80">From </span>{inr(now.from)}</p>}
            <Link href={link(now)} className="btn">{now.bikes.length > 1 ? `See all ${now.bikes.length}` : 'See it'}</Link>
          </div>
          <p className="hint mt-4">Shown: {now.bike} in {now.colour}</p>
        </div>
      </section>

      <section data-stage className="night lg:hidden">
        <h2 className="t-1 shell pb-8 pt-16">{title}</h2>
        <ul>
          {items.map((f) => (
            <li key={f.name} className="garage-bay" style={paint(f.tank)}>
              <Link href={link(f)} className="shell block py-9">
                <h3 className="font-display text-[clamp(2.9rem,15vw,5.5rem)] leading-none">{f.name}</h3>
                <span className={cx('garage-bay-ride relative -mt-4 block aspect-[1400/896]')} style={lampAt(f.slug) ?? undefined}><Image src={picture(f)} alt="" fill sizes="100vw" className="object-contain" /><span className="lamp" /></span>
                <p className="t-lead">{f.text}</p>
                <p className="mt-1 flex flex-wrap items-baseline justify-between gap-x-6 opacity-90"><span>{f.bikes.join(', ')}</span>{f.from && <span className="figure text-[1.6rem]">From {inr(f.from)}</span>}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
