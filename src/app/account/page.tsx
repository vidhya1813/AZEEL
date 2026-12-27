import type { Metadata } from 'next';
import Link from 'next/link';
import { ProfileForm, Wishlist } from '@/components/shop/account';
import { Notice, PageHead } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { signOut } from '@/lib/auth/actions';
import { getMyOrders } from '@/lib/commerce/orders';
import { orderLabel, requestLabel } from '@/lib/commerce/status';
import { getDealers, getMotorcycles } from '@/lib/data/catalogue';
import { asUser } from '@/lib/db';
import { day, phoneText } from '@/lib/format';
import type { RequestStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Your account' };
export const dynamic = 'force-dynamic';
interface Ask { id: string; kind: 'ride' | 'stock'; slug: string; colourId: string | null; dealerId: string; date: string | null; slot: string | null; status: RequestStatus; reply: string | null; at: string }

export default async function Page({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const user = await requireUser('/account'), { notice } = await searchParams;
  const [orders, bikes, dealers, asks] = await Promise.all([getMyOrders(user), getMotorcycles(), getDealers(), asUser(user.id, (t) => t.q<Ask>(
    `select id, 'ride' kind, motorcycle_slug slug, null "colourId", dealer_id "dealerId", preferred_date::text date, preferred_slot slot, status::text status, dealer_reply reply, created_at::text at from test_rides where user_id = $1
     union all select id, 'stock', motorcycle_slug, colour_id, dealer_id, null, null, status::text, dealer_reply, created_at::text from availability_requests where user_id = $1 order by at desc limit 100`, [user.id]))]);
  const towns = [...new Set(dealers.filter((d) => d.type === 'sales').map((d) => d.city))];
  return (
    <>
      <PageHead title={user.fullName ? `Hello, ${user.fullName.split(' ')[0]}` : 'Your account'} aside={<form action={signOut}><button className="btn btn-line">Sign out</button></form>} />
      <div className="shell grid gap-16 pb-28">
        {notice === 'admin' && <Notice><p>That page is for administrators. This account does not have access.</p></Notice>}
        <section aria-labelledby="bookings"><h2 id="bookings" className="t-2">Bookings</h2><div className="rule mt-3" />
          {orders.length ? <ul>{orders.map((o) => <li key={o.id} className="border-b border-ink/25"><Link href={`/account/bookings/${o.id}`} className="group grid grid-cols-1 items-baseline gap-x-6 gap-y-1 py-5 sm:grid-cols-[9rem_1fr_auto]"><span className="figure text-[1.45rem]">{o.number}</span><span><span className="t-3 font-display group-hover:underline">{o.items.map((i) => i.name).join(', ')}</span><span className="soft block">{o.dealer.name}, {o.dealer.city}. Placed {day(o.createdAt)}.</span></span><span className="flex items-center gap-2">{o.isDemo && <span className="sample">Demonstration</span>}<span className="plate text-[1.2rem]">{orderLabel(o.status)}</span></span></Link></li>)}</ul>
            : <p className="soft mt-5">No bookings yet. <Link href="/motorcycles" className="link">See the motorcycles</Link></p>}
        </section>
        <section id="requests" aria-labelledby="req"><h2 id="req" className="t-2">Test rides and questions</h2><div className="rule mt-3" />
          {asks.length ? <ul>{asks.map((a) => { const b = bikes.find((x) => x.slug === a.slug), d = dealers.find((x) => x.id === a.dealerId); return (
            <li key={a.id} className="grid grid-cols-1 gap-x-6 gap-y-1 border-b border-ink/25 py-5 sm:grid-cols-[1fr_auto]"><div><h3 className="t-3">{a.kind === 'ride' ? 'Test ride' : 'Stock question'}: {b?.name ?? a.slug}{a.colourId && ` in ${b?.colours.find((c) => c.id === a.colourId)?.name ?? a.colourId}`}</h3><p className="soft">{d?.name}, {d?.city}. {a.date && `Asked for ${day(a.date)}, ${a.slot}.`} {d?.phone && <a href={`tel:+91${d.phone}`} className="link">Call {phoneText(d.phone)}</a>}</p>{a.reply && <p className="mt-2">Reply: {a.reply}</p>}</div><p className="plate text-[1.2rem]">{requestLabel[a.status]}</p></li>); })}</ul>
            : <p className="soft mt-5">Nothing asked yet. <Link href="/test-ride" className="link">Request a test ride</Link></p>}
        </section>
        <section id="wishlist" aria-labelledby="wish"><h2 id="wish" className="t-2 mb-6">Wishlist</h2><Wishlist bikes={bikes} /></section>
        <section aria-labelledby="you"><h2 id="you" className="t-2 mb-6">Your details</h2><ProfileForm user={user} towns={towns} /><p className="mt-5"><Link href="/account/password" className="link">Change your password</Link></p></section>
      </div>
    </>
  );
}
