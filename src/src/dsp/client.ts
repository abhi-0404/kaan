import type { CheckResult, Fingerprint } from './score';

const TIMEOUT_MS = 30000;
let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: number }>();

function failAll(msg: string) {
  for (const [id, p] of pending) { clearTimeout(p.timer); p.reject(new Error(msg)); pending.delete(id); }
  worker?.terminate();
  worker = null; // the next call starts a fresh worker
}

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      clearTimeout(p.timer);
      if (e.data.ok) p.resolve(e.data.result);
      else p.reject(new Error(e.data.error));
    };
    worker.onerror = (e) => { e.preventDefault(); failAll('The analysis engine failed to load or crashed. Reload the page and try again.'); };
    worker.onmessageerror = () => failAll('The analysis engine could not read the data.');
  }
  return worker;
}

function call<T>(msg: Record<string, unknown>): Promise<T> {
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => failAll('The analysis took too long. Try a shorter recording.'), TIMEOUT_MS);
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject, timer });
    getWorker().postMessage({ ...msg, id });
  });
}

/** Loads the worker early so the service worker caches its script for offline use. */
export function warmWorker(): void {
  try { getWorker(); } catch { /* analysis will report it */ }
}

export const enrolAsync = (x: Float32Array, sr: number) => call<Fingerprint>({ op: 'enrol', x, sr });
export const checkAsync = (fp: Fingerprint, x: Float32Array) => call<CheckResult>({ op: 'check', fp, x });
