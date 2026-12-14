import { useEffect, useState } from 'react';
import { MOD_NOTE_DB } from '../dsp/constants';
import { useLang } from '../lib/LangContext';
import { useExplanation } from '../lib/useExplanation';
import { speak, speechAvailable, stopSpeaking } from '../lib/speech';
import type { CheckRecord } from '../lib/store';
import { VERDICT_KEY, levelKey } from '../lib/verdict';
import { DiffChart } from './Charts';
import { Gauge } from './Gauge';

interface Props {
  rec: CheckRecord;
  centres: number[];
  machineName: string;
  machineType: string;
  /** false keeps the built-in explanation only (guided demo) */
  useAi?: boolean;
}

/** Verdict gauge, plain-words summary, what changed, the explanation (read aloud on request) and sharing. */
export function ResultCard({ rec, centres, machineName, machineType, useAi = true }: Props) {
  const { t, lang } = useLang();
  const { expl, loading } = useExplanation(rec, machineType, lang, useAi);
  const [speaking, setSpeaking] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'note'; text: string } | null>(null);
  const canSpeak = speechAvailable();

  // stop reading when the language or result changes, or the card goes away
  useEffect(() => { setSpeaking(false); stopSpeaking(); return () => stopSpeaking(); }, [lang, rec.id]);

  function listen() {
    if (speaking) { stopSpeaking(); setSpeaking(false); return; }
    if (!expl) return;
    const text = [t(VERDICT_KEY[rec.verdict]), expl.title, expl.detail, `${t('explain.next')}: ${expl.nextStep}`].join('. ');
    setSpeaking(speak(text, lang, () => setSpeaking(false)));
  }

  function share() {
    const text = [
      t('share.header', { name: machineName, type: machineType }),
      new Date(rec.at).toLocaleString(),
      rec.source === 'demo' ? t('share.synthetic') : '',
      t('share.verdict', { verdict: t(VERDICT_KEY[rec.verdict]), x: rec.ratio.toFixed(1) }),
      rec.modDb >= MOD_NOTE_DB ? t('wobble.note', { hz: rec.modPeakHz.toFixed(0), db: Math.round(rec.modDb) }) : '',
      expl ? `${expl.title}: ${expl.detail}\n${t('explain.next')}: ${expl.nextStep}` : '',
      expl?.disclaimer ?? '',
    ].filter(Boolean).join('\n');
    setMsg(null);
    if (navigator.share) navigator.share({ title: 'Kaan', text }).catch(() => undefined);
    else if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(
        () => setMsg({ kind: 'note', text: t('share.copied') }),
        () => setMsg({ kind: 'error', text: t('share.copyFail') }),
      );
    } else setMsg({ kind: 'error', text: t('share.unavailable') });
  }

  return (
    <article className={`result ${rec.verdict}`} data-testid="screen-result" data-verdict={rec.verdict}>
      {rec.verdict === 'check' && <div className="hazard" aria-hidden="true" />}
      <div className="result-body">
        <Gauge verdict={rec.verdict} ratio={rec.ratio} />
        <p className="level">{t(levelKey(rec.ratio))}</p>
        <p className="score-line"><span className="mono score-num">{rec.ratio.toFixed(1)}x</span><span className="muted small">{t('score.label')}</span></p>
        {rec.source === 'demo' && <p className="note small">{t('sample.fileNote')}</p>}
        {rec.modDb >= MOD_NOTE_DB && <p className="wobble">{t('wobble.note', { hz: rec.modPeakHz.toFixed(0), db: Math.round(rec.modDb) })}</p>}

        {loading && expl?.source !== 'llm' && <p className="muted small">{t('explain.loading')}</p>}
        {expl && (
          <div className="explain" lang={expl.lang} data-testid="explanation">
            <h3>{expl.title}</h3>
            <p>{expl.detail}</p>
            <p><b>{t('explain.next')}:</b> {expl.nextStep}</p>
            <p className="muted small">{expl.disclaimer} {expl.source === 'llm' ? t('explain.ai') : t('explain.builtin')}</p>
          </div>
        )}

        <div className="result-actions">
          {canSpeak && (
            <button className="btn secondary" onClick={listen} data-testid="btn-listen" aria-pressed={speaking}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 9.5v5h4l5 4v-13l-5 4z" /><path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11" />
              </svg>
              {speaking ? t('listen.stop') : t('listen.btn')}
            </button>
          )}
          <button className="btn secondary" onClick={share} data-testid="btn-share">{t('share.btn')}</button>
        </div>
        {msg && (
          <p className={msg.kind === 'error' ? 'alert' : 'note'} role={msg.kind === 'error' ? 'alert' : 'status'}>{msg.text}
            {' '}<button className="link" onClick={() => setMsg(null)}>{t('common.dismiss')}</button></p>
        )}
        <DiffChart delta={rec.bandDelta} centres={centres} />
      </div>
    </article>
  );
}
