import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminForm } from '@/components/admin/AdminForm';
import { Title } from '@/components/admin/bits';
import { Notice } from '@/components/ui';
import { moveOrder } from '@/lib/admin/actions';
import { adminRead } from '@/lib/admin/read';
import { readOrders } from '@/lib/commerce/orders';
import { nextStatuses, orderLabel, paymentLabel } from '@/lib/commerce/status';
import { dayTime, inr, inrRange, phoneText } from '@/lib/format';

export const metadata = { title: 'Order' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = /^[0-9a-f-]{36}$/.test(id) ? (await adminRead((t) => readOrders(t, 'o.id = $1', [id])))[0] : null;
  if (!o) notFound();
  const next = nextStatuses(o.status);
  return (
    <><Title aside={<Link href="/admin/orders" className="link">All orders</Link>}>{o.number} {o.isDemo && <span className="sample align-middle text-[1.1rem]">Demonstration</span>}</Title>
      <div className="grid grid-cols-1 gap-12 xl:grid-cols-[1fr_24rem]">
        <div className="grid content-start gap-8">
          <dl className="grid gap-2.5">{[['Status', orderLabel(o.status)], ['Payment', paymentLabel[o.paymentStatus]], ['Deposit', inr(o.deposit)], ['Placed', dayTime(o.createdAt)], ['Customer', o.contact.fullName], ['Phone', phoneText(o.contact.phone)], ['Email', o.contact.email], ['Town', o.contact.city], ['Showroom', `${o.dealer.name}, ${o.dealer.city}`], ...(o.dealer.phone ? [['Showroom phone', phoneText(o.dealer.phone)]] : [])].map(([k, v]) => <div key={k} className="leader"><dt>{k}</dt><dd className="plate text-[1.12rem]">{v}</dd></div>)}</dl>
          <section><h2 className="t-3">Motorcycles</h2><ul className="mt-2">{o.items.map((i) => <li key={i.slug + i.colourId} className="flex flex-wrap justify-between gap-3 border-b border-ink/25 py-3"><span>{i.name}, {i.colourName}</span><span className="plate">{inrRange(i.priceLow, i.priceHigh)}</span></li>)}</ul></section>
          <section><h2 className="t-3">History</h2><ol className="mt-2">{o.events.map((e) => <li key={e.at + e.status} className="border-b border-ink/25 py-3"><span className="plate">{orderLabel(e.status)}</span> <span className="hint">{dayTime(e.at)}</span>{e.note && <p>{e.note}</p>}</li>)}</ol></section>
        </div>
        <aside className="grid content-start gap-5">
          {o.isDemo && <Notice tone="demo"><p>No money was taken for this order and nobody at the showroom knows about it. Moving it on only shows how tracking works.</p></Notice>}
          {o.status === 'cancelled' && o.paymentStatus === 'paid' && <Notice tone="demo" title="Refund due"><p>Refund the deposit in the Razorpay dashboard. This page updates when Razorpay confirms it.</p></Notice>}
          {next.length ? <div className="sheet p-6"><h2 className="t-3 mb-4">Move this order</h2><AdminForm action={moveOrder} button="Update order" done="Updated. The customer can see it." clear>
            <input type="hidden" name="id" value={o.id} />
            <div className="field"><label htmlFor="to">Next step</label><select id="to" name="to" className="input">{next.map((s) => <option key={s} value={s}>{orderLabel(s)}</option>)}</select></div>
            <div className="field"><label htmlFor="note">Note to the customer</label><textarea id="note" name="note" rows={3} maxLength={300} className="input" /></div>
          </AdminForm></div> : <p className="soft">This order is finished.</p>}
        </aside>
      </div></>
  );
}
