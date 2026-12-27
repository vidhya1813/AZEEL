import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawAir, drawEffect, drawRoom, effectNames } from '@/lib/sound/effects';
import { voiceFor } from '@/lib/sound/voice';
import type { Motorcycle } from '@/lib/types';
import { Engine } from '../public/audio/engine';

const RATE = 24_000;
const bikes: Motorcycle[] = JSON.parse(readFileSync('data/motorcycles.json', 'utf8')).motorcycles;
const voice = (slug: string) => voiceFor(bikes.find((b) => b.slug === slug)!.specs);
const run = (e: Engine, seconds: number) => { const out = new Float32Array(Math.round(seconds * RATE)); for (let i = 0; i < out.length; i += 128) e.fill(out.subarray(i, i + 128)); return out; };
const loud = (x: Float32Array) => { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / x.length); }, peak = (x: Float32Array) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); return p; };
/** When each cylinder fires, in seconds: the first sharp rise after a quiet spell. */
const beats = (x: Float32Array) => { const at: number[] = []; let last = -1; for (let i = 0; i < x.length; i++) if (x[i] > 0.16 && (last < 0 || (i - last) / RATE > 0.03)) { at.push(i / RATE); last = i; } return at; };
const idling = (slug: string) => { const e = new Engine(RATE, voice(slug)); e.start(voice(slug)); run(e, 3); return e; };

describe('engine sound', () => {
  it('takes its settings from the published specification', () => {
    expect(voice('classic-350')).toMatchObject({ cylinders: 1, cc: 349, top: 6466 });
    expect(voice('interceptor-650')).toMatchObject({ cylinders: 2, cc: 648 });
    expect(voice('himalayan-450').bright).toBeGreaterThan(voice('classic-350').bright);
    for (const b of bikes) { const v = voiceFor(b.specs); expect(Object.values(v).every(Number.isFinite), b.slug).toBe(true); expect(v.top, b.slug).toBeGreaterThan(v.idle * 3); }
  });
  it('fires a single once every two turns', () => {
    const at = beats(run(idling('classic-350'), 3)), gaps = at.slice(1).map((t, i) => t - at[i]);
    expect(at.length / 3).toBeCloseTo(960 / 120, 0);
    expect(Math.max(...gaps) / Math.min(...gaps)).toBeLessThan(1.2);
  });
  it('gives the twins their long and short beat', () => {
    const at = beats(run(idling('interceptor-650'), 3)), gaps = at.slice(1).map((t, i) => t - at[i]).sort((a, b) => a - b);
    const short = gaps[Math.floor(gaps.length * 0.25)], long = gaps[Math.floor(gaps.length * 0.75)];
    expect(long / short).toBeGreaterThan(1.45); expect(long / short).toBeLessThan(1.9);
  });
  it('gets faster and louder with the throttle, and settles again', () => {
    const e = idling('classic-350'), before = loud(run(e, 1)); e.throttle = 0.9;
    run(e, 1); expect(e.rpm).toBeGreaterThan(4000); expect(loud(run(e, 0.5))).toBeGreaterThan(before * 1.6);
    e.throttle = 0; run(e, 5); expect(Math.abs(e.rpm - 960)).toBeLessThan(60);
  });
  it('never clips, on any motorcycle, at any speed', () => {
    // Motorcycles that share an engine share a sound, so each distinct one is run once.
    const distinct = new Map(bikes.map((b) => [JSON.stringify(voiceFor(b.specs)), voiceFor(b.specs)]));
    for (const [id, v] of distinct) { const e = new Engine(RATE, v); e.start(v); run(e, 1); e.throttle = 1; const x = run(e, 1.2); expect(loud(x), id).toBeGreaterThan(0.05); expect(peak(x), id).toBeLessThan(0.95); }
  });
  it('is silent before it starts and after it stops', () => {
    const e = new Engine(RATE, voice('classic-350')); expect(peak(run(e, 0.2))).toBe(0);
    e.start(voice('classic-350')); run(e, 2); expect(e.running).toBe(true); e.stop(); run(e, 2); expect(peak(run(e, 0.2))).toBe(0); expect(e.running).toBe(false);
  });
  it('stops one motorcycle before it starts the next, and a stop always wins', () => {
    const e = idling('classic-350'); e.start(voice('himalayan-450')); expect(e.running).toBe(false); run(e, 4); expect(Math.abs(e.rpm - 1300)).toBeLessThan(80);
    e.start(voice('classic-350')); e.stop(); run(e, 3); expect(peak(run(e, 0.2))).toBe(0);
  });
});

describe('small sounds', () => {
  it('start and end quietly and never clip', () => {
    for (const n of effectNames) { const x = drawEffect(n, RATE); expect(peak(x), n).toBeGreaterThan(0.08); expect(peak(x), n).toBeLessThan(0.9); expect(Math.abs(x[x.length - 1]), n).toBeLessThan(0.001); }
  });
  it('loops the wind without a jump', () => {
    const x = drawAir(RATE); let step = 0; for (let i = 1; i < x.length; i++) step = Math.max(step, Math.abs(x[i] - x[i - 1]));
    expect(Math.abs(x[0] - x[x.length - 1])).toBeLessThanOrEqual(step); expect(peak(drawRoom(RATE, 0))).toBeLessThan(1);
  });
});
