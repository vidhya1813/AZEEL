import type { Voice } from '../../src/lib/sound/voice';

export class Engine {
  constructor(rate: number, voice: Voice, seed?: number);
  throttle: number;
  readonly rpm: number;
  readonly running: boolean;
  start(voice: Voice): void;
  stop(): void;
  fill(out: Float32Array): void;
}
