import type { Metadata } from 'next';
import { CartView } from '@/components/shop/CartView';
import { PageHead } from '@/components/ui';
import { getMotorcycles, getSettings } from '@/lib/data/catalogue';
import { inr } from '@/lib/format';
import { estimateOnRoad } from '@/lib/onroad';

export const metadata: Metadata = { title: 'Your cart' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  const [bikes, s] = await Promise.all([getMotorcycles(), getSettings()]);
  const roads = Object.fromEntries(bikes.map((b) => [b.slug, b.priceLow && b.priceHigh ? estimateOnRoad(b.priceLow, b.priceHigh, b.specs.cc, s.onRoad) : null]));
  return <><PageHead title="Your cart" /><CartView bikes={bikes} roads={roads} deposit={inr(s.bookingDeposit)} /></>;
}
