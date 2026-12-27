import Image from 'next/image';
import Link from 'next/link';
import { Table, Title } from '@/components/admin/bits';
import { adminRead } from '@/lib/admin/read';
import { readMotorcycles } from '@/lib/data/catalogue';
import { day, inrRange } from '@/lib/format';

export const metadata = { title: 'Motorcycles and prices' };
export default async function Page() {
  const bikes = await adminRead(readMotorcycles), old = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  return (
    <><Title>Motorcycles and prices</Title>
      <Table head={['', 'Motorcycle', 'Ex-showroom', 'Price read on', 'Colours', 'On the site']} empty="The catalogue is empty.">
        {bikes.map((b) => <tr key={b.slug}><td className="w-28"><span className="relative block aspect-[1400/896] w-24">{b.colours[0] && <Image src={`/images/bikes/${b.slug}-${b.colours[0].id}-side.webp`} alt="" fill sizes="96px" className="object-contain" />}</span></td><td><Link href={`/admin/motorcycles/${b.slug}`} className="t-3 font-display hover:underline">{b.name}</Link><span className="hint block">{b.family}</span></td><td className="plate text-[1.1rem]">{inrRange(b.priceLow, b.priceHigh)}</td><td>{day(b.priceCapturedAt)}{b.priceCapturedAt < old && <span className="block text-oxblood">Check again</span>}</td><td>{b.colours.length}</td><td>{b.active ? 'Showing' : 'Hidden'}{b.featured && <span className="hint block">Featured</span>}</td></tr>)}
      </Table>
      <p className="hint mt-6 max-w-[46rem]">A new motorcycle needs a 3D model and pictures as well as a price. The README explains how to build them and add it to the catalogue.</p></>
  );
}
