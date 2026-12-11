import {
  EPS, ENV_HI, ENV_LO, ENV_RATE, F_MAX, F_MIN, FRAME, HOP, MOD_HI, MOD_LO, MOD_SEG, MOD_SMOOTH, N_BANDS,
} from './constants';
import { fft, hann, nextPow2 } from './fft';

const hzToMel = (f: number) => 2595 * Math.log10(1 + f / 700);
const melToHz = (m: number) => 700 * (10 ** (m / 2595) - 1);

/** Python's round(): halves go to the even neighbour. */
export function roundHalfEven(x: number): number {
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}

export interface Filterbank { lo: Int32Array; weights: Float64Array[]; centres: Float64Array }

const fbCache = new Map<number, Filterbank>();

/** Triangular mel filters, stored sparse. Upper edge capped at 0.95 x Nyquist. */
export function melFilterbank(sr: number): Filterbank {
  const hit = fbCache.get(sr);
  if (hit) return hit;
  const nBins = FRAME / 2 + 1;
  const fMax = Math.min(F_MAX, (0.95 * sr) / 2);
  const mLo = hzToMel(F_MIN);
  const mHi = hzToMel(fMax);
  const edges = Array.from({ length: N_BANDS + 2 }, (_, i) => melToHz(mLo + ((mHi - mLo) * i) / (N_BANDS + 1)));
  const lo = new Int32Array(N_BANDS);
  const weights: Float64Array[] = [];
  const centres = new Float64Array(N_BANDS);
  for (let b = 0; b < N_BANDS; b++) {
    const [l, m, h] = [edges[b], edges[b + 1], edges[b + 2]];
    centres[b] = m;
    const row = new Float64Array(nBins);
    let sum = 0;
    for (let k = 0; k < nBins; k++) {
      const f = (k * sr) / FRAME;
      const up = (f - l) / Math.max(m - l, EPS);
      const down = (h - f) / Math.max(h - m, EPS);
      row[k] = Math.max(0, Math.min(up, down));
      sum += row[k];
    }
    if (sum === 0) {
      let best = 0;
      for (let k = 1; k < nBins; k++) if (Math.abs((k * sr) / FRAME - m) < Math.abs((best * sr) / FRAME - m)) best = k;
      row[best] = 1;
    }
    let first = 0;
    while (first < nBins - 1 && row[first] === 0) first++;
    let last = nBins - 1;
    while (last > first && row[last] === 0) last--;
    lo[b] = first;
    weights.push(row.slice(first, last + 1));
  }
  const fb = { lo, weights, centres };
  fbCache.set(sr, fb);
  return fb;
}

/** Log band power (dB) of one power spectrum, before loudness normalisation. */
export function bandsFromPower(power: ArrayLike<number>, fb: Filterbank, out: Float64Array): void {
  for (let b = 0; b < N_BANDS; b++) {
    const w = fb.weights[b];
    const o = fb.lo[b];
    let s = 0;
    for (let k = 0; k < w.length; k++) s += w[k] * power[o + k];
    out[b] = 10 * Math.log10(s + EPS);
  }
}

/** Subtract the mean across bands, so only spectral shape is left (loudness removed). */
export function normaliseLoudness(db: Float64Array): void {
  let m = 0;
  for (let b = 0; b < db.length; b++) m += db[b];
  m /= db.length;
  for (let b = 0; b < db.length; b++) db[b] -= m;
}

const win = hann(FRAME);

