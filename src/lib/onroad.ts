import type { OnRoadRules } from './types';

export interface OnRoadLine { id: 'ex' | 'tax' | 'insurance' | 'fees'; label: string; low: number; high: number; how: string }
export interface OnRoad { low: number; high: number; lines: OnRoadLine[] }

const pick = <T,>(tiers: T[], limit: (t: T) => number | null, value: number) => tiers.find((t) => limit(t) === null || value <= limit(t)!) ?? tiers[tiers.length - 1];

/**
 * Tamil Nadu on-road estimate. Life tax comes from the published state rate; the rest are typical ranges,
 * so the answer is always a range and always shown as an estimate.
 */
export function estimateOnRoad(exLow: number, exHigh: number, cc: number, rules: OnRoadRules): OnRoad {
  const taxRate = (ex: number) => pick(rules.lifeTax, (t) => t.upTo, ex).rate;
  const tax = (ex: number) => Math.round(ex * taxRate(ex));
  const tp = pick(rules.thirdParty5yr, (t) => t.upToCc, cc).premium;
  const insurance = (ex: number, own: number) => Math.round((tp + rules.personalAccident + ex * 0.95 * own) * (1 + rules.gstOnInsurance));
  const lines: OnRoadLine[] = [
    { id: 'ex', label: 'Ex-showroom price', low: exLow, high: exHigh, how: 'Published by Royal Enfield for Chennai' },
    { id: 'tax', label: 'Tamil Nadu life tax', low: tax(exLow), high: tax(exHigh), how: `${Math.round(taxRate(exLow) * 100)}% of the vehicle cost` },
    { id: 'insurance', label: 'Insurance', low: insurance(exLow, rules.ownDamageRate[0]), high: insurance(exHigh, rules.ownDamageRate[1]), how: 'Five years third party, one year own damage. Varies by insurer' },
    { id: 'fees', label: 'Registration and handling', low: rules.registration[0] + rules.handling[0], high: rules.registration[1] + rules.handling[1], how: 'Varies by dealer. Ask for it itemised' },
  ];
  return { lines, low: lines.reduce((n, l) => n + l.low, 0), high: lines.reduce((n, l) => n + l.high, 0) };
}
