// Build the Kaan deck: node deck/build.mjs (run from pitch/)
import { chromium } from 'playwright';
import pptxgen from 'pptxgenjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pitch = path.resolve(here, '..');
const shotsDir = path.join(pitch, 'shots');
const out = path.join(pitch, 'out', 'deck');
const slidesDir = path.join(out, 'slides');
fs.mkdirSync(slidesDir, { recursive: true });

const TITLES = [
  'Title', 'The problem', 'The insight', 'The product', 'The screens', 'The live view',
  'How it works', 'Honest engineering', 'Who pays', 'Why now, why it scales', 'Roadmap', 'Try it',
];

const NOTES = [
  'Kaan is the word for ear in Hindi and Odia. The idea: your phone hears a machine start to sound wrong before it breaks, with no sensor and no training. I built it solo for the small shops of Odisha.',
  'A borewell pump, a rice-mill motor or a shop fan fails and the shop loses days of work. A vibration sensor costs Rs 10,000 or more per machine, often more than the machine is worth, so small shops monitor nothing today.',
  'A good mechanic already diagnoses by ear: he knows the healthy sound and hears the change. And every machine already has a phone beside it. Kaan gives that phone the mechanic\'s ear.',
  'Three steps. Record 20 seconds while the machine is healthy, which becomes its own fingerprint. Check for 10 seconds on any later day. Read a verdict of Healthy, Watch or Check now in Odia, Hindi or English.',
  'This is the whole product on a phone: add a machine, enrol it, run a check. If you want to try it yourself without a fan, there is a sample fan button, clearly marked synthetic.',
  'This is the live view. The healthy fingerprint and the live sound are drawn together, and the bands that changed turn red. Tape a paper strip on one blade and the app calls out a wobble at the rotation rate, here around 20 Hz.',
  'The microphone feeds a Web Worker that computes 64 mel bands and a wobble spectrum. The score is measured against that machine\'s own noise floor, so no fixed threshold is needed. Audio never leaves the phone, and the AI only rewords the result, it never decides it.',
  'There are 60 unit tests and a Python reference that matches the TypeScript at three sample rates. On the public DCASE fan benchmark the method is near chance, and I show that openly: those clips hide subtle faults in factory noise, and Kaan targets clear changes. The sample fan in the app is labelled synthetic.',
  'The buyers are pump and motor dealers, rewinding shops and small workshops with 5 to 50 machines, at Rs 49 to 99 per machine per month, free for one machine. Serving cost is near zero because the signal processing runs on the phone, and one sensor\'s price buys more than eight years of Kaan at Rs 99.',
  'It runs in a browser tab: any Android phone with Chrome, three languages, a check scored in about a quarter of a second, and the whole app is about 75 kB gzipped. It installs from a link and works offline. Each new machine adds a phone\'s compute, not a server\'s.',
  'Today the app is live and open. Next is proving it on real fans and freezing the thresholds, with native speakers proofreading Hindi and Odia. Then a dealer dashboard and trend alerts, and later more languages and iPhone support.',
  'Try it in 30 seconds at kaan-nine.vercel.app: open the link, tap the sample fan, run a Healthy check and then an Imbalance check. The code is public at github.com/abhi-0404/kaan. I am Abhishek Kumar, and I built this solo.',
];

// ----- screenshots from pitch/shots -----
function listShots(prefix) {
  if (!fs.existsSync(shotsDir)) return [];
  return fs.readdirSync(shotsDir)
    .filter((f) => f.toLowerCase().startsWith(prefix) && f.toLowerCase().endsWith('.png'))
    .sort()
    .map((f) => pathToFileURL(path.join(shotsDir, f)).href);
}
// Hand-picked shots (fall back to prefix match if a named file is missing).
function pick(name, prefix) {
  const f = path.join(shotsDir, name);
  return fs.existsSync(f) ? [pathToFileURL(f).href] : listShots(prefix);
}
const SHOTS = {
  home: pick('home-machines.png', 'home'),
  result: pick('result-check-now.png', 'result'),
  live: pick('live-view.png', 'live'),
  demo: pick('result-check-now-odia.png', 'demo'),
};
console.log('shots found:', Object.fromEntries(Object.entries(SHOTS).map(([k, v]) => [k, v.length])));

// ----- render -----
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.addInitScript((s) => { window.__SHOTS = s; }, SHOTS);
await page.goto(pathToFileURL(path.join(here, 'slides.html')).href, { waitUntil: 'load' });
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
});
await page.waitForTimeout(300);

const count = await page.locator('section.slide').count();
for (let i = 0; i < count; i++) {
  const nn = String(i + 1).padStart(2, '0');
  await page.locator('section.slide').nth(i).screenshot({ path: path.join(slidesDir, `${nn}.png`) });
}
console.log(`rendered ${count} slides`);

