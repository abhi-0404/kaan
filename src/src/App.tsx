import { useEffect, useMemo, useState } from 'react';
import { MachineView } from './components/MachineView';
import { SpikeKit } from './components/SpikeKit';
import { Demo } from './components/Demo';
import { EarMark, MachineIcon, VerdictIcon } from './components/Icons';
import { deleteMachine, listMachines, saveMachine, uid, type Machine } from './lib/store';
import { LangProvider, useLang } from './lib/LangContext';
import { LANGS } from './lib/diagnose';
import { LANG_SHORT, LANG_TAG } from './lib/i18n';
import { parseParams } from './lib/params';
import { VERDICT_KEY, isCheckDue, lastCheck, machineKind, machineState, sortWorstFirst, summarise, summaryParts } from './lib/verdict';

type View = { name: 'home' } | { name: 'add' } | { name: 'machine'; id: string } | { name: 'kit' } | { name: 'demo' };

const TYPES = ['Fan', 'Water pump', 'Motor', 'Compressor', 'Flour mill', 'Air cooler', 'Other'];
const params = parseParams(window.location.search);

export function App() {
  return (
    <LangProvider urlLang={params.lang}>
      <Shell />
    </LangProvider>
  );
}

function LangSwitch() {
  const { lang, setLang, t } = useLang();
  return (
    <div className="lang-switch" role="group" aria-label={t('lang.label')}>
      {LANGS.map((l) => (
        <button key={l} lang={LANG_TAG[l]} className={l === lang ? 'on' : ''} aria-pressed={l === lang} data-testid={`lang-${l}`} onClick={() => setLang(l)}>
          {LANG_SHORT[l]}
        </button>
      ))}
    </div>
  );
}

