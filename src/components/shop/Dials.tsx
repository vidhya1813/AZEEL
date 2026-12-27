'use client';
import { useRef, type CSSProperties, type ReactNode, type Ref } from 'react';
import { useSeen } from '../motion/useSeen';

const FROM = -130, SPAN = 260;
const turn = (v: number, lo: number, hi: number) => FROM + (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo) * SPAN;
const spot = (deg: number, r: number): [number, number] => { const a = ((deg - 90) * Math.PI) / 180; return [+(100 + r * Math.cos(a)).toFixed(2), +(100 + r * Math.sin(a)).toFixed(2)]; };
const arc = (a: number, b: number, r: number) => { const [x, y] = spot(a, r), [u, v] = spot(b, r); return `M${x} ${y}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${u} ${v}`; };

/** The face of a brass-rimmed instrument. The band shows where the whole range falls. */
export function DialFace({ lo, hi, step, band, needle, to, children }: { lo: number; hi: number; step: number; band?: [number, number]; needle?: Ref<SVGGElement>; to?: number; children?: ReactNode }) {
  const marks = Array.from({ length: Math.round((hi - lo) / step) * 2 + 1 }, (_, i) => lo + (i * step) / 2);
  return (
    <svg viewBox="0 0 200 200" className="block w-full" aria-hidden="true">
      <circle cx="100" cy="100" r="98" fill="#0d0b09" /><circle cx="100" cy="100" r="96" fill="none" stroke="#a57c3b" strokeWidth="4" /><circle cx="100" cy="100" r="96" fill="none" stroke="#f6e2b4" strokeWidth="1" strokeDasharray="120 480" strokeDashoffset="70" />
      <circle cx="100" cy="100" r="91" fill="#1a1511" stroke="#050403" strokeWidth="2" />
      {band && <path d={arc(turn(band[0], lo, hi), turn(band[1], lo, hi), 85)} fill="none" stroke="#cfa354" strokeOpacity=".5" strokeWidth="5" />}
      {marks.map((m, i) => { const d = turn(m, lo, hi), [x, y] = spot(d, 80), [u, v] = spot(d, i % 2 ? 74 : 69), [p, q] = spot(d, 56); return <g key={m}><path d={`M${x} ${y}L${u} ${v}`} stroke="#f3ecdb" strokeOpacity={i % 2 ? 0.45 : 0.95} strokeWidth={i % 2 ? 1.2 : 2.2} />{i % 2 === 0 && <text x={p} y={q + 5} textAnchor="middle" fontSize="14.5" className="plate" fill="#e9dfc9">{m}</text>}</g>; })}
      {children}
      <g ref={needle} className="dial-needle" style={to === undefined ? { rotate: `${FROM}deg` } : ({ '--to': `${turn(to, lo, hi)}deg` } as CSSProperties)}><path d="M98.2 118 99.3 27h1.4l1.1 91Z" fill="#e2574a" /></g>
      <circle cx="100" cy="100" r="8.5" fill="#2a231c" stroke="#cfa354" strokeWidth="1.5" />
    </svg>
  );
}

export interface Reading { label: string; value: number; unit: string; lo: number; hi: number; step: number; band: [number, number]; known: number }
/** Real figures on real scales. Like the clocks on a motorcycle, the needles sweep to the end and back when they wake. */
export function Dials({ readings, count }: { readings: Reading[]; count: number }) {
  // Royal Enfield does not list every figure for every motorcycle, so each dial says how many it is compared with.
  const box = useRef<HTMLUListElement>(null), seen = useSeen(box, 0.35);
  return (
    <ul ref={box} className="dials" data-seen={seen || undefined}>
      {readings.map((r, i) => (
        <li key={r.label} style={{ '--i': i } as CSSProperties}>
          <DialFace lo={r.lo} hi={r.hi} step={r.step} band={r.band} to={r.value} />
          <p className="mt-4 text-center"><span className="plate block text-[1.15rem]">{r.label}</span><span className="figure text-[2.3rem] text-gold-pale">{r.value.toLocaleString('en-IN')}<span className="ml-1.5 text-[1.3rem] text-paper">{r.unit}</span></span></p>
          <p className="hint text-center">{r.known === count ? `All ${count}` : `The ${r.known} with a listed figure`}: {r.band[0].toLocaleString('en-IN')} to {r.band[1].toLocaleString('en-IN')}</p>
        </li>
      ))}
    </ul>
  );
}
