import type { Verdict } from '../dsp/score';
import type { MachineKind } from '../lib/verdict';
import { useLang } from '../lib/LangContext';

const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Verdict glyphs differ in shape as well as colour: circle tick, eye, warning triangle. */
export function VerdictIcon({ verdict, size = 24 }: { verdict: Verdict; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...base}>
      {verdict === 'healthy' && (<><circle cx="12" cy="12" r="9.5" /><path d="M7.5 12.5l3 3 6-6.5" /></>)}
      {verdict === 'watch' && (<><path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>)}
      {verdict === 'check' && (<><path d="M12 3L22 20H2L12 3z" /><path d="M12 10v4.5" /><path d="M12 17.3v.2" /></>)}
    </svg>
  );
}

export function MachineIcon({ kind, size = 32 }: { kind: MachineKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" {...base} strokeWidth={1.8}>
      {kind === 'fan' && (<>
        <circle cx="16" cy="16" r="13" />
        <circle cx="16" cy="16" r="2" />
        <path d="M16 14c-1-5 0-8 3-9 2 3 1 7-3 9z" />
        <path d="M17.7 17c4.4 2.6 4.7 5.7 2.7 8-3.3-.5-5.6-3.4-2.7-8z" />
        <path d="M14.3 17c-4.4 2.6-7.1 1.7-8-1.6 2.4-2.3 6-1.8 8 1.6z" />
      </>)}
      {kind === 'motor' && (<>
        <rect x="6" y="9" width="17" height="14" rx="3" />
        <path d="M23 13h4M23 19h4" />
        <path d="M10 9v14M14 9v14M18 9v14" />
        <path d="M4 26h20" />
      </>)}
      {kind === 'pump' && (<>
        <circle cx="14" cy="17" r="8" />
        <path d="M14 9V5h8" />
        <path d="M22 17h6" />
        <path d="M14 12.5l3 4.5-3 4.5-3-4.5z" />
        <path d="M6 27h16" />
      </>)}
      {kind === 'other' && (<>
        <rect x="5" y="7" width="22" height="18" rx="3" />
        <circle cx="16" cy="16" r="4" />
        <path d="M9 11h2M21 21h2" />
      </>)}
    </svg>
  );
}

/** The Kaan mark: an ear with a sound curl. */
export function EarMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <rect width="512" height="512" rx="96" fill="#1C1F22" />
      <path d="M176 360c-40-24-64-64-64-112 0-80 64-136 144-136s144 56 144 136c0 56-32 80-56 96-20 14-28 30-28 52 0 30-24 52-56 52" fill="none" stroke="#F2B705" strokeWidth="36" strokeLinecap="round" />
      <path d="M200 248c0-32 24-56 56-56s56 24 56 56c0 24-16 36-28 46" fill="none" stroke="#F4F1EA" strokeWidth="32" strokeLinecap="round" />
    </svg>
  );
}

/** Where to put the phone: about 30 cm from the machine, mic towards it. */
export function PlacementDiagram() {
  const { t } = useLang();
  return (
    <figure className="placement">
      <svg viewBox="0 0 320 130" role="img" aria-label={t('place.cap')}>
        <line x1="8" y1="112" x2="312" y2="112" stroke="#D6D0C4" strokeWidth="2" />
        {/* machine: a pedestal fan */}
        <g fill="none" stroke="#1C1F22" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="62" cy="52" r="34" />
          <circle cx="62" cy="52" r="5" fill="#F2B705" />
          <path d="M62 47c-2-12 0-18 7-20 5 6 3 14-7 20z" />
          <path d="M66.5 55c10 6 11 13 6 18-8-1-12-8-6-18z" />
          <path d="M57.5 55c-10 6-16 4-18-4 6-5 14-4 18 4z" />
          <path d="M62 86v26M46 112h32" />
        </g>
        {/* distance arrow */}
        <g stroke="#B5523B" strokeWidth="2" fill="none" strokeLinecap="round">
          <path d="M104 78h128" strokeDasharray="5 5" />
          <path d="M112 72l-8 6 8 6M224 72l8 6-8 6" />
        </g>
        <text x="168" y="68" textAnchor="middle" className="diag-num">30 cm</text>
        {/* phone, mic end facing the machine */}
        <g>
          <rect x="240" y="40" width="34" height="68" rx="6" fill="#FFFFFF" stroke="#1C1F22" strokeWidth="2.5" />
          <rect x="245" y="48" width="24" height="46" rx="2" fill="#F4F1EA" />
          <circle cx="240" cy="74" r="4" fill="#F2B705" stroke="#1C1F22" strokeWidth="2" />
        </g>
        <text x="62" y="126" textAnchor="middle" className="diag-label">{t('place.machine')}</text>
        <text x="257" y="126" textAnchor="middle" className="diag-label">{t('place.phone')}</text>
        <text x="236" y="32" textAnchor="end" className="diag-label">{t('place.mic')}</text>
      </svg>
      <figcaption>{t('place.cap')}</figcaption>
    </figure>
  );
}
