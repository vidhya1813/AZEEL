const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const inr = (n: number) => rupees.format(n);
export const inrRange = (low: number | null, high: number | null) =>
  low === null ? 'Price on request' : high === null || high === low ? inr(low) : `${inr(low)} to ${inr(high)}`;
/** For estimates: rounding to the hundred avoids suggesting a precision we do not have. */
export const inrAbout = (low: number, high: number) => { const r = (n: number) => inr(Math.round(n / 100) * 100); return low === high ? r(low) : `${r(low)} to ${r(high)}`; };

const IST = 'Asia/Kolkata';
export const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00+05:30` : iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: IST });
export const dayTime = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: IST });
export const phoneText = (p: string) => (/^\d{10}$/.test(p) ? `${p.slice(0, 5)}\u00a0${p.slice(5)}` : p);
export const clock = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Great-circle distance in kilometres. */
export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** 0 = Monday, matching the directory's hours. Uses India time wherever the server happens to be. */
export function openNow(hours: ([string, string] | null)[] | null, now = new Date()) {
  if (!hours) return null;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: IST }).formatToParts(now).map((x) => [x.type, x.value]));
  const d = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday);
  const h = hours[d];
  if (!h) return { open: false, today: null };
  const mins = (t: string) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
  const n = +p.hour * 60 + +p.minute;
  return { open: n >= mins(h[0]) && n < mins(h[1]), today: h };
}
