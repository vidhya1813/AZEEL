'use client';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { cx, plural } from '@/lib/format';
import { useSeen } from '../motion/useSeen';

interface Dot { city: string; lat: number | null; lng: number | null }
const W = 460, H = 640;
/** Plain equirectangular projection, squeezed for 11° north. Accurate enough to recognise the state from its showrooms alone. */
const at = (lat: number, lng: number): [number, number] => [20 + ((lng - 76.55) * Math.cos((10.9 * Math.PI) / 180) * 420) / 3.75, 20 + ((13.48 - lat) * 600) / 5.45];
const NAMED: [string, number, number, 'start' | 'end'][] = [['Chennai', 13.05, 80.2, 'end'], ['Coimbatore', 11.0, 76.96, 'start'], ['Madurai', 9.92, 78.12, 'end'], ['Tiruchirappalli', 10.8, 78.69, 'start'], ['Salem', 11.66, 78.15, 'end'], ['Kanyakumari', 8.13, 77.5, 'start']];
const [CX, CY] = at(13.05, 80.2);

/**
 * Every dot is a real showroom from the official directory. There is no drawn border: the dots make the shape.
 * They switch on like headlamps, from Chennai southward, and the nearest town answers the pointer.
 */
export function StateMap({ dots, city, className }: { dots: Dot[]; city?: string; className?: string }) {
  const box = useRef<SVGSVGElement>(null), seen = useSeen(box, 0.25), router = useRouter();
  const pts = useMemo(() => dots.filter((d) => d.lat !== null).map((d) => { const [x, y] = at(d.lat!, d.lng!); return { city: d.city, x: +x.toFixed(1), y: +y.toFixed(1), wait: Math.round(Math.hypot(x - CX, y - CY) * 2.6) }; }), [dots]);
  const [near, setNear] = useState<{ city: string; x: number; y: number } | null>(null);
  const look = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const r = box.current!.getBoundingClientRect(), k = W / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    const best = pts.reduce<{ d: number; p: (typeof pts)[number] | null }>((b, p) => { const d = Math.hypot(p.x - x, p.y - y); return d < b.d ? { d, p } : b; }, { d: 46, p: null }).p;
    if (best?.city !== near?.city) setNear(best && { city: best.city, x: best.x, y: best.y });
  };
  return (
    <svg ref={box} viewBox={`0 0 ${W} ${H}`} className={cx('state-map block h-auto w-full overflow-visible', near && 'cursor-pointer', className)} data-seen={seen || undefined} role="img" aria-label={`Map of ${pts.length} showrooms across Tamil Nadu${city ? `, with ${city} marked` : ''}`}
      onPointerMove={look} onPointerLeave={() => setNear(null)} onClick={() => { if (near) router.push(`/tamil-nadu?city=${encodeURIComponent(near.city)}`); }}>
      {pts.map((d, i) => { const on = d.city === city || d.city === near?.city; return <g key={i} className="state-dot" data-on={on || undefined} style={{ '--wait': `${d.wait}ms` } as CSSProperties}><circle cx={d.x} cy={d.y} r={13} fill="url(#lamp-halo)" /><circle cx={d.x} cy={d.y} r={on ? 6 : 3.7} /></g>; })}
      <defs><radialGradient id="lamp-halo"><stop offset="0" stopColor="#ffdf9e" stopOpacity=".75" /><stop offset=".45" stopColor="#cfa354" stopOpacity=".22" /><stop offset="1" stopColor="#cfa354" stopOpacity="0" /></radialGradient></defs>
      <g className="transition-opacity duration-300" opacity={near ? 0.18 : 1}>{NAMED.filter(([n]) => n !== city).map(([n, lat, lng, anchor]) => { const [x, y] = at(lat, lng); return <text key={n} x={x + (anchor === 'end' ? -14 : 14)} y={y + 6} textAnchor={anchor} className="plate fill-current" fontSize="21" paintOrder="stroke" stroke="var(--map-ground, #14110e)" strokeWidth="6">{n}</text>; })}</g>
      {near && <text x={near.x + (near.x > W * 0.6 ? -16 : 16)} y={near.y + 8} textAnchor={near.x > W * 0.6 ? 'end' : 'start'} className="plate pointer-events-none fill-gold-pale" fontSize="27" paintOrder="stroke" stroke="var(--map-ground, #14110e)" strokeWidth="8">{near.city}<tspan className="fill-paper" fontSize="19" dx="9">{plural(pts.filter((p) => p.city === near.city).length, 'showroom')}</tspan></text>}
    </svg>
  );
}
