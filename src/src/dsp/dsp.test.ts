import { describe, expect, it } from 'vitest';
import parity from './parity.json';
import { fft, hann } from './fft';
import { bandFrames, minSecondsFor, modSpectrum, roundHalfEven } from './features';
import { buildBaseline, check, enrol, halfSplitFloor, scoreAgainst, topBands, verdictFor } from './score';
import { N_BANDS } from './constants';

// Same LCG and synthetic machine as tests/proxy/kaan_score.py (lcg_noise, synth)
function lcg(n: number, seed: number): Float64Array {
  const out = new Float64Array(n);
  let s = seed;
  for (let i = 0; i < n; i++) {
    s = (1664525 * s + 1013904223) % 4294967296;
    out[i] = s / 2147483648 - 1;
  }
  return out;
}

function synth(kind: 'healthy' | 'faulty', sr = 16000, seconds = 12): Float64Array {
  const n = Math.floor(sr * seconds);
  const noise = lcg(n, kind === 'healthy' ? 12345 : 999);
  const x = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let v = 0.3 * Math.sin(2 * Math.PI * 220 * t) + 0.05 * noise[i];
    if (kind === 'healthy') v += 0.2 * Math.sin(2 * Math.PI * 1800 * t);
    else v += 0.2 * (1 + 0.6 * Math.sin(2 * Math.PI * 12 * t)) * Math.sin(2 * Math.PI * 1800 * t) + 0.08 * Math.sin(2 * Math.PI * 3100 * t);
    x[i] = Math.fround(v);
  }
  return x;
}

describe('fft', () => {
  it('matches a direct DFT', () => {
    const n = 64;
    const re = new Float64Array(n), im = new Float64Array(n);
    const x = Array.from({ length: n }, (_, i) => Math.sin(i * 0.7) + 0.3 * Math.cos(i * 2.1));
    re.set(x);
    fft(re, im);
    for (let k = 0; k < n; k++) {
      let r = 0, j = 0;
      for (let t = 0; t < n; t++) { r += x[t] * Math.cos((-2 * Math.PI * k * t) / n); j += x[t] * Math.sin((-2 * Math.PI * k * t) / n); }
      expect(re[k]).toBeCloseTo(r, 9);
      expect(im[k]).toBeCloseTo(j, 9);
    }
  });
  it('inverts', () => {
    const re = Float64Array.from({ length: 256 }, (_, i) => Math.sin(i));
    const orig = re.slice();
    const im = new Float64Array(256);
    fft(re, im); fft(re, im, true);
    for (let i = 0; i < 256; i++) expect(re[i]).toBeCloseTo(orig[i], 10);
  });
  it('rejects non power of two', () => {
    expect(() => fft(new Float64Array(100), new Float64Array(100))).toThrow();
  });
  it('hann is periodic', () => {
    const w = hann(8);
    expect(w[0]).toBe(0);
    expect(w[4]).toBeCloseTo(1, 12);
  });
});

describe('helpers', () => {
  it('rounds like Python', () => {
    expect(roundHalfEven(220.5)).toBe(220);
    expect(roundHalfEven(221.5)).toBe(222);
    expect(roundHalfEven(240)).toBe(240);
    expect(roundHalfEven(80.4)).toBe(80);
  });
  it('reports the minimum clip length', () => {
    expect(minSecondsFor(16000)).toBeCloseTo(5.12, 6);
    expect(minSecondsFor(48000)).toBeCloseTo(5.12, 6);
  });
  it('refuses clips too short for the modulation spectrum', () => {
    expect(() => modSpectrum(new Float64Array(16000 * 3), 16000)).toThrow(/too short/);
  });
});

describe('parity with the Python reference (tests/proxy/kaan_score.py)', () => {
  const healthy = synth('healthy');
  const faulty = synth('faulty');
  const base = buildBaseline(healthy, parity.sr);

  it('band means and std match', () => {
    expect(base.mu).toHaveLength(N_BANDS);
    for (let b = 0; b < N_BANDS; b++) {
      expect(base.mu[b]).toBeCloseTo(parity.mu[b], 4);
      expect(base.sigma[b]).toBeCloseTo(parity.sigma[b], 4);
    }
  });
  it('modulation spectrum matches', () => {
    expect(base.modDb).toHaveLength(parity.mod_len);
    parity.mod_db_head.forEach((v, i) => expect(base.modDb[i]).toBeCloseTo(v, 3));
  });
  it('scores match', () => {
    const f = scoreAgainst(base, faulty);
    expect(f.S).toBeCloseTo(parity.fault.S, 3);
    expect(f.spectral).toBeCloseTo(parity.fault.spectral, 4);
    expect(f.modDb).toBeCloseTo(parity.fault.mod_db, 3);
    const s = scoreAgainst(base, healthy);
    expect(s.S).toBeCloseTo(parity.self.S, 4);
    expect(halfSplitFloor(healthy, parity.sr)).toBeCloseTo(parity.floor, 3);
  });
});

describe('behaviour on synthetic machines', () => {
  const sr = 16000;
  const healthy = synth('healthy', sr, 20);
  const fp = enrol(healthy, sr);

  it('a louder room alone does not raise the score (loudness normalised)', () => {
    const louder = Float64Array.from(synth('healthy', sr, 10), (v) => v * 3);
    const quiet = synth('healthy', sr, 10);
    const a = check(fp, quiet);
    const b = check(fp, louder);
    expect(Math.abs(a.spectral - b.spectral)).toBeLessThan(0.02);
    expect(b.verdict).toBe('healthy');
  });
  it('the wobble fault is flagged "check" and the wobble rate is found', () => {
    const r = check(fp, synth('faulty', sr, 10));
    expect(r.verdict).toBe('check');
    expect(r.ratio).toBeGreaterThanOrEqual(2);
    expect(Math.abs(r.modPeakHz - 12)).toBeLessThan(1);
  });
  it('healthy re-check stays healthy and below the fault by 2x', () => {
    const h = check(fp, synth('healthy', sr, 10));
    const f = check(fp, synth('faulty', sr, 10));
    expect(h.verdict).toBe('healthy');
    expect(f.S).toBeGreaterThan(2 * h.S);
  });
  it('top bands point at the new 3.1 kHz tone', () => {
    const r = check(fp, synth('faulty', sr, 10));
    const tb = topBands(r, sr, 5);
    expect(tb[0].deltaDb).toBeGreaterThan(0);
    expect(tb.some((b) => Math.abs(b.hz - 3100) < 400)).toBe(true);
  });
  it('band frames are loudness-free per frame', () => {
    const rows = bandFrames(healthy.subarray(0, sr), sr);
    for (const r of rows) expect(r.reduce((a, b) => a + b, 0) / N_BANDS).toBeCloseTo(0, 9);
  });
  it('verdict thresholds', () => {
    expect(verdictFor(1.0)).toBe('healthy');
    expect(verdictFor(1.6)).toBe('watch');
    expect(verdictFor(2.0)).toBe('check');
  });
  it('works at 48 kHz too', () => {
    const fp48 = enrol(synth('healthy', 48000, 20), 48000);
    expect(check(fp48, synth('healthy', 48000, 10)).verdict).toBe('healthy');
    expect(check(fp48, synth('faulty', 48000, 10)).verdict).toBe('check');
  }, 30000);
});
