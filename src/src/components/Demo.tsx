import { useEffect, useMemo, useRef, useState } from 'react';
import { checkAsync, enrolAsync } from '../dsp/client';
import { bandCentres } from '../dsp/score';
import { DEMO_SR, demoClip, liveFaultClip } from '../lib/demoAudio';
import { buildRecord } from '../lib/records';
import { SyntheticFeed } from '../lib/syntheticFeed';
import { deleteMachine, listMachines, saveMachine, uid, type CheckRecord, type Machine } from '../lib/store';
import { useLang } from '../lib/LangContext';
import type { StrKey } from '../lib/i18n';
import { LiveOverlay } from './LiveOverlay';
import { AnalysingPanel, ListeningRing } from './Listening';
import { MachineIcon } from './Icons';
import { ResultCard } from './ResultCard';

/** How long each part of the guided demo is on screen, in milliseconds. Total is about 32 s. */
export const DEMO_TIMING = {
  create: 2000,
  listenEnrol: 3000,
  listenCheck: 2500,
  minAnalyse: 1100,
  showHealthy: 4500,
  showCheck: 7000,
  scrollToText: 2600,
  liveBeforeButtons: 7000,
} as const;

type Stage = 'create' | 'listen' | 'analyse' | 'result' | 'live' | 'done';

const CAPTION: StrKey[] = ['demo.c1', 'demo.c2', 'demo.c3', 'demo.c4', 'demo.c5'];

interface Props {
  onSave: (m: Machine) => void;
  onRemove: (id: string) => void;
  onOpen: (id: string) => void;
  onExit: () => void;
}

