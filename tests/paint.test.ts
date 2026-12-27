import { describe, expect, it } from 'vitest';
import data from '@data/motorcycles.json';
import { lampAt } from '@/lib/lamps';
import { boldest, paintOrder } from '@/lib/paint';

const bikes = data.motorcycles as { slug: string; colours: { id: string; tank: string }[] }[];
const coats = bikes.flatMap((b) => b.colours.map((c) => c.tank));

describe('paint', () => {
  it('puts the same colours in the same order however they arrive', () => {
    const one = [...coats].sort(paintOrder), two = [...coats].reverse().sort(paintOrder);
    expect(two).toEqual(one);
    expect(one).toHaveLength(coats.length);
  });
  it('never contradicts itself about which colour comes first', () => {
    for (const a of coats) for (const b of coats) expect(Math.sign(paintOrder(a, b)) + Math.sign(paintOrder(b, a))).toBe(0);
  });
  it('keeps greys after colours', () => {
    expect(['#808080', '#b01020', '#f0f0f0', '#1050b0'].sort(paintOrder).slice(0, 2)).toEqual(['#b01020', '#1050b0']);
  });
  it('picks a colour the motorcycle really comes in', () => { for (const b of bikes) expect(b.colours).toContain(boldest(b.colours)); });
});

describe('headlamps', () => {
  it('knows where the lamp sits on every motorcycle', () => {
    for (const b of bikes) {
      const at = lampAt(b.slug) as Record<string, string> | null;
      expect(at, b.slug).not.toBeNull();
      for (const v of Object.values(at!)) { expect(parseFloat(v)).toBeGreaterThan(0); expect(parseFloat(v)).toBeLessThan(100); }
    }
  });
  it('has nothing to say about a motorcycle it does not know', () => expect(lampAt('nope')).toBeNull());
});
