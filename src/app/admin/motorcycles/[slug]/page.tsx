import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminForm } from '@/components/admin/AdminForm';
import { Choose, Field, Tick, Title } from '@/components/admin/bits';
import { TankChip } from '@/components/ui';
import { saveColour, saveMotorcycle, savePrice, saveSpecs } from '@/lib/admin/actions';
import { adminRead } from '@/lib/admin/read';
import { readMotorcycles } from '@/lib/data/catalogue';
import type { Colour, Specs } from '@/lib/types';

export const metadata = { title: 'Motorcycle' };
const SPECS: [keyof Specs, string, boolean?][] = [['engine', 'Engine'], ['cc', 'Displacement, cc', true], ['power', 'Power, as published'], ['powerBhp', 'Power, bhp', true], ['torque', 'Torque, as published'], ['torqueNm', 'Torque, Nm', true], ['gearbox', 'Gearbox'], ['compression', 'Compression'], ['bore', 'Bore and stroke'], ['wheelbase', 'Wheelbase, mm', true], ['clearance', 'Ground clearance, mm', true], ['seat', 'Seat height, mm', true], ['kerb', 'Kerb weight, kg', true], ['fuel', 'Fuel tank, litres', true], ['front', 'Front brake'], ['rear', 'Rear brake'], ['abs', 'ABS'], ['suspF', 'Front suspension'], ['suspR', 'Rear suspension']];
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { bike, colours, sort } = await adminRead(async (t) => ({
    bike: (await readMotorcycles(t)).find((b) => b.slug === slug), sort: (await t.one<{ sort: number }>('select sort from motorcycles where slug = $1', [slug]))?.sort ?? 0,
    colours: await t.q<Colour & { active: boolean }>('select id, name, tank, panel, stripe, matte, engine, active from motorcycle_colours where motorcycle_slug = $1 order by sort', [slug]),
  }));
  if (!bike) notFound();
  const card = 'sheet p-6 sm:p-8', key = <input type="hidden" name="slug" value={slug} />;
  return (
    <><Title aside={<Link href={`/motorcycles/${slug}`} className="link">See the page</Link>}>{bike.name}</Title>
      <div className="grid gap-8">
        <section className={card}><h2 className="t-3 mb-5">Price</h2><AdminForm action={savePrice} button="Save price">{key}<div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Lowest ex-showroom, rupees" name="priceLow" type="number" value={bike.priceLow} /><Field label="Highest ex-showroom, rupees" name="priceHigh" type="number" value={bike.priceHigh} />
          <Field label="Where you read it" name="priceSourceUrl" type="url" value={bike.priceSourceUrl} /><Field label="Date you read it" name="priceCapturedAt" type="date" value={bike.priceCapturedAt} />
          <Field label="Note for visitors" name="priceNote" value={bike.priceNote} className="sm:col-span-2" /></div></AdminForm></section>
        <section className={card}><h2 className="t-3 mb-5">Details</h2><AdminForm action={saveMotorcycle} button="Save details">{key}<div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Name" name="name" value={bike.name} /><Choose label="Family" name="family" value={bike.family} options={['Heritage', 'Roadster', 'Adventure', 'Bobber', 'Cruiser', 'Scrambler', 'Cafe Racer'].map((f) => [f, f] as const)} />
          <Field label="Headline" name="headline" value={bike.headline} /><Field label="Tagline" name="tagline" value={bike.tagline} />
          <div className="field sm:col-span-2"><label htmlFor="story">Story</label><textarea id="story" name="story" rows={3} className="input" defaultValue={bike.story} /></div>
          <Field label="Place in the list" name="sort" type="number" value={sort} /><div className="grid content-end gap-2"><Tick label="Show on the site" name="active" on={bike.active} /><Tick label="Feature it" name="featured" on={bike.featured} /></div></div></AdminForm></section>
        <section className={card}><h2 className="t-3 mb-2">Specification</h2><p className="hint mb-5">Leave a box empty if Royal Enfield does not publish the figure. The page then says “not listed”.</p><AdminForm action={saveSpecs} button="Save specification">{key}<div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">{SPECS.map(([k, l, num]) => <Field key={k} label={l} name={k} value={bike.specs[k]} {...(num && { inputMode: 'decimal' as const })} />)}</div></AdminForm></section>
        <section className={card}><h2 className="t-3 mb-5">Colours</h2><ul className="grid gap-8">{colours.map((c) => <li key={c.id} className="border-t border-ink/25 pt-5"><AdminForm action={saveColour} button="Save colour" small>{key}<input type="hidden" name="colourId" value={c.id} />
          <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[5rem_1fr_repeat(3,5rem)]"><TankChip colour={c} className="w-20" /><div className="field"><label htmlFor={`n-${c.id}`}>Name</label><input id={`n-${c.id}`} name="name" defaultValue={c.name} className="input" /></div>{(['tank', 'panel', 'stripe'] as const).map((p) => <div key={p} className="field"><label htmlFor={`${p}-${c.id}`} className="capitalize">{p}</label><input id={`${p}-${c.id}`} name={p} type="color" defaultValue={c[p]} className="h-12 w-full rounded-[3px] border border-ink/50 bg-transparent p-1" /></div>)}</div>
          <div className="flex flex-wrap gap-6"><Tick label="Matt paint" name="matte" on={c.matte} /><Tick label="Show on the site" name="active" on={c.active} /></div></AdminForm></li>)}</ul></section>
      </div></>
  );
}
