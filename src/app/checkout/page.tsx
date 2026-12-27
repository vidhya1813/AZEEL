import type { Metadata } from 'next';
import { CheckoutForm } from '@/components/shop/CheckoutForm';
import { PageHead } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { canTakeMoney } from '@/lib/commerce/orders';
import { findColour, getDealers, getMotorcycles, getSettings } from '@/lib/data/catalogue';
import { estimateOnRoad } from '@/lib/onroad';

export const metadata: Metadata = { title: 'Booking' };
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string; c?: string; d?: string }> }) {
  const q = await searchParams;
  const user = await requireUser(`/checkout?${new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => typeof e[1] === 'string'))}`.replace(/\?$/, ''));
  const [bikes, dealers, s] = await Promise.all([getMotorcycles(), getDealers(), getSettings()]);
  const bike = bikes.find((b) => b.slug === q.m);
  const roads = Object.fromEntries(bikes.map((b) => [b.slug, b.priceLow && b.priceHigh ? estimateOnRoad(b.priceLow, b.priceHigh, b.specs.cc, s.onRoad) : null]));
  return <><PageHead title="Book your motorcycle" />
    <CheckoutForm bikes={bikes} roads={roads} deposit={s.bookingDeposit} dealerId={q.d ?? ''} direct={bike ? { slug: bike.slug, colourId: findColour(bike, q.c).id } : null} user={{ fullName: user.fullName, phone: user.phone, email: user.email, city: user.city }}
      shops={dealers.filter((d) => d.type === 'sales').map((d) => ({ id: d.id, name: d.name, city: d.city, area: d.area, live: canTakeMoney(d) }))} /></>;
}
