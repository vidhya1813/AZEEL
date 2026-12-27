import type { CSSProperties } from 'react';

/**
 * Where each motorcycle's headlamp sits in its side picture, in per cent from the left and top.
 * Worked out from the 3D models with the same camera Blender used, so change these if the side pictures are framed differently.
 */
export const LAMPS: Record<string, [number, number]> = {
  'classic-350': [72.2, 31.5], 'bullet-350': [72.2, 31.5], 'goan-classic-350': [72.6, 32.5], 'classic-650': [72.7, 32.1], 'bullet-650': [72.8, 32.4], 'hunter-350': [74.1, 34.7],
  'meteor-350': [74.2, 35.2], 'super-meteor-650': [74.2, 35.6], 'shotgun-650': [72.5, 32.6], 'interceptor-650': [74.7, 33.5], 'continental-gt-650': [75.1, 35], 'bear-650': [73.4, 30.9],
  'scram-440': [73.4, 30.9], 'himalayan-440': [71, 31.3], 'himalayan-450': [70.9, 30.8], 'guerrilla-450': [75.4, 34], 'himalayan-750': [71.1, 32.2],
};
/** A motorcycle added later has no measured lamp yet, so it simply keeps its lights off. */
export const lampAt = (slug: string) => { const l = LAMPS[slug]; return l ? ({ '--lx': `${l[0]}%`, '--ly': `${l[1]}%` } as CSSProperties) : null; };
