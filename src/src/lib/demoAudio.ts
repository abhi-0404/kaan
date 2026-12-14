// Synthetic fan clips for the "Try with a sample fan" demo (no real fan or mic needed).
// Port of synth/fan() in tests/proxy/make_demo_wavs.py: same physics, but a seeded JS PRNG, so the
// samples differ from the Python WAVs while the spectrum shape, rotation rate and wobble are the same.
// Everything here is synthetic and is labelled that way in the UI.
import { fft } from '../dsp/fft';

export const DEMO_SR = 48000;
/** Rotation rate of the synthetic fan, Hz (1200 rpm). */
export const DEMO_ROT_HZ = 20;
/** Imbalance depth used by the demo: loudness swings 35 % once per turn. */
export const DEMO_WOBBLE = 0.35;

export type DemoClip = 'enrol' | 'healthy' | 'imbalance';

const SEEDS: Record<DemoClip, number> = { enrol: 1, healthy: 2, imbalance: 3 };
const SECONDS: Record<DemoClip, number> = { enrol: 20, healthy: 10, imbalance: 10 };

/** mulberry32: small seeded PRNG in [0, 1). */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/**
 * A synthetic fan: airflow noise shaped to a 1-3 kHz hump, a 100 Hz motor hum, a blade-pass tone
 * (3 blades x rotation rate) and, when wobble > 0, imbalance as loudness modulation at the rotation rate.
 */
export function synthFan(seconds: number, seed: number, sr = DEMO_SR, wobble = 0): Float32Array {
  const n = Math.floor(sr * seconds);
  const m = nextPow2(n);
  const rnd = prng(seed);
  const re = new Float64Array(m);
  const im = new Float64Array(m);
  for (let i = 0; i < m; i += 2) { // Box-Muller: two Gaussians per draw
    const r = Math.sqrt(-2 * Math.log(1 - rnd()));
    const a = 2 * Math.PI * rnd();
    re[i] = r * Math.cos(a);
    re[i + 1] = r * Math.sin(a);
  }
  fft(re, im);
  for (let k = 0; k < m; k++) {
    const f = (Math.min(k, m - k) * sr) / m;
    const shape = 1 / (1 + ((f - 1800) / 1500) ** 2) + 0.15 / (1 + (f / 300) ** 2);
    re[k] *= shape;
    im[k] *= shape;
  }
  fft(re, im, true); // unscaled inverse; the clip is normalised below anyway
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(re[i]));
  const x = new Float64Array(n);
  const w = 2 * Math.PI;
  let top = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const air = re[i] / peak;
    const hum = 0.08 * Math.sin(w * 100 * t) + 0.05 * Math.sin(w * 3 * DEMO_ROT_HZ * t);
    const am = 1 + wobble * Math.sin(w * DEMO_ROT_HZ * t);
    x[i] = air * am * 0.5 + hum;
    top = Math.max(top, Math.abs(x[i]));
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (0.6 * x[i]) / top;
  return out;
}

const cache = new Map<string, Float32Array>();

/** One of the three demo clips (enrolment 20 s, checks 10 s), memoised per sample rate. */
export function demoClip(kind: DemoClip, sr = DEMO_SR): Float32Array {
  const key = `${kind}@${sr}`;
  let x = cache.get(key);
  if (!x) {
    x = synthFan(SECONDS[kind], SEEDS[kind], sr, kind === 'imbalance' ? DEMO_WOBBLE : 0);
    cache.set(key, x);
  }
  return x;
}

/**
 * The sound for the demo's live view: the imbalanced fan plus a bearing whine and a low rumble, so the
 * changed bands are easy to see turning red. Synthetic like every other clip here.
 */
export function liveFaultClip(sr = DEMO_SR): Float32Array {
  const key = `live@${sr}`;
  let x = cache.get(key);
  if (!x) {
    const base = demoClip('imbalance', sr);
    x = new Float32Array(base.length);
    const w = 2 * Math.PI;
    let peak = 0;
    for (let i = 0; i < base.length; i++) {
      const t = i / sr;
      const v = base[i] + 0.1 * Math.sin(w * 3150 * t) + 0.07 * Math.sin(w * 5300 * t) + 0.12 * Math.sin(w * 160 * t);
      x[i] = v;
      peak = Math.max(peak, Math.abs(v));
    }
    for (let i = 0; i < x.length; i++) x[i] = (0.6 * x[i]) / peak;
    cache.set(key, x);
  }
  return x;
}
