// Screenshots of the built app (pnpm preview on :4173). Run from the pitch folder: node shots/capture.mjs
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const OUT = path.dirname(fileURLToPath(import.meta.url));
const BASE = 'http://localhost:4173';
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['microphone'], locale: 'en-IN',
});
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
const shot = (name, opts = {}) => page.screenshot({ path: path.join(OUT, `${name}.png`), ...opts });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T = (id) => `[data-testid="${id}"]`;

// 1. home, empty
await page.goto(`${BASE}/?lang=en`);
await page.waitForSelector(T('btn-try-demo'));
await sleep(400);
await shot('home-empty');

// 2. guided demo, step by step
await page.goto(`${BASE}/?autodemo=1&lang=en`);
const t0 = Date.now();
const at = async (name, sel) => { await page.waitForSelector(sel, { timeout: 60000 }); await sleep(900); await shot(name); console.log(name, ((Date.now() - t0) / 1000).toFixed(1), 's'); };
await at('demo-1-create', '[data-testid="screen-demo"][data-step="1"]');
await at('demo-2-listening', '[data-testid="screen-demo"][data-step="2"][data-stage="listen"]');
await at('demo-3-healthy', '[data-testid="screen-demo"][data-step="3"][data-stage="result"]');
await at('demo-4-check-now', '[data-testid="screen-demo"][data-step="4"][data-stage="result"]');
await page.evaluate(() => document.querySelector('[data-testid="explanation"]')?.scrollIntoView({ block: 'start' }));
await sleep(500);
await shot('demo-4-check-now-explanation');
await at('demo-5-live', '[data-testid="screen-demo"][data-step="5"][data-stage="live"]');
await sleep(2500);
await shot('live-view');
await page.waitForSelector('[data-stage="done"]', { timeout: 20000 });
console.log('demo done', ((Date.now() - t0) / 1000).toFixed(1), 's');
await shot('demo-6-done');

// 3. seed more machines (clones of the sample fingerprint) so the dashboard and history look real
await page.evaluate(async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('kaan'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const store = (mode) => db.transaction('machines', mode).objectStore('machines');
  const all = await new Promise((res) => { const r = store('readonly').getAll(); r.onsuccess = () => res(r.result); });
  const sample = all.find((m) => m.sample);
  const DAY = 86400000;
  const now = Date.now();
  const mk = (id, name, type, createdAt, checks) => ({ id, name, type, createdAt, fingerprint: sample.fingerprint, checks });
  const rec = (ratio, verdict, ago, i) => ({ ...sample.checks[0], id: `${verdict}${i}${ago}`, at: now - ago * DAY, ratio, S: ratio, verdict, source: 'mic' });
  const ms = [
    mk('seed1', 'Borewell pump 2', 'Water pump', now - 30 * DAY, [rec(0.9, 'healthy', 12, 1), rec(1.1, 'healthy', 9, 2), rec(1.3, 'healthy', 6, 3), rec(1.7, 'watch', 3, 4), rec(2.6, 'check', 0.2, 5)]),
    mk('seed2', 'Atta chakki motor', 'Flour mill', now - 40 * DAY, [rec(0.8, 'healthy', 20, 1), rec(1.0, 'healthy', 14, 2)]),
    mk('seed3', 'Shop cooler', 'Air cooler', now - 20 * DAY, [rec(0.7, 'healthy', 2, 1)]),
  ];
  for (const m of ms) await new Promise((res) => { const w = store('readwrite').put(m, m.id); w.onsuccess = () => res(); });
});

// 4. home with machines
await page.goto(`${BASE}/?lang=en`);
await page.waitForSelector(T('summary-strip'));
await sleep(500);
await shot('home-machines');

// 5. history
await page.locator(T('machine-card')).filter({ hasText: 'Borewell' }).locator('button.card-main').click();
await page.waitForSelector(T('screen-machine'));
await sleep(500);
await shot('machine-idle');
await page.locator(T('screen-history')).scrollIntoViewIfNeeded();
await page.evaluate(() => document.querySelector('[data-testid="screen-history"]')?.scrollIntoView({ block: 'start' }));
await sleep(500);
await shot('history');

// 6. sample machine results, English and Odia
async function sampleResult(lang, clip, name) {
  await page.goto(`${BASE}/?lang=${lang}`);
  await page.waitForSelector(T('summary-strip'));
  await page.locator(T('machine-card')).filter({ has: page.locator('b') }).last().waitFor();
  await page.evaluate(() => { [...document.querySelectorAll('[data-testid="machine-card"] .card-main')].find((b) => /ynthetic|कृत्रिम|କୃତ୍ରିମ/.test(b.textContent))?.click(); });
  await page.waitForSelector(T('btn-demo-imbalance'));
  await page.click(T(clip === 'healthy' ? 'btn-demo-healthy' : 'btn-demo-imbalance'));
  await page.waitForSelector(T('screen-result'), { timeout: 30000 });
  await sleep(1400);
  await shot(name);
  await page.evaluate(() => document.querySelector('[data-testid="explanation"]')?.scrollIntoView({ block: 'start' }));
  await sleep(300);
  await shot(`${name}-explanation`);
}
await sampleResult('en', 'healthy', 'result-healthy');
await sampleResult('en', 'imbalance', 'result-check-now');
await sampleResult('or', 'imbalance', 'result-check-now-odia');
await sampleResult('hi', 'imbalance', 'result-check-now-hindi');

// 7. add machine and the enrol room check (fake microphone)
await page.goto(`${BASE}/?lang=en`);
await page.click(T('btn-add-machine'));
await page.waitForSelector(T('screen-add'));
await page.fill(T('input-machine-name'), 'Workshop exhaust fan');
await shot('add-machine');
await page.click(T('btn-save-machine'));
await page.waitForSelector(T('btn-enrol'));
await sleep(400);
await shot('enrol-intro');
await page.click(T('btn-enrol'));
await page.waitForSelector(T('screen-recording'), { timeout: 15000 });
await sleep(900);
await shot('recording-room-check');
await page.waitForSelector(T('screen-ready'), { timeout: 15000 });
await shot('enrol-ready');
await page.click(T('btn-record-enrol'));
await page.waitForSelector(T('screen-recording'));
await sleep(3000);
await shot('recording');
await page.reload(); // abandon the take

// 8. more options open
await page.goto(`${BASE}/?lang=en`);
await page.locator(T('machine-card')).filter({ hasText: 'Borewell' }).locator('button.card-main').click();
await page.waitForSelector(T('more-options'));
await page.click(`${T('more-options')} summary`);
await sleep(300);
await shot('more-options');

await browser.close();
console.log('done');
