import { useLang } from '../lib/LangContext';
import type { StrKey } from '../lib/i18n';

const R = 88;
const C = 2 * Math.PI * R;

/** Big circular listening animation: pulsing rings, a thick progress ring and the seconds left. */
export function ListeningRing({ elapsed, total, label }: { elapsed: number; total: number; label?: string }) {
  const { t } = useLang();
  const frac = Math.max(0, Math.min(1, total > 0 ? elapsed / total : 0));
  const left = Math.max(0, Math.ceil(total - elapsed));
  return (
    <div className="ring-wrap" data-testid="listening-ring">
      <svg viewBox="0 0 220 220" className="ring" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(frac * 100)} aria-label={label ?? t('rec.check')}>
        <circle cx="110" cy="110" r="74" className="pulse p1" />
        <circle cx="110" cy="110" r="74" className="pulse p2" />
        <circle cx="110" cy="110" r="74" className="pulse p3" />
        <circle cx="110" cy="110" r="64" className="core" />
        <circle cx="110" cy="110" r={R} className="track" />
        <circle cx="110" cy="110" r={R} className="progress-arc" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 110 110)" />
      </svg>
      <div className="ring-center">
        <b className="mono">{left}</b>
        <span>{t('unit.sec')}</span>
      </div>
    </div>
  );
}

/** Animated "working" state: an equaliser and three plain steps. */
export function AnalysingPanel() {
  const { t } = useLang();
  const steps: StrKey[] = ['analysing.s1', 'analysing.s2', 'analysing.s3'];
  return (
    <div className="analysing" data-testid="screen-analysing" role="status">
      <div className="eq" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 0.11}s` }} />)}</div>
      <h2>{t('analysing.title')}</h2>
      <ol className="steps">
        {steps.map((k, i) => <li key={k} className={`s${i}`}>{t(k)}</li>)}
      </ol>
    </div>
  );
}
