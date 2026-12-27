import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { External, Phone } from '@/components/icons';
import { AskDealer } from '@/components/shop/AskDealer';
import { BikePicker } from '@/components/shop/BikePicker';
import { OnRoadTable } from '@/components/shop/OnRoadTable';
import { StateMap } from '@/components/shop/StateMap';
import { TownFinder } from '@/components/shop/TownFinder';
import { Notice, PageHead, StockLine } from '@/components/ui';
import { getUser } from '@/lib/auth';
import { findColour, getDealers, getMotorcycles, getSettings, getStock } from '@/lib/data/catalogue';
import { TAMIL } from '@/lib/data/tamil';
import { clock, day, openNow, phoneText, plural } from '@/lib/format';
import { estimateOnRoad } from '@/lib/onroad';
import type { Dealer } from '@/lib/types';

export const dynamic = 'force-dynamic';
type Props = { searchParams: Promise<{ city?: string; m?: string; c?: string }> };
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { city } = await searchParams;
  return city && (await getDealers()).some((d) => d.city === city) ? { title: `Royal Enfield showrooms in ${city}` } : { title: 'Tamil Nadu showrooms', description: 'Every Royal Enfield showroom in Tamil Nadu, with hours, phone numbers, on-road estimates and confirmed stock.' };
}

