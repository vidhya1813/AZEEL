'use client';
import { useRouter } from 'next/navigation';
import type { Motorcycle } from '@/lib/types';

export function BikePicker({ bikes, slug, colourId, city }: { bikes: Motorcycle[]; slug: string; colourId: string; city: string }) {
  const router = useRouter(), bike = bikes.find((b) => b.slug === slug);
  const go = (m: string, c?: string) => router.push(`/tamil-nadu?city=${encodeURIComponent(city)}${m ? `&m=${m}${c ? `&c=${c}` : ''}` : ''}`, { scroll: false });
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="field"><label htmlFor="pick-m">Motorcycle</label><select id="pick-m" className="input" value={slug} onChange={(e) => go(e.target.value, bikes.find((b) => b.slug === e.target.value)?.colours[0].id)}><option value="">Any motorcycle</option>{bikes.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}</select></div>
      <div className="field"><label htmlFor="pick-c">Colour</label><select id="pick-c" className="input" value={bike ? colourId : ''} disabled={!bike} onChange={(e) => go(slug, e.target.value)}>{bike ? bike.colours.map((c) => <option key={c.id} value={c.id}>{c.name}</option>) : <option value="">Choose a motorcycle first</option>}</select></div>
    </div>
  );
}
