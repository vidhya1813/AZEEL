'use client';
import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { cx, inrRange } from '@/lib/format';
import type { Motorcycle } from '@/lib/types';
import { Viewer } from '../three/lazy';
import { play } from '../sound/player';
import { TankChip } from '../ui';
import { CartButton, CompareButton, WishButton } from './actions';

export function BikeStage({ bike, colourId }: { bike: Motorcycle; colourId?: string }) {
  const [colour, setColour] = useState(bike.colours.find((c) => c.id === colourId) ?? bike.colours[0]);
  const item = { slug: bike.slug, colourId: colour.id };
  const pick = (id: string) => { play('tick'); setColour(bike.colours.find((c) => c.id === id)!); window.history.replaceState(null, '', `?colour=${id}`); };
  return (
    <section data-stage className="paint-stage night grain relative pt-[var(--head)]" style={{ '--paint': colour.tank } as CSSProperties} aria-label={bike.name}>
      <div className="paint-glow absolute inset-x-0 top-0 h-svh" /><span className="flood" />
      <div className="relative">
        <div className="shell pt-6"><h1 className="t-1">{bike.name}</h1><p className="t-lead soft mt-2">{bike.headline}</p></div>
        <Viewer slug={bike.slug} name={bike.name} colour={colour} specs={bike.specs} tyres={bike.tyresListed ? bike.tyres : null} />
        <div className="shell grid grid-cols-1 gap-8 pb-10 pt-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <h2 className="plate text-[1.3rem]">{colour.name}{colour.matte && <span className="soft">, matt finish</span>}</h2>
            <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="Colour">
              {bike.colours.map((c) => (
                <button key={c.id} type="button" aria-label={c.name} title={c.name} aria-pressed={c.id === colour.id} onClick={() => pick(c.id)}
                  className={cx('grid h-14 w-[4.5rem] place-items-center rounded-full transition-[background-color,translate] duration-300 hover:-translate-y-1', c.id === colour.id ? 'bg-paper/15 ring-2 ring-gold' : 'hover:bg-paper/10')}><TankChip colour={c} className="w-14" /></button>
              ))}
            </div>
            <p className="hint mt-2 max-w-[34rem]">Colour names are Royal Enfield’s. The shades are matched by eye for the screen, so see the real paint before you decide.</p>
          </div>
          <div className="lg:text-right">
            <p className="figure text-[clamp(1.7rem,3vw,2.4rem)] text-gold-pale">{inrRange(bike.priceLow, bike.priceHigh)}</p>
            <p className="soft text-[1rem]">Ex-showroom Chennai, depending on variant</p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5 lg:justify-end">
              <Link href={`/checkout?m=${bike.slug}&c=${colour.id}`} className="btn">Book this one</Link>
              <CartButton item={item} />
              <WishButton item={item} name={bike.name} className="size-[3.1rem]" />
              <CompareButton slug={bike.slug} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
