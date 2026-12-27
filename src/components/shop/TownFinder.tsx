'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { km } from '@/lib/format';
import { Pin } from '../icons';

interface Town { city: string; lat: number; lng: number }

export function TownFinder({ towns, city, query }: { towns: Town[]; city: string; query: string }) {
  const router = useRouter();
  const [near, setNear] = useState<{ city: string; far: number }[] | null>(null), [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  const href = (c: string) => `/tamil-nadu?city=${encodeURIComponent(c)}${query}`;
  const locate = () => {
    if (!navigator.geolocation) { setNote('This browser cannot share a location. Choose your town from the list.'); return; }
    setBusy(true); setNote('');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setBusy(false);
      const here = { lat: coords.latitude, lng: coords.longitude };
      const list = towns.map((t) => ({ city: t.city, far: km(here, t) })).sort((a, b) => a.far - b.far).slice(0, 4);
      setNear(list);
      if (list[0].far > 150) setNote('You seem to be outside Tamil Nadu. These are the nearest towns we cover.');
    }, () => { setBusy(false); setNote('We could not get your location. Choose your town from the list.'); }, { timeout: 10_000, maximumAge: 600_000 });
  };
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="field min-w-[13rem] flex-1"><label htmlFor="finder-town">Town</label>
          <select id="finder-town" className="input" value={city} onChange={(e) => router.push(href(e.target.value))}><option value="" disabled>Choose a town</option>{towns.map((t) => <option key={t.city}>{t.city}</option>)}</select></div>
        <button type="button" className="btn btn-line" onClick={locate} disabled={busy}><Pin />{busy ? 'Looking' : 'Nearest to me'}</button>
      </div>
      <div aria-live="polite">
        {note && <p className="hint">{note}</p>}
        {near && <p className="plate mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[1.15rem]">{near.map((t) => <Link key={t.city} href={href(t.city)} className="link">{t.city}, {Math.round(t.far)} km</Link>)}</p>}
        {near && <p className="hint mt-1">Worked out on your device. Your location is not sent to us.</p>}
      </div>
    </div>
  );
}
