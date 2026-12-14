import { describe, expect, it } from 'vitest';
import { biggestChange, fmtHz, gaugePosition, isCheckDue, levelKey, machineKind, sortWorstFirst, summarise, summaryParts } from './verdict';
import type { CheckRecord, Machine } from './store';
import type { Fingerprint } from '../dsp/score';

const DAY = 24 * 3600 * 1000;
const fp = {} as Fingerprint;
const chk = (verdict: CheckRecord['verdict'], at: number): CheckRecord => ({
  id: String(at), at, S: 1, ratio: 1, verdict, spectral: 1, modDb: 0, modPeakHz: 0, topBands: [], bandDelta: [], source: 'mic',
});
const mach = (id: string, over: Partial<Machine> = {}): Machine => ({ id, name: id, type: 'Fan', createdAt: 1000, checks: [], ...over });

describe('gauge', () => {
  it('maps each zone to its third of the arc and is monotonic', () => {
    expect(gaugePosition(0)).toBe(0);
    expect(gaugePosition(1.49)).toBeLessThan(1 / 3);
    expect(gaugePosition(1.5)).toBeCloseTo(1 / 3);
    expect(gaugePosition(1.99)).toBeLessThan(2 / 3);
    expect(gaugePosition(2)).toBeCloseTo(2 / 3);
    expect(gaugePosition(99)).toBe(1);
    expect(gaugePosition(-3)).toBe(0);
    let prev = -1;
    for (let r = 0; r <= 5; r += 0.1) { const p = gaugePosition(r); expect(p).toBeGreaterThanOrEqual(prev); prev = p; }
  });

  it('describes the distance in plain words', () => {
    expect(levelKey(0.5)).toBe('level.same');
    expect(levelKey(1.2)).toBe('level.same');
    expect(levelKey(1.4)).toBe('level.little');
    expect(levelKey(1.7)).toBe('level.noticeable');
    expect(levelKey(2.4)).toBe('level.clear');
    expect(levelKey(3.5)).toBe('level.strong');
  });
});

describe('dashboard', () => {
  it('picks an icon kind from the machine type', () => {
    expect(machineKind('Fan')).toBe('fan');
    expect(machineKind('Air cooler')).toBe('fan');
    expect(machineKind('Water pump')).toBe('pump');
    expect(machineKind('Flour mill')).toBe('motor');
    expect(machineKind('Compressor')).toBe('motor');
    expect(machineKind('Lathe')).toBe('other');
  });

  it('flags a check as due after 7 days, from the last check or the creation date', () => {
    const now = 100 * DAY;
    expect(isCheckDue(mach('a'), now)).toBe(false); // not enrolled: nothing to check yet
    expect(isCheckDue(mach('b', { fingerprint: fp, createdAt: now - 8 * DAY }), now)).toBe(true);
    expect(isCheckDue(mach('c', { fingerprint: fp, createdAt: now - 6 * DAY }), now)).toBe(false);
    expect(isCheckDue(mach('d', { fingerprint: fp, createdAt: 0, checks: [chk('healthy', now - 2 * DAY)] }), now)).toBe(false);
    expect(isCheckDue(mach('e', { fingerprint: fp, createdAt: 0, checks: [chk('healthy', now - 9 * DAY)] }), now)).toBe(true);
  });

  it('sorts worst first and summarises counts', () => {
    const ms = [
      mach('ok', { fingerprint: fp, checks: [chk('healthy', 5000)] }),
      mach('new'),
      mach('bad', { fingerprint: fp, checks: [chk('check', 4000)] }),
      mach('eyeing', { fingerprint: fp, checks: [chk('watch', 3000)] }),
      mach('fresh', { fingerprint: fp }),
      mach('ok2', { fingerprint: fp, checks: [chk('healthy', 6000)] }),
    ];
    expect(sortWorstFirst(ms).map((m) => m.id)).toEqual(['bad', 'eyeing', 'fresh', 'new', 'ok2', 'ok']);
    const s = summarise(ms);
    expect(s).toEqual({ total: 6, healthy: 2, watch: 1, check: 1, unchecked: 2 });
    expect(summaryParts(s).map((p) => [p.key, p.n])).toEqual([
      ['summary.check', 1], ['summary.watch', 1], ['summary.healthy', 2], ['summary.new', 2],
    ]);
    expect(summaryParts(summarise([])).length).toBe(0);
  });
});

describe('chart helpers', () => {
  it('formats frequencies', () => {
    expect(fmtHz(850)).toBe('850 Hz');
    expect(fmtHz(2140)).toBe('2.1 kHz');
  });
  it('finds the biggest change by size', () => {
    expect(biggestChange([1, -7, 3], [100, 200, 300])).toEqual({ db: -7, hz: 200 });
    expect(biggestChange([], [])).toBeNull();
  });
});
