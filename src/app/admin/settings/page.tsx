import { AdminForm } from '@/components/admin/AdminForm';
import { Field, Tick, Title } from '@/components/admin/bits';
import { saveSettings } from '@/lib/admin/actions';
import { adminRead } from '@/lib/admin/read';
import { readSettings } from '@/lib/data/catalogue';

export const metadata = { title: 'Settings' };
export default async function Page() {
  const s = await adminRead(readSettings);
  return (
    <><Title>Settings</Title><section className="sheet p-6 sm:p-8"><AdminForm action={saveSettings} button="Save settings">
      <Tick label="Show demonstration stock" name="demoMode" on={s.demoMode} hint="For presentations. Visitors see invented stock, always marked “Sample”. Leave it off on a public site." />
      <Field label="Booking deposit per motorcycle, rupees" name="deposit" type="number" value={s.bookingDeposit} className="max-w-[20rem]" />
      <div className="field"><label htmlFor="rules">On-road rules for Tamil Nadu</label><textarea id="rules" name="rules" rows={16} spellCheck={false} className="input font-mono text-[0.95rem]" defaultValue={JSON.stringify(s.onRoad, null, 2)} /><p className="hint">Tax and insurance bands used in every on-road estimate. Rates are fractions, so 0.12 is 12%. Update them when the government or the insurance regulator changes the figures.</p></div>
    </AdminForm></section></>
  );
}
