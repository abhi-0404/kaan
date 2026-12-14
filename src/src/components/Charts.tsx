import { CHECK_X, WATCH_X } from '../dsp/constants';
import { useLang } from '../lib/LangContext';
import type { CheckRecord } from '../lib/store';
import { biggestChange, fmtHz } from '../lib/verdict';

const W = 300; // viewBox width: with 12 px labels this stays at or above 12 px on any phone 300 px or wider

/** Per-band change vs the healthy fingerprint (dB), low pitch on the left. */
export function DiffChart({ delta, centres }: { delta: number[]; centres: number[] }) {
  const { t } = useLang();
  const padL = 46;
  const h = 150;
  const max = Math.max(6, Math.ceil(Math.max(...delta.map((d) => Math.abs(d)))));
  const bw = (W - padL - 2) / delta.length;
  const y0 = h / 2;
  const ticks = [200, 1000, 4000].map((hz) => ({ hz, i: centres.findIndex((c) => c >= hz) })).filter((tk) => tk.i >= 0);
  const big = biggestChange(delta, centres);
  return (
    <div className="chart-block" data-testid="diff-chart">
      <h3>{t('chart.title')}</h3>
      <p className="muted small">{t('chart.hint')}</p>
      <svg viewBox={`0 0 ${W} ${h + 46}`} className="diff-chart" role="img" aria-label={t('chart.aria')}>
        <rect x={padL} y={0} width={W - padL - 2} height={h} className="plot" />
        <line x1={padL} x2={W} y1={y0} y2={y0} className="axis" />
        <text x={padL - 5} y={12} className="tick" textAnchor="end">+{max} dB</text>
        <text x={padL - 5} y={y0 + 4} className="tick" textAnchor="end">0</text>
        <text x={padL - 5} y={h - 2} className="tick" textAnchor="end">-{max} dB</text>
        {delta.map((d, i) => {
          const bh = (Math.abs(d) / max) * (h / 2 - 3);
          return (
            <rect key={i} x={padL + i * bw + 0.4} width={Math.max(1.5, bw - 0.8)} y={d >= 0 ? y0 - bh : y0} height={bh}
              className={Math.abs(d) >= 3 ? (d > 0 ? 'bar up hot' : 'bar down hot') : 'bar'} />
          );
        })}
        {ticks.map((tk) => (
          <g key={tk.hz}>
            <line x1={padL + tk.i * bw} x2={padL + tk.i * bw} y1={h} y2={h + 5} className="axis" />
            <text x={padL + tk.i * bw} y={h + 19} className="tick" textAnchor="middle">{tk.hz >= 1000 ? `${tk.hz / 1000}k` : tk.hz}</text>
          </g>
        ))}
        <text x={padL} y={h + 40} className="tick" textAnchor="start">{'< '}{t('chart.low')}</text>
        <text x={W - 2} y={h + 40} className="tick" textAnchor="end">{t('chart.high')}{' >'}</text>
      </svg>
      {big && Math.abs(big.db) < 3 && <p className="small">{t('chart.flat')}</p>}
      {big && Math.abs(big.db) >= 3 && (
        <p className="small mono-line">{t('chart.biggest', { db: `${big.db > 0 ? '+' : ''}${big.db.toFixed(0)}`, hz: fmtHz(big.hz) })}</p>
      )}
    </div>
  );
}

/** Score trend over time, with the Watch and Check now lines. */
export function Trend({ checks }: { checks: CheckRecord[] }) {
  const { t } = useLang();
  if (checks.length < 2) return null;
  const pts = [...checks].sort((a, b) => a.at - b.at).slice(-30);
  const h = 130;
  const padL = 6;
  const padR = 78;
  const top = Math.max(CHECK_X * 1.4, ...pts.map((p) => p.ratio));
  const x = (i: number) => padL + (i / (pts.length - 1)) * (W - padL - padR);
  const y = (r: number) => h - 10 - (r / top) * (h - 22);
  const d = (ms: number) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return (
    <div className="chart-block" data-testid="trend">
      <svg viewBox={`0 0 ${W} ${h + 20}`} className="trend" role="img" aria-label={t('history.trend')}>
        <line x1={0} x2={W - padR + 6} y1={y(CHECK_X)} y2={y(CHECK_X)} className="line-check" />
        <line x1={0} x2={W - padR + 6} y1={y(WATCH_X)} y2={y(WATCH_X)} className="line-watch" />
        <text x={W - 2} y={y(CHECK_X) + 4} className="tick" textAnchor="end">{t('history.checkLine')}</text>
        <text x={W - 2} y={y(WATCH_X) + 4} className="tick" textAnchor="end">{t('history.watchLine')}</text>
        <polyline fill="none" className="trend-line" points={pts.map((p, i) => `${x(i)},${y(p.ratio)}`).join(' ')} />
        {pts.map((p, i) => <circle key={p.id} cx={x(i)} cy={y(p.ratio)} r={4.5} className={`dot ${p.verdict}`} />)}
        <text x={padL} y={h + 15} className="tick" textAnchor="start">{d(pts[0].at)}</text>
        <text x={W - padR} y={h + 15} className="tick" textAnchor="end">{d(pts[pts.length - 1].at)}</text>
      </svg>
    </div>
  );
}
