import Link from 'next/link';
import { Title } from '@/components/admin/bits';
import { Notice } from '@/components/ui';
import { adminRead } from '@/lib/admin/read';
import { canTakeMoney } from '@/lib/commerce/orders';
import { orderLabel } from '@/lib/commerce/status';
import { readDealers, readSettings } from '@/lib/data/catalogue';
import { env, localMode } from '@/lib/env';
import { day, plural } from '@/lib/format';
import type { OrderStatus } from '@/lib/types';

interface Counts { orders: number; rides: number; questions: number; stock: number; expiring: number; oldPrices: number; noPrice: number; customers: number }
export default async function Page() {
  const { n, last, s, dealers } = await adminRead(async (t) => ({
    n: (await t.one<Counts>(`select (select count(*) from orders where status not in ('delivered', 'cancelled'))::int orders, (select count(*) from test_rides where status = 'requested')::int rides, (select count(*) from availability_requests where status = 'requested')::int questions,
      (select count(*) from inventory where valid_until > now())::int stock, (select count(*) from inventory where valid_until between now() and now() + interval '2 days')::int expiring,
      (select count(*) from motorcycles where active and price_captured_at < current_date - 30)::int "oldPrices", (select count(*) from motorcycles where active and price_low is null)::int "noPrice", (select count(*) from profiles where role = 'customer')::int customers`))!,
    last: await t.q<{ id: string; number: string; status: OrderStatus; demo: boolean; at: string; name: string; dealer: string }>(`select o.id, o.number, o.status::text status, o.is_demo demo, o.created_at::text at, o.contact ->> 'fullName' name, d.name dealer from orders o join dealers d on d.id = o.dealer_id order by o.created_at desc limit 6`),
    s: await readSettings(t), dealers: await readDealers(t),
  }));
  const live = dealers.filter(canTakeMoney).length;
  const todo: [string, string, string][] = [
    ...(n.rides ? [[plural(n.rides, 'test ride') + ' waiting for an answer', '/admin/requests?kind=ride', 'Answer'] as [string, string, string]] : []),
    ...(n.questions ? [[plural(n.questions, 'stock question') + ' waiting for an answer', '/admin/requests?kind=stock', 'Answer'] as [string, string, string]] : []),
    ...(n.expiring ? [[plural(n.expiring, 'stock entry', 'stock entries') + ' will expire within two days', '/admin/stock', 'Confirm again'] as [string, string, string]] : []),
    ...(n.oldPrices ? [[plural(n.oldPrices, 'price') + ' last checked over 30 days ago', '/admin/motorcycles', 'Check'] as [string, string, string]] : []),
    ...(n.noPrice ? [[plural(n.noPrice, 'motorcycle') + ' without a price', '/admin/motorcycles', 'Add'] as [string, string, string]] : []),
  ];
  return (
    <>
      <Title>Today</Title>
      <dl className="grid grid-cols-2 gap-x-8 gap-y-6 border-y-[3px] border-ink py-6 md:grid-cols-4">
        {([['Open orders', n.orders, '/admin/orders'], ['Waiting for an answer', n.rides + n.questions, '/admin/requests'], ['Confirmed stock entries', n.stock, '/admin/stock'], ['Customers', n.customers, '/admin/customers']] as const).map(([l, v, h]) => <div key={l} className="flex flex-col-reverse justify-end"><dt><Link href={h} className="link">{l}</Link></dt><dd className="figure text-[3.2rem]">{v}</dd></div>)}
      </dl>
      <div className="mt-10 grid grid-cols-1 gap-12 xl:grid-cols-2">
        <section><h2 className="t-3">Needs you</h2>{todo.length ? <ul className="mt-3">{todo.map(([t, h, a]) => <li key={t} className="flex items-center justify-between gap-4 border-b border-ink/25 py-3"><span>{t}</span><Link href={h} className="btn btn-small btn-line">{a}</Link></li>)}</ul> : <p className="soft mt-3">Nothing is waiting.</p>}</section>
        <section><h2 className="t-3">Latest orders</h2>{last.length ? <ul className="mt-3">{last.map((o) => <li key={o.id} className="border-b border-ink/25"><Link href={`/admin/orders/${o.id}`} className="grid grid-cols-[7rem_1fr_auto] items-baseline gap-3 py-3 hover:text-bronze"><span className="plate text-[1.15rem]">{o.number}</span><span>{o.name}, {o.dealer}<span className="hint block">{day(o.at)}</span></span><span className="plate">{o.demo && <span className="sample mr-2">Demo</span>}{orderLabel(o.status)}</span></Link></li>)}</ul> : <p className="soft mt-3">No orders yet.</p>}</section>
      </div>
      <section className="mt-12 grid gap-4"><h2 className="t-3">How the site is running</h2>
        {s.demoMode && <Notice tone="demo" title="Demonstration stock is showing"><p>Visitors can see invented stock, marked “Sample”. <Link href="/admin/settings" className="link">Turn it off</Link></p></Notice>}
        <Notice title="Payments"><p>{live ? `${plural(live, 'showroom')} can take real deposits.` : env.paymentProvider !== 'razorpay' ? 'Demonstration only. No payment provider is connected.' : !env.commerceAuthorised ? 'Razorpay is connected, but COMMERCE_AUTHORISED is off, so every booking is a demonstration.' : 'Razorpay is connected, but no showroom has been marked as authorised.'}</p></Notice>
        <Notice title="Database"><p>{localMode ? 'Local database on this computer. Connect Supabase before you publish the site.' : 'Supabase.'}</p></Notice>
      </section>
    </>
  );
}
