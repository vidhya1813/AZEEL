import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AskButton } from '@/components/companion/AskButton';
import { External } from '@/components/icons';
import { BikeCard } from '@/components/shop/BikeCard';
import { BikeStage } from '@/components/shop/BikeStage';
import { Dials, type Reading } from '@/components/shop/Dials';
import { OnRoadTable } from '@/components/shop/OnRoadTable';
import { SpecSheet } from '@/components/shop/SpecSheet';
import { getDealers, getMotorcycle, getMotorcycles, getSettings } from '@/lib/data/catalogue';
import { day, inrRange } from '@/lib/format';
import { estimateOnRoad } from '@/lib/onroad';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ colour?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const bike = await getMotorcycle((await params).slug);
  if (!bike) return {};
  return { title: bike.name, description: `${bike.tagline} ${bike.specs.cc} cc, ${inrRange(bike.priceLow, bike.priceHigh)} ex-showroom Chennai. See it in 3D.`, openGraph: { images: [`/images/bikes/${bike.slug}-hero.webp`] } };
}

export default async function Page({ params, searchParams }: Props) {
  const [{ slug }, { colour }] = await Promise.all([params, searchParams]);
  const [bike, bikes, dealers, settings] = await Promise.all([getMotorcycle(slug), getMotorcycles(), getDealers(), getSettings()]);
  if (!bike) notFound();
  const road = bike.priceLow && bike.priceHigh ? estimateOnRoad(bike.priceLow, bike.priceHigh, bike.specs.cc, settings.onRoad) : null;
  const towns = [...new Set(dealers.filter((d) => d.type === 'sales').map((d) => d.city))];
  // Nearest in price and engine, not just the next in the list.
  const near = bikes.filter((b) => b.slug !== slug).map((b) => ({ b, d: Math.abs((b.priceLow ?? 0) - (bike.priceLow ?? 0)) / 1e5 + Math.abs(b.specs.cc - bike.specs.cc) / 150 + (b.family === bike.family ? 0 : 0.6) })).sort((a, z) => a.d - z.d).slice(0, 3).map((x) => x.b);

  // Only figures Royal Enfield lists. A motorcycle without one simply has a dial fewer.
  const dial = (label: string, unit: string, lo: number, hi: number, step: number, of: (b: (typeof bikes)[number]) => number | null): Reading[] => {
    const all = bikes.map(of).filter((v) => v !== null), value = of(bike);
    return value === null ? [] : [{ label, unit, lo, hi, step, value, band: [Math.min(...all), Math.max(...all)], known: all.length }];
  };
  const readings = [
    ...dial('Power', 'bhp', 0, 60, 10, (b) => b.specs.powerBhp), ...dial('Torque', 'Nm', 0, 70, 10, (b) => b.specs.torqueNm),
    ...dial('Kerb weight', 'kg', 100, 260, 40, (b) => b.specs.kerb), ...dial('Seat height', 'mm', 700, 860, 40, (b) => b.specs.seat),
  ];

  return (
    <>
      <BikeStage key={bike.slug} bike={bike} colourId={colour} />
      <section className="shell grid grid-cols-1 items-center gap-x-16 gap-y-8 py-[clamp(3.5rem,8vw,7rem)] lg:grid-cols-2">
        <div><h2 className="t-2">{bike.tagline}</h2><p className="t-lead mt-5 max-w-[36rem]">{bike.story}</p>
          <div className="mt-7 flex flex-wrap gap-3"><Link href={`/test-ride?m=${bike.slug}`} className="btn">Request a test ride</Link><AskButton text={`Is the ${bike.name} right for me?`} className="btn btn-line" plain /></div></div>
        <div className="relative aspect-[1600/1024]"><Image src={`/images/bikes/${bike.slug}-rear.webp`} alt={`${bike.name} from behind`} fill sizes="(min-width: 1000px) 48vw, 92vw" className="object-contain" /></div>
      </section>
      <section className="night grain relative" aria-label="Main figures"><div className="shell relative py-[clamp(3rem,6vw,5rem)]"><Dials readings={readings} count={bikes.length} /></div></section>
      <section className="shell py-[clamp(3.5rem,8vw,7rem)]" aria-labelledby="spec">
        <h2 id="spec" className="t-1 lit mb-10">Specification</h2>
        <SpecSheet bike={bike} />
        <p className="hint mt-8">From <a className="link" href={bike.priceSourceUrl} target="_blank" rel="noreferrer">Royal Enfield’s {bike.name} page <External className="inline" /></a>, read on {day(bike.priceCapturedAt)}. “Not listed” means that page does not say.{bike.priceNote && ` ${bike.priceNote}`}</p>
      </section>
      <section className="border-y border-ink/25 bg-paper-deep"><div className="shell grid grid-cols-1 gap-x-16 gap-y-10 py-[clamp(3.5rem,7vw,6rem)] lg:grid-cols-[1fr_1.05fr]">
        <div>
          <h2 className="t-1 lit">Bring it home</h2>
          <p className="t-lead mt-5 max-w-[30rem]">Choose a town to see its showrooms, who has confirmed stock, and how to reach them.</p>
          <form action="/tamil-nadu" className="mt-7 flex max-w-[28rem] flex-wrap items-end gap-3">
            <input type="hidden" name="m" value={bike.slug} /><input type="hidden" name="c" value={colour ?? bike.colours[0].id} />
            <div className="field min-w-[12rem] flex-1"><label htmlFor="town">Your town</label><select id="town" name="city" className="input" defaultValue="Chennai">{towns.map((t) => <option key={t}>{t}</option>)}</select></div>
            <button className="btn">Check</button>
          </form>
        </div>
        {road ? <OnRoadTable road={road} name={bike.name} /> : <p>Royal Enfield has not published a price for this motorcycle, so there is no estimate to show.</p>}
      </div></section>
      <section className="shell py-[clamp(3.5rem,8vw,7rem)]"><h2 className="t-1 lit">Look at these too</h2>
        <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{near.map((b) => <BikeCard key={b.slug} bike={b} />)}</div>
        <Link href={`/compare?m=${[bike.slug, ...near.slice(0, 2).map((b) => b.slug)].join(',')}`} className="btn btn-line mt-10">Compare the {bike.name} with two of them</Link>
      </section>
    </>
  );
}
