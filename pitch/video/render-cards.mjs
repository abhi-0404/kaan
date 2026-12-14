// Render card scenes: node video/render-cards.mjs [sceneId ...] [--jobs=3] [--still=5.2] [--crf=14]
// Output: video/clips/<id>.mp4 (H.264, yuv420p, 30 fps, exact scene duration). Run from the pitch folder.
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { HERE, CLIPS, FPS, timeline, fileUrl, frames, startEncoder, probeDuration, pool } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const ids = args.filter((a) => !a.startsWith('--'));
const TL = timeline();
const cards = TL.scenes.filter((s) => s.type === 'card' && (!ids.length || ids.includes(s.id)));
const jobs = +opt('jobs', 3), still = opt('still', null), crf = +opt('crf', 14);
const page_url = fileUrl(path.join(HERE, 'cards', 'cards.html'));

const browser = await chromium.launch();
async function openScene(sc) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`[${sc.id}] PAGE ERROR`, e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log(`[${sc.id}] console`, m.text()); });
  await page.addInitScript(`window.__TL = ${JSON.stringify(TL)};`);
  await page.goto(`${page_url}?scene=${sc.id}`);
  await page.waitForFunction('window.__ready === true', null, { timeout: 20000 });
  return { ctx, page };
}

const t00 = Date.now();
await pool(cards, jobs, async (sc) => {
  const { ctx, page } = await openScene(sc);
  if (still != null) {
    for (const t of String(still).split(',')) {
      await page.evaluate((x) => window.seek(x), +t);
      const f = path.join(HERE, 'clips', '_stills'); fs.mkdirSync(f, { recursive: true });
      await page.screenshot({ path: path.join(f, `${sc.id}_${t}.png`) });
    }
    await ctx.close(); return;
  }
  const n = frames(sc.duration);
  const out = path.join(CLIPS, sc.id + '.mp4');
  const enc = startEncoder(out, { crf });
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await page.evaluate((t) => window.seek(t), i / FPS);
    await enc.write(await page.screenshot({ type: 'jpeg', quality: 92 }));
    if (i % 100 === 0) process.stdout.write(`[${sc.id}] ${i}/${n}\n`);
  }
  await enc.end();
  await ctx.close();
  const p = await probeDuration(out);
  console.log(`[${sc.id}] done ${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${p.frames} frames, ${p.dur}s`);
});
await browser.close();
console.log('total', ((Date.now() - t00) / 1000).toFixed(1), 's');
