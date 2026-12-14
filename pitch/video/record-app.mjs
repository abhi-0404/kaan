// Record the app autodemo and compose the app scenes s04, s05, s06 (1920x1080, phone + animated captions).
//
//   node video/record-app.mjs                     record (needs `pnpm preview` on :4173) + compose
//   node video/record-app.mjs --compose-only      reuse the last recording in video/app-rec/
//   node video/record-app.mjs --fallback          skip the app: build from pitch/shots/*.png (or HTML mocks)
//   node video/record-app.mjs --base=http://localhost:4173 --scenes=s04_app_enrol_healthy,s06_app_verdict --jobs=3
//
// If the app is not reachable the script falls back automatically. Run from the pitch folder.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { HERE, PITCH, CLIPS, FPS, timeline, fileUrl, frames, startEncoder, probeDuration, pool } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const flag = (k) => args.includes('--' + k);
const BASE = opt('base', 'http://localhost:4173');
const JOBS = +opt('jobs', 3);
const REC = path.join(HERE, 'app-rec');
const SHOTS = path.join(PITCH, 'shots');
const TL = timeline();
const wanted = opt('scenes', '').split(',').filter(Boolean);
const scenes = TL.scenes.filter((s) => s.type === 'app' && (!wanted.length || wanted.includes(s.id)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Markers: first moment each selector is present in the page (epoch seconds). Edit here if the app markup changes.
const D = '[data-testid="screen-demo"]';
const MARKERS = {
  t1: `${D}[data-step="1"]`,
  t2L: `${D}[data-step="2"][data-stage="listen"]`,
  t2A: `${D}[data-step="2"][data-stage="analyse"]`,
  t3L: `${D}[data-step="3"][data-stage="listen"]`,
  t3R: `${D}[data-step="3"][data-stage="result"]`,
  t4L: `${D}[data-step="4"][data-stage="listen"]`,
  t4R: `${D}[data-step="4"][data-stage="result"]`,
  t5: `${D}[data-step="5"][data-stage="live"]`,
  done: `${D}[data-stage="done"]`,
};
// Used for any marker the page never showed (seconds from the first demo screen).
const DEFAULTS = { t1: 0, t2L: 2, t2A: 5, t3L: 6, t3R: 9.6, t4L: 14, t4R: 17.6, t5: 25, done: 32 };
const LANG_BTN = '.lang-switch button';

async function reachable() {
  try { const r = await fetch(BASE + '/', { signal: AbortSignal.timeout(4000) }); return r.ok; } catch { return false; }
}

// ------------------------------------------------------------------------------------------ recording
async function recordSession(browser, name, run) {
  const dir = path.join(REC, name);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-IN', reducedMotion: 'no-preference' });
  await ctx.addInitScript(`(() => {
    const sels = ${JSON.stringify(MARKERS)}; const M = (window.__mk = {});
    try { window.speechSynthesis.speak = () => {}; } catch (e) {}
    setInterval(() => { for (const k in sels) if (!(k in M) && document.querySelector(sels[k])) M[k] = Date.now() / 1000; }, 15);
  })();`);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`[rec ${name}] page error:`, e.message));
  const cdp = await ctx.newCDPSession(page);
  const ts = []; const writes = []; let n = 0; let size = null;
  cdp.on('Page.screencastFrame', (e) => {
    const i = n++;
    ts.push(e.metadata.timestamp);
    if (!size) size = [e.metadata.deviceWidth, e.metadata.deviceHeight];
    writes.push(fs.promises.writeFile(path.join(dir, `f${i}.jpg`), Buffer.from(e.data, 'base64')));
    cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
  const events = {};
  const now = () => Date.now() / 1000;
  await run(page, { events, now });
  await sleep(300);
  const mk = await page.evaluate(() => window.__mk).catch(() => ({}));
  await cdp.send('Page.stopScreencast').catch(() => {});
  await Promise.all(writes);
  await ctx.close();
  const meta = { name, frames: n, ts, markers: mk, events, size };
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta));
  const span = ts.length ? (ts[ts.length - 1] - ts[0]) : 0;
  console.log(`[rec ${name}] ${n} frames over ${span.toFixed(1)} s (${n && span ? (n / span).toFixed(1) : 0} fps avg), markers: ${Object.keys(mk).join(', ')}`);
  if (n < 30) throw new Error('screencast produced almost no frames');
  return meta;
}

