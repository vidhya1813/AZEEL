'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { cancelOrderAction, updateProfile } from '@/lib/commerce/actions';
import { inrRange } from '@/lib/format';
import type { Motorcycle, User } from '@/lib/types';
import { useGarageReady, useGarageStore } from '../garage';
import { sideImage } from './BikeCard';
import { CartButton, WishButton } from './actions';

export function Wishlist({ bikes }: { bikes: Motorcycle[] }) {
  const ready = useGarageReady(), list = useGarageStore((s) => s.wishlist);
  if (!ready) return null;
  if (!list.length) return <p className="soft">Nothing saved yet. Tap the heart on any motorcycle.</p>;
  return <ul className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{list.map((i) => { const b = bikes.find((x) => x.slug === i.slug), c = b?.colours.find((x) => x.id === i.colourId); return b && c && (
    <li key={i.slug + i.colourId} className="border-t-[3px] border-ink pt-3"><div className="flex items-start justify-between"><div><h3 className="t-3"><Link href={`/motorcycles/${b.slug}?colour=${c.id}`} className="hover:underline">{b.name}</Link></h3><p className="soft">{c.name}</p></div><WishButton item={i} name={b.name} className="-mr-2 -mt-1" /></div>
      <div className="relative my-3 aspect-[1400/896]"><Image src={sideImage(b.slug, c.id)} alt="" fill sizes="30vw" className="object-contain" /></div><p className="plate mb-3 text-[1.15rem]">{inrRange(b.priceLow, b.priceHigh)}</p><CartButton item={i} className="btn-small" /></li>); })}</ul>;
}

export function ProfileForm({ user, towns }: { user: User; towns: string[] }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null), [busy, go] = useTransition(), router = useRouter();
  return (
    <form noValidate className="grid grid-cols-1 max-w-[44rem] gap-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); go(async () => { const r = await updateProfile(f); setMsg(r.ok ? { ok: true, text: 'Details saved.' } : { ok: false, text: r.error }); if (r.ok) router.refresh(); }); }}>
      <div className="field"><label htmlFor="fullName">Full name</label><input id="fullName" name="fullName" className="input" autoComplete="name" defaultValue={user.fullName} /></div>
      <div className="field"><label htmlFor="phone">Mobile number</label><input id="phone" name="phone" type="tel" className="input" autoComplete="tel" defaultValue={user.phone ?? ''} /></div>
      <div className="field"><label htmlFor="city">Town</label><select id="city" name="city" className="input" defaultValue={user.city ?? ''}><option value="">Not set</option>{towns.map((t) => <option key={t}>{t}</option>)}</select></div>
      <div className="field"><span className="label">Email</span><p className="flex min-h-12 items-center">{user.email}</p></div>
      <div className="flex items-center gap-4 sm:col-span-2"><button className="btn" disabled={busy} aria-busy={busy}>{busy ? 'Saving' : 'Save details'}</button><p role="status" className={msg?.ok === false ? 'error' : 'hint'}>{msg?.text}</p></div>
    </form>
  );
}

export function CancelBooking({ id }: { id: string }) {
  const [sure, setSure] = useState(false), [error, setError] = useState(''), [busy, go] = useTransition(), router = useRouter();
  if (!sure) return <button type="button" className="btn btn-line btn-small" onClick={() => setSure(true)}>Cancel this booking</button>;
  return <div className="sheet p-5"><p className="plate text-[1.2rem]">Cancel this booking? You cannot undo this.</p>{error && <p className="error mt-2" role="alert">{error}</p>}<div className="mt-4 flex flex-wrap gap-3"><button type="button" className="btn btn-small" disabled={busy} onClick={() => go(async () => { const r = await cancelOrderAction(id); if (r.ok) router.refresh(); else setError(r.error); })}>Yes, cancel it</button><button type="button" className="btn btn-line btn-small" onClick={() => setSure(false)}>Keep it</button></div></div>;
}
