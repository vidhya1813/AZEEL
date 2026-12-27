import { Table, Title } from '@/components/admin/bits';
import { adminRead } from '@/lib/admin/read';
import { dayTime } from '@/lib/format';

export const metadata = { title: 'Activity' };
interface Row { id: number; who: string | null; action: string; entity: string; ref: string; detail: Record<string, unknown>; at: string }
const show = (d: Row['detail']) => Object.entries(d).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join('. ');
export default async function Page() {
  const rows = await adminRead((t) => t.q<Row>(`select a.id::int id, p.full_name who, a.action, a.entity, a.entity_id ref, a.detail, a.at::text at from audit_log a left join profiles p on p.id = a.actor order by a.id desc limit 200`));
  return <><Title>Activity</Title><p className="mb-6">Every change made here. Entries cannot be edited or removed.</p><Table head={['When', 'Who', 'What', 'Details']} empty="No changes yet.">{rows.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{dayTime(r.at)}</td><td>{r.who}</td><td>{r.action}<span className="hint block">{r.entity} {r.ref}</span></td><td className="max-w-[28rem] break-words text-[0.98rem]">{show(r.detail)}</td></tr>)}</Table></>;
}
