'use client';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { plural } from '@/lib/format';
import type { Motorcycle } from '@/lib/types';
import { Switch } from '../motion/Switch';
import { BikeCard } from './BikeCard';

const SORTS: Record<string, [string, (a: Motorcycle, b: Motorcycle) => number]> = {
  catalogue: ['Catalogue order', () => 0],
  price: ['Price, low to high', (a, b) => (a.priceLow ?? 9e9) - (b.priceLow ?? 9e9)],
  priceDown: ['Price, high to low', (a, b) => (b.priceLow ?? 0) - (a.priceLow ?? 0)],
  power: ['Most powerful', (a, b) => (b.specs.powerBhp ?? 0) - (a.specs.powerBhp ?? 0)],
  seat: ['Lowest seat', (a, b) => (a.specs.seat ?? 9e9) - (b.specs.seat ?? 9e9)],
  weight: ['Lightest', (a, b) => (a.specs.kerb ?? 9e9) - (b.specs.kerb ?? 9e9)],
};
const ENGINES: [string, string, (cc: number) => boolean][] = [['', 'Any engine', () => true], ['350', '350 cc', (c) => c < 400], ['450', '440 to 450 cc', (c) => c >= 400 && c < 600], ['650', '650 cc and up', (c) => c >= 600]];
const BUDGETS: [string, number][] = [['Any budget', Infinity], ['Up to ₹2 lakh', 2e5], ['Up to ₹2.5 lakh', 2.5e5], ['Up to ₹3.5 lakh', 3.5e5]];

/** Cards slide to their new places where the browser can do it. Everywhere else the list simply changes. */
function move(change: () => void) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  document.startViewTransition(() => flushSync(change));
}

export function Collection({ bikes, family: initial }: { bikes: Motorcycle[]; family: string }) {
  const families = [...new Set(bikes.map((b) => b.family))];
  const [family, setFamily] = useState(families.includes(initial) ? initial : '');
  const [engine, setEngine] = useState(''), [budget, setBudget] = useState(0), [sort, setSort] = useState('catalogue');
  const fits = ENGINES.find(([id]) => id === engine)![2], cap = BUDGETS[budget][1];
  const shown = bikes.filter((b) => (!family || b.family === family) && fits(b.specs.cc) && (cap === Infinity || (b.priceLow !== null && b.priceLow <= cap))).sort(SORTS[sort][1]);
  const pick = (f: string) => { move(() => setFamily(f)); window.history.replaceState(null, '', f ? `/motorcycles?family=${encodeURIComponent(f)}` : '/motorcycles'); };
  const reset = () => { move(() => { setFamily(''); setEngine(''); setBudget(0); }); window.history.replaceState(null, '', '/motorcycles'); };
  return (
    <div className="shell pb-24">
      <div className="rule" />
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 py-5">
        <Switch label="Type" value={family} onPick={pick} options={['', ...families].map((f) => [f, f || 'All'] as const)} />
        <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto">
          <select aria-label="Engine size" className="input plate !w-auto max-sm:!w-full" value={engine} onChange={(e) => { const v = e.target.value; move(() => setEngine(v)); }}>{ENGINES.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>
          <select aria-label="Budget" className="input plate !w-auto max-sm:!w-full" value={budget} onChange={(e) => { const v = +e.target.value; move(() => setBudget(v)); }}>{BUDGETS.map(([l], i) => <option key={l} value={i}>{l}</option>)}</select>
          <select aria-label="Sort by" className="input plate !w-auto max-sm:col-span-2 max-sm:!w-full" value={sort} onChange={(e) => { const v = e.target.value; move(() => setSort(v)); }}>{Object.entries(SORTS).map(([id, [l]]) => <option key={id} value={id}>{l}</option>)}</select>
        </div>
      </div>
      <p className="soft pb-8" aria-live="polite">{shown.length === bikes.length ? 'Showing all of them.' : `${plural(shown.length, 'motorcycle')} fit.`}</p>
      {shown.length ? <div className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">{shown.map((b, i) => <div key={b.slug} style={{ viewTransitionName: `bike-${b.slug}` }}><BikeCard bike={b} priority={i < 3} /></div>)}</div>
        : <div className="sheet max-w-[34rem] p-8"><h2 className="t-3">Nothing fits all of that</h2><p className="mt-2">Widen the budget or the engine size and try again.</p><button type="button" className="btn mt-5" onClick={reset}>Clear filters</button></div>}
    </div>
  );
}
