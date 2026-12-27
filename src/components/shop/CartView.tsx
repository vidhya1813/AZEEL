'use client';
import Image from 'next/image';
import Link from 'next/link';
import { inrAbout, inrRange } from '@/lib/format';
import type { OnRoad } from '@/lib/onroad';
import type { Motorcycle } from '@/lib/types';
import { useGarageReady, useGarageStore } from '../garage';
import { Close } from '../icons';
import { sideImage } from './BikeCard';

export function CartView({ bikes, roads, deposit }: { bikes: Motorcycle[]; roads: Record<string, OnRoad | null>; deposit: string }) {
  const ready = useGarageReady(), cart = useGarageStore((s) => s.cart), toggle = useGarageStore((s) => s.toggle);
  if (!ready) return <div className="shell min-h-[40vh] pb-24"><p className="soft">Opening your cart.</p></div>;
  const rows = cart.map((i) => ({ i, bike: bikes.find((b) => b.slug === i.slug) })).filter((r) => r.bike);
  if (!rows.length) return <div className="shell pb-24"><div className="sheet max-w-[36rem] p-8"><h2 className="t-3">Nothing here yet</h2><p className="mt-2">Add a motorcycle from the collection and it will wait here, in the colour you picked.</p><Link href="/motorcycles" className="btn mt-6">See the motorcycles</Link></div></div>;
  return (
    <div className="shell grid grid-cols-1 items-start gap-x-16 gap-y-10 pb-24 lg:grid-cols-[1fr_minmax(0,24rem)]">
      <ul className="border-t-[3px] border-ink">
        {rows.map(({ i, bike }) => {
          const b = bike!, c = b.colours.find((x) => x.id === i.colourId) ?? b.colours[0], road = roads[b.slug];
          return (
            <li key={`${i.slug}-${i.colourId}`} className="grid grid-cols-1 items-center gap-x-6 gap-y-2 border-b border-ink/30 py-6 sm:grid-cols-[14rem_1fr_auto]">
              <Link href={`/motorcycles/${b.slug}?colour=${c.id}`} className="relative block aspect-[1400/896]"><Image src={sideImage(b.slug, c.id)} alt="" fill sizes="14rem" className="object-contain" /></Link>
              <div><h2 className="t-3"><Link href={`/motorcycles/${b.slug}?colour=${c.id}`} className="hover:underline">{b.name}</Link></h2><p className="soft">{c.name}</p>
                <p className="plate mt-2 text-[1.2rem]">{inrRange(b.priceLow, b.priceHigh)} ex-showroom</p>{road && <p className="hint">About {inrAbout(road.low, road.high)} on the road</p>}</div>
              <button type="button" className="grid size-11 place-items-center justify-self-end rounded-[3px] hover:bg-ink/10 max-sm:absolute max-sm:right-[var(--edge)]" aria-label={`Remove ${b.name} in ${c.name}`} onClick={() => toggle('cart', i, false)}><Close /></button>
            </li>);
        })}
      </ul>
      <aside className="sheet p-7 lg:sticky lg:top-24"><h2 className="t-3">Next, choose a showroom</h2><p className="mt-2">You book through one showroom. They confirm stock, the exact variant and the final price before you owe anything more than the deposit of {deposit} per motorcycle.</p><Link href="/checkout" className="btn mt-6 w-full">Continue to booking</Link></aside>
    </div>
  );
}
