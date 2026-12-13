import { useEffect, useState } from 'react';
import { MachineView } from './components/MachineView';
import { SpikeKit } from './components/SpikeKit';
import { deleteMachine, listMachines, saveMachine, uid, type Machine } from './lib/store';

type View = { name: 'home' } | { name: 'machine'; id: string } | { name: 'kit' };

const TYPES = ['Fan', 'Water pump', 'Motor', 'Compressor', 'Flour mill', 'Air cooler', 'Other'];

export function App() {
  const [machines, setMachines] = useState<Machine[] | null>(null);
  const [view, setView] = useState<View>({ name: 'home' });
  const [name, setName] = useState('');
  const [type, setType] = useState(TYPES[0]);

  useEffect(() => { listMachines().then(setMachines).catch(() => setMachines([])); }, []);

  const update = (m: Machine) => setMachines((ms) => (ms ?? []).map((x) => (x.id === m.id ? m : x)));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const m: Machine = { id: uid(), name: n.slice(0, 40), type, createdAt: Date.now(), checks: [] };
    await saveMachine(m);
    setMachines((ms) => [m, ...(ms ?? [])]);
    setName('');
    setView({ name: 'machine', id: m.id });
  }

  /** A synthetic fan to try the whole flow without a real machine. It enrols itself when opened. */
  async function addSample() {
    const existing = machines?.find((x) => x.sample);
    if (existing) { setView({ name: 'machine', id: existing.id }); return; }
    const m: Machine = { id: uid(), name: 'Sample fan (synthetic)', type: 'Fan', createdAt: Date.now(), checks: [], sample: true };
    await saveMachine(m);
    setMachines((ms) => [m, ...(ms ?? [])]);
    setView({ name: 'machine', id: m.id });
  }

  async function remove(m: Machine) {
    if (!confirm(`Delete ${m.name} and its history?`)) return;
    await deleteMachine(m.id);
    setMachines((ms) => (ms ?? []).filter((x) => x.id !== m.id));
  }

  const current = view.name === 'machine' ? machines?.find((m) => m.id === view.id) : undefined;

  return (
    <div className="app">
      <header className="top">
        <button className="brand" onClick={() => setView({ name: 'home' })} aria-label="Kaan home">
          <img src="/icon.svg" alt="" width={28} height={28} /> <span>Kaan</span>
        </button>
        <span className="tag">machine health by ear</span>
      </header>

      <main>
        {view.name === 'kit' && <SpikeKit onBack={() => setView({ name: 'home' })} />}
        {view.name === 'machine' && current && (
          <MachineView key={current.id} machine={current} onChange={update} onBack={() => setView({ name: 'home' })} />
        )}
        {view.name === 'home' && (
          <>
            <section className="hero">
              <h1>Your phone hears when a machine starts sounding wrong.</h1>
              <p className="muted">Record it once while healthy. Every later check is compared with its own sound, so no sensor and no training data are needed.</p>
            </section>

            <form className="add" onSubmit={add}>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Machine name, e.g. Borewell pump 2" aria-label="Machine name" maxLength={40} />
              <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Machine type">
                {TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
              <button className="primary" disabled={!name.trim()}>Add machine</button>
            </form>

            <p className="sample-try">
              <button className="secondary" onClick={addSample}>Try with a sample fan (synthetic)</button>
              <span className="muted small"> No fan at hand? Uses computer-generated fan sound, not a real machine.</span>
            </p>

            {machines === null && <p className="muted">Loading...</p>}
            {machines?.length === 0 && <p className="muted empty">No machines yet. Add one above, then enrol its healthy sound.</p>}
            <ul className="cards">
              {machines?.map((m) => {
                const last = m.checks[m.checks.length - 1];
                return (
                  <li key={m.id} className={`card ${last?.verdict ?? (m.fingerprint ? 'enrolled' : 'new')}`}>
                    <button className="card-main" onClick={() => setView({ name: 'machine', id: m.id })}>
                      <b>{m.name}</b>
                      <span className="muted">{m.type}</span>
                      <span className="card-status">
                        {!m.fingerprint ? 'Not enrolled' : last ? `${last.verdict === 'healthy' ? 'Healthy' : last.verdict === 'watch' ? 'Watch' : 'Check now'} · ${new Date(last.at).toLocaleDateString()}` : 'Enrolled, no checks yet'}
                      </span>
                    </button>
                    <button className="link small" onClick={() => remove(m)} aria-label={`Delete ${m.name}`}>Delete</button>
                  </li>
                );
              })}
            </ul>

            <footer className="foot">
              <button className="link small" onClick={() => setView({ name: 'kit' })}>Test kit: record spike takes as WAV</button>
              <p className="muted small">All sound analysis runs on this phone. Only the numbers are sent to write an explanation. Not a certified diagnosis.</p>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}
