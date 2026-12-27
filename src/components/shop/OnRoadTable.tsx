import Link from 'next/link';
import { inrAbout } from '@/lib/format';
import type { OnRoad } from '@/lib/onroad';

export function OnRoadTable({ road, name }: { road: OnRoad; name: string }) {
  return (
    <div className="sheet px-[clamp(1.25rem,3vw,2.25rem)] py-7">
      <h3 className="t-3">On-road estimate, Tamil Nadu</h3>
      <dl className="mt-4 grid gap-3">
        {road.lines.map((l) => <div key={l.id}><div className="leader"><dt>{l.label}</dt><dd className="plate text-[1.15rem]">{inrAbout(l.low, l.high)}</dd></div><p className="hint">{l.how}</p></div>)}
        <div className="mt-1 border-t-[3px] border-ink pt-3"><dt className="plate text-[1.15rem]">{name}, on the road for about</dt><dd className="figure text-[clamp(1.6rem,2.8vw,2.2rem)]">{inrAbout(road.low, road.high)}</dd></div>
      </dl>
      <p className="hint mt-3">An estimate, not a quotation. Only the showroom can give you the final figure. <Link href="/sources#on-road" className="link">How we work this out</Link></p>
    </div>
  );
}