function Hours({ d }: { d: Dealer }) {
  const now = openNow(d.hours);
  if (!now) return null;
  return <p className="plate text-[1.12rem]">{now.today ? <><span className={now.open ? 'text-racing' : 'text-oxblood'}>{now.open ? 'Open now' : 'Closed now'}</span>, {clock(now.today[0])} to {clock(now.today[1])} today</> : <span className="text-oxblood">Closed today</span>}</p>;
}
const Contact = ({ d }: { d: Dealer }) => (
  <div className="plate flex flex-wrap gap-x-5 gap-y-1 text-[1.15rem]">
    {d.phone && <a href={`tel:+91${d.phone}`} className="link inline-flex items-center gap-1.5 py-1"><Phone />{phoneText(d.phone)}</a>}
    {d.lat && <a href={d.mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${d.lat},${d.lng}`} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1.5 py-1">Directions <External /></a>}
    <a href={d.sourceUrl} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1.5 py-1">Official page <External /></a>
  </div>
);

export default async function Page({ searchParams }: Props) {
  const [q, dealers, bikes, settings, user] = await Promise.all([searchParams, getDealers(), getMotorcycles(), getSettings(), getUser()]);
  const sales = dealers.filter((d) => d.type === 'sales');
  const byTown = new Map<string, Dealer[]>();
  for (const d of sales) byTown.set(d.city, [...(byTown.get(d.city) ?? []), d]);
  const towns = [...byTown].map(([city, l]) => ({ city, n: l.length, lat: l[0].lat!, lng: l[0].lng! }));
  const city = byTown.has(q.city ?? '') ? q.city! : '';
  const bike = bikes.find((b) => b.slug === q.m) ?? null, colour = bike && findColour(bike, q.c);
  const query = bike ? `&m=${bike.slug}&c=${colour!.id}` : '';

  if (!city) return (
    <>
      <PageHead title="Find your showroom"><p>{sales.length} showrooms in {towns.length} towns, from Royal Enfield’s dealer directory, read on {day(dealers[0].capturedAt)}.</p></PageHead>
      <div className="shell grid grid-cols-1 gap-x-16 gap-y-12 pb-24 lg:grid-cols-[1.15fr_minmax(0,27rem)]">
        <div>
          <TownFinder towns={towns} city="" query={query} />
          <h2 className="sr-only">All towns</h2>
          <ul className="mt-10 columns-2 gap-x-6 sm:columns-3 sm:gap-x-10">{towns.map((t) => <li key={t.city} className="break-inside-avoid"><Link href={`/tamil-nadu?city=${encodeURIComponent(t.city)}${query}`} className="leader py-1.5 hover:text-bronze"><span>{t.city}</span><span className="plate">{t.n}</span></Link></li>)}</ul>
        </div>
        <div className="night rounded-[3px] p-6"><StateMap dots={sales} /></div>
      </div>
    </>
  );

  const here = byTown.get(city)!, service = dealers.filter((d) => d.city === city && d.type !== 'sales');
  const stock = bike ? await getStock({ slug: bike.slug, colourId: colour!.id, dealerIds: here.map((d) => d.id) }) : [];
  const road = bike?.priceLow && bike.priceHigh ? estimateOnRoad(bike.priceLow, bike.priceHigh, bike.specs.cc, settings.onRoad) : null;
  const back = `/tamil-nadu?city=${encodeURIComponent(city)}${query}`;
  // Towns where somebody has actually answered come first.
  const order = [...here].sort((a, b) => Number(stock.some((s) => s.dealerId === b.id)) - Number(stock.some((s) => s.dealerId === a.id)));

  return (
    <>
      <PageHead title={<>{city}{TAMIL[city] && <span lang="ta" className="mt-3 block font-tamil text-[0.36em] leading-tight tracking-normal text-bronze">{TAMIL[city]}</span>}</>}><p>{plural(here.length, 'showroom')}{service.length > 0 && ` and ${plural(service.length, 'service centre')}`}.</p></PageHead>
      <div className="shell grid grid-cols-1 gap-x-16 gap-y-12 pb-24 lg:grid-cols-[1fr_minmax(0,27rem)]">
        <div className="order-2 lg:order-1">
          <div className="rule" />
          {bike && settings.demoMode && <div className="mt-6"><Notice tone="demo" title="Demonstration stock is switched on"><p>Anything marked “Sample” was invented for a presentation. No showroom supplied it.</p></Notice></div>}
          <ul>
            {order.map((d) => (
              <li key={d.id} className="grid gap-3 border-b border-ink/30 py-7">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><h2 className="t-3">{d.name}{d.area && here.length > 1 && <span className="soft font-text text-[0.66em]"> {d.area}</span>}</h2><Hours d={d} /></div>
                <address className="max-w-[40rem] not-italic">{d.address}</address>
                <Contact d={d} />
                {bike && <div className="sheet mt-1 px-5 py-4"><p className="plate mb-1 text-[1.18rem]">{bike.name}, {colour!.name}</p><StockLine stock={stock.find((s) => s.dealerId === d.id)} /></div>}
                <div className="flex flex-wrap gap-2.5">
                  {bike && <Link href={`/checkout?m=${bike.slug}&c=${colour!.id}&d=${d.id}`} className="btn btn-small">Book here</Link>}
                  <Link href={`/test-ride?d=${d.id}${bike ? `&m=${bike.slug}` : ''}`} className="btn btn-small btn-line">Test ride</Link>
                  {bike && <AskDealer dealer={d} bike={bike} colour={colour!} user={user} back={back} />}
                </div>
              </li>
            ))}
          </ul>
          {service.length > 0 && <section className="mt-14"><h2 className="t-2">Service and spares</h2><ul className="mt-6 grid grid-cols-1 gap-x-10 gap-y-7 sm:grid-cols-2">{service.map((d) => <li key={d.id}><h3 className="t-3">{d.name}</h3><p className="soft mt-1 text-[1.02rem]">{d.address}</p><Contact d={d} /></li>)}</ul></section>}
        </div>
        <aside className="order-1 grid content-start gap-8 lg:sticky lg:top-24 lg:order-2 lg:self-start">
          <TownFinder towns={towns} city={city} query={query} />
          <BikePicker bikes={bikes} slug={bike?.slug ?? ''} colourId={colour?.id ?? ''} city={city} />
          {bike ? <><div className="relative aspect-[1400/896]"><Image src={`/images/bikes/${bike.slug}-${colour!.id}-side.webp`} alt={`${bike.name} in ${colour!.name}`} fill sizes="27rem" loading="eager" className="object-contain" /></div>{road && <OnRoadTable road={road} name={bike.name} />}</>
            : <p className="soft">Choose a motorcycle to see what each showroom has confirmed, and an on-road estimate.</p>}
          <div className="night rounded-[3px] p-6 max-lg:hidden"><StateMap dots={sales} city={city} /></div>
        </aside>
      </div>
    </>
  );
}
