import Link from 'next/link';
import { Choose, Field, Filters, Table, Title } from '@/components/admin/bits';
import { adminRead } from '@/lib/admin/read';
import { ORDER_STEPS, orderLabel, paymentLabel } from '@/lib/commerce/status';
import { day, inr, phoneText } from '@/lib/format';
import type { OrderStatus, PaymentStatus } from '@/lib/types';

export const metadata = { title: 'Orders' };
interface Row { id: string; number: string; status: OrderStatus; pay: PaymentStatus; demo: boolean; deposit: number; at: string; name: string; phone: string; dealer: string; city: string; items: string }
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status = 'open', q = '' } = await searchParams;
  const rows = await adminRead((t) => t.q<Row>(`select o.id, o.number, o.status::text status, o.payment_status::text pay, o.is_demo demo, o.deposit, o.created_at::text at, o.contact ->> 'fullName' name, o.contact ->> 'phone' phone, d.name dealer, d.city,
      (select string_agg(i.motorcycle_name || ', ' || i.colour_name, '; ') from order_items i where i.order_id = o.id) items
    from orders o join dealers d on d.id = o.dealer_id
    where ($1 = 'all' or ($1 = 'open' and o.status not in ('delivered', 'cancelled')) or o.status::text = $1) and ($2 = '' or o.number ilike '%' || $2 || '%' or o.contact ->> 'fullName' ilike '%' || $2 || '%' or o.contact ->> 'phone' like '%' || $2 || '%' or d.name ilike '%' || $2 || '%')
    order by o.created_at desc limit 200`, [status, q.trim().slice(0, 60)]));
  return (
    <><Title>Orders</Title>
      <Filters><Choose label="Status" name="status" value={status} options={[['open', 'Open'], ['all', 'All'], ...ORDER_STEPS.map((s) => [s.id, s.label] as const), ['cancelled', 'Cancelled']]} /><Field label="Number, name, phone or showroom" name="q" value={q} className="min-w-[16rem]" /></Filters>
      <Table head={['Order', 'Customer', 'Motorcycle', 'Showroom', 'Status', 'Deposit']} empty="No orders match.">
        {rows.map((o) => <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`} className="plate link text-[1.12rem]">{o.number}</Link><span className="hint block">{day(o.at)}</span>{o.demo && <span className="sample mt-1">Demo</span>}</td><td>{o.name}<span className="hint block">{phoneText(o.phone)}</span></td><td>{o.items}</td><td>{o.dealer}<span className="hint block">{o.city}</span></td><td className="plate">{orderLabel(o.status)}</td><td>{inr(o.deposit)}<span className="hint block">{paymentLabel[o.pay]}</span></td></tr>)}
      </Table></>
  );
}
