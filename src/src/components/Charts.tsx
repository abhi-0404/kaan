import { CHECK_X, WATCH_X } from '../dsp/constants';
import type { CheckRecord } from '../lib/store';

/** Per-band change vs the healthy fingerprint (dB), low pitch on the left. */
export function DiffChart({ delta, centres }: { delta: number[]; centres: number[] }) {
  const w = 320;
  const h = 120;
  const max = Math.max(6, ...delta.map((d) => Math.abs(d)));
  const bw = w / delta.length;
  const y0 = h / 2;
  const ticks = [200, 1000, 4000].map((hz) => ({ hz, i: centres.findIndex((c) => c >= hz) })).filter((t) => t.i >= 0);
  return (
    <svg viewBox={`0 0 ${w} ${h + 16}`} className="diff-chart" role="img" aria-label="Change in each pitch band compared with healthy">
      <line x1={0} x2={w} y1={y0} y2={y0} className="axis" />
      {delta.map((d, i) => {
        const bh = (Math.abs(d) / max) * (h / 2 - 4);
        return (
          <rect key={i} x={i * bw + 0.5} width={Math.max(1, bw - 1)} y={d >= 0 ? y0 - bh : y0} height={bh}
            className={Math.abs(d) >= 3 ? (d > 0 ? 'bar up hot' : 'bar down hot') : 'bar'} />
        );
      })}
      {ticks.map((t) => (
        <text key={t.hz} x={t.i * bw} y={h + 12} className="tick">{t.hz >= 1000 ? `${t.hz / 1000}k` : t.hz} Hz</text>
      ))}
      <text x={w - 2} y={10} className="tick" textAnchor="end">+{max.toFixed(0)} dB</text>
    </svg>
  );
}

/** Score trend over time, with the Watch and Check lines. */
export function Trend({ checks }: { checks: CheckRecord[] }) {
  if (checks.length < 2) return null;
  const pts = [...checks].sort((a, b) => a.at - b.at).slice(-30);
  const w = 320;
  const h = 90;
  const top = Math.max(CHECK_X * 1.4, ...pts.map((p) => p.ratio));
  const x = (i: number) => (i / (pts.length - 1)) * (w - 8) + 4;
  const y = (r: number) => h - 4 - (r / top) * (h - 8);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="trend" role="img" aria-label="Score trend">
      <line x1={0} x2={w} y1={y(CHECK_X)} y2={y(CHECK_X)} className="line-check" />
      <line x1={0} x2={w} y1={y(WATCH_X)} y2={y(WATCH_X)} className="line-watch" />
      <polyline fill="none" className="trend-line" points={pts.map((p, i) => `${x(i)},${y(p.ratio)}`).join(' ')} />
      {pts.map((p, i) => <circle key={p.id} cx={x(i)} cy={y(p.ratio)} r={3.5} className={`dot ${p.verdict}`} />)}
    </svg>
  );
}
