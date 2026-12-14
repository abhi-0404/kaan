import { useEffect, useState } from 'react';
import type { Verdict } from '../dsp/score';
import { useLang } from '../lib/LangContext';
import { VERDICT_KEY, gaugePosition } from '../lib/verdict';
import { VerdictIcon } from './Icons';

const CX = 120;
const CY = 116;
const R = 90;
const ZONES: { verdict: Verdict; from: number; to: number }[] = [
  { verdict: 'healthy', from: 0, to: 1 / 3 },
  { verdict: 'watch', from: 1 / 3, to: 2 / 3 },
  { verdict: 'check', from: 2 / 3, to: 1 },
];

/** Point on the arc at position p (0 = left end, 1 = right end). */
function pt(p: number, r = R) {
  const a = Math.PI * (1 - p);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
}

function arc(from: number, to: number) {
  const gap = 0.006;
  const [x1, y1] = pt(from + gap);
  const [x2, y2] = pt(to - gap);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** Semicircle gauge with three zones, a needle, and the verdict as icon plus word. */
export function Gauge({ verdict, ratio }: { verdict: Verdict; ratio: number }) {
  const { t } = useLang();
  const target = gaugePosition(ratio);
  // start at the left stop, then sweep to the reading (a CSS transition, switched off for reduced motion)
  const [p, setP] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setP(target));
    return () => cancelAnimationFrame(id);
  }, [target]);
  const deg = p * 180 - 90;
  return (
    <div className={`gauge ${verdict}`} data-testid="verdict-gauge" data-verdict={verdict}>
      <svg viewBox="0 0 240 134" role="img" aria-label={`${t(VERDICT_KEY[verdict])}`}>
        {ZONES.map((z) => (
          <path key={z.verdict} d={arc(z.from, z.to)} className={`zone ${z.verdict}${z.verdict === verdict ? ' on' : ''}`} />
        ))}
        {[0, 1 / 3, 2 / 3, 1].map((v) => {
          const [a, b] = pt(v, R - 18);
          const [c, d] = pt(v, R - 26);
          return <line key={v} x1={a} y1={b} x2={c} y2={d} className="tickmark" />;
        })}
        <g className="needle" style={{ transform: `rotate(${deg}deg)`, transformOrigin: `${CX}px ${CY}px` }}>
          <path d={`M${CX - 5} ${CY}L${CX} ${CY - R + 8}L${CX + 5} ${CY}z`} />
        </g>
        <circle cx={CX} cy={CY} r="9" className="hub" />
        <circle cx={CX} cy={CY} r="3" className="hub-dot" />
      </svg>
      <div className="gauge-word" data-testid="verdict-word">
        <VerdictIcon verdict={verdict} size={30} />
        <span>{t(VERDICT_KEY[verdict])}</span>
      </div>
      <div className="zone-legend" aria-hidden="true">
        {ZONES.map((z) => (
          <span key={z.verdict} className={`zl ${z.verdict}${z.verdict === verdict ? ' on' : ''}`}>{t(VERDICT_KEY[z.verdict])}</span>
        ))}
      </div>
    </div>
  );
}
