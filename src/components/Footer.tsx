import Link from 'next/link';
import { Roundel } from './Brand';

const COLS: [string, [string, string][]][] = [
  ['Motorcycles', [['/motorcycles', 'The collection'], ['/showroom', 'Virtual showroom'], ['/compare', 'Compare models']]],
  ['Buying', [['/tamil-nadu', 'Tamil Nadu showrooms'], ['/test-ride', 'Request a test ride'], ['/account', 'Bookings and tracking']]],
  ['AZEEL', [['/sources', 'Where our facts come from'], ['/privacy', 'Privacy']]],
];

export function Footer() {
  return (
    <footer className="night grain relative overflow-clip">
      <div className="shell relative grid grid-cols-1 gap-12 py-16 lg:grid-cols-[1.3fr_2fr]">
        <div className="flex items-start gap-5">
          <Roundel className="size-[1em] shrink-0 text-[6.2rem] text-gold" />
          <div><p className="font-display text-[1.9rem] leading-tight">Born original.<br />Built timeless.</p><p className="soft mt-2">The art of pure motorcycling</p></div>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-1 gap-8 xs:grid-cols-2 sm:grid-cols-3">
          {COLS.map(([head, links]) => (
            <div key={head}><h2 className="plate text-[1.2rem] text-gold">{head}</h2>
              <ul className="mt-3 grid gap-1">{links.map(([href, label]) => <li key={href}><Link href={href} className="inline-block py-1 underline-offset-4 hover:underline">{label}</Link></li>)}</ul></div>
          ))}
        </nav>
      </div>
      <div data-glint aria-hidden="true" className="relative"><span data-name="AZEEL" className="lit-name">AZEEL</span></div>
      <div className="shell relative border-t border-night-line py-6">
        <p className="soft max-w-[62rem] text-[0.98rem]">AZEEL is an independent project. It is not owned by, endorsed by or an agent of Royal Enfield. Royal Enfield and its model names are trademarks of their owner and are used here to identify the motorcycles. The motorcycles you see are AZEEL studio models drawn from published dimensions, not manufacturer images.</p>
      </div>
    </footer>
  );
}
