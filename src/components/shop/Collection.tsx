'use client';
import { useState } from 'react';
import { cx, plural } from '@/lib/format';
import type { Motorcycle } from '@/lib/types';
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

export function Collection({ bikes, family: initial }: { bikes: Motorcycle[]; family: string }) {
  const families = [...new Set(bikes.map((b) => b.family))];
  const [family, setFamily] = useState(families.includes(initial) ? initial : '');
  const [engine, setEngine] = useState(''), [budget, setBudget] = useState(0), [sort, setSort] = useState('catalogue');
  const fits = ENGINES.find(([id]) => id === engine)![2], cap = BUDGETS[budget][1];
  const shown = bikes.filter((b) => (!family || b.family === family) && fits(b.specs.cc) && (cap === Infinity || (b.priceLow !== null && b.priceLow <= cap))).sort(SORTS[sort][1]);
  const pick = (f: string) => { setFamily(f); window.history.replaceState(null, '', f ? `/motorcycles?family=${encodeURIComponent(f)}` : '/motorcycles'); };
  const reset = () => { pick(''); setEngine(''); setBudget(0); };
  return (
    <div className="shell pb-24">
      <div className="rule" />
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 py-5">
        <div role="group" aria-label="Type" className="no-bar -mx-1 flex max-w-full gap-1 overflow-x-auto px-1">
          {['', ...families].map((f) => <button key={f} type="button" aria-pressed={family === f} onClick={() => pick(f)} className={cx('plate min-h-11 whitespace-nowrap rounded-[3px] px-3.5 text-[1.18rem]', family === f ? 'bg-ink text-paper-light' : 'hover:bg-ink/10')}>{f || 'All'}</button>)}
        </div>
        <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto">
          <select aria-label="Engine size" className="input plate !w-auto max-sm:!w-full" value={engine} onChange={(e) => setEngine(e.target.value)}>{ENGINES.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>
          <select aria-label="Budget" className="input plate !w-auto max-sm:!w-full" value={budget} onChange={(e) => setBudget(+e.target.value)}>{BUDGETS.map(([l], i) => <option key={l} value={i}>{l}</option>)}</select>
          <select aria-label="Sort by" className="input plate !w-auto max-sm:col-span-2 max-sm:!w-full" value={sort} onChange={(e) => setSort(e.target.value)}>{Object.entries(SORTS).map(([id, [l]]) => <option key={id} value={id}>{l}</option>)}</select>
        </div>
      </div>
      <p className="soft pb-8" aria-live="polite">{shown.length === bikes.length ? 'Showing all of them.' : `${plural(shown.length, 'motorcycle')} fit.`}</p>
      {shown.length ? <div className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">{shown.map((b, i) => <BikeCard key={b.slug} bike={b} priority={i < 3} />)}</div>
        : <div className="sheet max-w-[34rem] p-8"><h2 className="t-3">Nothing fits all of that</h2><p className="mt-2">Widen the budget or the engine size and try again.</p><button type="button" className="btn mt-5" onClick={reset}>Clear filters</button></div>}
    </div>
  );
}
