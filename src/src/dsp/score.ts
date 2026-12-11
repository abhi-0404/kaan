import { CHECK_X, FP_VERSION, MOD_ALLOW_DB, MOD_WEIGHT, N_BANDS, SIGMA_FLOOR_DB, WATCH_X } from './constants';
import { bandFrames, melFilterbank, modSpectrum } from './features';

export interface Fingerprint {
  version?: number;
  sr: number;
  mu: number[];        // per-band mean (dB, loudness-normalised)
  sigma: number[];     // per-band std, floored at SIGMA_FLOOR_DB
  modFreqs: number[];  // modulation spectrum bins (Hz)
  modDb: number[];     // modulation spectrum (dB)
  floor: number;       // half-split self score: this machine's noise floor
  seconds: number;
}

export interface CheckResult {
  S: number;
  spectral: number;
  modDb: number;        // largest dB rise in the modulation spectrum
  modPeakHz: number;    // where that rise is
  bandZ: number[];      // mean |z| per band (for the diff chart)
  bandDelta: number[];  // mean (current - baseline) dB per band
  ratio: number;        // S / floor
  verdict: Verdict;
}

export type Verdict = 'healthy' | 'watch' | 'check';

export function buildBaseline(x: Float32Array | Float64Array, sr: number): Omit<Fingerprint, 'floor' | 'seconds'> {
  const rows = bandFrames(x, sr);
  const mu = new Array<number>(N_BANDS).fill(0);
  const sigma = new Array<number>(N_BANDS).fill(0);
  for (const r of rows) for (let b = 0; b < N_BANDS; b++) mu[b] += r[b];
  for (let b = 0; b < N_BANDS; b++) mu[b] /= rows.length;
  for (const r of rows) for (let b = 0; b < N_BANDS; b++) sigma[b] += (r[b] - mu[b]) ** 2;
  for (let b = 0; b < N_BANDS; b++) sigma[b] = Math.max(Math.sqrt(sigma[b] / rows.length), SIGMA_FLOOR_DB);
  const mod = modSpectrum(x, sr);
  return { sr, mu, sigma, modFreqs: Array.from(mod.freqs), modDb: Array.from(mod.db) };
}

export function scoreAgainst(base: Omit<Fingerprint, 'floor' | 'seconds'>, x: Float32Array | Float64Array) {
  const rows = bandFrames(x, base.sr);
  const bandZ = new Array<number>(N_BANDS).fill(0);
  const bandDelta = new Array<number>(N_BANDS).fill(0);
  for (const r of rows) {
    for (let b = 0; b < N_BANDS; b++) {
      bandZ[b] += Math.abs(r[b] - base.mu[b]) / base.sigma[b];
      bandDelta[b] += r[b] - base.mu[b];
    }
  }
  let spectral = 0;
  for (let b = 0; b < N_BANDS; b++) {
    bandZ[b] /= rows.length;
    bandDelta[b] /= rows.length;
    spectral += bandZ[b];
  }
  spectral /= N_BANDS;
  const mod = modSpectrum(x, base.sr);
  const k = Math.min(mod.db.length, base.modDb.length);
  let modDb = -Infinity;
  let modPeakHz = 0;
  for (let i = 0; i < k; i++) {
    const d = mod.db[i] - base.modDb[i];
    if (d > modDb) { modDb = d; modPeakHz = mod.freqs[i]; }
  }
  return { S: spectral + MOD_WEIGHT * Math.max(0, modDb - MOD_ALLOW_DB), spectral, modDb, modPeakHz, bandZ, bandDelta };
}

export function halfSplitFloor(x: Float32Array | Float64Array, sr: number): number {
  const h = Math.floor(x.length / 2);
  return scoreAgainst(buildBaseline(x.subarray(0, h), sr), x.subarray(h)).S;
}

export function enrol(x: Float32Array | Float64Array, sr: number): Fingerprint {
  return { ...buildBaseline(x, sr), floor: halfSplitFloor(x, sr), seconds: x.length / sr, version: FP_VERSION };
}

/** False for fingerprints made by an older scoring version (different modulation bins). */
export function isCurrent(fp: Fingerprint): boolean {
  return fp.version === FP_VERSION;
}

export function verdictFor(ratio: number): Verdict {
  if (ratio >= CHECK_X) return 'check';
  if (ratio >= WATCH_X) return 'watch';
  return 'healthy';
}

export function check(fp: Fingerprint, x: Float32Array | Float64Array): CheckResult {
  if (!isCurrent(fp)) throw new Error('This fingerprint was made by an older version. Re-enrol the machine.');
  const r = scoreAgainst(fp, x);
  const ratio = r.S / Math.max(fp.floor, 1e-6);
  return { ...r, ratio, verdict: verdictFor(ratio) };
}

/** Band centre frequencies (Hz) for labelling charts. */
export function bandCentres(sr: number): number[] {
  return Array.from(melFilterbank(sr).centres);
}

/** The bands that moved most, for the explanation payload and the UI. */
export function topBands(res: Pick<CheckResult, 'bandZ' | 'bandDelta'>, sr: number, n = 5) {
  const c = bandCentres(sr);
  return res.bandZ
    .map((z, b) => ({ band: b, hz: Math.round(c[b]), z: +z.toFixed(2), deltaDb: +res.bandDelta[b].toFixed(1) }))
    .sort((a, b) => b.z - a.z)
    .slice(0, n);
}
