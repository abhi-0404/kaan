import { useEffect, useMemo, useRef, useState } from 'react';
import { Recorder, decodeFile, download, encodeWav, rmsDb, wavSampleRate, type MicSettings } from '../lib/audio';
import { checkAsync, enrolAsync } from '../dsp/client';
import { bandCentres, isCurrent, topBands, type CheckResult } from '../dsp/score';
import { minSecondsFor } from '../dsp/features';
import { CHECK_SECONDS, ENROL_SECONDS, MOD_NOTE_DB } from '../dsp/constants';
import { LiveOverlay } from './LiveOverlay';
import { DiffChart, Trend } from './Charts';
import { saveMachine, uid, type CheckRecord, type Machine } from '../lib/store';
import { getExplanation } from '../lib/explainClient';
import { DEMO_SR, demoClip, type DemoClip } from '../lib/demoAudio';
import { LANGS, LANG_NAMES, templateExplain, type ExplainRequest, type Explanation, type Lang } from '../lib/diagnose';

type Phase = 'idle' | 'room' | 'ready-on' | 'recording' | 'analysing' | 'gate-warn' | 'live';
type Kind = 'enrol' | 'check';

const VERDICT_TEXT: Record<CheckRecord['verdict'], Record<Lang, string>> = {
  healthy: { en: 'Healthy', hi: 'ठीक है', or: 'ଠିକ୍ ଅଛି' },
  watch: { en: 'Watch', hi: 'नज़र रखें', or: 'ନଜର ରଖନ୍ତୁ' },
  check: { en: 'Check now', hi: 'अभी जाँचें', or: 'ଏବେ ଯାଞ୍ଚ କରନ୍ତୁ' },
};

const ROOM_SECONDS = 2;
const MIN_ABOVE_ROOM_DB = 6;

