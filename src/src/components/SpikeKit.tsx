import { useEffect, useRef, useState } from 'react';
import { Recorder, download, encodeWav, rmsDb, type MicSettings } from '../lib/audio';

// Records the go/no-go takes from tests/spike-protocol.md as named WAV files.
const TAKES: { id: string; what: string; seconds: number }[] = [
  { id: 'R1', what: 'Fan off, room only', seconds: 20 },
  { id: 'H0', what: 'Healthy, phone on its mark (baseline)', seconds: 20 },
  { id: 'H1', what: 'Healthy, phone lifted and put back', seconds: 20 },
  { id: 'H2', what: 'Healthy, phone moved 5 cm left', seconds: 20 },
  { id: 'H3', what: 'Healthy, phone rotated 20 degrees', seconds: 20 },
  { id: 'H4', what: 'Healthy, someone talking 1 m away', seconds: 20 },
  { id: 'H5', what: 'Healthy, 10 min after H0', seconds: 20 },
  { id: 'F1', what: 'Paper strip near the blade tip', seconds: 20 },
  { id: 'F2', what: 'Paper strip halfway along the blade', seconds: 20 },
  { id: 'F3', what: 'Card lightly rubbing the guard', seconds: 20 },
  { id: 'F4', what: 'Speed 2, no fault', seconds: 20 },
  { id: 'F5', what: 'F1 with the phone moved 5 cm', seconds: 20 },
];

export function SpikeKit({ onBack }: { onBack: () => void }) {
  const rec = useRef(new Recorder());
  const [mic, setMic] = useState<MicSettings | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  const [done, setDone] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { const r = rec.current; return () => { void r.close(); }; }, []);

  async function take(id: string, seconds: number) {
    try {
      setError(null);
      setMic(await rec.current.open());
      await rec.current.warmUp(0.5);
    } catch (e) {
      setError(`Microphone unavailable: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    const r = rec.current;
    setBusy(id);
    r.start();
    const t = window.setInterval(() => {
      const s = r.length / r.sampleRate;
      setLeft(Math.max(0, seconds - s));
      if (s >= seconds) {
        clearInterval(t);
        const x = r.stop();
        download(encodeWav(x, r.sampleRate), `${id}.wav`);
        setDone((d) => ({ ...d, [id]: `${rmsDb(x).toFixed(1)} dBFS` }));
        setBusy(null);
      }
    }, 100);
  }

  return (
    <section className="kit">
      <button className="link back" onClick={onBack} disabled={!!busy}>Back</button>
      <h2>Spike test kit</h2>
      <p className="muted">Follow tests/spike-protocol.md. Each button records 20 s and downloads the WAV with the right name.
        Put the files in tests/spike-data/ and run the scoring script.</p>
      {mic && (
        <p className="small">Mic: {mic.deviceLabel || 'default'} · {mic.sampleRate} Hz · echoCancellation={String(mic.echoCancellation)} ·
          noiseSuppression={String(mic.noiseSuppression)} · autoGainControl={String(mic.autoGainControl)}</p>
      )}
      {error && <p className="notice">{error}</p>}
      <ul className="takes">
        {TAKES.map((t) => (
          <li key={t.id}>
            <button className={done[t.id] ? 'secondary' : 'primary'} disabled={!!busy} onClick={() => take(t.id, t.seconds)}>
              {busy === t.id ? `${left.toFixed(0)} s` : t.id}
            </button>
            <span>{t.what}</span>
            {done[t.id] && <span className="muted small">saved · {done[t.id]}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