async function recordAll() {
  const browser = await chromium.launch({ args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  try {
    // A: the full guided demo in English (s04 and s05)
    await recordSession(browser, 'A', async (page) => {
      await page.goto(`${BASE}/?autodemo=1&lang=en`);
      await page.waitForSelector(`${D}[data-stage="done"]`, { timeout: 120000 });
      await sleep(800);
    });
    // B: same demo, but switch the language on the Check now result: English, then Hindi, then Odia (s06)
    await recordSession(browser, 'B', async (page, { events, now }) => {
      await page.goto(`${BASE}/?autodemo=1&lang=en`);
      await page.waitForSelector(MARKERS.t4R, { timeout: 120000 });
      events.r = now();
      // let the explanation scroll into view (the demo does it about 2.6 s after the result)
      await sleep(2850);
      const clickLang = async (i, key) => { await page.locator(LANG_BTN).nth(i).click({ timeout: 4000 }); events[key] = now(); };
      await clickLang(1, 'hi');
      await sleep(1850);
      await clickLang(2, 'or');
      await sleep(1100); // stop before the demo moves on to the live view
    });
  } finally { await browser.close(); }
}

// ------------------------------------------------------------------------------------------ timing
function loadRec(name) {
  const dir = path.join(REC, name);
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  const t0 = meta.ts[0];
  const rel = meta.ts.map((x) => x - t0);
  const mk = {};
  const base = (meta.markers.t1 ?? t0) - t0;                 // seconds into the recording at which the demo started
  for (const k in DEFAULTS) mk[k] = meta.markers[k] != null ? meta.markers[k] - t0 : base + DEFAULTS[k];
  const ev = {}; for (const k in meta.events) ev[k] = meta.events[k] - t0;
  return { dir, meta, rel, mk, ev, end: rel[rel.length - 1] };
}
function makeRetime(anchors, { minSpeed = 0.6, limit = Infinity } = {}) {
  const a = [];
  for (const p of anchors) if (!a.length || (p[0] > a[a.length - 1][0] && p[1] > a[a.length - 1][1])) a.push(p);
  return (t) => {
    if (t <= a[0][0]) return a[0][1];
    for (let i = 0; i < a.length - 1; i++) {
      if (t < a[i + 1][0]) {
        const S = a[i + 1][1] - a[i][1], Dt = a[i + 1][0] - a[i][0];
        if (S < minSpeed * Dt) return Math.max(a[i][1], a[i + 1][1] - (a[i + 1][0] - t)); // short action: hold, then play at 1x so it lands on the event
        return a[i][1] + (t - a[i][0]) * (S / Dt);
      }
    }
    const L = a[a.length - 1]; return Math.min(limit, L[1] + (t - L[0]));
  };
}
const evl = (sc) => { const a = sc.app.events.map((x) => x.t_in_scene); if (a[0] > 0) a.unshift(0); return a; };
const evT = (sc, i) => evl(sc)[i];
function plansFromRecording(A, B) {
  const P = {};
  const sc = Object.fromEntries(TL.scenes.map((s) => [s.id, s]));
  { const s = sc.s04_app_enrol_healthy, m = A.mk;
    P[s.id] = { rec: A, retime: makeRetime([[0, Math.max(0, m.t1 - 0.05)], [evT(s, 1), m.t2L], [evT(s, 2), m.t2A + 0.5], [evT(s, 3), m.t3L], [evT(s, 4), m.t3R]], { limit: m.t4L - 0.15 }) }; }
  { const s = sc.s05_app_wobble_live, m = A.mk;
    const t3 = evT(s, 1), tv = evT(s, 3), tl = evT(s, 4);
    P[s.id] = { rec: A, retime: makeRetime([[0, Math.max(m.t3R + 0.3, m.t4L - t3)], [t3, m.t4L], [tv, m.t4R], [tl, m.t5], [s.duration, m.t5 + (s.duration - tl)]], { limit: A.end }) }; }
  { const s = sc.s06_app_verdict, m = B.mk, e = B.ev;
    const th = evT(s, 1), to = evT(s, 2);
    P[s.id] = { rec: B, retime: makeRetime([[0, Math.max(m.t4R, e.hi - th)], [th, e.hi + 0.05], [to, e.or + 0.05]], { limit: B.end }) }; }
  return P;
}
function frameAt(rec, s) {
  let lo = 0, hi = rec.rel.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (rec.rel[mid] <= s) lo = mid; else hi = mid - 1; }
  return lo;
}

// ------------------------------------------------------------------------------------------ fallback plans
function stillsPlan(s) {
  const shots = (n) => { const f = path.join(SHOTS, n + '.png'); return fs.existsSync(f) ? fileUrl(f) : null; };
  const e = evl(s);
  const lists = {
    s04_app_enrol_healthy: [['home-empty', 'home', 0, e[1]], ['demo-1-create', 'create', e[1], e[2]], ['demo-2-listening', 'listen', e[2], e[4]], ['demo-3-healthy', 'healthy', e[4], s.duration]],
    s05_app_wobble_live: [['demo-3-healthy', 'healthy', 0, e[1]], ['demo-2-listening', 'listen', e[1], e[3]], ['demo-4-check-now', 'check', e[3], e[4]], ['live-view', 'live', e[4], s.duration]],
    s06_app_verdict: [['result-check-now-explanation', 'explain', 0, e[1]], ['result-check-now-hindi-explanation', 'explain-hi', e[1], e[2]], ['result-check-now-odia-explanation', 'explain-or', e[2], s.duration]],
  }[s.id];
  const haveAll = lists.every(([f]) => shots(f));
  return { mode: haveAll ? 'stills' : 'mock', stills: lists.map(([f, mock, t0, t1]) => (haveAll ? { src: shots(f), t0, t1 } : { mock, t0, t1 })) };
}

// ------------------------------------------------------------------------------------------ compose
async function compose(sc, plan, P, browser) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`[${sc.id}] PAGE ERROR`, e.message));
  await page.addInitScript(`window.__TL = ${JSON.stringify(TL)}; window.__PLAN = ${JSON.stringify(plan)};`);
  await page.goto(fileUrl(path.join(HERE, 'app', 'app.html')) + `?scene=${sc.id}`);
  await page.waitForFunction('window.__ready === true', null, { timeout: 20000 });
  if (plan.mode !== 'frames') await page.evaluate(() => window.__decodeAll);
  const n = frames(sc.duration), out = path.join(CLIPS, sc.id + '.mp4');
  const enc = startEncoder(out, { crf: 14 });
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const t = i / FPS;
    let url = null;
    if (plan.mode === 'frames') { const s = P.retime(t); url = fileUrl(path.join(P.rec.dir, `f${frameAt(P.rec, s)}.jpg`)); }
    await page.evaluate(async ([tt, u]) => { if (u) await window.setFrame(u); window.seek(tt); }, [t, url]);
    await enc.write(await page.screenshot({ type: 'jpeg', quality: 92 }));
    if (i % 100 === 0) process.stdout.write(`[${sc.id}] ${i}/${n}\n`);
  }
  await enc.end(); await ctx.close();
  const p = await probeDuration(out);
  console.log(`[${sc.id}] ${plan.mode}: ${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${p.frames} frames, ${p.dur}s`);
}

