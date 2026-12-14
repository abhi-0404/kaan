import { topBands, type CheckResult, type Fingerprint } from '../dsp/score';
import { uid, type CheckRecord } from './store';

/** Turns a raw check result into the record that is saved in the machine's history. */
export function buildRecord(res: CheckResult, fp: Fingerprint, source: CheckRecord['source']): CheckRecord {
  return {
    id: uid(), at: Date.now(), S: res.S, ratio: res.ratio, verdict: res.verdict, spectral: res.spectral,
    modDb: res.modDb, modPeakHz: res.modPeakHz,
    topBands: topBands(res, fp.sr).map(({ hz, z, deltaDb }) => ({ hz, z, deltaDb })),
    bandDelta: res.bandDelta.map((d) => +d.toFixed(2)), source,
  };
}
