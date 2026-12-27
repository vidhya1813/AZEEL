'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { cx, inr, inrAbout, inrRange } from '@/lib/format';
import type { OnRoad } from '@/lib/onroad';
import type { Motorcycle } from '@/lib/types';
import { useGarageReady, useGarageStore } from '../garage';
import { Close } from '../icons';
import { SPEC_GROUPS } from './SpecSheet';
import { sideImage } from './BikeCard';

/** Rows where a higher or lower figure is genuinely better for most riders. Seat height is a matter of fit, so it is not here. */
const BEST: Record<string, [(b: Motorcycle) => number | null, 'max' | 'min']> = {
  Power: [(b) => b.specs.powerBhp, 'max'], Torque: [(b) => b.specs.torqueNm, 'max'], 'Kerb weight': [(b) => b.specs.kerb, 'min'], 'Fuel tank': [(b) => b.specs.fuel, 'max'], 'Ex-showroom': [(b) => b.priceLow, 'min'],
};

export function Compare({ bikes, roads }: { bikes: Motorcycle[]; roads: Record<string, OnRoad | null> }) {
  const ready = useGarageReady(), saved = useGarageStore((s) => s.compare);
  const asked = useSearchParams().get('m');
  // A shared link wins. Without one, use whatever was ticked while browsing.
  const slugs = [...new Set(asked !== null ? asked.split(',') : ready ? saved : [])].filter((s) => bikes.some((b) => b.slug === s)).slice(0, 3);
  const set = (next: string[]) => { useGarageStore.setState({ compare: next }); window.history.pushState(null, '', next.length ? `/compare?m=${next.join(',')}` : '/compare'); };
  const list = slugs.map((s) => bikes.find((b) => b.slug === s)).filter((b) => b !== undefined);
  const cols = [...list, ...Array.from({ length: Math.max(0, (list.length < 2 ? 2 : 3) - list.length) }, () => null)];
  const best = (label: string, b: Motorcycle) => {
    const rule = BEST[label];
    if (!rule || list.length < 2) return false;
    const all = list.map(rule[0]).filter((v): v is number => v !== null), mine = rule[0](b);
    return mine !== null && all.length > 1 && new Set(all).size > 1 && mine === Math[rule[1]](...all);
  };
  const Row = ({ label, get }: { label: string; get: (b: Motorcycle) => string | null }) => (
    <>
    {/* On a phone the label sits above its figures, so the motorcycles get the full width. */}
    <tr aria-hidden="true" className="sm:hidden"><td /><td colSpan={cols.length} className="soft pt-3 text-[1rem]">{label}</td></tr>
    <tr className="border-b border-ink/20 align-baseline"><th scope="row" className="soft py-3 pr-4 text-left font-normal max-sm:p-0"><span className="max-sm:sr-only">{label}</span></th>
      {cols.map((b, i) => <td key={i} className="plate py-3 pr-4 text-[1.14rem] max-sm:pt-0.5">{b && (get(b) ? <span className={cx(best(label, b) && 'border-b-[3px] border-bronze')}>{get(b)}{best(label, b) && <span className="sr-only"> (best of these)</span>}</span> : <span className="font-text text-[1rem] font-normal italic text-ink-soft">not listed</span>)}</td>)}</tr>
    </>
  );
  return (
    <div className="shell pb-24">
      <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Comparison table">
        <table className="w-full min-w-[calc(var(--n)*9.75rem)] table-fixed border-collapse sm:min-w-[44rem]" style={{ '--n': cols.length } as React.CSSProperties}>
          <colgroup><col className="w-0 sm:w-[11rem]" />{cols.map((_, i) => <col key={i} />)}</colgroup>
          <thead><tr className="align-bottom"><td />
            {cols.map((b, i) => (
              <th key={i} scope="col" className="pb-5 pr-4 text-left font-normal">
                {b ? (
                  <>
                    <Link href={`/motorcycles/${b.slug}`} tabIndex={-1} aria-hidden="true" className="relative block aspect-[1400/896]"><Image src={sideImage(b.slug, b.colours[0].id)} alt="" fill sizes="(max-width: 640px) 45vw, 30vw" className="object-contain" /></Link>
                    <div className="mt-2 flex items-start justify-between gap-2"><Link href={`/motorcycles/${b.slug}`} className="t-3 font-display leading-tight hover:underline">{b.name}</Link>
                      <button type="button" aria-label={`Remove ${b.name}`} className="grid size-10 shrink-0 place-items-center rounded-[3px] hover:bg-ink/10" onClick={() => set(slugs.filter((s) => s !== b.slug))}><Close /></button></div>
                  </>
                ) : (
                  <div className="field"><label htmlFor={`add-${i}`}>Add a motorcycle</label>
                    <select id={`add-${i}`} className="input" value="" onChange={(e) => set([...slugs, e.target.value])}><option value="" disabled>Choose</option>{bikes.filter((b2) => !slugs.includes(b2.slug)).map((b2) => <option key={b2.slug} value={b2.slug}>{b2.name}</option>)}</select></div>
                )}
              </th>))}
          </tr></thead>
          {list.length > 0 && <>
            <tbody><tr><th colSpan={cols.length + 1} scope="rowgroup" className="t-3 pt-6 pb-2 text-left font-display font-normal">Price<div className="rule mt-2" /></th></tr>
              <Row label="Ex-showroom" get={(b) => inrRange(b.priceLow, b.priceHigh)} /><Row label="On road, estimated" get={(b) => { const r = roads[b.slug]; return r && `${inrAbout(r.low, r.high)}`; }} />
              <Row label="Price per bhp" get={(b) => (b.priceLow && b.specs.powerBhp ? inr(Math.round(b.priceLow / b.specs.powerBhp)) : null)} /></tbody>
            {SPEC_GROUPS.map(([title, rows]) => <tbody key={title}><tr><th colSpan={cols.length + 1} scope="rowgroup" className="t-3 pt-8 pb-2 text-left font-display font-normal">{title}<div className="rule mt-2" /></th></tr>{rows.map(([label, get]) => <Row key={label} label={label} get={(b) => get(b.specs, b)} />)}</tbody>)}
          </>}
        </table>
      </div>
      {!list.length && <p className="soft mt-2">Pick two or three motorcycles above to start.</p>}
    </div>
  );
}
