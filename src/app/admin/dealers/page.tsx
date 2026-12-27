import Link from 'next/link';
import { Choose, Field, Filters, Table, Title } from '@/components/admin/bits';
import { adminRead } from '@/lib/admin/read';
import { readDealers } from '@/lib/data/catalogue';
import { day, phoneText } from '@/lib/format';

export const metadata = { title: 'Showrooms' };
export default async function Page({ searchParams }: { searchParams: Promise<{ city?: string; q?: string }> }) {
  const { city = '', q = '' } = await searchParams, all = await adminRead(readDealers), find = q.trim().toLowerCase();
  const rows = all.filter((d) => (!city || d.city === city) && (!find || `${d.name} ${d.area} ${d.address} ${d.phone}`.toLowerCase().includes(find)));
  return (
    <><Title aside={<Link href="/admin/dealers/new" className="btn btn-small">Add a showroom</Link>}>Showrooms</Title>
      <Filters><Choose label="Town" name="city" value={city} options={[['', 'All towns'], ...[...new Set(all.map((d) => d.city))].map((c) => [c, c] as const)]} /><Field label="Name, address or phone" name="q" value={q} /></Filters>
      <p className="hint mb-3">{rows.length > 80 ? `Showing 80 of ${rows.length}. Choose a town to narrow it down.` : `${rows.length} found.`}</p>
      <Table head={['Showroom', 'Town', 'Type', 'Phone', 'Last checked', 'Deposits']} empty="No showrooms match.">
        {rows.slice(0, 80).map((d) => <tr key={d.id}><td><Link href={`/admin/dealers/${d.id}`} className="link">{d.name}</Link><span className="hint block">{d.area}{!d.active && ' (hidden)'}</span></td><td>{d.city}</td><td className="capitalize">{d.type}</td><td>{d.phone && phoneText(d.phone)}</td><td>{day(d.capturedAt)}</td><td>{d.paymentsAuthorised ? <span className="plate text-racing">Authorised</span> : 'No'}</td></tr>)}
      </Table></>
  );
}
