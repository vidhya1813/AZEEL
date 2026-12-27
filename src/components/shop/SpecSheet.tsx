import type { Motorcycle, Specs } from '@/lib/types';
import { Leader } from '../ui';

const unit = (v: number | null | undefined, u: string) => (v ? `${v.toLocaleString('en-IN')} ${u}` : null);
export const SPEC_GROUPS: [string, [string, (s: Specs, b: Motorcycle) => string | null][]][] = [
  ['Engine', [['Type', (s) => s.engine], ['Displacement', (s) => unit(s.cc, 'cc')], ['Power', (s) => s.power], ['Torque', (s) => s.torque], ['Bore and stroke', (s) => s.bore ?? null], ['Compression', (s) => s.compression], ['Gearbox', (s) => s.gearbox]]],
  ['Size and weight', [['Seat height', (s) => unit(s.seat, 'mm')], ['Kerb weight', (s) => unit(s.kerb, 'kg')], ['Fuel tank', (s) => unit(s.fuel, 'litres')], ['Wheelbase', (s) => unit(s.wheelbase, 'mm')], ['Ground clearance', (s) => unit(s.clearance, 'mm')]]],
  ['Wheels, brakes, springs', [['Front brake', (s) => s.front], ['Rear brake', (s) => s.rear], ['ABS', (s) => s.abs],
    ['Front tyre', (_, b) => (b.tyresListed ? `${b.tyres[0][0]}/${b.tyres[0][1]}-${b.tyres[0][2]}` : null)], ['Rear tyre', (_, b) => (b.tyresListed ? `${b.tyres[1][0]}/${b.tyres[1][1]}-${b.tyres[1][2]}` : null)],
    ['Front suspension', (s) => s.suspF], ['Rear suspension', (s) => s.suspR]]],
];

export function SpecSheet({ bike }: { bike: Motorcycle }) {
  return (
    <div className="grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-3">
      {SPEC_GROUPS.map(([title, rows]) => (
        <div key={title}><h3 className="t-3">{title}</h3><div className="rule mt-3" />
          <dl className="mt-3 grid gap-2.5">{rows.map(([label, get]) => { const v = get(bike.specs, bike); return <Leader key={label} label={label}>{v ?? <span className="font-text text-[1rem] font-normal italic text-ink-soft">not listed</span>}</Leader>; })}</dl>
        </div>
      ))}
    </div>
  );
}
