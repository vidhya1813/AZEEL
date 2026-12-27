import { cx } from '@/lib/format';

interface Dot { city: string; lat: number | null; lng: number | null }
const W = 460, H = 640;
/** Plain equirectangular projection, squeezed for 11° north. Accurate enough to recognise the state from its showrooms alone. */
const at = (lat: number, lng: number): [number, number] => [20 + ((lng - 76.55) * Math.cos((10.9 * Math.PI) / 180) * 420) / 3.75, 20 + ((13.48 - lat) * 600) / 5.45];
const NAMED: [string, number, number, 'start' | 'end'][] = [['Chennai', 13.05, 80.2, 'end'], ['Coimbatore', 11.0, 76.96, 'start'], ['Madurai', 9.92, 78.12, 'end'], ['Tiruchirappalli', 10.8, 78.69, 'start'], ['Salem', 11.66, 78.15, 'end'], ['Kanyakumari', 8.13, 77.5, 'start']];

/** Every dot is a real showroom from the official directory. There is no drawn border: the dots make the shape. */
export function StateMap({ dots, city, className }: { dots: Dot[]; city?: string; className?: string }) {
  const pts = dots.filter((d) => d.lat !== null);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cx('block h-auto w-full', className)} role="img" aria-label={`Map of ${pts.length} showrooms across Tamil Nadu${city ? `, with ${city} marked` : ''}`}>
      {pts.map((d, i) => { const [x, y] = at(d.lat!, d.lng!); const on = d.city === city; return <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={on ? 8 : 4.6} className={on ? 'fill-gold' : 'fill-current'} fillOpacity={on ? 1 : 0.62} stroke={on ? 'var(--color-night)' : 'none'} strokeWidth={1.5} />; })}
      {NAMED.filter(([n]) => n !== city).map(([n, lat, lng, anchor]) => { const [x, y] = at(lat, lng); return <text key={n} x={x + (anchor === 'end' ? -14 : 14)} y={y + 6} textAnchor={anchor} className="plate fill-current" fontSize="21" paintOrder="stroke" stroke="var(--map-ground, #14110e)" strokeWidth="6">{n}</text>; })}
    </svg>
  );
}
