import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Check, External, Phone } from '@/components/icons';
import { CancelBooking } from '@/components/shop/account';
import { Notice, PageHead } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getMyOrder } from '@/lib/commerce/orders';
import { ORDER_STEPS, paymentLabel } from '@/lib/commerce/status';
import { cx, day, dayTime, inr, inrAbout, inrRange, phoneText } from '@/lib/format';

export const metadata: Metadata = { title: 'Booking' };
export const dynamic = 'force-dynamic';
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/account/bookings/${id}`);
  const o = /^[0-9a-f-]{36}$/.test(id) ? await getMyOrder(user, id) : null;
  if (!o) notFound();
  const at = ORDER_STEPS.findIndex((s) => s.id === o.status), off = o.status === 'cancelled';
  return (
    <>
      <PageHead title={q.new ? 'Your booking is in' : `Booking ${o.number}`}><p>{q.new && `Booking ${o.number}. `}Placed {dayTime(o.createdAt)}.</p></PageHead>
      <div className="shell grid grid-cols-1 items-start gap-x-16 gap-y-12 pb-28 lg:grid-cols-[1fr_minmax(0,27rem)]">
        <div className="grid gap-10">
          {o.isDemo && <Notice tone="demo" title="Demonstration booking"><p>No money was taken and {o.dealer.name} has not been contacted. To buy for real, call them or use <a className="link" href="https://www.royalenfield.com/in/en/motorcycles/motorcycle-booking/" target="_blank" rel="noreferrer">Royal Enfield’s booking page</a>.</p></Notice>}
          <section aria-labelledby="track"><h2 id="track" className="t-2">Where it is</h2>
            {off && <p className="plate mt-4 text-[1.3rem] text-oxblood">This booking was cancelled.</p>}
            <ol className={cx('mt-6', off && 'opacity-55')}>
              {ORDER_STEPS.map((s, i) => { const done = !off && i <= at, ev = o.events.filter((e) => e.status === s.id); return (
                <li key={s.id} aria-current={!off && i === at ? 'step' : undefined} className="relative grid grid-cols-[2.4rem_1fr] gap-4 pb-7 last:pb-0">
                  {i < ORDER_STEPS.length - 1 && <span className={cx('absolute left-[1.15rem] top-9 bottom-0 w-[3px]', !off && i < at ? 'bg-bronze' : 'bg-ink/20')} />}
                  <span className={cx('relative grid size-[2.4rem] place-items-center rounded-full border-[3px]', done ? 'border-bronze bg-bronze text-paper-light' : 'border-ink/30 bg-paper')}>{done && <Check />}</span>
                  <div className={cx(!done && 'soft')}><h3 className="plate text-[1.3rem]">{s.label}</h3>{done && <p>{s.note}</p>}{ev.map((e) => <p key={e.at} className="hint">{dayTime(e.at)}{e.note && `. ${e.note}`}</p>)}</div>
                </li>); })}
            </ol>
          </section>
          {!off && at < 3 && <div><CancelBooking id={o.id} /></div>}
        </div>
        <aside className="grid gap-6">
          <div className="sheet p-7"><ul>{o.items.map((i) => <li key={i.slug + i.colourId} className="border-b border-ink/25 pb-4 [&+li]:pt-4"><div className="relative aspect-[1400/896]"><Image src={`/images/bikes/${i.slug}-${i.colourId}-side.webp`} alt="" fill sizes="25rem" className="object-contain" /></div><h2 className="t-3">{i.name}</h2><p className="soft">{i.colourName}</p>
            <dl className="mt-2 grid gap-1.5"><div className="leader"><dt>Ex-showroom</dt><dd className="plate">{inrRange(i.priceLow, i.priceHigh)}</dd></div>{i.onRoadLow && <div className="leader"><dt>On road, about</dt><dd className="plate">{inrAbout(i.onRoadLow, i.onRoadHigh!)}</dd></div>}</dl>{i.priceCapturedAt && <p className="hint mt-1">Published price on {day(i.priceCapturedAt)}</p>}</li>)}</ul>
            <div className="leader mt-4"><span>Deposit</span><strong className="figure text-[1.6rem]">{inr(o.deposit)}</strong></div><p className="plate mt-1 text-[1.12rem]">{paymentLabel[o.paymentStatus]}</p></div>
          <div><h2 className="t-3">{o.dealer.name}</h2><p className="soft mt-1">{o.dealer.address}</p><p className="plate mt-2 flex flex-wrap gap-5 text-[1.15rem]">{o.dealer.phone && <a className="link inline-flex items-center gap-1.5" href={`tel:+91${o.dealer.phone}`}><Phone />{phoneText(o.dealer.phone)}</a>}<a className="link inline-flex items-center gap-1.5" href={o.dealer.sourceUrl} target="_blank" rel="noreferrer">Official page <External /></a></p></div>
          <Link href="/account" className="link">All your bookings</Link>
        </aside>
      </div>
    </>
  );
}
