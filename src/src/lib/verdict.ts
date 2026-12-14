// Pure helpers for the verdict screen and the machines dashboard.
import { CHECK_X, WATCH_X } from '../dsp/constants';
import type { Verdict } from '../dsp/score';
import type { StrKey } from './i18n';
import type { CheckRecord, Machine } from './store';

/** Position of the gauge needle, 0 (far left) to 1 (far right). Each zone owns one third of the arc. */
export function gaugePosition(ratio: number): number {
  const r = Math.max(0, ratio);
  if (r < WATCH_X) return (r / WATCH_X) / 3;
  if (r < CHECK_X) return 1 / 3 + ((r - WATCH_X) / (CHECK_X - WATCH_X)) / 3;
  return 2 / 3 + Math.min(1, (r - CHECK_X) / CHECK_X) / 3;
}

/** Below this the sound is described as the same as healthy. */
export const SAME_X = 1.25;

/** Plain-words description of how far the sound is from its healthy self. */
export function levelKey(ratio: number): StrKey {
  if (ratio < SAME_X) return 'level.same';
  if (ratio < WATCH_X) return 'level.little';
  if (ratio < CHECK_X) return 'level.noticeable';
  if (ratio < 3) return 'level.clear';
  return 'level.strong';
}

export const VERDICT_KEY: Record<Verdict, StrKey> = { healthy: 'verdict.healthy', watch: 'verdict.watch', check: 'verdict.check' };

export type MachineKind = 'fan' | 'motor' | 'pump' | 'other';

/** Which icon a machine gets, from its (English) type name. */
export function machineKind(type: string): MachineKind {
  const t = type.toLowerCase();
  if (t.includes('fan') || t.includes('cooler')) return 'fan';
  if (t.includes('pump')) return 'pump';
  if (t.includes('motor') || t.includes('compressor') || t.includes('mill')) return 'motor';
  return 'other';
}

export const DUE_DAYS = 7;
const DAY = 24 * 3600 * 1000;

export type MachineState = Verdict | 'new' | 'unchecked';

export function lastCheck(m: Machine): CheckRecord | undefined {
  return m.checks[m.checks.length - 1];
}

/** healthy / watch / check from the last check; 'unchecked' = enrolled but never checked; 'new' = not enrolled. */
export function machineState(m: Machine): MachineState {
  const last = lastCheck(m);
  if (last) return last.verdict;
  return m.fingerprint ? 'unchecked' : 'new';
}

/** True when an enrolled machine has gone more than 7 days without a check. */
export function isCheckDue(m: Machine, now = Date.now()): boolean {
  if (!m.fingerprint) return false;
  const since = lastCheck(m)?.at ?? m.createdAt;
  return now - since > DUE_DAYS * DAY;
}

const RANK: Record<MachineState, number> = { check: 0, watch: 1, unchecked: 2, new: 3, healthy: 4 };

/** Worst first: check now, watch, not yet checked, not enrolled, healthy. Newest activity first within a group. */
export function sortWorstFirst(machines: Machine[]): Machine[] {
  const when = (m: Machine) => lastCheck(m)?.at ?? m.createdAt;
  return [...machines].sort((a, b) => RANK[machineState(a)] - RANK[machineState(b)] || when(b) - when(a));
}

export interface Summary { total: number; healthy: number; watch: number; check: number; unchecked: number }

export function summarise(machines: Machine[]): Summary {
  const s: Summary = { total: machines.length, healthy: 0, watch: 0, check: 0, unchecked: 0 };
  for (const m of machines) {
    const st = machineState(m);
    if (st === 'healthy') s.healthy++;
    else if (st === 'watch') s.watch++;
    else if (st === 'check') s.check++;
    else s.unchecked++;
  }
  return s;
}

/** The count chips of the summary strip, worst first, zero counts left out. */
export function summaryParts(s: Summary): { key: StrKey; n: number; tone: Verdict | 'new' }[] {
  const parts: { key: StrKey; n: number; tone: Verdict | 'new' }[] = [
    { key: 'summary.check', n: s.check, tone: 'check' },
    { key: 'summary.watch', n: s.watch, tone: 'watch' },
    { key: 'summary.healthy', n: s.healthy, tone: 'healthy' },
    { key: 'summary.new', n: s.unchecked, tone: 'new' },
  ];
  return parts.filter((p) => p.n > 0);
}

/** "850 Hz" or "2.1 kHz". */
export function fmtHz(hz: number): string {
  return hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${Math.round(hz)} Hz`;
}

/** The band that changed most (by size), for the one-line caption under the chart. */
export function biggestChange(delta: number[], centres: number[]): { db: number; hz: number } | null {
  let best = -1;
  for (let i = 0; i < delta.length; i++) if (best < 0 || Math.abs(delta[i]) > Math.abs(delta[best])) best = i;
  if (best < 0 || centres[best] === undefined) return null;
  return { db: delta[best], hz: centres[best] };
}
