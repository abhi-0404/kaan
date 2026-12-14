import { describe, expect, it } from 'vitest';
import { DEMO_ROT_HZ, DEMO_SR, demoClip, liveFaultClip, synthFan } from './demoAudio';
import { check, enrol } from '../dsp/score';
import { bandFrames } from '../dsp/features';
import { N_BANDS } from '../dsp/constants';

describe('synthetic sample fan', () => {
  it('is deterministic and bounded', () => {
    const a = synthFan(1, 7);
    const b = synthFan(1, 7);
    expect(a.length).toBe(DEMO_SR);
    expect(Array.from(a.subarray(0, 50))).toEqual(Array.from(b.subarray(0, 50)));
    expect(Math.max(...a.map(Math.abs))).toBeCloseTo(0.6, 5);
  });

  it('healthy clip scores Healthy, imbalance clip scores Check now with wobble near the rotation rate', () => {
    const fp = enrol(demoClip('enrol'), DEMO_SR);
    const h = check(fp, demoClip('healthy'));
    const f = check(fp, demoClip('imbalance'));
    expect(h.verdict).toBe('healthy');
    expect(f.verdict).toBe('check');
    expect(Math.abs(f.modPeakHz - DEMO_ROT_HZ)).toBeLessThan(2);
    expect(f.modDb).toBeGreaterThan(10);
  }, 60000);

  it('live fault clip changes many bands by more than 2 sigma (the live view turns them red)', () => {
    const fp = enrol(demoClip('enrol'), DEMO_SR);
    const x = liveFaultClip(DEMO_SR);
    expect(check(fp, x).verdict).toBe('check');
    const rows = bandFrames(x.subarray(0, DEMO_SR), DEMO_SR);
    let hot = 0;
    for (let b = 0; b < N_BANDS; b++) {
      let m = 0;
      for (const r of rows) m += r[b];
      m /= rows.length;
      if (Math.abs(m - fp.mu[b]) / fp.sigma[b] > 2) hot++;
    }
    expect(hot).toBeGreaterThanOrEqual(4);
  }, 60000);
});
