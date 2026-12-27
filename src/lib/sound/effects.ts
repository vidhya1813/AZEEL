/**
 * The small sounds, drawn as waveforms the first time each is needed. No recordings and no downloads.
 * Each one stands for something you could touch in an old showroom.
 */
type Draw = (t: number, noise: () => number) => number;
const { sin, exp, PI } = Math;
const ring = (t: number, hz: number, life: number) => (t < 0 ? 0 : sin(2 * PI * hz * t) * exp(-t / life));
const snap = (t: number, noise: () => number, life: number) => (t < 0 ? 0 : noise() * exp(-t / life));

const EFFECTS = {
  /** The switch on the handlebar: down, then the little return. */
  lamp: { seconds: 0.12, draw: (t, n) => 0.3 * snap(t, n, 0.0012) + 0.3 * ring(t, 1900, 0.004) + 0.3 * ring(t, 240, 0.009) + 0.16 * snap(t - 0.034, n, 0.001) + 0.17 * ring(t - 0.034, 2500, 0.003) },
  /** A paint sample set down on a wooden counter. */
  tick: { seconds: 0.14, draw: (t, n) => 0.3 * ring(t, 620, 0.014) + 0.15 * ring(t, 1370, 0.007) + 0.08 * snap(t, n, 0.002) },
  /** One step on the tiled floor. */
  step: { seconds: 0.3, draw: (t, n) => 0.42 * ring(t, 92, 0.045) + 0.2 * ring(t, 310, 0.014) + 0.1 * snap(t, n, 0.007) },
  /** The brass bell on the shop counter. */
  bell: { seconds: 2.2, draw: (t, n) => 0.12 * ring(t, 1568, 0.62) + 0.07 * ring(t, 1573, 0.55) + 0.07 * ring(t, 3230, 0.3) + 0.045 * ring(t, 5190, 0.16) + 0.03 * ring(t, 784, 0.4) + 0.05 * snap(t, n, 0.0015) },
} satisfies Record<string, { seconds: number; draw: Draw }>;
export type Effect = keyof typeof EFFECTS;
export const effectNames = Object.keys(EFFECTS) as Effect[];

/** Seeded, so a sound is the same every time it is drawn. */
function dice(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1; }

export function drawEffect(name: Effect, rate: number) {
  const { seconds, draw } = EFFECTS[name], n = Math.round(seconds * rate), noise = dice(name.length * 977), out = new Float32Array(n);
  // A short fade at the very end, so nothing stops with a click of its own.
  for (let i = 0; i < n; i++) out[i] = draw(i / rate, noise) * Math.min(1, (n - 1 - i) / (0.02 * rate));
  return out;
}
/** Dull, uneven noise that loops without a seam. It becomes the wind on the road. */
export function drawAir(rate: number, seconds = 3) {
  const n = Math.round(rate * seconds), lap = Math.round(rate * 0.25), noise = dice(431), raw = new Float32Array(n + lap), out = new Float32Array(n);
  let slow = 0; for (let i = 0; i < raw.length; i++) { slow += (noise() - slow) * 0.09; raw[i] = slow * 1.6; }
  for (let i = 0; i < n; i++) { const k = Math.min(1, i / lap); out[i] = raw[i] * Math.sqrt(k) + (i < lap ? raw[n + i] * Math.sqrt(1 - k) : 0); }
  return out;
}
/** How a brick workshop answers a sound: a quick, soft echo. */
export function drawRoom(rate: number, side: 0 | 1, seconds = 0.8) {
  const n = Math.round(rate * seconds), noise = dice(side ? 6101 : 1777), out = new Float32Array(n);
  let slow = 0; for (let i = 0; i < n; i++) { const t = i / rate; slow += (noise() - slow) * (0.34 - 0.26 * (t / seconds)); out[i] = t < 0.006 ? 0 : slow * exp(-t / 0.16); }
  return out;
}
