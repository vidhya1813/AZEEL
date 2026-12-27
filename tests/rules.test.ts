import { phoneText } from '@/lib/format';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import settings from '@data/settings.json';
import { canMove, nextStatuses } from '@/lib/commerce/status';
import { estimateOnRoad } from '@/lib/onroad';
import type { OnRoadRules } from '@/lib/types';

const rules = settings.on_road as unknown as OnRoadRules;
const line = (r: ReturnType<typeof estimateOnRoad>, id: string) => r.lines.find((l) => l.id === id)!;

describe('on-road estimate', () => {
  it('adds up, and the top is never below the bottom', () => {
    const r = estimateOnRoad(188_934, 226_069, 349, rules);
    expect(r.low).toBe(r.lines.reduce((n, l) => n + l.low, 0));
    expect(r.high).toBe(r.lines.reduce((n, l) => n + l.high, 0));
    for (const l of r.lines) expect(l.high).toBeGreaterThanOrEqual(l.low);
  });
  it('uses 10% life tax up to one lakh and 12% above', () => {
    expect(line(estimateOnRoad(100_000, 100_000, 349, rules), 'tax').low).toBe(10_000);
    expect(line(estimateOnRoad(100_001, 200_000, 349, rules), 'tax')).toMatchObject({ low: 12_000, high: 24_000 });
  });
  it('charges the higher third-party premium above 350 cc', () => {
    const small = line(estimateOnRoad(200_000, 200_000, 350, rules), 'insurance').low, big = line(estimateOnRoad(200_000, 200_000, 351, rules), 'insurance').low;
    expect(big - small).toBeCloseTo((15_117 - 7_365) * 1.18, -1);
  });
});

describe('order steps', () => {
  it('go one at a time, in order', () => {
    expect(nextStatuses('placed')).toEqual(['dealer_contacted', 'cancelled']);
    expect(canMove('placed', 'delivered')).toBe(false);
    expect(canMove('ready', 'delivered')).toBe(true);
    expect(canMove('confirmed', 'placed')).toBe(false);
  });
  it('stop once delivered or cancelled', () => { expect(nextStatuses('delivered')).toEqual([]); expect(nextStatuses('cancelled')).toEqual([]); });
});

describe('showroom phone numbers', () => {
  const { dealers } = JSON.parse(readFileSync('data/dealers.json', 'utf8')) as { dealers: { phone: string | null }[] };
  it('are ten digits, so the call link works with +91 in front', () => {
    expect(dealers.filter((d) => d.phone && !/^[1-9]\d{9}$/.test(d.phone))).toEqual([]);
  });
  it('stay on one line', () => { expect(phoneText('8879596107')).toBe('88795\u00a096107'); });
});
