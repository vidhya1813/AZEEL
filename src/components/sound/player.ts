'use client';
import { create } from 'zustand';
import { drawAir, drawEffect, drawRoom, type Effect } from '@/lib/sound/effects';
import type { Voice } from '@/lib/sound/voice';
import { useGarageStore } from '../garage';

/**
 * Everything you hear on AZEEL goes through here. Three rules:
 * nothing plays until the visitor asks for sound, one switch silences all of it, and it stops when the tab is hidden.
 */
interface SoundState { on: boolean; engine: boolean; voice: Voice | null }
export const useSound = create<SoundState>(() => ({ on: false, engine: false, voice: null }));
/** Engine speed right now. The 3D motorcycle reads it every frame and trembles in time. */
export const pulse = { rpm: 0 };

const KEY = 'azeel-sound', LEVEL = 0.8, ENGINE_URL = '/audio/engine.js';
const { getState: now, setState: set } = useSound;

interface Desk { effect: (name: Effect) => void; engine: (what: 'start' | 'stop' | 'throttle', value?: Voice | number) => void; near: GainNode; air: GainNode }
let ctx: AudioContext | null = null, master: GainNode | null = null, desk: Promise<Desk> | null = null, live: Desk | null = null;
let close = true, restart: ReturnType<typeof setTimeout> | undefined, rest: ReturnType<typeof setTimeout> | undefined, lastThrottle = 0;
const glide = (g: GainNode | null | undefined, to: number, seconds: number) => { if (g && ctx) g.gain.setTargetAtTime(to, ctx.currentTime, seconds / 3); };

/** The engine runs in the browser's audio thread. Over plain http that is not offered, so it runs on the page instead. */
async function engineNode(c: AudioContext, voice: Voice): Promise<{ node: AudioNode; tell: Desk['engine'] }> {
  if (c.audioWorklet) {
    await c.audioWorklet.addModule(ENGINE_URL);
    const node = new AudioWorkletNode(c, 'azeel-engine', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { voice } });
    node.port.onmessage = (e: MessageEvent<number>) => { pulse.rpm = e.data; };
    return { node, tell: (what, value) => node.port.postMessage([what, value]) };
  }
  const { Engine } = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ ENGINE_URL)) as typeof import('../../../public/audio/engine');
  const e = new Engine(c.sampleRate, voice), node = c.createScriptProcessor(2048, 0, 1);
  node.onaudioprocess = (x) => { e.fill(x.outputBuffer.getChannelData(0)); pulse.rpm = e.rpm; };
  return { node, tell: (what, value) => { if (what === 'throttle') e.throttle = value as number; else if (what === 'start') e.start(value as Voice); else e.stop(); } };
}

const SILENT: Voice = { cylinders: 1, cc: 349, idle: 960, top: 6466, pipe: 1, bright: 0.2, tappet: 0.1, crank: 0.6, gap: 0.375 };
async function build(c: AudioContext): Promise<Desk> {
  const buffer = (...sides: Float32Array[]) => { const b = c.createBuffer(sides.length, sides[0].length, c.sampleRate); sides.forEach((s, i) => b.getChannelData(i).set(s)); return b; };
  const out = c.createDynamicsCompressor();
  out.threshold.value = -9; out.ratio.value = 10; out.attack.value = 0.003; out.release.value = 0.16;
  master!.connect(out).connect(c.destination);

  const { node, tell } = await engineNode(c, SILENT);
  const near = c.createGain(), room = c.createConvolver(), wet = c.createGain();
  near.gain.value = close ? 1 : 0; wet.gain.value = 0.5; room.buffer = buffer(drawRoom(c.sampleRate, 0), drawRoom(c.sampleRate, 1));
  node.connect(near).connect(master!); near.connect(room).connect(wet).connect(master!);

  const wind = c.createBufferSource(), dull = c.createBiquadFilter(), air = c.createGain();
  wind.buffer = buffer(drawAir(c.sampleRate)); wind.loop = true; dull.type = 'lowpass'; dull.frequency.value = 900; air.gain.value = 0;
  wind.connect(dull).connect(air).connect(near); wind.start();

  const drawn = new Map<Effect, AudioBuffer>();
  return (live = {
    engine: tell, near, air,
    effect: (name) => {
      let b = drawn.get(name); if (!b) { b = buffer(drawEffect(name, c.sampleRate)); drawn.set(name, b); }
      const s = c.createBufferSource(); s.buffer = b; s.connect(master!); s.start();
    },
  });
}

