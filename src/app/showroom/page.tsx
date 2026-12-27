import type { Metadata } from 'next';
import { Showroom } from '@/components/three/lazy';
import { getMotorcycles } from '@/lib/data/catalogue';

export const metadata: Metadata = { title: 'Virtual showroom', description: 'Walk past every Royal Enfield in 3D, change the colours, and switch on the headlamp.' };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [bikes, { m }] = await Promise.all([getMotorcycles(), searchParams]);
  return <div className="night"><Showroom bikes={bikes} first={Math.max(0, bikes.findIndex((b) => b.slug === m))} /></div>;
}
