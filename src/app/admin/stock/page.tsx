import Link from 'next/link';
import { AdminForm } from '@/components/admin/AdminForm';
import { Choose, Field, Filters, Table, Title } from '@/components/admin/bits';
import { Notice } from '@/components/ui';
import { removeStock, saveStock } from '@/lib/admin/actions';
import { adminRead } from '@/lib/admin/read';
import { stockLabel } from '@/lib/commerce/status';
import { readDealers, readMotorcycles, readSettings } from '@/lib/data/catalogue';
import { cx, day, dayTime } from '@/lib/format';
import type { StockStatus } from '@/lib/types';

export const metadata = { title: 'Stock' };
interface Row { id: string; dealer: string; city: string; bike: string; colour: string; status: StockStatus; min: number | null; max: number | null; ride: boolean | null; source: string; by: string; at: string; until: string; expired: boolean }
export default async function Page({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const { city = '' } = await searchParams;
  const { rows, dealers, bikes, s, demo } = await adminRead(async (t) => ({
    rows: await t.q<Row>(`select i.id, d.name dealer, d.city, m.name bike, c.name colour, i.status::text status, i.delivery_min_days min, i.delivery_max_days max, i.test_ride ride, i.source, p.full_name by, i.verified_at::text at, i.valid_until::text until, i.valid_until <= now() expired
      from inventory i join dealers d on d.id = i.dealer_id join motorcycles m on m.slug = i.motorcycle_slug join motorcycle_colours c on c.motorcycle_slug = i.motorcycle_slug and c.id = i.colour_id join profiles p on p.id = i.verified_by where $1 = '' or d.city = $1 order by i.valid_until limit 300`, [city]),
    dealers: (await readDealers(t)).filter((d) => d.type === 'sales' && d.active), bikes: await readMotorcycles(t), s: await readSettings(t), demo: (await t.one<{ n: number }>('select count(*)::int n from demo_inventory'))!.n,
  }));
  const towns = [...new Set(dealers.map((d) => d.city))], shops = dealers.filter((d) => !city || d.city === city);
  return (
    <><Title>Stock</Title>
      <p className="mb-6 max-w-[46rem]">Only record what a showroom has told you. Visitors see the source and the date, and the entry disappears by itself when it expires.</p>
      <Filters button="Show town"><Choose label="Town" name="city" value={city} options={[['', 'All towns'], ...towns.map((c) => [c, c] as const)]} /></Filters>
      <Table head={['Showroom', 'Motorcycle', 'Stock', 'Source', 'Expires', '']} empty={`No confirmed stock${city ? ` in ${city}` : ''} yet. Visitors see “Stock not confirmed”.`}>
        {rows.map((r) => <tr key={r.id} className={cx(r.expired && 'text-ink-soft')}><td>{r.dealer}<span className="hint block">{r.city}</span></td><td>{r.bike}<span className="hint block">{r.colour}</span></td><td><span className="plate">{stockLabel[r.status]}</span>{r.min !== null && <span className="hint block">{r.min} to {r.max} days</span>}{r.ride && <span className="hint block">Test ride available</span>}</td><td>{r.source}<span className="hint block">{r.by}, {dayTime(r.at)}</span></td><td>{r.expired ? <strong className="text-oxblood">Expired</strong> : day(r.until)}</td><td><AdminForm action={removeStock} button="Remove" confirm="Remove this entry?" small><input type="hidden" name="id" value={r.id} /></AdminForm></td></tr>)}
      </Table>
      <section className="sheet mt-10 p-6 sm:p-8"><h2 className="t-3 mb-5">Record a confirmation</h2>
        <AdminForm action={saveStock} button="Save confirmation" done="Saved. It is on the site now." clear>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Choose label={city ? `Showroom in ${city}` : 'Showroom'} name="dealerId" options={[['', 'Choose'], ...shops.map((d) => [d.id, `${d.city}: ${d.name}${d.area && `, ${d.area}`}`] as const)]} />
            <div className="field"><label htmlFor="variant">Motorcycle and colour</label><select id="variant" name="variant" className="input" defaultValue=""><option value="" disabled>Choose</option>{bikes.map((b) => <optgroup key={b.slug} label={b.name}>{b.colours.map((c) => <option key={c.id} value={`${b.slug}|${c.id}`}>{b.name}, {c.name}</option>)}</optgroup>)}</select></div>
            <Choose label="Status" name="status" value="in_stock" options={Object.entries(stockLabel)} />
            <Choose label="Test ride at this showroom" name="testRide" options={[['', 'They did not say'], ['yes', 'Yes'], ['no', 'No']]} />
            <Field label="Delivery from, days" name="minDays" type="number" min={0} max={365} /><Field label="Delivery to, days" name="maxDays" type="number" min={0} max={365} />
            <Field label="Their ex-showroom price, rupees" name="exShowroom" type="number" hint="Leave empty if they did not quote one" />
            <Field label="Keep for, days" name="days" type="number" value={7} min={1} max={30} hint="After this it counts as unknown again" />
            <Field label="Who confirmed it, and how" name="source" className="sm:col-span-2" placeholder="Phone call with the sales manager" hint="Visitors see this. Do not include a private phone number." maxLength={200} />
          </div>
        </AdminForm></section>
      <div className="mt-8"><Notice tone={s.demoMode ? 'demo' : 'plain'} title="Demonstration stock"><p>{demo.toLocaleString('en-IN')} invented rows are kept in a separate table. They are {s.demoMode ? 'showing now, marked “Sample”.' : 'hidden.'} <Link className="link" href="/admin/settings">Change this in settings</Link></p></Notice></div></>
  );
}
