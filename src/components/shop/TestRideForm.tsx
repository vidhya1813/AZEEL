'use client';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { requestTestRide } from '@/lib/commerce/actions';
import { cx } from '@/lib/format';

export interface Shop { id: string; name: string; city: string; area: string }
interface Props { bikes: { slug: string; name: string }[]; shops: Shop[]; user: { fullName: string; phone: string | null } | null; first: { slug: string; dealerId: string; city: string }; minDate: string; maxDate: string; signIn: string }

export function TestRideForm({ bikes, shops, user, first, minDate, maxDate, signIn }: Props) {
  const towns = [...new Set(shops.map((s) => s.city))];
  const [city, setCity] = useState(first.city), [error, setError] = useState<{ text: string; field?: string } | null>(null), [done, setDone] = useState(false), [busy, start] = useTransition();
  const bad = (f: string) => error?.field === f || undefined;
  if (done) return (
    <div className="sheet p-8" role="status"><h2 className="t-2">Request saved</h2><p className="t-lead mt-3">It is waiting for the showroom to confirm. Nothing is booked until they do, so do not travel yet.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/account#requests" className="btn">See your requests</Link><button type="button" className="btn btn-line" onClick={() => setDone(false)}>Request another</button></div></div>
  );
  return (
    <form noValidate className="grid gap-6" onSubmit={(e) => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); setError(null);
      start(async () => { const r = await requestTestRide(f); if (r.ok) { setDone(true); scrollTo({ top: 0 }); } else setError({ text: r.error, field: r.field }); });
    }}>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="field sm:col-span-2"><label htmlFor="slug">Motorcycle</label><select id="slug" name="slug" className="input" defaultValue={first.slug} aria-invalid={bad('slug')}><option value="" disabled>Choose</option>{bikes.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}</select></div>
        <div className="field"><label htmlFor="city">Town</label><select id="city" className="input" value={city} onChange={(e) => setCity(e.target.value)}><option value="" disabled>Choose</option>{towns.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="field"><label htmlFor="dealerId">Showroom</label><select key={city} id="dealerId" name="dealerId" className="input" defaultValue={shops.find((s) => s.id === first.dealerId && s.city === city)?.id ?? ''} disabled={!city} aria-invalid={bad('dealerId')}><option value="" disabled>{city ? 'Choose' : 'Choose a town first'}</option>{shops.filter((s) => s.city === city).map((s) => <option key={s.id} value={s.id}>{s.name}{s.area && `, ${s.area}`}</option>)}</select></div>
        <div className="field"><label htmlFor="date">Preferred date</label><input id="date" name="date" type="date" min={minDate} max={maxDate} className="input" aria-invalid={bad('date')} /></div>
        <fieldset className="field"><legend className="label mb-[0.35rem]">Time of day</legend><div className="flex gap-1.5">{['morning', 'afternoon', 'evening'].map((s, i) => <label key={s} className="plate flex min-h-12 flex-1 items-center justify-center rounded-[3px] border-[1.5px] border-ink/55 px-2 text-[1.1rem] capitalize has-checked:border-ink has-checked:bg-ink has-checked:text-paper-light has-focus-visible:outline-3 has-focus-visible:outline-bronze"><input type="radio" name="slot" value={s} defaultChecked={i === 0} className="sr-only" />{s}</label>)}</div></fieldset>
        <div className="field"><label htmlFor="fullName">Full name</label><input id="fullName" name="fullName" autoComplete="name" className="input" defaultValue={user?.fullName ?? ''} aria-invalid={bad('fullName')} /></div>
        <div className="field"><label htmlFor="phone">Mobile number</label><input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" className="input" defaultValue={user?.phone ?? ''} aria-invalid={bad('phone')} /></div>
        <div className="field sm:col-span-2"><label htmlFor="note">Anything they should know? <span className="font-normal">Optional</span></label><textarea id="note" name="note" rows={3} maxLength={500} className="input" /></div>
      </div>
      {error && <p className="error" role="alert">{error.text}</p>}
      <div className={cx('flex flex-wrap items-center gap-4')}>{user ? <button className="btn" disabled={busy} aria-busy={busy}>{busy ? 'Saving' : 'Request this ride'}</button> : <Link href={signIn} className="btn">Sign in to request</Link>}<p className="hint max-w-[24rem]">Bring your driving licence. You will need it to ride.</p></div>
    </form>
  );
}