/** The guided judge demo: creates a synthetic fan, enrols it, runs a healthy and an imbalance check, then the live view. */
export function Demo({ onSave, onRemove, onOpen, onExit }: Props) {
  const { t } = useLang();
  const [run, setRun] = useState(0);
  const [step, setStep] = useState(1);
  const [stage, setStage] = useState<Stage>('create');
  const [elapsed, setElapsed] = useState(0);
  const [total, setTotal] = useState(1);
  const [rec, setRec] = useState<CheckRecord | null>(null);
  const [machine, setMachine] = useState<Machine | null>(null);
  const [feed, setFeed] = useState<SyntheticFeed | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const centres = useMemo(() => (machine?.fingerprint ? bandCentres(machine.fingerprint.sr) : []), [machine?.fingerprint]);

  useEffect(() => {
    let dead = false;
    const wait = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));
    const alive = () => { if (dead) throw new Error('stopped'); };
    const ramp = async (ms: number) => {
      setTotal(ms / 1000);
      const t0 = performance.now();
      for (;;) {
        const e = performance.now() - t0;
        setElapsed(Math.min(ms, e) / 1000);
        if (e >= ms) break;
        await wait(80);
        alive();
      }
    };
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    (async () => {
      setStep(1); setStage('create'); setRec(null); setFeed(null); setMachine(null);
      const t0 = performance.now();
      // forget any earlier sample fan, make a fresh one
      for (const old of (await listMachines()).filter((m) => m.sample)) { await deleteMachine(old.id); onRemove(old.id); }
      alive();
      let m: Machine = { id: uid(), name: 'Sample (synthetic) fan', type: 'Fan', createdAt: Date.now(), checks: [], sample: true };
      await saveMachine(m); onSave(m); setMachine(m);
      // build the synthetic clips now, in small slices, so the animations below stay smooth
      for (const k of ['enrol', 'healthy', 'imbalance'] as const) { await wait(20); alive(); demoClip(k, DEMO_SR); }
      await wait(20); alive(); liveFaultClip(DEMO_SR);
      await wait(Math.max(0, DEMO_TIMING.create - (performance.now() - t0)));
      alive();

      // step 2: learn the healthy sound
      setStep(2); setStage('listen');
      const fpP = enrolAsync(demoClip('enrol', DEMO_SR), DEMO_SR);
      await ramp(DEMO_TIMING.listenEnrol);
      setStage('analyse');
      const a0 = performance.now();
      const fp = await fpP;
      alive();
      m = { ...m, fingerprint: fp };
      await saveMachine(m); onSave(m); setMachine(m);
      await wait(Math.max(0, DEMO_TIMING.minAnalyse - (performance.now() - a0)));
      alive();

      // steps 3 and 4: a healthy check, then an imbalance check
      for (const [n, clip, show] of [[3, 'healthy', DEMO_TIMING.showHealthy], [4, 'imbalance', DEMO_TIMING.showCheck]] as const) {
        setStep(n); setRec(null); setStage('listen');
        await ramp(DEMO_TIMING.listenCheck);
        setStage('analyse');
        const b0 = performance.now();
        const res = await checkAsync(fp, demoClip(clip, fp.sr));
        alive();
        const r = buildRecord(res, fp, 'demo');
        m = { ...m, checks: [...m.checks, r] };
        await saveMachine(m); onSave(m); setMachine(m);
        await wait(Math.max(0, DEMO_TIMING.minAnalyse - (performance.now() - b0)));
        alive();
        setRec(r); setStage('result');
        if (n === 4) {
          await wait(DEMO_TIMING.scrollToText); alive();
          document.querySelector('[data-testid="explanation"]')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
          await wait(show - DEMO_TIMING.scrollToText);
        } else await wait(show);
        alive();
      }

      // step 5: live view fed with the imbalanced sound
      setStep(5); setRec(null);
      setFeed(new SyntheticFeed(liveFaultClip(fp.sr), fp.sr));
      setStage('live');
      await wait(DEMO_TIMING.liveBeforeButtons);
      alive();
      setStage('done');
    })().catch((e) => { if (!(e instanceof Error && e.message === 'stopped')) console.error(e); });

    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  useEffect(() => { if (stage !== 'done') window.scrollTo({ top: 0 }); }, [stage, step]);

  const fpForLive = machine?.fingerprint;
  return (
    <section className="demo" data-testid="screen-demo" data-step={step} data-stage={stage} ref={top}>
      <div className="demo-bar">
        <div className="demo-bar-top">
          <span className="badge" data-testid="demo-badge">{t('demo.badge')}</span>
          <button className="link" onClick={onExit} data-testid="btn-demo-exit">{t('demo.exit')}</button>
        </div>
        <div className="dots" aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n < step || stage === 'done' ? 'done' : n === step ? 'now' : ''} />)}</div>
        <p className="eyebrow" data-testid="demo-step">{t('demo.step', { n: step })}</p>
        <p className="caption" data-testid="demo-caption" role="status">{stage === 'done' ? t('demo.done') : t(CAPTION[step - 1])}</p>
      </div>

      {stage === 'create' && (
        <div className="demo-create">
          <span className="type-badge fan big"><MachineIcon kind="fan" size={56} /></span>
          <b>{t('sample.name')}</b>
        </div>
      )}
      {stage === 'listen' && (
        <div className="listen-panel">
          <h2>{t('demo.listening')}</h2>
          <ListeningRing elapsed={elapsed} total={total} label={t('demo.listening')} />
        </div>
      )}
      {stage === 'analyse' && <AnalysingPanel />}
      {stage === 'result' && rec && machine && (
        <ResultCard key={rec.id} rec={rec} centres={centres} machineName={t('sample.name')} machineType={machine.type} useAi={false} />
      )}
      {(stage === 'live' || stage === 'done') && feed && fpForLive && (
        <div data-testid="screen-live">
          <LiveOverlay rec={feed} fp={fpForLive} showScore />
        </div>
      )}
      {stage === 'done' && machine && (
        <div className="actions">
          <button className="btn primary" onClick={() => onOpen(machine.id)} data-testid="btn-demo-open">{t('demo.open')}</button>
          <button className="btn secondary" onClick={() => setRun((n) => n + 1)} data-testid="btn-demo-again">{t('demo.again')}</button>
          <button className="link" onClick={onExit} data-testid="btn-demo-home">{t('demo.home')}</button>
        </div>
      )}
    </section>
  );
}