export function MachineView({ machine, onChange, onBack }: { machine: Machine; onChange: (m: Machine) => void; onBack: () => void }) {
  const rec = useRef<Recorder>(new Recorder());
  const [phase, setPhase] = useState<Phase>('idle');
  const [kind, setKind] = useState<Kind>('check');
  const [elapsed, setElapsed] = useState(0);
  const [mic, setMic] = useState<MicSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null); // neutral messages, not errors
  const [roomDb, setRoomDb] = useState<number | null>(null);
  const [gate, setGate] = useState<{ x: Float32Array; above: number } | null>(null);
  const [result, setResult] = useState<{ res: CheckResult; rec: CheckRecord } | null>(null);
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('kaan-lang') as Lang) || 'en');
  const [expl, setExpl] = useState<Explanation | null>(null);
  const [explLoading, setExplLoading] = useState(false);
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

  useEffect(() => { localStorage.setItem('kaan-lang', lang); }, [lang]);

  // fetch the explanation whenever a non-trivial result or the language changes
  useEffect(() => {
    if (!result) return;
    let live = true;
    const req: ExplainRequest = {
      lang, machineType: machine.type || 'machine', verdict: result.rec.verdict, ratio: result.rec.ratio,
      spectral: result.rec.spectral, modDb: result.rec.modDb, modPeakHz: result.rec.modPeakHz, topBands: result.rec.topBands,
    };
    // instant built-in text, replaced by the AI wording when it arrives
    setExpl(templateExplain(req));
    setExplLoading(false);
    // Healthy results are always explained by the built-in text (the server makes no model call either)
    if (req.verdict === 'healthy') return () => { live = false; };
    // The server answers at once with the built-in text when it has no AI key, so only a request that
    // is still pending after a moment is a real AI call worth announcing.
    const slow = setTimeout(() => { if (live) setExplLoading(true); }, 700);
    getExplanation(req).then((e) => { clearTimeout(slow); if (live) { setExpl(e); setExplLoading(false); } });
    return () => { live = false; clearTimeout(slow); };
  }, [result, lang, machine.type]);

  async function openMic(): Promise<boolean> {
    try {
      setError(null);
      const s = await rec.current.open(fp?.sr ?? 48000);
      setMic(s);
      await rec.current.warmUp(0.5);
      return true;
    } catch (e) {
      setError(e instanceof Error && e.name === 'NotAllowedError'
        ? 'Microphone permission was refused. Allow it in the browser settings, or use "Upload a recording".'
        : `Microphone unavailable: ${e instanceof Error ? e.message : String(e)}`);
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
      const t = r.length / r.sampleRate;
      setElapsed(t);
      if (r.trackProblem || r.stalled(2000)) {
        clearInterval(timer.current!);
        timer.current = null;
        r.stop();
        setError(r.trackProblem ?? 'The microphone stopped sending sound. Close other apps using it and try again.');
        setPhase('idle');
        return;
      }
      if (t >= seconds) {
        clearInterval(timer.current!);
        timer.current = null;
        const x = r.stop();
        if (rmsDb(x) < -90) {
          setError('The recording is silent. Check that the microphone is not blocked, then try again.');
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
      setError(`Could not build the fingerprint: ${e instanceof Error ? e.message : String(e)}`);
      setPhase('idle');
    }
  }

  async function startCheck() {
    if (!fp || !claim()) return;
    if (!(await openMic())) return;
    if (rec.current.sampleRate !== fp.sr) {
      setError(`This device records at ${rec.current.sampleRate} Hz but the fingerprint was made at ${fp.sr} Hz. Re-enrol on this device.`);
      busyRef.current = false;
      void rec.current.close();
      return;
    }
    setKind('check');
    setResult(null);
    setExpl(null);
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
      const r: CheckRecord = {
        id: uid(), at: Date.now(), S: res.S, ratio: res.ratio, verdict: res.verdict, spectral: res.spectral,
        modDb: res.modDb, modPeakHz: res.modPeakHz, topBands: topBands(res, fp.sr).map(({ hz, z, deltaDb }) => ({ hz, z, deltaDb })),
        bandDelta: res.bandDelta.map((d) => +d.toFixed(2)), source,
      };
      const m: Machine = { ...machine, checks: [...machine.checks, r] };
      await saveMachine(m);
      onChange(m);
      setResult({ res, rec: r });
      setPhase('idle');
    } catch (e) {
      setError(`Check failed: ${e instanceof Error ? e.message : String(e)}`);
      setPhase('idle');
    }
  }

  async function startLive() {
    if (!claim()) return;
    if (!(await openMic())) return;
    if (!fp || rec.current.sampleRate !== fp.sr) {
      setError(fp
        ? `This device records at ${rec.current.sampleRate} Hz but the fingerprint was made at ${fp.sr} Hz, so the live comparison cannot be drawn. Re-enrol on this device.`
        : 'This machine has no usable fingerprint yet. Enrol its healthy sound first.');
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
    setExpl(null);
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
      if (x.length / sr < need) { setError(`That recording is too short. It needs at least ${need.toFixed(1)} s.`); busyRef.current = false; return; }
      if (uploadKind === 'enrol') { setKind('enrol'); await finishEnrol(x, sr); }
      else { setKind('check'); setExpl(null); await finishCheck(x, 'file'); }
    } catch (e) {
      setError(`Could not read that file: ${e instanceof Error ? e.message : String(e)}`);
      busyRef.current = false;
    }
  }

  function share() {
    if (!result) return;
    const r = result.rec;
    const text = [
      `Kaan report: ${machine.name} (${machine.type})`,
      `${new Date(r.at).toLocaleString()}`,
      r.source === 'demo' ? 'Source: synthetic clip (computer-generated), not a real machine' : '',
      `Verdict: ${VERDICT_TEXT[r.verdict].en} (${r.ratio.toFixed(1)}x its normal variation)`,
      r.modDb >= MOD_NOTE_DB ? `Rhythmic wobble at ${r.modPeakHz.toFixed(1)} Hz, +${Math.round(r.modDb)} dB` : '',
      expl ? `${expl.title}: ${expl.detail}\nNext step: ${expl.nextStep}` : '',
      expl?.disclaimer ?? '',
    ].filter(Boolean).join('\n');
    setError(null);
    setStatus(null);
    if (navigator.share) navigator.share({ title: 'Kaan report', text }).catch(() => undefined);
    else if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(
        () => setStatus('Report copied to the clipboard.'),
        () => setError('Could not copy the report. Your browser blocked clipboard access.'),
      );
    } else setError('Sharing is not available in this browser. Take a screenshot of the result instead.');
  }

  const busy = phase !== 'idle';
  const target = phase === 'room' ? ROOM_SECONDS : kind === 'enrol' ? ENROL_SECONDS : CHECK_SECONDS;
  const lastCheck = machine.checks[machine.checks.length - 1];

  return (
    <section className="machine">
      <button className="link back" onClick={onBack} disabled={busy}>All machines</button>
      <header className="machine-head">
        <div>
          <h2>{machine.name}</h2>
          <p className="muted">{machine.type}{machine.sample ? ' · synthetic sample' : ''}{fp ? ` · fingerprint ${Math.round(fp.seconds)} s at ${fp.sr / 1000} kHz` : ' · not enrolled yet'}</p>
        </div>
        {lastCheck && <span className={`pill ${lastCheck.verdict}`}>{VERDICT_TEXT[lastCheck.verdict][lang]}</span>}
      </header>

      {error && <p className="notice" role="alert">{error} <button className="link" onClick={() => setError(null)}>Dismiss</button></p>}
      {status && <p className="notice" role="status">{status} <button className="link" onClick={() => setStatus(null)}>Dismiss</button></p>}

      {phase === 'idle' && (
        <div className="actions">
          {machine.sample ? (
            <>
              <p className="notice small">Synthetic sample fan: computer-generated sound, not a real machine. It lets you see the full flow without a fan.</p>
              {!fp ? (
                <button className="primary big" onClick={enrolDemo}>Enrol the synthetic healthy clip</button>
              ) : (
                <>
                  <button className="primary big" onClick={() => demoCheck('healthy')}>Healthy check (synthetic)</button>
                  <button className="primary big" onClick={() => demoCheck('imbalance')}>Imbalance check (synthetic)</button>
                </>
              )}
            </>
          ) : !fp ? (
            <>
              {outdated && <p className="notice">Kaan's scoring was updated, so this machine needs a new healthy recording. Its old history is kept.</p>}
              <p>Record the machine once while it is running <b>normally</b>. This becomes its own sound fingerprint.</p>
              <button className="primary big" onClick={() => startEnrol(false)}>Enrol healthy sound ({ENROL_SECONDS} s)</button>
              <button className="link" onClick={() => startEnrol(true)}>Skip the room check</button>
            </>
          ) : (
            <>
              <button className="primary big" onClick={startCheck}>Check now ({CHECK_SECONDS} s)</button>
              <button className="secondary" onClick={startLive}>Live view</button>
              <button className="link" onClick={() => {
                if (machine.checks.length > 0 && !window.confirm(`Re-enrolling replaces the healthy fingerprint and clears this machine's ${machine.checks.length} saved check${machine.checks.length === 1 ? '' : 's'}. Continue?`)) return;
                void startEnrol(false);
              }}>Re-enrol (machine is healthy now)</button>
            </>
          )}
          {!machine.sample && (
            <button className="link" onClick={() => { setUploadKind(fp ? 'check' : 'enrol'); fileInput.current?.click(); }}>
              Upload a recording instead
            </button>
          )}
          <input ref={fileInput} type="file" accept="audio/*,.wav" hidden
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void onUpload(f); }} />
        </div>
      )}

      {phase === 'room' && (
        <Progress title="Room check" hint="Keep the machine OFF and the room as it normally is." elapsed={elapsed} total={target} onCancel={cancel} />
      )}
      {phase === 'ready-on' && (
        <div className="actions">
          <p>Room level measured. Now switch the machine <b>ON</b>, let it settle for a few seconds, keep the phone still, then record.</p>
          <button className="primary big" onClick={() => recordEnrol()}>Machine is on: record {ENROL_SECONDS} s</button>
          <button className="link" onClick={cancel}>Cancel</button>
        </div>
      )}
      {phase === 'recording' && (
        <>
          <Progress title={kind === 'enrol' ? 'Recording the healthy fingerprint' : 'Listening'}
            hint="Keep the phone still, mic towards the machine." elapsed={elapsed} total={target} onCancel={cancel} />
          <LiveOverlay rec={rec.current} fp={kind === 'check' ? fp : undefined} />
        </>
      )}
      {phase === 'live' && (
        <>
          <LiveOverlay rec={rec.current} fp={fp} showScore />
          <div className="actions"><button className="secondary" onClick={() => setPhase('idle')}>Stop live view</button></div>
        </>
      )}
      {phase === 'analysing' && <p className="analysing">Analysing the sound...</p>}
      {phase === 'gate-warn' && gate && (
        <div className="notice">
          <p>The machine is only {gate.above.toFixed(1)} dB louder than the room. Move the phone closer, or make the room quieter, then try again.</p>
          <button className="primary" onClick={() => { setPhase('ready-on'); setGate(null); }}>Try again</button>
          <button className="link" onClick={() => { const x = gate.x; setGate(null); void finishEnrol(x, rec.current.sampleRate); }}>Use it anyway</button>
        </div>
      )}

      {mic && (mic.echoCancellation || mic.noiseSuppression || mic.autoGainControl) && (
        <p className="notice small">This browser kept some voice processing on (
          {[mic.echoCancellation && 'echo cancellation', mic.noiseSuppression && 'noise suppression', mic.autoGainControl && 'auto gain'].filter(Boolean).join(', ')}
          ). Results may be less reliable. Chrome on Android usually allows turning it off.</p>
      )}

      {result && phase === 'idle' && (
        <div className={`result ${result.rec.verdict}`}>
          <div className="result-head">
            <span className={`pill big ${result.rec.verdict}`}>{VERDICT_TEXT[result.rec.verdict][lang]}</span>
            <span className="ratio"><b>{result.rec.ratio.toFixed(1)}x</b> its normal variation</span>
          </div>
          {result.rec.source === 'demo' && <p className="muted small">Synthetic clip (computer-generated), not a real machine.</p>}
          {result.rec.modDb >= MOD_NOTE_DB && (
            <p className="mod-note">Rhythmic wobble at <b>{result.rec.modPeakHz.toFixed(1)} Hz</b>, <b>+{Math.round(result.rec.modDb)} dB</b> vs healthy</p>
          )}
          <DiffChart delta={result.res.bandDelta} centres={centres} />
          <div className="explain">
            <div className="lang-switch" role="group" aria-label="Language">
              {LANGS.map((l) => (
                <button key={l} className={l === lang ? 'on' : ''} onClick={() => setLang(l)}>{LANG_NAMES[l]}</button>
              ))}
            </div>
            {explLoading && expl?.source !== 'llm' && <p className="muted small">Asking the AI for a clearer explanation...</p>}
            {expl && (
              <div lang={expl.lang}>
                <h3>{expl.title}</h3>
                <p>{expl.detail}</p>
                <p><b>{lang === 'en' ? 'Next step' : lang === 'hi' ? 'अगला कदम' : 'ପରବର୍ତ୍ତୀ ପଦକ୍ଷେପ'}:</b> {expl.nextStep}</p>
                <p className="muted small">{expl.disclaimer} {expl.source === 'llm' ? '(AI-written from the numbers above)' : '(built-in explanation)'}</p>
              </div>
            )}
          </div>
          <div className="row">
            <button className="secondary" onClick={share}>Share report</button>
          </div>
        </div>
      )}

      {lastTake && phase === 'idle' && (
        <button className="link small" onClick={() => download(encodeWav(lastTake.x, lastTake.sr), `kaan-${machine.name.replace(/\W+/g, '-')}-${lastTake.kind}-${Date.now()}.wav`)}>
          Save the last recording as WAV
        </button>
      )}

      {fp && machine.checks.length > 0 && (
        <div className="history">
          <h3>History</h3>
          <Trend checks={machine.checks} />
          <ol className="checks">
            {[...machine.checks].reverse().slice(0, 12).map((c) => (
              <li key={c.id}>
                <span className={`dot-inline ${c.verdict}`} />
                <span>{new Date(c.at).toLocaleString()}</span>
                <span className="muted">{c.ratio.toFixed(1)}x{c.source === 'file' ? ' · file' : c.source === 'demo' ? ' · synthetic' : ''}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

function Progress({ title, hint, elapsed, total, onCancel }: { title: string; hint: string; elapsed: number; total: number; onCancel: () => void }) {
  return (
    <div className="progress">
      <div className="progress-top"><b>{title}</b><span>{Math.max(0, total - elapsed).toFixed(0)} s</span></div>
      <div className="bar-outer"><div className="bar-inner" style={{ width: `${Math.min(100, (elapsed / total) * 100)}%` }} /></div>
      <p className="muted small">{hint}</p>
      <button className="link" onClick={onCancel}>Cancel</button>
    </div>
  );
}