/** Loudness-normalised log band power per frame: an array of N_BANDS-long rows. */
export function bandFrames(x: Float32Array | Float64Array, sr: number): Float64Array[] {
  // one monomorphic Float64 copy keeps the hot loop fast
  const sig = new Float64Array(Math.max(FRAME, x.length));
  sig.set(x);
  const n = 1 + Math.floor((sig.length - FRAME) / HOP);
  const fb = melFilterbank(sr);
  const re = new Float64Array(FRAME);
  const im = new Float64Array(FRAME);
  const power = new Float64Array(FRAME / 2 + 1);
  const rows: Float64Array[] = [];
  for (let i = 0; i < n; i++) {
    const s = i * HOP;
    for (let k = 0; k < FRAME; k++) { re[k] = sig[s + k] * win[k]; im[k] = 0; }
    fft(re, im);
    for (let k = 0; k <= FRAME / 2; k++) power[k] = re[k] * re[k] + im[k] * im[k];
    const row = new Float64Array(N_BANDS);
    bandsFromPower(power, fb, row);
    normaliseLoudness(row);
    rows.push(row);
  }
  return rows;
}

export interface ModSpectrum { freqs: Float64Array; db: Float64Array }

/** Seconds of audio the modulation spectrum needs at a given sample rate. */
export function minSecondsFor(sr: number): number {
  const step = roundHalfEven(sr / ENV_RATE);
  return (MOD_SEG * step) / sr;
}

/** Envelope modulation spectrum (dB) of the 1-4 kHz band, MOD_LO..MOD_HI Hz. */
export function modSpectrum(x: Float32Array | Float64Array, sr: number): ModSpectrum {
  // Envelope at ENV_RATE: RMS of the 1-4 kHz band in short Hann frames (one frame per step).
  const step = roundHalfEven(sr / ENV_RATE);
  const m = Math.floor(x.length / step);
  const seg = MOD_SEG;
  if (m < seg) throw new Error(`clip too short for the modulation spectrum: need ${((seg * step) / sr).toFixed(2)} s`);
  const L = 2 * step;
  const nfft = nextPow2(L);
  const wL = hann(L);
  const kLo = Math.ceil((ENV_LO * nfft) / sr);
  const kHi = Math.min(nfft / 2, Math.floor((ENV_HI * nfft) / sr));
  const re = new Float64Array(nfft);
  const im = new Float64Array(nfft);
  const env = new Float64Array(m);
  let mean = 0;
  for (let i = 0; i < m; i++) {
    const s0 = i * step;
    re.fill(0);
    im.fill(0);
    for (let j = 0; j < L; j++) { const k = s0 + j; re[j] = (k < x.length ? x[k] : 0) * wL[j]; }
    fft(re, im);
    let e = 0;
    for (let k = kLo; k <= kHi; k++) e += re[k] * re[k] + im[k] * im[k];
    env[i] = Math.sqrt(e);
    mean += env[i];
  }
  mean /= m;
  for (let i = 0; i < m; i++) env[i] = env[i] / (mean + EPS) - 1;
  const rate = sr / step;
  const w = hann(seg);
  const psd = new Float64Array(seg / 2 + 1);
  const sr2 = new Float64Array(seg);
  const si = new Float64Array(seg);
  let count = 0;
  for (let s = 0; s + seg <= m; s += seg / 2) {
    for (let k = 0; k < seg; k++) { sr2[k] = env[s + k] * w[k]; si[k] = 0; }
    fft(sr2, si);
    for (let k = 0; k <= seg / 2; k++) psd[k] += sr2[k] * sr2[k] + si[k] * si[k];
    count++;
  }
  const freqs: number[] = [];
  const raw: number[] = [];
  for (let k = 0; k <= seg / 2; k++) {
    const f = (k * rate) / seg;
    if (f >= MOD_LO && f <= MOD_HI) { freqs.push(f); raw.push(10 * Math.log10(psd[k] / count + EPS)); }
  }
  // np.convolve(db, ones(K)/K, mode="same") with odd K: zero beyond the edges
  const db = new Float64Array(raw.length);
  const half = (MOD_SMOOTH - 1) / 2;
  for (let i = 0; i < raw.length; i++) {
    let s = 0;
    for (let j = i - half; j <= i + half; j++) if (j >= 0 && j < raw.length) s += raw[j];
    db[i] = s / MOD_SMOOTH;
  }
  return { freqs: Float64Array.from(freqs), db };
}
