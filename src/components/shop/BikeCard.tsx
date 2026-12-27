'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { cx, inr, plural } from '@/lib/format';
import type { Motorcycle } from '@/lib/types';
import { TankChip } from '../ui';
import { CompareButton, WishButton } from './actions';

export const sideImage = (slug: string, colourId: string) => `/images/bikes/${slug}-${colourId}-side.webp`;

export function BikeCard({ bike, priority }: { bike: Motorcycle; priority?: boolean }) {
  const [colour, setColour] = useState(bike.colours[0]);
  const href = `/motorcycles/${bike.slug}?colour=${colour.id}`;
  return (
    <article className="group relative flex flex-col border-t-[3px] border-ink pt-3">
      <div className="flex items-start justify-between gap-3">
        <h3 className="t-3"><Link href={href} className="after:absolute after:inset-0 after:z-0">{bike.name}</Link></h3>
        <WishButton item={{ slug: bike.slug, colourId: colour.id }} name={bike.name} className="relative z-10 -mr-2 -mt-1.5" />
      </div>
      <p className="plate soft -mt-1 text-[1.12rem]">{bike.specs.cc} cc{bike.specs.powerBhp && `, ${bike.specs.powerBhp} bhp`}</p>
      <div className="relative my-3 aspect-[1400/896]">
        <Image key={colour.id} src={sideImage(bike.slug, colour.id)} alt={`${bike.name} in ${colour.name}, side view`} fill priority={priority} sizes="(min-width: 1100px) 31vw, (min-width: 700px) 46vw, 92vw"
          className="object-contain transition-transform duration-700 ease-out motion-safe:group-hover:translate-x-[2.5%]" />
      </div>
      <div className="relative z-10 flex flex-wrap items-center gap-x-0.5 self-start" role="group" aria-label={`${bike.name} colours`}>
        {bike.colours.slice(0, 7).map((c) => (
          <button key={c.id} type="button" title={c.name} aria-label={c.name} aria-pressed={c.id === colour.id} onClick={() => setColour(c)} className={cx('grid h-9 w-10 place-items-center rounded-[3px] border-b-2', c.id === colour.id ? 'border-ink' : 'border-transparent hover:border-ink/40')}><TankChip colour={c} className="w-8" /></button>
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
