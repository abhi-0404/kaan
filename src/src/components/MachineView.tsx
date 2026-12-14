import { useEffect, useMemo, useRef, useState } from 'react';
import { Recorder, decodeFile, download, encodeWav, rmsDb, wavSampleRate, type MicSettings } from '../lib/audio';
import { checkAsync, enrolAsync } from '../dsp/client';
import { bandCentres, isCurrent } from '../dsp/score';
import { minSecondsFor } from '../dsp/features';
import { CHECK_SECONDS, ENROL_SECONDS } from '../dsp/constants';
import { LiveOverlay } from './LiveOverlay';
import { Trend } from './Charts';
import { AnalysingPanel, ListeningRing } from './Listening';
import { MachineIcon, PlacementDiagram, VerdictIcon } from './Icons';
import { ResultCard } from './ResultCard';
import { saveMachine, type CheckRecord, type Machine } from '../lib/store';
import { buildRecord } from '../lib/records';
import { DEMO_SR, demoClip, type DemoClip } from '../lib/demoAudio';
import { useLang } from '../lib/LangContext';
import { VERDICT_KEY, machineKind } from '../lib/verdict';

type Phase = 'idle' | 'room' | 'ready-on' | 'recording' | 'analysing' | 'gate-warn' | 'live';
type Kind = 'enrol' | 'check';

const ROOM_SECONDS = 2;
const MIN_ABOVE_ROOM_DB = 6;

interface Props { machine: Machine; onChange: (m: Machine) => void; onBack: () => void; onDelete: (m: Machine) => void | Promise<void> }

