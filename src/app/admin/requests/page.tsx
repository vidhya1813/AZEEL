import { AdminForm } from '@/components/admin/AdminForm';
import { Choose, Filters, Title } from '@/components/admin/bits';
import { answerRequest } from '@/lib/admin/actions';
import { adminRead } from '@/lib/admin/read';
import { requestLabel } from '@/lib/commerce/status';
import { day, phoneText } from '@/lib/format';
import type { RequestStatus } from '@/lib/types';

export const metadata = { title: 'Test rides and questions' };
interface Row { id: string; kind: 'ride' | 'stock'; bike: string; colour: string | null; dealer: string; city: string; dphone: string | null; name: string; phone: string; date: string | null; slot: string | null; note: string; status: RequestStatus; reply: string | null; at: string }
export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string; status?: string }> }) {
  const { kind = 'all', status = 'requested' } = await searchParams;
  const rows = await adminRead((t) => t.q<Row>(`select * from (
      select r.id, 'ride' kind, m.name bike, null colour, d.name dealer, d.city, d.phone dphone, r.full_name name, r.phone, r.preferred_date::text date, r.preferred_slot slot, r.note, r.status::text status, r.dealer_reply reply, r.created_at::text at from test_rides r join motorcycles m on m.slug = r.motorcycle_slug join dealers d on d.id = r.dealer_id
      union all select r.id, 'stock', m.name, c.name, d.name, d.city, d.phone, r.full_name, r.phone, null, null, '', r.status::text, r.dealer_reply, r.created_at::text from availability_requests r join motorcycles m on m.slug = r.motorcycle_slug join motorcycle_colours c on c.motorcycle_slug = r.motorcycle_slug and c.id = r.colour_id join dealers d on d.id = r.dealer_id
    ) x where ($1 = 'all' or kind = $1) and ($2 = 'all' or status = $2) order by at desc limit 100`, [kind, status]));
  return (
    <><Title>Test rides and questions</Title>
      <Filters><Choose label="Type" name="kind" value={kind} options={[['all', 'Both'], ['ride', 'Test rides'], ['stock', 'Stock questions']]} /><Choose label="Status" name="status" value={status} options={[['requested', 'Waiting'], ['all', 'All'], ['confirmed', 'Confirmed'], ['completed', 'Completed'], ['declined', 'Declined']]} /></Filters>
      <p className="hint mb-4 max-w-[44rem]">Call the showroom first, then record what they said. The customer sees your reply in their account.</p>
      {rows.length ? <ul className="grid gap-5">{rows.map((r) => (
        <li key={r.id} className="sheet grid grid-cols-1 gap-6 p-6 lg:grid-cols-2">
          <div><h2 className="t-3">{r.bike}{r.colour && `, ${r.colour}`}</h2><p className="plate mt-1">{r.kind === 'ride' ? `Test ride, ${day(r.date!)}, ${r.slot}` : 'Is it in stock?'}</p><p className="mt-3">{r.name}, <a className="link" href={`tel:+91${r.phone}`}>{phoneText(r.phone)}</a></p><p>{r.dealer}, {r.city}{r.dphone && <>, <a className="link" href={`tel:+91${r.dphone}`}>{phoneText(r.dphone)}</a></>}</p>{r.note && <p className="mt-2 italic">“{r.note}”</p>}<p className="hint mt-2">Asked {day(r.at)}. {requestLabel[r.status]}.</p></div>
          <AdminForm action={answerRequest} button="Save answer" small><input type="hidden" name="id" value={r.id} /><input type="hidden" name="kind" value={r.kind} />
            <div className="field"><label htmlFor={`s-${r.id}`}>Answer</label><select id={`s-${r.id}`} name="status" className="input" defaultValue={r.status}>{(['requested', 'confirmed', 'completed', 'declined'] as const).map((s) => <option key={s} value={s}>{requestLabel[s]}</option>)}</select></div>
            <div className="field"><label htmlFor={`r-${r.id}`}>What the showroom said</label><textarea id={`r-${r.id}`} name="reply" rows={2} maxLength={500} className="input" defaultValue={r.reply ?? ''} /></div></AdminForm>
        </li>))}</ul> : <p className="sheet p-6">Nothing here.</p>}</>
  );
}
