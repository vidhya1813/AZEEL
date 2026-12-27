import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Notice, PageHead } from '@/components/ui';
import { getDealers, getMotorcycles, getSettings } from '@/lib/data/catalogue';
import { day, inr } from '@/lib/format';

export const metadata: Metadata = { title: 'Where our facts come from', description: 'The source and date behind every price, specification, showroom and tax figure on AZEEL.' };
export const dynamic = 'force-dynamic';

const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} className="link" target="_blank" rel="noreferrer">{children}</a>;
const Part = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => <section id={id} className="border-t-[3px] border-ink pt-6"><h2 className="t-2">{title}</h2><div className="mt-4 grid max-w-[44rem] gap-4 text-[1.12rem]">{children}</div></section>;
const span = (dates: string[]) => { const s = [...dates].sort(); return s[0] === s.at(-1) ? `on ${day(s[0])}` : `between ${day(s[0])} and ${day(s.at(-1)!)}`; };

export default async function Page() {
  const [bikes, dealers, s] = await Promise.all([getMotorcycles(), getDealers(), getSettings()]);
  const r = s.onRoad, sales = dealers.filter((d) => d.type === 'sales'), pct = (n: number) => `${+(n * 100).toFixed(1)}%`;
  const noted = bikes.filter((b) => b.priceNote);
  return (
    <>
      <PageHead title="Where our facts come from"><p>Every price, figure and address here has a source and a date. Where we do not know something, the page says so.</p></PageHead>
      <div className="shell grid gap-14 pb-28">
        <Part id="prices" title="Prices and specifications">
          <p>Prices are ex-showroom Chennai, as published on Royal Enfield’s own model pages. We read them {span(bikes.map((b) => b.priceCapturedAt))}. Each motorcycle page links to the page we read.</p>
          <p>Royal Enfield’s pages do not always agree with each other. When two pages gave different figures, we show the lowest and highest. Figures it does not publish are marked “not listed”.</p>
          {noted.length > 0 && <ul className="grid gap-2">{noted.map((b) => <li key={b.slug}><strong>{b.name}.</strong> {b.priceNote}</li>)}</ul>}
        </Part>
        <Part id="showrooms" title="Showrooms">
          <p>All {dealers.length} addresses, phone numbers and opening hours come from <Out href="https://www.royalenfield.com/in/en/locate-us/">Royal Enfield’s dealer directory</Out>, read {span(dealers.map((d) => d.capturedAt))}. That covers {sales.length} showrooms in {new Set(sales.map((d) => d.city)).size} towns, with the rest being service and spares.</p>
        </Part>
        <Part id="stock" title="Stock, delivery and test rides">
          <p>Royal Enfield does not publish what each showroom has in stock, so nor do we. A motorcycle is only shown as in stock after a showroom has confirmed it to us. You will see who confirmed it and on what date, and it disappears by itself when it gets old.</p>
          <p>Everywhere else you will read “Stock not confirmed”. Use “Ask if it is in stock” and the answer will come to your account.</p>
          {s.demoMode && <Notice tone="demo" title="This site is showing sample stock"><p>It is running in demonstration mode. Anything marked “Sample, not real stock” is invented to show how the page works.</p></Notice>}
        </Part>
        <Part id="on-road" title="On-road estimates">
          <p>An estimate adds four things together. It is a range because insurers and showrooms charge different amounts. Only a showroom can give you a quotation.</p>
          <dl className="grid gap-4">
            <div><dt className="plate text-[1.25rem]">Ex-showroom price</dt><dd>From the model page, as above.</dd></div>
            <div><dt className="plate text-[1.25rem]">Tamil Nadu life tax</dt><dd>{r.lifeTax.map((t, i) => (t.upTo ? `${pct(t.rate)} up to ${inr(t.upTo)}` : `${pct(t.rate)} above ${inr(r.lifeTax[i - 1]?.upTo ?? 0)}`)).join(', ')}. In force since {day(r.effective)}, as reported by <Out href="https://www.taxscan.in/tamil-nadu-implements-fresh-life-tax-rates-for-vehicles-from-november-9-2023/341232">Taxscan</Out>.</dd></div>
            <div><dt className="plate text-[1.25rem]">Insurance</dt><dd>Five years of third-party cover at {r.thirdParty5yr.map((t, i) => (t.upToCc ? `${inr(t.premium)} up to ${t.upToCc} cc` : `${inr(t.premium)} above ${r.thirdParty5yr[i - 1]?.upToCc ?? 0} cc`)).join(', ')}, a year of own-damage cover at {pct(r.ownDamageRate[0])} to {pct(r.ownDamageRate[1])} of the insured value, {inr(r.personalAccident)} personal accident cover, and {pct(r.gstOnInsurance)} GST. We took the third-party figures from <Out href="https://www.zurichkotak.com/knowledge-center/two-wheeler-insurance/irdai-increases-third-party-two-wheeler-insurance-rates">an insurer’s published table</Out>, not from the regulator itself. The own-damage range is our assumption.</dd></div>
            <div><dt className="plate text-[1.25rem]">Registration and handling</dt><dd>{inr(r.registration[0] + r.handling[0])} to {inr(r.registration[1] + r.handling[1])}. This is our assumption. Ask the showroom to itemise it.</dd></div>
          </dl>
        </Part>
        <Part id="pictures" title="The 3D motorcycles">
          <p>AZEEL built these models in Blender from published dimensions, with details drawn by eye. They are our interpretation. They are not Royal Enfield’s files or photographs, and small parts will differ from the real motorcycle. Paint colours are matched by eye too, so see the colour in person before you choose.</p>
        </Part>
        <Part id="sounds" title="The sounds">
          <p>The engines are worked out in your browser from each motorcycle’s published number of cylinders, displacement and peak-power speed. They are not recordings, and Royal Enfield did not supply or approve them. The rhythm follows the real engine, but the tone is our interpretation. To know how one really sounds, start it at a showroom.</p>
        </Part>
        <Part id="booking" title="Booking">
          <p>Bookings here are demonstrations unless the page says “Real booking”. That only appears for a showroom that has given written permission to take deposits through AZEEL. To buy today, use <Out href="https://www.royalenfield.com/in/en/motorcycles/motorcycle-booking/">Royal Enfield’s booking page</Out> or <Link href="/tamil-nadu" className="link">call a showroom</Link>.</p>
        </Part>
      </div>
    </>
  );
}
