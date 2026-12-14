/* App scenes: phone (recording, stills or mock) on the right, animated captions on the left. */
(function () {
  const { E, tw, set, frame, h, svgEl, words, clamp, drift, rng } = K;
  const APP = {};
  window.APP = APP;
  const add = (p, html) => { const e = h(html); p.append(e); return e; };
  const riseIn = (el, t0, o = {}) => { set(el, { y: o.y == null ? 24 : o.y, o: 0, x: o.x || 0 }); tw(el, { y: 0, x: 0, o: 1 }, t0, o.d || 0.7); return el; };

  // ------------------------------------------------------------ mock screens (fallback of last resort)
  const MOCK = {
    head: (step, title) => `<div style="display:flex;align-items:center;gap:12px"><div style="width:34px;height:34px;border-radius:9px;background:#1C1F22"></div><b style="font:700 26px var(--din)">Kaan</b><div style="margin-left:auto;border:1px solid #1C1F22;border-radius:8px;padding:6px 10px;font-weight:700;font-size:14px">EN | हिं | ଓଡ଼ि</div></div><div style="margin-top:14px;display:inline-block;background:#1C1F22;color:#F2B705;font-weight:700;padding:6px 12px;border-radius:6px;font-size:15px">Sample (synthetic) fan</div><div style="display:flex;gap:6px;margin-top:14px">${[1, 2, 3, 4, 5].map((i) => `<i style="flex:1;height:7px;border-radius:4px;background:${i < step ? '#1C1F22' : i === step ? '#F2B705' : '#D6D0C4'}"></i>`).join('')}</div><div style="margin-top:12px;color:#B5523B;font-weight:800;font-size:14px;letter-spacing:.1em">STEP ${step} OF 5</div><div style="font:700 26px/1.15 var(--body);margin-top:4px">${title}</div>`,
    verdict: (c, word, line, extra) => `<div style="margin-top:26px;border:1px solid #D6D0C4;background:#fff;border-radius:16px;overflow:hidden"><div style="height:26px;background:repeating-linear-gradient(-45deg,#F2B705 0 14px,#15181B 14px 28px)"></div><div style="padding:20px;text-align:center"><div class="gz"></div><div style="font:800 46px var(--body);color:${c};margin-top:8px">${word}</div><div style="font-size:21px;margin-top:10px;line-height:1.3">${line}</div>${extra || ''}</div></div>`,
  };
  function mockInner(name) {
    switch (name) {
      case 'home': return MOCK.head(1, 'Adding a sample fan') + '<div style="margin-top:40px;font:700 30px var(--body)">Machines</div><div style="margin-top:14px;border:1px dashed #5B6670;border-radius:14px;padding:30px;text-align:center;color:#5B6670">No machines yet</div>';
      case 'create': return MOCK.head(1, 'A sample fan is added.') + '<div style="margin-top:40px;border:1px solid #D6D0C4;background:#fff;border-radius:14px;padding:22px"><b style="font-size:24px">Sample (synthetic) fan</b><div style="color:#5B6670;margin-top:6px">Fan, 0 checks</div></div>';
      case 'listen': return MOCK.head(2, 'Learning the healthy sound.') + '<div style="margin:60px auto 0;width:220px;height:220px;border-radius:50%;border:16px solid #D6D0C4;border-top-color:#1C1F22"></div><div style="text-align:center;font:600 30px var(--body);margin-top:20px">Listening</div>';
      case 'healthy': return MOCK.head(3, 'Check 1: the fan is healthy.') + MOCK.verdict('#2E7D32', 'Healthy', 'Sounds like when it was healthy.');
      case 'check': return MOCK.head(4, 'Check 2: a blade is out of balance.') + MOCK.verdict('#C62828', 'Check now', 'Sounds very different from when it was healthy.', '<div style="margin-top:16px;text-align:left;border-left:5px solid #B5523B;background:#F4F1EA;padding:12px;font-weight:600">The sound pulses 20 times a second.</div>');
      case 'explain-hi': return MOCK.head(4, 'Check 2: a blade is out of balance.') + '<div style="margin-top:26px;border:1px solid #D6D0C4;background:#fff;border-radius:16px;padding:20px;font-family:var(--indic)"><b style="font-size:30px">संभवतः असंतुलन</b><div style="font-size:22px;margin-top:10px;line-height:1.4">मशीन बंद करें, पंखुड़ियाँ साफ़ करें, बोल्ट कसें।</div></div>';
      case 'explain-or': return MOCK.head(4, 'Check 2: a blade is out of balance.') + '<div style="margin-top:26px;border:1px solid #D6D0C4;background:#fff;border-radius:16px;padding:20px;font-family:var(--indic)"><b style="font-size:30px">ସମ୍ଭବତଃ ଅସନ୍ତୁଳନ</b><div style="font-size:22px;margin-top:10px;line-height:1.4">ମେସିନ୍ ବନ୍ଦ କରନ୍ତୁ୤</div></div>';
      case 'explain': return MOCK.head(4, 'Check 2: a blade is out of balance.') + '<div style="margin-top:26px;border:1px solid #D6D0C4;background:#fff;border-radius:16px;padding:20px"><b style="font-size:30px">Likely imbalance</b><div style="font-size:22px;margin-top:10px;line-height:1.4">A rhythmic wobble at 20 Hz is much stronger than when it was healthy.</div></div>';
      case 'live': return `<div style="background:#15181B;margin:-18px -16px;height:932px;padding:40px 20px;color:#F4F1EA"><div style="border:1px solid #343a3f;border-radius:10px;padding:14px 16px;font:800 30px var(--body);color:#ee6a6a">Check now</div><div class="bz" style="margin-top:80px;height:300px"></div></div>`;
      default: return '';
    }
  }
  function mockEl(name) {
    const el = h(`<div class="mk"><div class="in">${mockInner(name)}</div></div>`);
    const gz = el.querySelector('.gz');
    if (gz) { const g = K.gauge(gz, { w: 340, h: 200, dark: false, th: 30 }); g.setValue(name === 'healthy' ? .6 : 2.7); gz.style.margin = '0 auto'; gz.style.width = '340px'; }
    const bz = el.querySelector('.bz');
    if (bz) { const s = svgEl('svg', { width: 390, height: 300 }, bz); const R = rng(5); for (let i = 0; i < 48; i++) { const hh = 40 + 150 * Math.exp(-Math.pow((i - 14) / 16, 2)) + R() * 14; const bad = [0, 1, 25, 26, 33].includes(i); svgEl('rect', { x: i * 8.1, y: 300 - hh * (bad ? 1.6 : 1), width: 6, height: hh * (bad ? 1.6 : 1), fill: bad ? '#e84a4a' : '#5B6670' }, s); } }
    return el;
  }

  // ------------------------------------------------------------ common layout
  function layout(ctx, stage, o) {
    const w = add(stage, '<div class="abs" style="inset:0"></div>');
    // faint spectrum strip (texture), behind everything
    const bgw = add(w, '<div class="abs" style="left:0;top:700px;width:1920px;height:380px"></div>');
    const bs = svgEl('svg', { width: 1920, height: 380, viewBox: '0 0 1920 380' }, bgw);
    const R = rng(31); const bars = [];
    for (let i = 0; i < 96; i++) bars.push([svgEl('rect', { x: i * 20, y: 380, width: 14, height: 0, fill: '#1c2125' }, bs), R(), .25 + .75 * Math.exp(-Math.pow((i - 30) / 26, 2))]);
    set(bgw, { o: 0 }); tw(bgw, { o: 1 }, .2, 1.2);
    frame((t) => bars.forEach(([r, ph, env], i) => { const hh = 40 + 250 * env * (.55 + .45 * Math.sin(t * (1.2 + ph) + i * .35 + ph * 9)); r.setAttribute('height', hh.toFixed(1)); r.setAttribute('y', (380 - hh).toFixed(1)); }));
    drift(bgw, { vx: -6 });
    // phone
    const phone = add(w, '<div class="phone"><div class="slit"></div><div class="scr"></div></div>');
    const scr = phone.querySelector('.scr');
    set(phone, { x: 120, o: 0, y: 24 }); tw(phone, { x: 0, o: 1, y: 0 }, ctx.wipeIn ? .35 : .1, .9);
    drift(phone, { vy: -1.2 });
    const plan = ctx.plan || { mode: 'frames' };
    if (plan.mode === 'frames') {
      const img = add(scr, '<img alt="">'); window.setFrame = async (url) => { if (img.__u === url) return; img.__u = url; img.src = url; try { await img.decode(); } catch (e) { /* ignore */ } };
    } else {
      window.setFrame = async () => {};
      const list = plan.stills || [];
      const imgs = [];
      for (const s of list) {
        let el;
        if (s.mock) el = mockEl(s.mock); else { el = h('<img alt="">'); el.src = s.src; }
        scr.append(el); imgs.push([el, s]);
      }
      const pending = imgs.filter(([e]) => e.tagName === 'IMG').map(([e]) => e.decode().catch(() => {}));
      window.__decodeAll = Promise.all(pending);
      imgs.forEach(([el, s], k) => {
        const last = k === imgs.length - 1, first = k === 0;
        el.style.transformOrigin = '50% 0%';
        set(el, { o: first ? 1 : 0, s: 1 });
        if (!first) tw(el, { o: 1 }, s.t0 - .12, .3, E.lin);
        if (!last) tw(el, { o: 0 }, s.t1 + .18, .05, E.lin);
        tw(el, { s: [1, 1.06], y: [0, -(s.pan == null ? 16 : s.pan)] }, s.t0 - .12, Math.max(.5, (last ? ctx.dur : s.t1 + .2) - s.t0 + .12), E.lin);
      });
    }
    // left column
    const hd = add(w, `<div class="abs din nw" style="left:120px;top:132px;font-size:${o.hsize || 112}px;line-height:.95;color:#F4F1EA">${o.headline}</div>`);
    const t0 = ctx.wipeIn ? .55 : .3;
    words(hd, { t0, stagger: .1 });
    const sb = add(w, `<div class="abs body" style="left:122px;top:${o.subTop || 262}px;font-size:34px;color:#A9A69D">${o.subline}</div>`); riseIn(sb, t0 + .5, { y: 14 });
    return { w, phone, scr, t0 };
  }
  function stepper(w, rows, top = 372, pitch = 88) {
    const els = rows.map((r, i) => {
      const y = top + i * pitch;
      const row = add(w, `<div class="abs" style="left:120px;top:${y}px;width:1060px;height:${pitch}px"></div>`);
      const rule = add(row, '<div class="abs" style="left:0;top:0;width:1060px;height:1px;background:#343a3f;transform-origin:left"></div>');
      const num = add(row, `<div class="abs mono" style="left:0;top:28px;color:#F2B705;font-weight:700;font-size:20px">0${i + 1}</div>`);
      const tt = add(row, `<div class="abs din row-t" style="left:80px;top:14px;font-size:54px;line-height:1;color:#F4F1EA">${r.title}</div>`);
      set(rule, { sx: 0 }); tw(rule, { sx: 1 }, r.t, .8);
      set(num, { o: 0, x: -14 }); tw(num, { o: 1, x: 0 }, r.t + .05, .5);
      set(tt, { o: 0, y: 22 }); tw(tt, { o: 1, y: 0 }, r.t + .1, .7);
      if (i < rows.length - 1) tw(tt, { o: .5 }, rows[i + 1].t + .1, .5);
      return { row, tt };
    });
    return els;
  }
  function callout(w, t0, o) { // {color, word, line, tEnd, top}
    const c = add(w, `<div class="abs" style="left:120px;top:${o.top || 780}px;width:1060px;height:128px;background:${o.bg || '#1b1f23'};border-left:10px solid ${o.color};padding:16px 30px;display:flex;flex-direction:column;justify-content:center"><div class="mono" style="color:${o.color};font-weight:700">${o.tag}</div><div class="din" style="font-size:66px;line-height:1.02;color:${o.fg || '#F4F1EA'}">${o.word}<span style="font-size:34px;color:${o.sub || '#A9A69D'};font-stretch:100%;font-family:var(--body);font-weight:400;margin-left:22px">${o.line || ''}</span></div></div>`);
    set(c, { o: 0, x: -40 }); tw(c, { o: 1, x: 0 }, t0, .7);
    if (o.tEnd) tw(c, { o: 0, y: 10 }, o.tEnd, .35, E.inout);
    return c;
  }
  function label(w, text, t0) {
    const l = add(w, `<div class="abs mono" style="left:120px;top:934px;color:#F2B705;font-weight:700;border:2px solid #F2B705;padding:6px 14px;font-size:16px">${text}</div>`);
    riseIn(l, t0, { y: 10 }); return l;
  }
  const evl = (sc) => { const a = sc.app.events.map((x) => x.t_in_scene); if (a[0] > 0) a.unshift(0); return a; };

  // ------------------------------------------------------------ s04
  APP.s04_app_enrol_healthy = { dark: true, section: 'The app', build(ctx, stage) {
    const { w } = layout(ctx, stage, { headline: 'Try it: <span class="yl">a sample fan</span>', subline: ctx.on.subline });
    const e = evl(ctx.sc);
    stepper(w, [{ t: e[1], title: 'Add a sample fan' }, { t: e[2], title: 'Learn its healthy sound' }, { t: e[3], title: 'Check it, 10 seconds' }]);
    callout(w, e[4], { color: '#4fb356', tag: 'Verdict', word: 'HEALTHY', line: 'Matches its own fingerprint', top: 790 });
    label(w, ctx.on.label, .9);
  } };
  // ------------------------------------------------------------ s05
  APP.s05_app_wobble_live = { dark: true, section: 'The app', build(ctx, stage) {
    const { w } = layout(ctx, stage, { headline: 'Add <span class="yl">a wobble</span>', subline: ctx.on.subline });
    const e = evl(ctx.sc);   // 0, 3.3, 5.4, 8, 11, 12.4, 13.5
    const rows = stepper(w, [{ t: .6, title: 'Same fan, wobble added' }, { t: e[1], title: 'Check it again' }, { t: e[3], title: 'Verdict: likely imbalance' }, { t: e[4], title: 'Live view' }]);
    // red band chips on the live row
    const sv = svgEl('svg', { width: 220, height: 40, viewBox: '0 0 220 40', style: 'position:absolute;left:820px;top:20px' }, rows[3].row);
    const sfx = ctx.sfx.filter((s) => s.type === 'blip').map((s) => s.t);
    const bt = sfx.length ? sfx : [e[5], e[5] + .3, e[5] + .6, e[5] + .9];
    bt.forEach((t, i) => { const r = svgEl('rect', { x: i * 54, y: 4, width: 44, height: 32, fill: '#3a4046' }, sv); const r2 = svgEl('rect', { x: i * 54, y: 4, width: 44, height: 32, fill: '#C62828' }, sv); set(r2, { o: 0, s: .6 }); tw(r2, { o: 1, s: 1 }, t, .25, E.pop); });
    const c1 = callout(w, e[3], { color: '#ee6a6a', tag: 'Verdict', word: 'CHECK NOW', line: 'Likely imbalance', top: 790, tEnd: e[6] - .1 });
    callout(w, e[6], { color: '#F2B705', tag: 'Live view', word: 'WOBBLE AT 20 Hz', line: 'Changed bands in red', top: 790 });
    label(w, ctx.on.label, .9);
  } };
  // ------------------------------------------------------------ s06
  APP.s06_app_verdict = { dark: true, section: 'The app', build(ctx, stage) {
    const { w } = layout(ctx, stage, { headline: 'Answer in <span class="yl">your language</span>', subline: ctx.on.subline, hsize: 104 });
    const tH = ctx.sfx.find((s) => s.type === 'click').t;                 // switch to Hindi
    const tO = ctx.sfx.filter((s) => s.type === 'click')[1].t;            // switch to Odia
    const vs = ctx.lines.find((l) => l.key === 'v');
    const langs = [['EN', 'English', 'Segoe UI', 0, 0], ['हिंदी', 'Hindi', 'Nirmala UI', tH, 1], ['ଓଡீ', 'Odia', 'Nirmala UI', tO, 2]];
    langs[2][0] = 'ଓଡ଼ିଆ';
    const cards = langs.map(([glyph, name, ff, t, k]) => {
      const c = add(w, `<div class="abs" style="left:${120 + k * 356}px;top:372px;width:336px;height:168px;border:2px solid #343a3f;padding:20px 24px"><div class="abs" style="left:-2px;top:-2px;right:-2px;bottom:-2px;background:#F2B705"></div><div style="position:relative;font:600 58px/1.1 '${ff}';color:#F4F1EA">${glyph}</div><div class="mono" style="position:relative;margin-top:12px;color:#8D979F;font-weight:700">${name}</div></div>`);
      return { c, on: c.firstElementChild, t, k };
    });
    cards.forEach(({ c, on, t, k }, i) => {
      set(c, { o: 0, y: 24 }); tw(c, { o: 1, y: 0 }, .8 + i * .15, .7);
      set(on, { o: k === 0 ? 1 : 0 });
      const next = cards[i + 1];
      if (k > 0) tw(on, { o: 1 }, t, .25, E.lin);
      if (next) tw(on, { o: 0 }, next.t, .25, E.lin);
    });
    // text colour flips for active card (frame fn)
    frame((t) => cards.forEach(({ c, t: ts, k }, i) => { const nx = cards[i + 1]; const active = t >= ts - .01 && (!nx || t < nx.t); c.children[1].style.color = active ? '#15181B' : '#F4F1EA'; c.children[2].style.color = active ? '#15181B' : '#8D979F'; c.style.borderColor = active ? '#F2B705' : '#343a3f'; }));
    // Hindi voice-over caption
    const hi = add(w, `<div class="abs" style="left:120px;top:590px;width:1060px;height:260px;background:#1b1f23;border-left:10px solid #F2B705;padding:20px 30px"><div class="mono" style="color:#F2B705;font-weight:700;display:flex;align-items:center;gap:14px"><svg width="46" height="22" viewBox="0 0 46 22" id="spk"></svg>Read aloud in Hindi</div><div class="indic" style="font-size:50px;line-height:1.3;margin-top:10px;color:#F4F1EA">संभवतः असंतुलन।</div><div class="indic" style="font-size:34px;line-height:1.35;margin-top:6px;color:#A9A69D">मशीन बंद करें, पंखुड़ियाँ साफ़ करें, बोल्ट कसें।</div></div>`);
    set(hi, { o: 0, x: -40 }); tw(hi, { o: 1, x: 0 }, vs.s, .7); tw(hi, { o: 0, y: -10 }, tO - .3, .4, E.inout);
    const sp = hi.querySelector('#spk'); const bars = []; for (let i = 0; i < 6; i++) bars.push(svgEl('rect', { x: i * 8, y: 8, width: 5, height: 6, fill: '#F2B705' }, sp));
    frame((t) => bars.forEach((b, i) => { const on = t >= vs.s && t <= vs.e; const hh = on ? 5 + 16 * Math.abs(Math.sin(t * 9 + i * 1.7)) : 4; b.setAttribute('height', hh.toFixed(1)); b.setAttribute('y', (11 - hh / 2).toFixed(1)); }));
    // Odia on screen after the Hindi voice
    const od = add(w, `<div class="abs" style="left:120px;top:590px;width:1060px;height:260px;background:#1b1f23;border-left:10px solid #ee6a6a;padding:20px 30px"><div class="mono" style="color:#ee6a6a;font-weight:700">Odia, on screen</div><div class="indic" style="font-size:56px;line-height:1.3;margin-top:10px;color:#F4F1EA">ସମ୍ଭବତଃ ଅସନ୍ତୁଳନ</div><div class="indic" style="font-size:34px;line-height:1.35;margin-top:6px;color:#A9A69D">ମେସିନ୍ ବନ୍ଦ କରନ୍ତୁ।</div></div>`);
    set(od, { o: 0, x: -40 }); tw(od, { o: 1, x: 0 }, tO + .1, .7);
    label(w, ctx.on.label, .9);
  } };
})();
