/**
 * A motorcycle engine, worked out sample by sample. Nothing here is a recording.
 *
 * Every time a cylinder fires, a short burst of pressure goes down an exhaust pipe, bounces back and forth in it, passes
 * a silencer and comes out. Cylinder count, firing order, size and pipe length set the beat and the tone.
 * This file runs inside the browser's audio thread, and as a plain module in the tests.
 */
const OFF = 0, CRANK = 1, RUN = 2, DOWN = 3;
const BLOCK = 64;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** A band-pass filter: rings at one pitch. */
class Ring {
  constructor(rate, f, q) { this.rate = rate; this.x1 = this.x2 = this.y1 = this.y2 = 0; this.set(f, q); }
  set(f, q) { const w = (2 * Math.PI * f) / this.rate, a = Math.sin(w) / (2 * q); this.b = a / (1 + a); this.c = (-2 * Math.cos(w)) / (1 + a); this.d = (1 - a) / (1 + a); }
  run(x) { const y = this.b * (x - this.x2) - this.c * this.y1 - this.d * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}

export class Engine {
  constructor(rate, voice, seed = 20260) {
    this.rate = rate; this.seed = seed; this.mode = OFF; this.throttle = 0; this.rpm = 0; this.next = null;
    this.tone(voice);
  }
  random() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** Slowness of a one-pole filter, from its time constant in seconds. */
  ease(seconds) { return 1 - Math.exp(-1 / (seconds * this.rate)); }

  tone(voice) {
    const r = this.rate, v = (this.voice = voice);
    this.fires = v.cylinders === 2 ? [0.04, 0.04 + v.gap] : [0.04];
    this.valves = this.fires.flatMap((p) => [(p + 0.31) % 1, (p + 0.56) % 1]);
    this.pipe = new Float32Array(Math.max(8, Math.round((r * 2 * v.pipe) / 480)));
    this.at = 0; this.back = 0; this.phase = 0; this.t = 0; this.hand = 0; this.load = 0; this.wander = 0; this.drift = 0;
    this.p1 = this.p2 = this.burst = this.hiss = this.dc = this.l1 = this.l2 = this.tick = this.clunk = this.air = this.whine = this.grind = this.clunkPhase = 0;
    this.body = new Ring(r, 150 / Math.sqrt(v.pipe), 1.5); this.chest = new Ring(r, 330 + 170 * v.bright, 1.7); this.bark = new Ring(r, 880 + 420 * v.bright, 1.6);
    this.tappet = new Ring(r, 2500 + 500 * v.bright, 3.2); this.gear = new Ring(r, 1500, 1.4);
    this.dcK = this.ease(1 / (2 * Math.PI * 28)); this.backK = this.ease(1 / (2 * Math.PI * 1500)); this.handK = this.ease(0.05);
    // A bigger single takes longer to spin up. Two cylinders share the work.
    const heft = Math.sqrt(v.cc / v.cylinders / 350);
    this.upK = this.ease(0.24 * heft); this.fallK = this.ease(0.5 * heft); this.dieK = this.ease(0.26 * heft);
  }

  /** If another motorcycle is running, it dies away first and then this one is started. */
  start(voice) { if (this.mode === OFF) this.ignite(voice); else { this.mode = DOWN; this.next = voice; } }
  stop() { this.next = null; if (this.mode !== OFF) this.mode = DOWN; }
  ignite(voice) { this.tone(voice); this.next = null; this.mode = CRANK; this.rpm = 40; this.clunk = 0.5; }
  get running() { return this.mode === CRANK || this.mode === RUN; }

  block() {
    const v = this.voice, r = this.rate, load = this.load;
    this.p1K = Math.exp(-1 / ((0.0012 - 0.0004 * load) * r)); this.p2K = this.ease(0.0007 - 0.0002 * load);
    this.burstK = Math.exp(-1 / ((0.013 - 0.006 * load) * r)); this.hissK = this.ease(1 / (2 * Math.PI * (700 + 1700 * load * (0.6 + v.bright))));
    const cut = this.ease(1 / (2 * Math.PI * (2300 + (2000 + 2200 * v.bright) * load))); this.cutK = cut;
    this.push = 3.4 - 0.4 * load;
    // Slow, random drift, so an idling engine never repeats itself.
    if (this.random() < 0.02) this.drift = (this.random() - 0.5) * 0.05;
    this.wander += (this.drift - this.wander) * 0.01;
  }