await page.emulateMedia({ media: 'print' });
await page.pdf({ path: path.join(out, 'Kaan-HackOdisha6.pdf'), width: '1920px', height: '1080px', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
await browser.close();

// ----- pptx -----
const pptx = new pptxgen();
pptx.layout = 'LAYOUT_16x9';
pptx.title = 'Kaan: HackOdisha 6.0';
pptx.author = 'Abhishek Kumar';
for (let i = 0; i < count; i++) {
  const nn = String(i + 1).padStart(2, '0');
  const s = pptx.addSlide();
  s.addImage({ path: path.join(slidesDir, `${nn}.png`), x: 0, y: 0, w: '100%', h: '100%' });
  s.addNotes(NOTES[i] || '');
}
await pptx.writeFile({ fileName: path.join(out, 'Kaan-HackOdisha6.pptx') });

// ----- viewer -----
const imgs = Array.from({ length: count }, (_, i) => {
  const nn = String(i + 1).padStart(2, '0');
  return `<figure id="s${nn}"><img src="slides/${nn}.png" width="1920" height="1080" alt="Slide ${i + 1}: ${TITLES[i]}" ${i < 2 ? '' : 'loading="lazy"'}><figcaption><span>${nn} / ${String(count).padStart(2, '0')}</span><span>${TITLES[i]}</span></figcaption></figure>`;
}).join('\n');

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kaan: HackOdisha 6.0 pitch deck</title>
<meta name="description" content="Kaan hears a machine fail before it breaks. Pitch deck for HackOdisha 6.0.">
<meta property="og:title" content="Kaan: HackOdisha 6.0 pitch deck"><meta property="og:image" content="slides/01.png">
<style>
:root{--cream:#F4F1EA;--ink:#1C1F22;--steel:#5B6670;--rule:#D6D0C4;--yellow:#F2B705;--panel:#15181B;
--din:"Bahnschrift","DIN Condensed","Barlow Condensed","Arial Narrow","Helvetica Neue",sans-serif;
--body:"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;--mono:"Cascadia Mono",Consolas,"SF Mono",Menlo,monospace}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{background:var(--cream);color:var(--ink);font-family:var(--body);-webkit-font-smoothing:antialiased}
header{max-width:1400px;margin:0 auto;padding:clamp(24px,4vw,56px) clamp(16px,4vw,48px) 28px}
.top{display:flex;justify-content:space-between;font:500 12px/1 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--steel);padding-bottom:14px;border-bottom:1px solid var(--rule)}
h1{font-family:var(--din);font-weight:700;font-stretch:75%;font-size:clamp(72px,16vw,220px);line-height:.85;letter-spacing:-.02em;margin-top:clamp(20px,3vw,40px)}
.lead{font-family:var(--din);font-weight:600;font-stretch:78%;font-size:clamp(26px,4vw,52px);line-height:1;margin-top:clamp(14px,2vw,26px)}
.sub{font-size:clamp(16px,1.6vw,20px);color:var(--steel);margin-top:14px;max-width:640px;line-height:1.45}
.btns{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
a.b{font:600 14px/1 var(--mono);letter-spacing:.1em;text-transform:uppercase;text-decoration:none;color:var(--ink);padding:16px 22px;border:2px solid var(--ink);transition:background .15s,color .15s}
a.b:hover,a.b:focus-visible{background:var(--ink);color:var(--cream);outline:none}
a.b.p{background:var(--yellow);border-color:var(--ink)}
a.b.p:hover,a.b.p:focus-visible{background:var(--ink);color:var(--yellow)}
main{max-width:1400px;margin:0 auto;padding:0 clamp(16px,4vw,48px)}
figure{margin:0 0 clamp(24px,3vw,44px)}
figure img{display:block;width:100%;height:auto;background:#e8e3d6;box-shadow:0 0 0 1px var(--rule)}
figcaption{display:flex;justify-content:space-between;font:500 12px/1 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--steel);padding-top:10px}
footer{max-width:1400px;margin:0 auto;padding:12px clamp(16px,4vw,48px) 56px;font:500 12px/1.6 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--steel);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}
footer a{color:var(--ink)}
.stripe{height:18px;background:repeating-linear-gradient(-55deg,var(--yellow) 0 18px,var(--panel) 18px 36px);margin-top:8px}
</style></head>
<body>
<header>
<div class="top"><span>HackOdisha 6.0 / Solo build</span><span>${count} slides</span></div>
<h1>Kaan</h1>
<p class="lead">Hear a machine fail before it breaks.</p>
<p class="sub">Machine health by ear, for the small shops of Odisha. Pitch deck by Abhishek Kumar. Use the arrow keys to move between slides.</p>
<div class="btns">
<a class="b p" href="https://kaan-nine.vercel.app">Open the live app</a>
<a class="b" href="Kaan-HackOdisha6.pdf" download>Download PDF</a>
<a class="b" href="Kaan-HackOdisha6.pptx" download>Download PPTX</a>
<a class="b" href="https://github.com/abhi-0404/kaan">Repo</a>
</div>
<div class="stripe"></div>
</header>
<main>
${imgs}
</main>
<footer><span>Kaan, HackOdisha 6.0</span><span><a href="https://kaan-nine.vercel.app">kaan-nine.vercel.app</a></span></footer>
<script>
(function(){
  var figs=[].slice.call(document.querySelectorAll('figure'));
  function cur(){var y=window.scrollY+window.innerHeight*0.35,c=0;figs.forEach(function(f,i){if(f.offsetTop<=y)c=i;});return c;}
  document.addEventListener('keydown',function(e){
    var k=e.key,i=cur();
    if(k==='ArrowRight'||k==='ArrowDown'||k==='PageDown'||k===' '){if(i<figs.length-1){e.preventDefault();figs[i+1].scrollIntoView({block:'center'});}}
    else if(k==='ArrowLeft'||k==='ArrowUp'||k==='PageUp'){if(i>0){e.preventDefault();figs[i-1].scrollIntoView({block:'center'});}}
  });
})();
</script>
</body></html>`;
fs.writeFileSync(path.join(out, 'index.html'), html);

// guard: no long dashes anywhere in output text
const bad = new RegExp("[" + String.fromCharCode(0x2013) + String.fromCharCode(0x2014) + "]");
for (const f of [path.join(here, 'slides.html'), path.join(here, 'build.mjs'), path.join(out, 'index.html')]) {
  if (bad.test(fs.readFileSync(f, 'utf8'))) console.warn('WARNING: long dash found in', f);
}
console.log('done ->', out);
