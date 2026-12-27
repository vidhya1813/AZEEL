import type { Metadata } from 'next';
import Image from 'next/image';
import { TestRideForm } from '@/components/shop/TestRideForm';
import { Notice, PageHead } from '@/components/ui';
import { getUser } from '@/lib/auth';
import { getDealers, getMotorcycles } from '@/lib/data/catalogue';

export const metadata: Metadata = { title: 'Request a test ride' };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string; d?: string }> }) {
  const [q, user, bikes, dealers] = await Promise.all([searchParams, getUser(), getMotorcycles(), getDealers()]);
  const shops = dealers.filter((d) => d.type === 'sales').map(({ id, name, city, area }) => ({ id, name, city, area }));
  const shop = shops.find((s) => s.id === q.d), bike = bikes.find((b) => b.slug === q.m) ?? bikes[0];
  const ist = (days: number) => new Date(Date.now() + 5.5 * 3600e3 + days * 864e5).toISOString().slice(0, 10);
  const self = `/test-ride?${new URLSearchParams({ ...(q.m && { m: q.m }), ...(q.d && { d: q.d }) })}`;
  return (
    <>
      <PageHead title="Ride it first"><p>Tell us which one, where and when. The showroom decides whether a demonstration bike is free, and confirms with you.</p></PageHead>
      <div className="shell grid grid-cols-1 items-start gap-x-16 gap-y-10 pb-24 lg:grid-cols-[1fr_minmax(0,28rem)]">
        <TestRideForm bikes={bikes.map(({ slug, name }) => ({ slug, name }))} shops={shops} user={user && { fullName: user.fullName, phone: user.phone }} minDate={ist(1)} maxDate={ist(89)} signIn={`/sign-in?next=${encodeURIComponent(self)}`}
          first={{ slug: bikes.some((b) => b.slug === q.m) ? q.m! : '', dealerId: shop?.id ?? '', city: shop?.city ?? user?.city ?? '' }} />
        <aside className="grid gap-6">
          <div className="relative aspect-[1400/896]"><Image src={`/images/bikes/${bike.slug}-${bike.colours[0].id}-side.webp`} alt={bike.name} fill sizes="28rem" className="object-contain" /></div>
          <Notice title="Prefer to go direct?"><p>Every showroom takes test ride requests by phone. You can also use <a className="link" href="https://www.royalenfield.com/in/en/forms/book-a-test-ride/" target="_blank" rel="noreferrer">Royal Enfield’s own test ride form</a>.</p></Notice>
        </aside>
      </div>
    </>
  );
}
