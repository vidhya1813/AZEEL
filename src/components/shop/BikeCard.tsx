'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { cx, inr, plural } from '@/lib/format';
import { lampAt } from '@/lib/lamps';
import type { Motorcycle } from '@/lib/types';
import { TankChip } from '../ui';
import { CompareButton, WishButton } from './actions';

export const sideImage = (slug: string, colourId: string) => `/images/bikes/${slug}-${colourId}-side.webp`;
const SIZES = '(min-width: 1100px) 31vw, (min-width: 700px) 46vw, 92vw';

export function BikeCard({ bike, priority }: { bike: Motorcycle; priority?: boolean }) {
  // The old colour stays underneath while the new one is sprayed across it.
  const [colour, setColour] = useState(bike.colours[0]), [under, setUnder] = useState<string | null>(null), [dry, setDry] = useState(true);
  const pick = (c: typeof colour) => { if (c.id === colour.id) return; setUnder(colour.id); setDry(false); setColour(c); };
  const href = `/motorcycles/${bike.slug}?colour=${colour.id}`;
  return (
    <article className="bike-card group relative flex flex-col" style={{ '--paint': colour.tank, ...lampAt(bike.slug) } as CSSProperties}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="t-3"><Link href={href} className="after:absolute after:inset-0 after:z-[3]">{bike.name}</Link></h3>
        <WishButton item={{ slug: bike.slug, colourId: colour.id }} name={bike.name} className="relative z-10 -mr-2 -mt-1.5" />
      </div>
      <p className="plate soft -mt-1 text-[1.12rem]">{bike.specs.cc} cc{bike.specs.powerBhp && `, ${bike.specs.powerBhp} bhp`}</p>
      <div className="card-stage my-3">
        <span className="card-flood" />
        <div className="card-ride">
          {under && <Image src={sideImage(bike.slug, under)} alt="" fill sizes={SIZES} className="object-contain" />}
          <Image key={colour.id} src={sideImage(bike.slug, colour.id)} alt={`${bike.name} in ${colour.name}, side view`} fill priority={priority} sizes={SIZES} className={cx('object-contain', under && (dry ? 'respray' : 'opacity-0'))} onLoad={() => setDry(true)} />
          <span className="lamp" />
        </div>
      </div>
      <div className="relative z-10 flex flex-wrap items-center gap-x-0.5 self-start" role="group" aria-label={`${bike.name} colours`}>
        {bike.colours.slice(0, 7).map((c) => (
          <button key={c.id} type="button" title={c.name} aria-label={c.name} aria-pressed={c.id === colour.id} onClick={() => pick(c)} className="card-chip"><TankChip colour={c} className="w-8" /></button>
        ))}
        {bike.colours.length > 7 && <span className="plate soft px-1.5">{plural(bike.colours.length - 7, 'more', 'more')}</span>}
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p>{bike.priceLow ? <><span className="soft text-[1rem]">From </span><span className="figure text-[1.65rem]">{inr(bike.priceLow)}</span></> : 'Price on request'}</p>
        <CompareButton slug={bike.slug} className="relative z-10 -mr-2" />
      </div>
    </article>
  );
}