export function MachineView({ machine, onChange, onBack, onDelete }: Props) {
  const { t, lang } = useLang();
  const rec = useRef<Recorder>(new Recorder());
  const [phase, setPhase] = useState<Phase>('idle');
  const [kind, setKind] = useState<Kind>('check');
  const [elapsed, setElapsed] = useState(0);
  const [mic, setMic] = useState<MicSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [roomDb, setRoomDb] = useState<number | null>(null);
  const [gate, setGate] = useState<{ x: Float32Array; above: number } | null>(null);
  const [result, setResult] = useState<CheckRecord | null>(null);
  const [lastTake, setLastTake] = useState<{ x: Float32Array; sr: number; kind: Kind } | null>(null);
  const timer = useRef<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadKind, setUploadKind] = useState<Kind>('check');
  const busyRef = useRef(false); // set synchronously so a double tap cannot start two takes
  const wakeLock = useRef<{ release(): Promise<void> } | null>(null);
  const autoEnrolled = useRef(false);

  const fp = machine.fingerprint && isCurrent(machine.fingerprint) ? machine.fingerprint : undefined;
  const outdated = !!machine.fingerprint && !fp;
  const centres = useMemo(() => (fp ? bandCentres(fp.sr) : []), [fp]);
  const shownName = machine.sample ? t('sample.name') : machine.name;
  const typeKey = `type.${machine.type}` as Parameters<typeof t>[0];
  const shownType = t(typeKey) === typeKey ? machine.type : t(typeKey);

  useEffect(() => {
    const r = rec.current;
    return () => {
      if (timer.current) clearInterval(timer.current);
      void wakeLock.current?.release().catch(() => undefined);
      void r.close();
    };
  }, []);

  // keep the screen on while listening; release the mic and the lock when idle
  useEffect(() => {
    const active = phase === 'room' || phase === 'recording' || phase === 'live' || phase === 'ready-on';
    type Sentinel = { release(): Promise<void>; addEventListener(t: 'release', f: () => void): void };
    const nav = navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<Sentinel> } };
    let cancelled = false;
    const acquire = () => {
      if (!active || wakeLock.current || !nav.wakeLock || document.visibilityState !== 'visible') return;
      nav.wakeLock.request('screen').then((l) => {
        if (cancelled) { void l.release().catch(() => undefined); return; }
        wakeLock.current = l;
        l.addEventListener('release', () => { if (wakeLock.current === l) wakeLock.current = null; });
      }).catch(() => undefined);
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    if (!active && wakeLock.current) { void wakeLock.current.release().catch(() => undefined); wakeLock.current = null; }
    if (phase === 'idle') {
      busyRef.current = false;
      void rec.current.close();
    }
    return () => { cancelled = true; document.removeEventListener('visibilitychange', acquire); };
  }, [phase]);

  async function openMic(): Promise<boolean> {
    try {
      setError(null);
      const s = await rec.current.open(fp?.sr ?? 48000);
      setMic(s);
      await rec.current.warmUp(0.5);
      return true;
    } catch (e) {
      setError(e instanceof Error && e.name === 'NotAllowedError'
        ? t('err.micDenied')
        : t('err.micUnavailable', { msg: e instanceof Error ? e.message : String(e) }));
      await rec.current.close();
      busyRef.current = false;
      return false;
    }
  }

  /** Claims the recorder for one action; false if another one is already running. */
  function claim(): boolean {
    if (busyRef.current) return false;
    busyRef.current = true;
    return true;
  }

  function record(seconds: number, onDone: (x: Float32Array) => void) {
    if (timer.current) return;
    const r = rec.current;
    r.start();
    setElapsed(0);
    timer.current = window.setInterval(() => {
      const secs = r.length / r.sampleRate;
      setElapsed(secs);
      if (r.trackProblem || r.stalled(2000)) {
        clearInterval(timer.current!);
        timer.current = null;
        r.stop();
        setError(r.trackProblem ?? t('err.micStopped'));
        setPhase('idle');
        return;
      }
      if (secs >= seconds) {
        clearInterval(timer.current!);
        timer.current = null;
        const x = r.stop();
        if (rmsDb(x) < -90) {
          setError(t('err.silent'));
          setPhase('idle');
          return;
        }
        onDone(x.subarray(0, Math.floor(seconds * r.sampleRate)));
      }
    }, 100);
  }

  function cancel() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    rec.current.stop();
    setPhase('idle');
  }

  async function startEnrol(skipRoom = false) {
    if (!claim()) return;
    if (!(await openMic())) return;
    setKind('enrol');
    setResult(null);
    if (skipRoom) { setRoomDb(null); return recordEnrol(null); }
    setPhase('room');
    record(ROOM_SECONDS, (x) => { setRoomDb(rmsDb(x)); setPhase('ready-on'); });
  }

  function recordEnrol(room: number | null = roomDb) {
    setPhase('recording');
    record(ENROL_SECONDS, (x) => {
      setLastTake({ x, sr: rec.current.sampleRate, kind: 'enrol' });
      if (room !== null) {
        const above = rmsDb(x) - room;
        if (above < MIN_ABOVE_ROOM_DB) { setGate({ x, above }); setPhase('gate-warn'); return; }
      }
      void finishEnrol(x, rec.current.sampleRate);
    });
  }

  async function finishEnrol(x: Float32Array, sr: number) {
    setPhase('analysing');
    try {
      const f = await enrolAsync(x, sr);
      const m: Machine = { ...machine, fingerprint: f, checks: outdated ? machine.checks : [] };
      await saveMachine(m);
      onChange(m);
      setPhase('idle');
    } catch (e) {
      setError(t('err.fp', { msg: e instanceof Error ? e.message : String(e) }));
      setPhase('idle');
    }
  }

  async function startCheck() {
    if (!fp || !claim()) return;
    if (!(await openMic())) return;
    if (rec.current.sampleRate !== fp.sr) {
      setError(t('err.srCheck', { a: rec.current.sampleRate, b: fp.sr }));
      busyRef.current = false;
      void rec.current.close();
      return;
    }
    setKind('check');
    setResult(null);
    setPhase('recording');
    record(CHECK_SECONDS, (x) => {
      setLastTake({ x, sr: rec.current.sampleRate, kind: 'check' });
      void finishCheck(x, 'mic');
    });
  }

  async function finishCheck(x: Float32Array, source: CheckRecord['source']) {
    if (!fp) return;
    setPhase('analysing');
    try {
      const res = await checkAsync(fp, x);
      const r = buildRecord(res, fp, source);
      const m: Machine = { ...machine, checks: [...machine.checks, r] };
      await saveMachine(m);
      onChange(m);
      setResult(r);
      setPhase('idle');
    } catch (e) {
      setError(t('err.check', { msg: e instanceof Error ? e.message : String(e) }));
      setPhase('idle');
    }
  }

  async function startLive() {
    if (!claim()) return;
    if (!(await openMic())) return;
    if (!fp || rec.current.sampleRate !== fp.sr) {
      setError(fp ? t('err.srLive', { a: rec.current.sampleRate, b: fp.sr }) : t('err.noFp'));
      busyRef.current = false;
      void rec.current.close();
      return;
    }
    setPhase('live');
  }

  /** Sample fan: the same enrol path as a WAV upload, fed with the synthetic healthy clip. */
  async function enrolDemo() {
    if (!claim()) return;
    setError(null);
    setKind('enrol');
    setResult(null);
    setPhase('analysing');
    await new Promise((r) => setTimeout(r, 30)); // let "Analysing" paint before the synthesis blocks the thread
    const x = demoClip('enrol', DEMO_SR);
    setLastTake({ x, sr: DEMO_SR, kind: 'enrol' });
    await finishEnrol(x, DEMO_SR);
  }

  /** Sample fan: the same check path as a WAV upload, fed with a synthetic healthy or imbalanced clip. */
  async function demoCheck(clip: DemoClip) {
    if (!fp || !claim()) return;
    setError(null);
    setKind('check');
    setResult(null);
    setPhase('analysing');
    await new Promise((r) => setTimeout(r, 30));
    const x = demoClip(clip, fp.sr);
    setLastTake({ x, sr: fp.sr, kind: 'check' });
    await finishCheck(x, 'demo');
  }

  // a sample machine made on the home screen enrols itself once, as soon as it opens
  useEffect(() => {
    if (machine.sample && !machine.fingerprint && !autoEnrolled.current) {
      autoEnrolled.current = true;
      void enrolDemo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onUpload(file: File) {
    if (!claim()) return;
    setError(null);
    try {
      const sr = uploadKind === 'check' && fp ? fp.sr : (await wavSampleRate(file)) ?? 48000;
      const full = await decodeFile(file, sr);
      // same length as a live take, so the score stays calibrated against the floor
      const x = full.subarray(0, Math.floor((uploadKind === 'enrol' ? ENROL_SECONDS : CHECK_SECONDS) * sr));
      const need = uploadKind === 'enrol' ? 2 * minSecondsFor(sr) + 0.5 : minSecondsFor(sr) + 0.2;
      if (x.length / sr < need) { setError(t('err.short', { s: need.toFixed(1) })); busyRef.current = false; return; }
      if (uploadKind === 'enrol') { setKind('enrol'); await finishEnrol(x, sr); }
      else { setKind('check'); await finishCheck(x, 'file'); }
    } catch (e) {
      setError(t('err.read', { msg: e instanceof Error ? e.message : String(e) }));
      busyRef.current = false;
    }
  }

  function confirmReenrol() {
    if (machine.checks.length > 0 && !window.confirm(t('more.reenrolConfirm', { n: machine.checks.length }))) return;
    void startEnrol(false);
  }

  const busy = phase !== 'idle';
  const target = phase === 'room' ? ROOM_SECONDS : kind === 'enrol' ? ENROL_SECONDS : CHECK_SECONDS;
  const lastCheck = machine.checks[machine.checks.length - 1];
  const voiceList = mic ? [mic.echoCancellation && t('voice.echo'), mic.noiseSuppression && t('voice.noise'), mic.autoGainControl && t('voice.gain')].filter(Boolean).join(', ') : '';

  const more = (
    <details className="more" data-testid="more-options">
      <summary>{t('more.title')}</summary>
      <div className="more-list">
        {!machine.sample && fp && <button className="link" onClick={confirmReenrol} data-testid="btn-reenrol">{t('more.reenrol')}</button>}
        {!machine.sample && !fp && <button className="link" onClick={() => startEnrol(true)}>{t('more.skipRoom')}</button>}
        {!machine.sample && (
          <button className="link" onClick={() => { setUploadKind(fp ? 'check' : 'enrol'); fileInput.current?.click(); }}>{t('more.upload')}</button>
        )}
        {lastTake && (
          <button className="link" onClick={() => download(encodeWav(lastTake.x, lastTake.sr), `kaan-${machine.name.replace(/\W+/g, '-')}-${lastTake.kind}-${Date.now()}.wav`)}>
            {t('more.wav')}
          </button>
        )}
        <button className="link danger" onClick={() => { if (window.confirm(t('more.deleteConfirm', { name: shownName }))) void onDelete(machine); }} data-testid="btn-delete">
          {t('more.delete')}
        </button>
      </div>
    </details>
  );

  return (
    <section className="machine" data-testid="screen-machine">
      <button className="link back" onClick={onBack} disabled={busy}>&lsaquo; {t('nav.back')}</button>
      <header className="machine-head">
        <span className={`type-badge ${machineKind(machine.type)}`}><MachineIcon kind={machineKind(machine.type)} size={36} /></span>
        <div className="machine-title">
          <h2>{shownName}</h2>
          <p className="muted">{shownType}{fp ? ` · ${t('m.fp', { s: Math.round(fp.seconds), k: fp.sr / 1000 })}` : ` · ${t('m.notEnrolled')}`}</p>
        </div>
        {lastCheck && (
          <span className={`pill ${lastCheck.verdict}`}><VerdictIcon verdict={lastCheck.verdict} size={16} />{t(VERDICT_KEY[lastCheck.verdict])}</span>
        )}
      </header>

      {error && <p className="alert" role="alert" data-testid="error">{error} <button className="link" onClick={() => setError(null)}>{t('common.dismiss')}</button></p>}

      {phase === 'idle' && (
        <>
          {result && fp && <ResultCard key={result.id} rec={result} centres={centres} machineName={shownName} machineType={machine.type} />}
          <div className="actions">
            {machine.sample ? (
              <>
                <p className="note small">{t('sample.note')}</p>
                {!fp ? (
                  <button className="btn primary" onClick={enrolDemo} data-testid="btn-enrol">{t('sample.enrol')}</button>
                ) : (
                  <>
                    <button className="btn primary" onClick={() => demoCheck('imbalance')} data-testid="btn-demo-imbalance">{t('sample.imbalance')}</button>
                    <button className="btn secondary" onClick={() => demoCheck('healthy')} data-testid="btn-demo-healthy">{t('sample.healthy')}</button>
                  </>
                )}
              </>
            ) : !fp ? (
              <>
                {outdated && <p className="note">{t('enrol.outdated')}</p>}
                <p>{t('enrol.intro')}</p>
                <PlacementDiagram />
                <button className="btn primary" onClick={() => startEnrol(false)} data-testid="btn-enrol">{t('enrol.btn', { s: ENROL_SECONDS })}</button>
              </>
            ) : (
              <>
                {!result && <PlacementDiagram />}
                <button className="btn primary" onClick={startCheck} data-testid="btn-check">{t('check.btn', { s: CHECK_SECONDS })}</button>
                <button className="btn secondary" onClick={startLive} data-testid="btn-live">{t('live.btn')}</button>
              </>
            )}
            {more}
            <input ref={fileInput} type="file" accept="audio/*,.wav" hidden
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void onUpload(f); }} />
          </div>
        </>
      )}

      {(phase === 'room' || phase === 'recording') && (
        <div className="listen-panel" data-testid="screen-recording">
          {phase === 'room' && <p className="eyebrow">{t('room.step')}</p>}
          <h2>{phase === 'room' ? t('room.title') : kind === 'enrol' ? t('rec.enrol') : t('rec.check')}</h2>
          <ListeningRing elapsed={elapsed} total={target} label={phase === 'room' ? t('room.title') : t('rec.check')} />
          <p className="muted">{phase === 'room' ? t('room.hint') : t('rec.hint')}</p>
          {phase === 'recording' && <PlacementDiagram />}
          {phase === 'recording' && <LiveOverlay rec={rec.current} fp={kind === 'check' ? fp : undefined} />}
          <button className="btn secondary" onClick={cancel}>{t('rec.cancel')}</button>
        </div>
      )}
      {phase === 'ready-on' && (
        <div className="actions" data-testid="screen-ready">
          <p className="eyebrow">{t('ready.step')}</p>
          <h2>{t('ready.title')}</h2>
          <p>{t('ready.text')}</p>
          <PlacementDiagram />
          <button className="btn primary" onClick={() => recordEnrol()} data-testid="btn-record-enrol">{t('ready.btn', { s: ENROL_SECONDS })}</button>
          <button className="btn secondary" onClick={cancel}>{t('common.cancel')}</button>
        </div>
      )}
      {phase === 'live' && (
        <div data-testid="screen-live">
          <h2>{t('live.title')}</h2>
          <p className="muted">{t('live.hint')}</p>
          <LiveOverlay rec={rec.current} fp={fp} showScore />
          <div className="actions"><button className="btn secondary" onClick={() => setPhase('idle')}>{t('live.stop')}</button></div>
        </div>
      )}
      {phase === 'analysing' && <AnalysingPanel />}
      {phase === 'gate-warn' && gate && (
        <div className="alert" data-testid="gate-warn">
          <p>{t('gate.text', { db: gate.above.toFixed(1) })}</p>
          <div className="actions">
            <button className="btn primary" onClick={() => { setPhase('ready-on'); setGate(null); }}>{t('gate.retry')}</button>
            <button className="link" onClick={() => { const x = gate.x; setGate(null); void finishEnrol(x, rec.current.sampleRate); }}>{t('gate.anyway')}</button>
          </div>
        </div>
      )}

      {mic && (mic.echoCancellation || mic.noiseSuppression || mic.autoGainControl) && (
        <p className="note small">{t('notice.voice', { list: voiceList })}</p>
      )}

      {fp && machine.checks.length > 0 && phase === 'idle' && (
        <div className="history" data-testid="screen-history">
          <h3>{t('history.title')}</h3>
          <Trend checks={machine.checks} />
          <ol className="checks">
            {[...machine.checks].reverse().slice(0, 12).map((c) => (
              <li key={c.id}>
                <span className={`pill small ${c.verdict}`}><VerdictIcon verdict={c.verdict} size={14} />{t(VERDICT_KEY[c.verdict])}</span>
                <span className="when">{new Date(c.at).toLocaleString(lang === 'en' ? undefined : lang === 'hi' ? 'hi-IN' : 'or-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                <span className="muted mono">{c.ratio.toFixed(1)}x{c.source === 'file' ? ` · ${t('history.file')}` : c.source === 'demo' ? ` · ${t('history.demo')}` : ''}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
