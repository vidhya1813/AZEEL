import type { Metadata } from 'next';
import { Collection } from '@/components/shop/Collection';
import { PageHead } from '@/components/ui';
import { getMotorcycles } from '@/lib/data/catalogue';
import { day } from '@/lib/format';

export const metadata: Metadata = { title: 'Motorcycles', description: 'Every Royal Enfield sold in India, with colours, specifications and published prices.' };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ family?: string }> }) {
  const [bikes, { family }] = await Promise.all([getMotorcycles(), searchParams]);
  return (
    <>
      <PageHead title="The collection"><p>{bikes.length} motorcycles, {bikes.reduce((n, b) => n + b.colours.length, 0)} colours. Prices are ex-showroom Chennai, as published by Royal Enfield on {day(bikes[0].priceCapturedAt)}.</p></PageHead>
      <Collection key={family ?? ''} bikes={bikes} family={family ?? ''} />
    </>
  );
}
