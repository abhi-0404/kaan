// On-device storage (IndexedDB via idb-keyval): machines, fingerprints, check history, cached explanations.
import { createStore, del, get, keys, set } from 'idb-keyval';
import type { Fingerprint, Verdict } from '../dsp/score';
import type { Explanation } from './diagnose';

export interface CheckRecord {
  id: string;
  at: number;
  S: number;
  ratio: number;
  verdict: Verdict;
  spectral: number;
  modDb: number;
  modPeakHz: number;
  topBands: { hz: number; z: number; deltaDb: number }[];
  bandDelta: number[];
  source: 'mic' | 'file' | 'demo';
}

export interface Machine {
  id: string;
  name: string;
  type: string;
  createdAt: number;
  fingerprint?: Fingerprint;
  /** true for the built-in synthetic sample fan (no real machine behind it) */
  sample?: boolean;
  checks: CheckRecord[];
}

const machines = createStore('kaan', 'machines');
const explanations = createStore('kaan-explain', 'cache');

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export async function listMachines(): Promise<Machine[]> {
  const ks = await keys(machines);
  const all = await Promise.all(ks.map((k) => get<Machine>(k, machines)));
  return all.filter((m): m is Machine => !!m).sort((a, b) => b.createdAt - a.createdAt);
}

export const getMachine = (id: string) => get<Machine>(id, machines);
export const saveMachine = (m: Machine) => set(m.id, m, machines);
export const deleteMachine = (id: string) => del(id, machines);

export const getCachedExplanation = (key: string) => get<Explanation>(key, explanations);
export const cacheExplanation = (key: string, e: Explanation) => set(key, e, explanations);