function Shell() {
  const { t } = useLang();
  const [machines, setMachines] = useState<Machine[] | null>(null);
  const [view, setView] = useState<View>(params.autodemo ? { name: 'demo' } : { name: 'home' });
  const [name, setName] = useState('');
  const [type, setType] = useState(TYPES[0]);

  useEffect(() => { listMachines().then(setMachines).catch(() => setMachines([])); }, []);

  const upsert = (m: Machine) => setMachines((ms) => {
    const list = ms ?? [];
    return list.some((x) => x.id === m.id) ? list.map((x) => (x.id === m.id ? m : x)) : [m, ...list];
  });
  const dropFromList = (id: string) => setMachines((ms) => (ms ?? []).filter((x) => x.id !== id));
  const home = () => setView({ name: 'home' });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const m: Machine = { id: uid(), name: n.slice(0, 40), type, createdAt: Date.now(), checks: [] };
    await saveMachine(m);
    upsert(m);
    setName('');
    setView({ name: 'machine', id: m.id });
  }

  async function remove(m: Machine) {
    await deleteMachine(m.id);
    dropFromList(m.id);
    home();
  }

  function leaveDemo(to: View) {
    listMachines().then(setMachines).catch(() => undefined);
    setView(to);
  }

  const current = view.name === 'machine' ? machines?.find((m) => m.id === view.id) : undefined;
  const sorted = useMemo(() => (machines ? sortWorstFirst(machines) : []), [machines]);
  const summary = useMemo(() => summarise(machines ?? []), [machines]);
  const parts = summaryParts(summary);
  const typeLabel = (ty: string) => { const k = `type.${ty}` as Parameters<typeof t>[0]; const s = t(k); return s === k ? ty : s; };
  const hasMachines = (machines?.length ?? 0) > 0;

  return (
    <div className="app">
      <header className="top">
        <button className="brand" onClick={home} aria-label={t('nav.home')}>
          <EarMark size={30} /> <span>Kaan</span>
        </button>
        <span className="tag">{t('app.tagline')}</span>
        <LangSwitch />
      </header>

      <main>
        {view.name === 'demo' && (
          <Demo onSave={upsert} onRemove={dropFromList}
            onOpen={(id) => leaveDemo({ name: 'machine', id })} onExit={() => leaveDemo({ name: 'home' })} />
        )}
        {view.name === 'kit' && <SpikeKit onBack={home} />}
        {view.name === 'machine' && current && (
          <MachineView key={current.id} machine={current} onChange={upsert} onBack={home} onDelete={remove} />
        )}
        {view.name === 'add' && (
          <section data-testid="screen-add">
            <button className="link back" onClick={home}>&lsaquo; {t('nav.back')}</button>
            <h1>{t('add.title')}</h1>
            <form className="add" onSubmit={add}>
              <label>
                <span>{t('add.name')}</span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('add.namePh')} maxLength={40} data-testid="input-machine-name" autoFocus />
              </label>
              <label>
                <span>{t('add.type')}</span>
                <select value={type} onChange={(e) => setType(e.target.value)} data-testid="select-machine-type">
                  {TYPES.map((ty) => <option key={ty} value={ty}>{typeLabel(ty)}</option>)}
                </select>
              </label>
              <button className="btn primary" disabled={!name.trim()} data-testid="btn-save-machine">{t('add.save')}</button>
            </form>
          </section>
        )}
        {view.name === 'home' && (
          <div data-testid="screen-home">
            <section className="hero">
              <h1>{t('home.title')}</h1>
              <p className="muted">{t('home.sub')}</p>
              {!hasMachines ? (
                <>
                  <button className="btn primary" onClick={() => setView({ name: 'demo' })} data-testid="btn-try-demo">{t('home.demo')}</button>
                  <p className="muted small hint">{t('home.demoNote')}</p>
                  <button className="btn secondary" onClick={() => setView({ name: 'add' })} data-testid="btn-add-machine">{t('home.add')}</button>
                </>
              ) : (
                <>
                  <button className="btn primary" onClick={() => setView({ name: 'add' })} data-testid="btn-add-machine">{t('home.add')}</button>
                  <button className="btn secondary" onClick={() => setView({ name: 'demo' })} data-testid="btn-try-demo">{t('home.demoShort')}</button>
                </>
              )}
            </section>

            {machines === null && <p className="muted">{t('common.loading')}</p>}
            {machines?.length === 0 && <p className="empty">{t('home.empty')}</p>}

            {hasMachines && (
              <>
                <p className="summary" data-testid="summary-strip">
                  <b>{summary.total === 1 ? t('summary.total.one') : t('summary.total.many', { n: summary.total })}</b>
                  {parts.map((p) => <span key={p.key} className={`chip ${p.tone}`}>{t(p.key, { n: p.n })}</span>)}
                </p>
                <ul className="cards">
                  {sorted.map((m) => {
                    const last = lastCheck(m);
                    const st = machineState(m);
                    const due = isCheckDue(m);
                    return (
                      <li key={m.id} className={`card ${st}`} data-testid="machine-card" data-state={st}>
                        <button className="card-main" onClick={() => setView({ name: 'machine', id: m.id })}>
                          <span className={`type-badge ${machineKind(m.type)}`}><MachineIcon kind={machineKind(m.type)} size={34} /></span>
                          <span className="card-text">
                            <b>{m.sample ? t('sample.name') : m.name}</b>
                            <span className="muted small">{m.sample ? `${typeLabel(m.type)} · ${t('home.sampleTag')}` : typeLabel(m.type)}</span>
                            <span className="card-status small">
                              {st === 'new' ? t('card.notEnrolled') : last ? t('card.last', { date: new Date(last.at).toLocaleDateString() }) : t('card.noChecks')}
                            </span>
                          </span>
                          <span className="card-flags">
                            {last && <span className={`pill ${last.verdict}`}><VerdictIcon verdict={last.verdict} size={16} />{t(VERDICT_KEY[last.verdict])}</span>}
                            {due && <span className="due" data-testid="due-flag">{t('card.due')}</span>}
                          </span>
                        </button>
                        {st === 'check' && <div className="hazard side" aria-hidden="true" />}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            <footer className="foot">
              {params.dev && <button className="link small" onClick={() => setView({ name: 'kit' })}>{t('home.kit')}</button>}
              <p className="muted small">{t('home.privacy')}</p>
            </footer>
          </div>
        )}
      </main>
    </div>
  );
}