/** Browsers only allow sound to begin during a click, a tap or a key press, so this must be called from one. */
function open(): Promise<Desk> {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    master = ctx.createGain(); master.gain.value = 0;
  }
  clearTimeout(rest);
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  glide(master, LEVEL, 0.15);
  return (desk ??= build(ctx).catch((e: unknown) => { desk = null; throw e; }));
}
const failed = (e: unknown) => {
  console.warn('[sound]', e); set({ on: false, engine: false });
  useGarageStore.getState().say('Sound could not start in this browser. Everything else still works.');
};

function turn(on: boolean) {
  set({ on }); try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private browsing: the choice lasts for this visit */ }
  if (on || !ctx) return;
  glide(master, 0, 0.25); clearTimeout(rest);
  rest = setTimeout(() => { if (!now().on) void ctx?.suspend(); }, 1200);
}

export function startEngine() {
  if (!now().voice) return;
  turn(true); set({ engine: true }); clearTimeout(restart);
  open().then((d) => { const { engine, voice } = now(); if (engine && voice) d.engine('start', voice); }).catch(failed);
}
export function stopEngine() { clearTimeout(restart); set({ engine: false }); throttle(0); breeze(0); live?.engine('stop'); }
/** The switch in the header. Turning sound on always gives something to hear, so nobody wonders whether it worked. */
export function toggleSound() {
  if (now().on) { stopEngine(); turn(false); } else if (now().voice) startEngine(); else { turn(true); open().then((d) => d.effect('bell')).catch(failed); }
}
/** A small sound for something the visitor just did. If audio is still opening, it waits a moment, but is never played late. */
export function play(name: Effect) {
  if (!now().on || !ctx) return;
  const asked = performance.now();
  Promise.all([open(), ctx.resume()]).then(([d]) => { if (now().on && performance.now() - asked < 500) d.effect(name); }).catch(() => {});
}
/** How far the grip is turned, 0 to 1. Cheap enough to call every frame. */
export function throttle(to: number) { if (Math.abs(to - lastThrottle) < 0.01 && to !== 0) return; if (to === lastThrottle) return; lastThrottle = to; live?.engine('throttle', to); }
let lastAir = 0;
export function breeze(to: number) { const v = now().engine ? to : 0; if (Math.abs(v - lastAir) < 0.02 && v !== 0) return; if (v === lastAir) return; lastAir = v; glide(live?.air, v * 0.5, 0.3); }

/** Which motorcycle is in front of the visitor. If an engine is running when it changes, that one stops and the new one starts. */
export function present(voice: Voice | null) {
  clearTimeout(restart); set({ voice });
  if (!voice) { stopEngine(); return; }
  if (!now().engine) return;
  live?.engine('stop'); restart = setTimeout(() => { if (now().engine) live?.engine('start', voice); }, 450);
}
/** Fades the motorcycle when it leaves the screen. */
export function setClose(v: boolean) { close = v; glide(live?.near, v ? 1 : 0, v ? 0.4 : 0.9); }

/** Remembers last visit's choice, and pauses while the tab is hidden. Nothing sounds by itself on a return visit. */
export function watch() {
  try { if (localStorage.getItem(KEY) === '1') set({ on: true }); } catch { /* private browsing */ }
  const wake = () => { if (now().on && ctx?.state !== 'running') open().catch(failed); };
  const hide = () => { if (document.hidden) void ctx?.suspend(); else if (now().on && ctx) void ctx.resume().catch(() => {}); };
  addEventListener('pointerdown', wake); addEventListener('keydown', wake); document.addEventListener('visibilitychange', hide);
  return () => { removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); document.removeEventListener('visibilitychange', hide); };
}
