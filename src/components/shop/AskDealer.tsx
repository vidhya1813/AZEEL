'use client';
import Link from 'next/link';
import { useRef, useState, useTransition } from 'react';
import { askAvailability } from '@/lib/commerce/actions';
import { Close } from '../icons';

interface Props { dealer: { id: string; name: string }; bike: { slug: string; name: string }; colour: { id: string; name: string }; user: { fullName: string; phone: string | null } | null; back: string }
export function AskDealer({ dealer, bike, colour, user, back }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<{ text: string; field?: string } | null>(null), [sent, setSent] = useState(false), [busy, start] = useTransition();
  if (!user) return <Link href={`/sign-in?next=${encodeURIComponent(back)}`} className="btn btn-small btn-line">Ask if it is in stock</Link>;
  return (
    <>
      <button type="button" className="btn btn-small btn-line" onClick={() => { setSent(false); setError(null); box.current?.showModal(); }}>Ask if it is in stock</button>
      <dialog ref={box} aria-labelledby={`ask-${dealer.id}`} className="fixed inset-0 m-auto h-fit w-[min(32rem,calc(100vw-2rem))]" onClick={(e) => { if (e.target === box.current) box.current?.close(); }}>
        <div className="sheet p-6 text-ink sm:p-8">
          <div className="flex items-start justify-between gap-4"><h3 id={`ask-${dealer.id}`} className="t-3">{sent ? 'Request saved' : `Ask ${dealer.name}`}</h3><button type="button" aria-label="Close" className="-mr-2 -mt-2 grid size-11 place-items-center rounded-[3px] hover:bg-ink/10" onClick={() => box.current?.close()}><Close /></button></div>
          {sent ? <><p className="mt-3">We have recorded your question about the {bike.name} in {colour.name}. The answer will appear in your account. For something faster, call the showroom.</p><Link href="/account#requests" className="btn mt-6">See your requests</Link></> : (
            <form className="mt-4 grid gap-4" onSubmit={(e) => {
              e.preventDefault(); const f = new FormData(e.currentTarget);
              start(async () => { const r = await askAvailability({ slug: bike.slug, colourId: colour.id, dealerId: dealer.id, fullName: f.get('fullName'), phone: f.get('phone') }); if (r.ok) setSent(true); else setError({ text: r.error, field: r.field }); });
            }}>
              <p>{bike.name} in {colour.name}. Who should they reply to?</p>
              <div className="field"><label htmlFor={`n-${dealer.id}`}>Full name</label><input id={`n-${dealer.id}`} name="fullName" className="input" autoComplete="name" defaultValue={user.fullName} aria-invalid={error?.field === 'fullName'} /></div>
              <div className="field"><label htmlFor={`p-${dealer.id}`}>Mobile number</label><input id={`p-${dealer.id}`} name="phone" type="tel" inputMode="tel" className="input" autoComplete="tel" defaultValue={user.phone ?? ''} aria-invalid={error?.field === 'phone'} /></div>
              {error && <p className="error" role="alert">{error.text}</p>}
              <button className="btn justify-self-start" disabled={busy} aria-busy={busy}>{busy ? 'Saving' : 'Save my request'}</button>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