  fill(out) {
    if (this.mode === OFF) { out.fill(0); return; }
    const v = this.voice, r = this.rate, tickK = Math.exp(-1 / (0.0016 * r)), clunkK = Math.exp(-1 / (0.022 * r));
    for (let i = 0; i < out.length; i++) {
      if (i % BLOCK === 0) this.block();
      const noise = this.random() * 2 - 1; this.t += 1 / r;
      this.hand += (this.throttle - this.hand) * this.handK;

      let starter = 0;
      if (this.mode === RUN) {
        // The engine catches with a short flare before it settles.
        const flare = this.t < 0.9 ? 0.2 * (1 - this.t / 0.9) : 0, hand = Math.max(this.hand, flare);
        const want = v.idle * (1 + this.wander) + hand * (v.top * 0.86 - v.idle);
        this.rpm += (want - this.rpm) * (want > this.rpm ? this.upK : this.fallK);
        this.load = clamp(0.2 + 0.5 * hand + (want - this.rpm) / 2600, 0.04, 1);
      } else if (this.mode === CRANK) {
        // The starter motor labours each time a piston comes up on compression.
        const squeeze = Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * (this.phase - this.fires[0])), 6);
        this.rpm += (330 * (1 - 0.45 * squeeze) - this.rpm) * this.ease60(); this.load = 0.1;
        this.whine = (this.whine + (this.rpm * 1.55) / r) % 1;
        this.grind += ((this.whine * 2 - 1) * 0.6 + noise * 0.5 - this.grind) * 0.16; starter = this.grind * 0.2 * Math.min(1, this.t / 0.05);
        if (this.t > v.crank) { this.mode = RUN; this.t = 0; this.rpm = 620; }
      } else {
        this.rpm -= this.rpm * this.dieK + 60 / r; this.load = 0.04;
        if (this.rpm < 70) {
          if (this.next) this.ignite(this.next); else { this.mode = OFF; this.rpm = 0; out.fill(0, i); return; }
        }
      }

      const before = this.phase; this.phase += this.rpm / (120 * r);
      let kick = 0;
      for (const p of this.fires) if (before < p && this.phase >= p) {
        const each = 1 + (this.random() - 0.5) * 0.3;
        kick += this.mode === RUN ? (0.62 + 0.5 * this.load) * each : 0.1 * Math.min(1, this.rpm / 500);
        // Shutting the throttle at speed lets a little fuel light in the pipe.
        if (this.mode === RUN && this.load < 0.06 && this.rpm > v.idle * 2 && this.random() < 0.22) kick += 0.35 * this.random();
      }
      for (const p of this.valves) if (before < p && this.phase >= p) this.tick = 0.5 + 0.5 * this.random();
      if (this.phase >= 1) this.phase -= 1;

      // The pressure burst: a rounded push, with rushing gas inside it.
      this.p1 = this.p1 * this.p1K + kick; this.p2 += (this.p1 - this.p2) * this.p2K;
      this.burst = this.burst * this.burstK + kick; this.hiss += (noise * this.burst - this.hiss) * this.hissK;
      const x = this.p2 + this.hiss * (0.35 + 0.75 * this.load);

      // Up and down the pipe. The open end sends each wave back upside down.
      this.back += (this.pipe[this.at] - this.back) * this.backK;
      const y = x - 0.62 * this.back; this.pipe[this.at] = y; this.at = (this.at + 1) % this.pipe.length;
      this.dc += (y - this.dc) * this.dcK;
      const open = y - this.dc, voiced = open * 0.4 + this.body.run(open) * 0.5 + this.chest.run(open) * 2.1 + this.bark.run(open) * (1.5 + 0.6 * this.load);
      const s = Math.tanh(voiced * this.push);
      this.l1 += (s - this.l1) * this.cutK; this.l2 += (this.l1 - this.l2) * this.cutK;

      // What you hear standing beside it: valves tapping, gears turning, air going in.
      this.tick *= tickK; this.clunk *= clunkK; this.clunkPhase += 88 / r;
      const speed = this.rpm / v.top, side = this.tappet.run(noise * this.tick) * v.tappet + this.gear.run(noise) * 0.035 * speed;
      this.air += (noise * Math.max(0, Math.sin(2 * Math.PI * (this.phase * v.cylinders + 0.5))) - this.air) * 0.05;
      out[i] = this.l2 * (0.44 + 0.1 * this.load) + side + this.air * 0.22 * this.load + starter + Math.sin(2 * Math.PI * this.clunkPhase) * this.clunk * 0.4;
    }
  }
  ease60() { return this.crankK ??= this.ease(0.012); }
}

if (typeof registerProcessor === 'function') {
  registerProcessor('azeel-engine', class extends AudioWorkletProcessor {
    constructor(o) {
      super();
      this.engine = new Engine(sampleRate, o.processorOptions.voice); this.count = 0;
      this.port.onmessage = ({ data: [what, value] }) => { if (what === 'throttle') this.engine.throttle = value; else this.engine[what](value); };
    }
    process(_, [[out]]) {
      this.engine.fill(out);
      // About twenty times a second, tell the page how fast it is turning. The picture shakes in time with it.
      if (++this.count % 18 === 0) this.port.postMessage(this.engine.rpm);
      return true;
    }
  });
}
