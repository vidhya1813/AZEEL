import type { ReactNode } from 'react';
import { cx, day } from '@/lib/format';
import type { Colour, Stock } from '@/lib/types';
import { stockLabel } from '@/lib/commerce/status';

/** A fuel tank in profile, painted in the colour it stands for. */
export function TankChip({ colour, className }: { colour: Pick<Colour, 'tank' | 'stripe' | 'panel'>; className?: string }) {
  return (
    <svg viewBox="0 0 64 34" className={cx('block', className)} aria-hidden="true">
      <path d="M3 22C3 12 14 5 30 4c16-1 28 5 31 12 1.500 4-1 9-6 10-7 1.500-15 4-26 4C14 30 3 29 3 22Z" fill={colour.tank} stroke="rgb(0 0 0 / .4)" strokeWidth="1" />
      <path d="M9 22c1-7 10-11 22-11.500 12-.500 21 3 23 7" fill="none" stroke={colour.stripe} strokeWidth="1.500" />
      <path d="M14 11c6-3.500 14-4.500 22-4" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="2.200" strokeLinecap="round" />
    </svg>
  );
}

export function Leader({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return <div className={cx('leader', className)}><dt>{label}</dt><dd className="plate text-[1.12em]">{children}</dd></div>;
}

export function SampleTag({ children = 'Sample, not real stock' }: { children?: ReactNode }) { return <span className="sample">{children}</span>; }

/** What we can honestly say about one motorcycle at one showroom. */
export function StockLine({ stock }: { stock: Stock | undefined }) {
  if (!stock) return <p className="plate text-[1.1rem]"><span className="soft">Stock not confirmed.</span> Ask the showroom.</p>;
  const wait = stock.status !== 'not_available' && stock.deliveryMinDays !== null
    ? `Delivery in about ${stock.deliveryMinDays} to ${stock.deliveryMaxDays ?? stock.deliveryMinDays} days.` : '';
  return (
    <div className="grid gap-1">
      <p className="plate flex flex-wrap items-center gap-2 text-[1.1rem]">
        <span className={cx(stock.status === 'in_stock' && 'text-racing', stock.status === 'not_available' && 'text-oxblood')}>{stockLabel[stock.status]}.</span>
        {wait && <span>{wait}</span>}
        {stock.testRide && <span>Test ride available.</span>}
      </p>
      {stock.kind === 'demo' ? <p><SampleTag /></p> : <p className="hint">Confirmed {day(stock.verifiedAt!)}: {stock.source}</p>}
    </div>
  );
}

export function Notice({ tone = 'plain', title, children }: { tone?: 'plain' | 'demo' | 'good'; title?: string; children: ReactNode }) {
  return (
    <div className={cx('sheet border-l-[6px] px-5 py-4', tone === 'demo' ? 'border-oxblood' : tone === 'good' ? 'border-racing' : 'border-bronze')}>
      {title && <p className="plate mb-1 text-[1.2rem]">{title}</p>}
      <div className="text-[1.04rem] [&_p+p]:mt-2">{children}</div>
    </div>
  );
}

export function PageHead({ title, children, aside }: { title: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="shell grid grid-cols-1 gap-x-12 gap-y-6 pt-[calc(var(--head)+clamp(2.5rem,6vw,5.5rem))] pb-10 lg:grid-cols-[1fr_auto] lg:items-end">
      <div className="max-w-[54rem]"><h1 className="t-1">{title}</h1>{children && <div className="t-lead soft mt-5 max-w-[40rem]">{children}</div>}</div>
      {aside}
    </header>
  );
}
