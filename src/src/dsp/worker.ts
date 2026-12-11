// Runs enrol/check off the main thread so the UI stays smooth on phones.
import { check, enrol, type Fingerprint } from './score';

type Msg = { id: number; op: 'enrol'; x: Float32Array; sr: number } | { id: number; op: 'check'; x: Float32Array; fp: Fingerprint };

self.onmessage = (e: MessageEvent<Msg>) => {
  const m = e.data;
  try {
    const result = m.op === 'enrol' ? enrol(m.x, m.sr) : check(m.fp, m.x);
    (self as unknown as Worker).postMessage({ id: m.id, ok: true, result });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id: m.id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
