// A stand-in for the microphone ring buffer that replays a synthetic clip in real time, in a loop.
// It has the same read side as Recorder, so the live view cannot tell the difference.
import type { LiveSource } from '../components/LiveOverlay';

export class SyntheticFeed implements LiveSource {
  readonly ring = new Float32Array(1 << 19);
  private t0: number;

  constructor(private clip: Float32Array, readonly sampleRate: number, private now: () => number = () => performance.now()) {
    this.t0 = now();
  }

  /** The clip is a loop, so its whole history is always "heard": no warm-up wait. */
  ringFilled(): number {
    return this.ring.length;
  }

  /** Copy of the most recent n samples at the current playback position. */
  latest(n: number): Float32Array {
    n = Math.min(n, this.ring.length);
    const len = this.clip.length;
    const end = Math.floor(((this.now() - this.t0) / 1000) * this.sampleRate);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const idx = (((end - n + i) % len) + len) % len;
      out[i] = this.clip[idx];
    }
    return out;
  }
}
