import Image from 'next/image';
import Link from 'next/link';
import { Arrow } from '@/components/icons';
import { AskButton } from '@/components/companion/AskButton';
import { BikeCard } from '@/components/shop/BikeCard';
import { StateMap } from '@/components/shop/StateMap';
import { EngineButton } from '@/components/sound/controls';
import { HomeStage } from '@/components/three/lazy';
import { getDealers, getMotorcycles } from '@/lib/data/catalogue';
import { inr } from '@/lib/format';

export const dynamic = 'force-dynamic';

const FAMILIES: Record<string, string> = {
  Heritage: 'Teardrop tanks and deep mudguards', Roadster: 'Upright, light and quick to turn', Cruiser: 'Low seat, feet forward, long days', Adventure: 'Tall springs for broken roads', Bobber: 'Cut down to what matters', Scrambler: 'Wide bars, high pipe', 'Cafe Racer': 'Low bars, long tank, chin forward',
};

export default async function Home() {
  const [bikes, dealers] = await Promise.all([getMotorcycles(), getDealers()]);
  const star = bikes.find((b) => b.slug === 'classic-350') ?? bikes[0];
  const sales = dealers.filter((d) => d.type === 'sales');
  const families = [...new Set(bikes.map((b) => b.family))].map((f) => { const list = bikes.filter((b) => b.family === f); return { f, list, from: Math.min(...list.map((b) => b.priceLow ?? Infinity)), pic: list.find((b) => b.featured) ?? list[0] }; });
  const featured = ['interceptor-650', 'himalayan-450', 'hunter-350'].map((s) => bikes.find((b) => b.slug === s)).filter((b) => b !== undefined);

  return (
    <>
      <HomeStage slug={star.slug} name={star.name} colours={star.colours} specs={star.specs}
        intro={
          <div className="w-full">
            {/* One line on wide screens, so the words sit below the wheels and not across them. */}
            <h1 className="t-1">Born original. <br className="lg:hidden" />Built timeless.</h1>
            <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,28rem)_auto] lg:items-end lg:justify-start lg:gap-x-8 lg:max-xl:pr-[10rem]"><p className="t-lead">The art of pure motorcycling. Every Royal Enfield, in the round, with an honest price and a real showroom near you.</p>
            <div className="flex flex-wrap gap-3"><Link href="/motorcycles" className="btn">See the motorcycles</Link><Link href="/showroom" className="btn btn-line">Enter the showroom</Link><EngineButton name="the engine" className="btn btn-line" /></div></div>
          </div>
        }
        acts={[
          { id: 'face', side: 'left', body: <><h2 className="t-2">You know this face</h2><p className="t-lead mt-4">A round lamp under a small peak, two pilot lights beside it. Draw a motorcycle from memory and this is what your hand does.</p></> },
          { id: 'engine', side: 'right', body: <><h2 className="t-2">One cylinder, one long stroke</h2><p className="t-lead mt-4">{star.specs.cc} cc, {star.specs.bore}. It gives its {star.specs.torque?.replace('@', 'at')} early, so the {star.name} pulls from walking pace and never needs to shout.</p></> },
          { id: 'paint', side: 'left', body: <><h2 className="t-2">Same outline, {star.colours.length} tempers</h2><p className="t-lead mt-4">Keep scrolling and the tank changes with you.</p></> },
          { id: 'road', side: 'right', body: <><h2 className="t-2">Then the road opens</h2><p className="t-lead mt-4">There are {sales.length} showrooms across Tamil Nadu. One of them is probably closer than you think.</p><Link href="/test-ride" className="btn mt-6">Request a test ride</Link></> },
        ]} />

      <section className="shell py-[clamp(4rem,9vw,8rem)]">
        <h2 className="t-1 max-w-[52rem]">{bikes.length} motorcycles. Start with how you ride.</h2>
        <div className="rule mt-8" />
        <ul>
          {families.map(({ f, list, from, pic }) => (
            <li key={f} className="border-b border-ink/30">
              <Link href={`/motorcycles?family=${encodeURIComponent(f)}`} className="group grid grid-cols-[1fr_auto] items-center gap-x-6 py-3 md:grid-cols-[clamp(11rem,20vw,16rem)_1fr_auto_auto]">
                <h3 className="t-2 decoration-[3px] underline-offset-8 group-hover:underline">{f}</h3>
                <p className="soft max-md:order-3 max-md:col-span-2">{FAMILIES[f] ?? ''}. {list.map((b) => b.name).join(', ')}.</p>
                <p className="plate text-right text-[1.2rem] max-md:order-4 max-md:col-span-2 max-md:text-left">{Number.isFinite(from) ? `From ${inr(from)}` : ''}</p>
                <span className="relative block aspect-[1400/896] w-40 md:w-48"><Image src={`/images/bikes/${pic.slug}-${pic.colours[0].id}-side.webp`} alt="" fill sizes="200px" className="object-contain transition-transform duration-700 ease-out motion-safe:group-hover:translate-x-3" /></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="night grain relative overflow-hidden">
        <div className="shell relative grid grid-cols-1 items-center gap-12 py-[clamp(4rem,8vw,7rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)]">
          <div>
            <h2 className="t-1"><span lang="ta" className="mb-4 block font-tamil text-[0.42em] leading-tight text-gold">தமிழ்நாடு</span>These dots are not decoration</h2>
            <p className="t-lead soft mt-6 max-w-[36rem]">Each one is a showroom from Royal Enfield’s own dealer directory: {sales.length} of them, in {new Set(sales.map((d) => d.city)).size} towns. Pick yours for the address, opening hours, phone number and an on-road estimate.</p>
            <p className="soft mt-4 max-w-[36rem]">We only say a motorcycle is in stock when a named showroom has confirmed it, and we show you the date.</p>
            <Link href="/tamil-nadu" className="btn mt-8">Find your showroom <Arrow /></Link>
          </div>
          <StateMap dots={sales} className="mx-auto max-w-[27rem] text-paper" />
        </div>
      </section>

      <section className="shell py-[clamp(4rem,9vw,8rem)]">
        <div className="flex flex-wrap items-end justify-between gap-6"><h2 className="t-1 max-w-[44rem]">Three good places to begin</h2><Link href="/motorcycles" className="link plate text-[1.25rem]">See all {bikes.length}</Link></div>
        <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{featured.map((b) => <BikeCard key={b.slug} bike={b} />)}</div>
      </section>

      <section className="border-t border-ink/25 bg-paper-deep">
        <div className="shell grid grid-cols-1 gap-8 py-[clamp(3.5rem,7vw,6rem)] lg:grid-cols-[1fr_1fr] lg:items-end">
          <div><h2 className="t-1">Not sure? Ask.</h2><p className="t-lead mt-5 max-w-[34rem]">The AZEEL Companion knows every specification, price and showroom on this site. Tell it your height, your commute or your budget, in your own words.</p></div>
          <div className="grid gap-3">
            {['I am 5 ft 4 and new to riding. What suits me?', 'Compare the Hunter 350 with the Classic 350', 'Which showrooms are open in Madurai now?'].map((t) => <AskButton key={t} text={t} />)}
          </div>
        </div>
      </section>
    </>
  );
}
