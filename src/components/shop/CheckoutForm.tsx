'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { checkoutAction, confirmRazorpay } from '@/lib/commerce/actions';
import { inr, inrAbout, inrRange } from '@/lib/format';
import type { OnRoad } from '@/lib/onroad';
import type { Motorcycle, User } from '@/lib/types';
import { useGarageReady, useGarageStore } from '../garage';
import { Notice } from '../ui';
import { sideImage } from './BikeCard';

interface Shop { id: string; name: string; city: string; area: string; live: boolean }
interface Props { bikes: Motorcycle[]; shops: Shop[]; user: Pick<User, 'fullName' | 'phone' | 'email' | 'city'>; roads: Record<string, OnRoad | null>; deposit: number; direct: { slug: string; colourId: string } | null; dealerId: string }
type RazorpayReply = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
declare global { interface Window { Razorpay?: new (o: object) => { open(): void; on(e: string, f: () => void): void } } }

const script = () => new Promise<void>((ok, no) => {
  if (window.Razorpay) return ok();
  const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = () => ok(); s.onerror = () => no(new Error('blocked')); document.head.append(s);
});

export function CheckoutForm({ bikes, shops, user, roads, deposit, direct, dealerId }: Props) {
  const router = useRouter(), ready = useGarageReady(), cart = useGarageStore((s) => s.cart), emptyCart = useGarageStore((s) => s.emptyCart);
  const start = shops.find((s) => s.id === dealerId);
  const [city, setCity] = useState(start?.city ?? user.city ?? ''), [shopId, setShopId] = useState(start?.id ?? '');
  const [error, setError] = useState<{ text: string; field?: string } | null>(null), [busy, go] = useTransition(), [leaving, setLeaving] = useState(false);
  const key = useRef<string>(undefined);
  const items = direct ? [direct] : cart;
  const rows = items.map((i) => ({ i, b: bikes.find((b) => b.slug === i.slug)! })).filter((r) => r.b);
  const shop = shops.find((s) => s.id === shopId), live = shop?.live ?? false, total = deposit * rows.length;
  const bad = (f: string) => error?.field === f || undefined;
  // Shown while the booking opens, so emptying the cart does not flash “nothing to book”.
  if (leaving) return <div className="shell min-h-svh"><p className="t-lead soft" role="status">Opening your booking.</p></div>;
  if (!direct && !ready) return <div className="shell min-h-[40vh]"><p className="soft">Opening your cart.</p></div>;
  if (!rows.length) return <div className="shell pb-24"><div className="sheet max-w-[34rem] p-8"><h2 className="t-3">There is nothing to book yet</h2><Link href="/motorcycles" className="btn mt-5">See the motorcycles</Link></div></div>;

  const submit = (f: FormData) => go(async () => {
    setError(null); key.current ??= crypto.randomUUID();
    const r = await checkoutAction({ items: rows.map((x) => x.i), dealerId: shopId, idempotencyKey: key.current, fullName: f.get('fullName'), phone: f.get('phone'), city, understood: f.get('understood') === 'on' });
    if (!r.ok) { setError({ text: r.error, field: r.field }); return; }
    const page = `/account/bookings/${r.id}?new=1`, finish = () => { setLeaving(true); scrollTo({ top: 0 }); router.push(page); if (!direct) emptyCart(); };
    if (!r.pay) return finish();
    try { await script(); } catch { setError({ text: 'The payment window could not load. Your booking is saved, so you can pay from your account.' }); return; }
    const pay = new window.Razorpay!({
      key: r.pay.keyId, order_id: r.pay.orderId, amount: r.pay.amount, currency: 'INR', name: 'AZEEL', description: `Booking ${r.number}`, prefill: { name: f.get('fullName'), email: user.email, contact: f.get('phone') }, theme: { color: '#80501f' },
      handler: (p: RazorpayReply) => go(async () => { const c = await confirmRazorpay({ orderId: p.razorpay_order_id, paymentId: p.razorpay_payment_id, signature: p.razorpay_signature }); if (c.ok) finish(); else setError({ text: c.error }); }),
      modal: { ondismiss: () => setError({ text: 'You closed the payment window. No money was taken. Press the button to try again.' }) },
    });
    pay.open();
  });

  return (
    <form noValidate className="shell grid grid-cols-1 items-start gap-x-16 gap-y-10 pb-24 lg:grid-cols-[1fr_minmax(0,26rem)]" onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }}>
      <div className="grid gap-10">
        <fieldset className="grid grid-cols-1 gap-5 sm:grid-cols-2"><legend className="t-2 mb-5 font-display">Your showroom</legend>
          <div className="field"><label htmlFor="city">Town</label><select id="city" className="input" value={city} onChange={(e) => { setCity(e.target.value); setShopId(''); }} aria-invalid={bad('city')}><option value="" disabled>Choose</option>{[...new Set(shops.map((s) => s.city))].map((c) => <option key={c}>{c}</option>)}</select></div>
          <div className="field"><label htmlFor="shop">Showroom</label><select id="shop" className="input" value={shopId} disabled={!city} onChange={(e) => setShopId(e.target.value)} aria-invalid={bad('dealerId')}><option value="" disabled>{city ? 'Choose' : 'Choose a town first'}</option>{shops.filter((s) => s.city === city).map((s) => <option key={s.id} value={s.id}>{s.name}{s.area && `, ${s.area}`}</option>)}</select></div>
        </fieldset>
        <fieldset className="grid grid-cols-1 gap-5 sm:grid-cols-2"><legend className="t-2 mb-5 font-display">Your details</legend>
          <div className="field"><label htmlFor="fullName">Full name</label><input id="fullName" name="fullName" className="input" autoComplete="name" defaultValue={user.fullName} aria-invalid={bad('fullName')} /></div>
          <div className="field"><label htmlFor="phone">Mobile number</label><input id="phone" name="phone" type="tel" inputMode="tel" className="input" autoComplete="tel" defaultValue={user.phone ?? ''} aria-invalid={bad('phone')} /></div>
          <p className="hint sm:col-span-2">Updates go to {user.email}.</p>
        </fieldset>
        {live ? <Notice tone="good" title="Real booking"><p>{shop!.name} has authorised AZEEL to take booking deposits. You will pay {inr(total)} through Razorpay.</p></Notice>
          : <Notice tone="demo" title="This is a demonstration booking"><p>No money will be taken and no showroom will be contacted. It shows how booking and tracking work.</p><p>To buy for real, use <a className="link" href="https://www.royalenfield.com/in/en/motorcycles/motorcycle-booking/" target="_blank" rel="noreferrer">Royal Enfield’s official booking page</a> or call the showroom.</p></Notice>}
        <label className="flex items-start gap-3"><input type="checkbox" name="understood" className="mt-1.5 size-5 shrink-0 accent-bronze" aria-invalid={bad('understood')} /><span>{live ? 'I understand the deposit reserves a motorcycle, and the showroom confirms stock, variant and final price.' : 'I understand this is a demonstration. It does not reserve or buy a motorcycle.'}</span></label>
        <div>{error && <p className="error mb-4" role="alert">{error.text}</p>}<button className="btn" disabled={busy} aria-busy={busy}>{busy ? 'One moment' : live ? `Pay ${inr(total)} deposit` : 'Place demonstration booking'}</button></div>
      </div>
      <aside className="sheet p-7 lg:sticky lg:top-24"><h2 className="t-3">You are booking</h2>
        <ul className="mt-3">{rows.map(({ i, b }) => { const c = b.colours.find((x) => x.id === i.colourId) ?? b.colours[0], road = roads[b.slug]; return (
          <li key={i.slug + i.colourId} className="border-b border-ink/25 pb-5 pt-3"><div className="relative aspect-[1400/896]"><Image src={sideImage(b.slug, c.id)} alt="" fill sizes="24rem" className="object-contain" /></div><h3 className="t-3">{b.name}</h3><p className="soft">{c.name}</p>
            <dl className="mt-2 grid gap-1.5"><div className="leader"><dt>Ex-showroom</dt><dd className="plate">{inrRange(b.priceLow, b.priceHigh)}</dd></div>{road && <div className="leader"><dt>On road, about</dt><dd className="plate">{inrAbout(road.low, road.high)}</dd></div>}</dl></li>); })}</ul>
        <div className="leader mt-4"><span>{live ? 'Deposit now' : 'Deposit, not charged'}</span><strong className="figure text-[1.7rem]">{inr(total)}</strong></div>
      </aside>
    </form>
  );
}
