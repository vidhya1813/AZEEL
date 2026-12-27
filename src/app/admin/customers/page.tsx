import { Field, Filters, Table, Title } from '@/components/admin/bits';
import { adminRead } from '@/lib/admin/read';
import { day, phoneText } from '@/lib/format';

export const metadata = { title: 'Customers' };
interface Row { id: string; name: string; email: string; phone: string | null; city: string | null; role: string; at: string; orders: number; requests: number }
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams;
  const rows = await adminRead((t) => t.q<Row>(`select p.id, p.full_name name, p.email, p.phone, p.city, p.role::text role, p.created_at::text at, (select count(*) from orders o where o.user_id = p.id)::int orders,
      ((select count(*) from test_rides r where r.user_id = p.id) + (select count(*) from availability_requests r where r.user_id = p.id))::int requests
    from profiles p where $1 = '' or p.full_name ilike '%' || $1 || '%' or p.email ilike '%' || $1 || '%' or p.phone like '%' || $1 || '%' order by p.created_at desc limit 200`, [q.trim().slice(0, 60)]));
  return (
    <><Title>Customers</Title><Filters button="Search"><Field label="Name, email or phone" name="q" value={q} className="min-w-[18rem]" /></Filters>
      <Table head={['Name', 'Contact', 'Town', 'Orders', 'Rides and questions', 'Joined']} empty="Nobody matches.">
        {rows.map((c) => <tr key={c.id}><td>{c.name || 'No name given'}{c.role === 'admin' && <span className="hint block">Administrator</span>}</td><td>{c.email}<span className="hint block">{c.phone && phoneText(c.phone)}</span></td><td>{c.city}</td><td className="plate">{c.orders}</td><td className="plate">{c.requests}</td><td>{day(c.at)}</td></tr>)}
      </Table></>
  );
}