// ------------------------------------------------------------------------------------------ main
let useApp = !flag('fallback');
if (useApp && !flag('compose-only')) {
  if (!(await reachable())) { console.log(`App not reachable at ${BASE}: building the fallback app scenes from pitch/shots/ (start 'pnpm preview' and re-run for the real recording).`); useApp = false; }
  else { try { await recordAll(); } catch (e) { console.log('Recording failed, falling back:', e.message); useApp = false; } }
}
if (useApp && flag('compose-only') && !fs.existsSync(path.join(REC, 'B', 'meta.json'))) { console.log('No recording in video/app-rec/, using fallback.'); useApp = false; }

let plans = {};
if (useApp) { const A = loadRec('A'), B = loadRec('B'); plans = plansFromRecording(A, B); console.log('markers A:', JSON.stringify(A.mk), 'B:', JSON.stringify(B.mk), 'events B:', JSON.stringify(B.ev)); }

const browser = await chromium.launch();
await pool(scenes, JOBS, async (sc) => {
  const plan = useApp ? { mode: 'frames' } : stillsPlan(sc);
  await compose(sc, plan, plans[sc.id], browser);
});
await browser.close();
console.log(useApp ? 'Composed from the real app recording.' : 'Composed from the FALLBACK (shots or mocks); re-run with the app up for the real recording.');
