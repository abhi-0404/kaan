import { useEffect, useRef, useState } from 'react';
import type { Recorder } from '../lib/audio';
import type { Fingerprint } from '../dsp/score';
import { bandFrames, bandsFromPower, melFilterbank, minSecondsFor, modSpectrum, normaliseLoudness } from '../dsp/features';
import { fft, hann } from '../dsp/fft';
import { CHECK_X, FRAME, MOD_ALLOW_DB, MOD_NOTE_DB, MOD_WEIGHT, N_BANDS, WATCH_X } from '../dsp/constants';

interface Props {
  rec: Recorder;
  fp?: Fingerprint;
  /** show the rolling score chip (live monitor mode) */
  showScore?: boolean;
}

export interface LiveStats { spectral: number; modDb: number; modHz: number; ratio: number | null }

const W = hann(FRAME);
/** Audio window for the live wobble term. */
const MOD_LIVE_SECONDS = 8;

/** Real-time view: the machine's healthy fingerprint against what the mic hears now. */
export function LiveOverlay({ rec, fp, showScore }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stats, setStats] = useState<LiveStats | null>(null);

  useEffect(() => {
    let raf = 0;
    let alive = true;
    const sr = rec.sampleRate;
    const fb = melFilterbank(sr);
    const re = new Float64Array(FRAME);
    const im = new Float64Array(FRAME);
    const power = new Float64Array(FRAME / 2 + 1);
    const row = new Float64Array(N_BANDS);
    const ema = new Float64Array(N_BANDS);
    let first = true;
    let spectral = 0;
    let modDb = 0;
    let modHz = 0;
    let lastScore = 0;
    let lastMod = 0;
    const canUseFp = !!fp && fp.sr === sr;
    const minModN = Math.ceil(minSecondsFor(sr) * sr * 1.15);

    const draw = (now: number) => {
      if (!alive) return;
      const x = rec.latest(FRAME);
      for (let k = 0; k < FRAME; k++) { re[k] = x[k] * W[k]; im[k] = 0; }
      fft(re, im);
      for (let k = 0; k <= FRAME / 2; k++) power[k] = re[k] * re[k] + im[k] * im[k];
      bandsFromPower(power, fb, row);
      normaliseLoudness(row);
      for (let b = 0; b < N_BANDS; b++) ema[b] = first ? row[b] : 0.75 * ema[b] + 0.25 * row[b];
      first = false;

      // rolling score: per-frame z over the last second, as the real check does
      if (canUseFp && now - lastScore > 250 && rec.ringFilled() >= sr) {
        lastScore = now;
        const rows = bandFrames(rec.latest(sr), sr);
        let s = 0;
        for (const r of rows) for (let b = 0; b < N_BANDS; b++) s += Math.abs(r[b] - fp!.mu[b]) / fp!.sigma[b];
        spectral = s / (rows.length * N_BANDS);
      }
      // rolling modulation over the last ~8 s, every 2 s (no wobble figure until that much is heard).
      // A single 2.9 s Welch segment is noisy; the wider window averages several segments, so a
      // healthy fan does not show spurious wobble. The ring buffer holds about 11 s at 48 kHz.
      const modN = Math.min(Math.ceil(MOD_LIVE_SECONDS * sr), rec.ring.length);
      if (canUseFp && now - lastMod > 2000 && rec.ringFilled() >= Math.max(modN, minModN)) {
        lastMod = now;
        const m = modSpectrum(rec.latest(modN), sr);
        modDb = -Infinity;
        for (let i = 0; i < Math.min(m.db.length, fp!.modDb.length); i++) {
          const d = m.db[i] - fp!.modDb[i];
          if (d > modDb) { modDb = d; modHz = m.freqs[i]; }
        }
      }
      if (canUseFp && lastScore === now) {
        const S = spectral + MOD_WEIGHT * Math.max(0, modDb - MOD_ALLOW_DB);
        setStats({ spectral, modDb, modHz, ratio: S / Math.max(fp!.floor, 1e-6) });
      }
      paint(canvas.current, ema, canUseFp ? fp : undefined);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [rec, fp]);

  const r = stats?.ratio ?? null;
  const tone = r === null ? '' : r >= CHECK_X ? 'check' : r >= WATCH_X ? 'watch' : 'healthy';
  return (
    <div className="live">
      <canvas ref={canvas} className="live-canvas" aria-label="Live sound shape compared with the healthy fingerprint" />
      <div className="live-legend">
        <span><i className="sw sw-base" /> healthy fingerprint</span>
        <span><i className="sw sw-now" /> now</span>
        <span><i className="sw sw-hot" /> changed band</span>
      </div>
      {showScore && stats && (
        <div className={`live-score ${tone}`}>
          <b>{r!.toFixed(1)}x</b> its normal variation
          {stats.modDb >= MOD_NOTE_DB && <span className="mod-note">wobble at {stats.modHz.toFixed(1)} Hz, +{Math.round(stats.modDb)} dB</span>}
        </div>
      )}
    </div>
  );
}

function paint(c: HTMLCanvasElement | null, now: Float64Array, fp?: Fingerprint) {
  if (!c) return;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(c.clientWidth * dpr);
  const h = Math.round(c.clientHeight * dpr);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, w, h);
  const lo = -30;
  const hi = 30;
  const y = (v: number) => h - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * h;
  const bw = w / N_BANDS;
  for (let b = 0; b < N_BANDS; b++) {
    let hot = 0;
    if (fp) hot = Math.min(1, Math.max(0, (Math.abs(now[b] - fp.mu[b]) / fp.sigma[b] - 2) / 3));
    g.fillStyle = hot > 0 ? `rgba(239,68,68,${0.35 + 0.65 * hot})` : 'rgba(56,189,248,0.55)';
    const top = y(now[b]);
    g.fillRect(b * bw + 1, top, bw - 2, h - top);
  }
  if (fp) {
    // healthy band: mean +/- 2 sigma
    g.fillStyle = 'rgba(245,158,11,0.18)';
    g.beginPath();
    for (let b = 0; b < N_BANDS; b++) g.lineTo(b * bw + bw / 2, y(fp.mu[b] + 2 * fp.sigma[b]));
    for (let b = N_BANDS - 1; b >= 0; b--) g.lineTo(b * bw + bw / 2, y(fp.mu[b] - 2 * fp.sigma[b]));
    g.closePath();
    g.fill();
    g.strokeStyle = '#f59e0b';
    g.lineWidth = 2 * dpr;
    g.beginPath();
    for (let b = 0; b < N_BANDS; b++) g.lineTo(b * bw + bw / 2, y(fp.mu[b]));
    g.stroke();
  }
}
