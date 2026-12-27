import type { Specs } from '../types';

/** What the engine simulator in public/audio/engine.js needs to know. Pipe length is in metres, times in seconds. */
export interface Voice {
  cylinders: 1 | 2; cc: number; idle: number; top: number; pipe: number; bright: number; tappet: number; crank: number;
  /** How far apart the two cylinders fire, as a share of the four-stroke cycle. */
  gap: number;
}

/**
 * Cylinders, size, cooling and the speed of peak power come from the published specification.
 * Idle speed, pipe length and tone are set by ear and by eye: they are AZEEL's interpretation, like the 3D models.
 */
export function voiceFor(s: Pick<Specs, 'engine' | 'cc' | 'power' | 'cylinders'>): Voice {
  const twin = s.cylinders === 2, liquid = /liquid/i.test(s.engine ?? '');
  const peak = Number(s.power?.match(/@\s*([\d,]+)\s*rpm/i)?.[1].replace(/,/g, '')) || 6500;
  return {
    cylinders: twin ? 2 : 1, cc: s.cc, top: Math.round(peak * 1.06),
    idle: twin ? 1200 : liquid ? 1300 : s.cc < 400 ? 960 : 1080,
    pipe: twin ? 1.0 + (s.cc - 648) / 1000 : liquid ? 0.86 : 1.02 + (s.cc - 349) / 700,
    bright: liquid ? 0.75 : twin ? 0.45 : 0.22, tappet: liquid ? 0.09 : 0.16, crank: 0.62,
    // Both cylinders of these twins fire 270 degrees apart, then 450, which gives the uneven beat of a V-twin.
    gap: 270 / 720,
  };
}
