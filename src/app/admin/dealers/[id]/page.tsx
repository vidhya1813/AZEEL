import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminForm } from '@/components/admin/AdminForm';
import { Choose, Field, Tick, Title } from '@/components/admin/bits';
import { saveDealer } from '@/lib/admin/actions';
import { adminRead } from '@/lib/admin/read';
import { readDealers } from '@/lib/data/catalogue';

export const metadata = { title: 'Showroom' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, d = (await adminRead(readDealers)).find((x) => x.id === id), fresh = id === 'new';
  if (!d && !fresh) notFound();
  return (
    <><Title aside={<Link href="/admin/dealers" className="link">All showrooms</Link>}>{d ? d.name : 'Add a showroom'}</Title>
      <section className="sheet p-6 sm:p-8"><AdminForm action={saveDealer} button={d ? 'Save showroom' : 'Add showroom'}>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {d ? <input type="hidden" name="id" value={d.id} /> : <Field label="Short reference" name="id" hint="Small letters, numbers and dashes, such as madurai-kk-nagar" className="sm:col-span-2" />}
          <Field label="Name" name="name" value={d?.name} /><Choose label="Type" name="type" value={d?.type ?? 'sales'} options={[['sales', 'Sales'], ['service', 'Service'], ['spares', 'Spares']]} />
          <Field label="Town" name="city" value={d?.city} /><Field label="Area" name="area" value={d?.area} />
          <Field label="Address" name="address" value={d?.address} className="sm:col-span-2" />
          <Field label="Phone, without +91" name="phone" value={d?.phone} inputMode="tel" /><Field label="Official page" name="sourceUrl" type="url" value={d?.sourceUrl} />
          <Field label="Latitude" name="lat" value={d?.lat} inputMode="decimal" /><Field label="Longitude" name="lng" value={d?.lng} inputMode="decimal" />
        </div>
        <Tick label="Show on the site" name="active" on={d?.active ?? true} />
        <div className="border-t border-ink/25 pt-5"><Tick label="Authorised to take deposits through AZEEL" name="paymentsAuthorised" on={d?.paymentsAuthorised ?? false} hint="Tick this only when you hold the showroom’s written permission. Real payments also need Razorpay and COMMERCE_AUTHORISED." /><Field label="Where the written permission is kept" name="evidence" className="mt-4" hint="Saved in the activity log" /></div>
      </AdminForm></section></>
  );
}
