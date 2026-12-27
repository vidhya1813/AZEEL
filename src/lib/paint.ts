import type { Colour } from './types';

/** Hue 0 to 360, saturation and lightness 0 to 1. */
export function hsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
  if (!d) return [0, 0, l];
  const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
/** How strongly a colour reads as a colour. Black, white and grey score near zero. */
export const punch = (hex: string) => { const [, s, l] = hsl(hex); return s * (1 - Math.abs(2 * l - 1)); };
export const boldest = <T extends Pick<Colour, 'tank'>>(list: T[]): T => list.reduce((a, b) => (punch(b.tank) > punch(a.tank) ? b : a));

/** Two shades can be equally light. The code itself then decides, so the wall never reshuffles between visits. */
const tie = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** Around the colour wheel from red, then the greys from white to black: the order of a paint maker's card. */
export function paintOrder(a: string, b: string) {
  const [ha, , la] = hsl(a), [hb, , lb] = hsl(b), ga = punch(a) < 0.12, gb = punch(b) < 0.12;
  if (ga !== gb) return ga ? 1 : -1;
  if (ga) return lb - la || tie(a, b);
  // Deep reds sit on both sides of zero, so the wheel is cut at pink instead.
  const wa = Math.floor(((ha + 20) % 360) / 14), wb = Math.floor(((hb + 20) % 360) / 14);
  return wa - wb || lb - la || tie(a, b);
}
