import type { Metadata } from 'next';
import { Compare } from '@/components/shop/Compare';
import { PageHead } from '@/components/ui';
import { getMotorcycles, getSettings } from '@/lib/data/catalogue';
import { estimateOnRoad } from '@/lib/onroad';

export const metadata: Metadata = { title: 'Compare', description: 'Put up to three Royal Enfields side by side: price, power, weight, seat height and more.' };
export const dynamic = 'force-dynamic';

export default async function Page() {
  const [bikes, settings] = await Promise.all([getMotorcycles(), getSettings()]);
  const roads = Object.fromEntries(bikes.map((b) => [b.slug, b.priceLow && b.priceHigh ? estimateOnRoad(b.priceLow, b.priceHigh, b.specs.cc, settings.onRoad) : null]));
  return <><PageHead title="Side by side"><p>Choose up to three. The better figure in each row is marked, where better means something.</p></PageHead><Compare bikes={bikes} roads={roads} /></>;
}
