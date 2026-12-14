/* Card scenes. Each builds into #stage using time constants from the timeline (ctx). */
(function () {
  const { E, tw, set, frame, h, svgEl, words, count, clamp, drift, rng } = K;
  const S = {};
  window.SCENES = S;
  const add = (p, html) => { const e = h(html); p.append(e); return e; };
  const hz = (w, hh) => K.hazardSvg(w, hh, 'hz' + Math.random().toString(36).slice(2, 7));
  const fmtInt = (v) => Math.round(v).toLocaleString('en-US');
  const pushIn = (el, dur, amt = 0.035) => { set(el, { s: 1 }); tw(el, { s: 1 + amt }, 0, dur, E.lin); };
  const riseIn = (el, t0, o = {}) => { set(el, { y: o.y == null ? 28 : o.y, o: 0, x: o.x || 0 }); tw(el, { y: 0, x: 0, o: 1 }, t0, o.d || 0.75); return el; };

  // ---------------------------------------------------------------- s01 hook (dark)
  S.s01_hook = { dark: true, section: 'The problem', build(ctx, stage) {
    const w = add(stage, '<div class="abs" style="inset:0"></div>'); pushIn(w, ctx.dur, 0.045);
    const l1 = add(w, '<div class="abs din nw" style="left:116px;top:178px;font-size:196px;line-height:.92;color:#F4F1EA">A pump fails.</div>');
    const l2 = add(w, '<div class="abs din nw" style="left:116px;top:360px;font-size:196px;line-height:.92;color:#F2B705">Days lost.</div>');
    words(l1, { t0: ctx.sents[0].s, stagger: .12 });
    words(l2, { t0: ctx.sents[1].s + 0.05, stagger: .12 });
    const m1 = add(w, `<div class="abs mono" style="left:120px;top:628px;display:flex;align-items:center;gap:16px;color:#A9A69D;font-weight:600"><span id="rd" style="width:14px;height:14px;border-radius:50%;background:#C62828;display:inline-block"></span>${ctx.on.items[0].text}</div>`);
    riseIn(m1, ctx.items[0] + 0.1, { y: 16 });
    const rd = m1.querySelector('#rd');
    frame((t) => { const k = 0.5 + 0.5 * Math.sin(t * 6); rd.style.opacity = (0.4 + 0.6 * k).toFixed(2); });
    const rule = add(w, '<div class="abs" style="left:120px;top:690px;width:900px;height:1px;background:#343a3f;transform-origin:left"></div>');
    set(rule, { sx: 0 }); tw(rule, { sx: 1 }, 0.9, 1.0);
    const sub = add(w, '<div class="abs din" style="left:120px;top:730px;font-size:78px;line-height:1;color:#F4F1EA">Sensors cost <span style="color:#ee6a6a">Rs 10,000+</span><br>per machine</div>');
    words(sub, { t0: ctx.items[1] + .05, stagger: .09 });
    const m2 = add(w, `<div class="abs mono" style="left:120px;top:935px;color:#8D979F">${ctx.on.items[1].text}</div>`); riseIn(m2, ctx.items[1] + .4, { y: 10 });
    // pump
    const pump = add(w, '<div class="abs" style="left:1170px;top:200px;width:620px;height:540px"></div>');
    const sv = svgEl('svg', { width: 620, height: 540, viewBox: '0 0 620 540' }, pump);
    const g = svgEl('g', {}, sv);
    svgEl('rect', { x: 30, y: 452, width: 560, height: 26, fill: '#2c3135' }, g);
    svgEl('rect', { x: 60, y: 290, width: 250, height: 162, rx: 10, fill: '#1e2327', stroke: '#3a4046', 'stroke-width': 3 }, g);
    for (let i = 0; i < 8; i++) svgEl('line', { x1: 86 + i * 28, y1: 306, x2: 86 + i * 28, y2: 436, stroke: '#3a4046', 'stroke-width': 4 }, g);
    svgEl('rect', { x: 310, y: 346, width: 50, height: 50, fill: '#3a4046' }, g);
    svgEl('rect', { x: 420, y: 150, width: 56, height: 110, fill: '#20262a', stroke: '#5B6670', 'stroke-width': 5 }, g);
    svgEl('rect', { x: 408, y: 140, width: 80, height: 16, fill: '#5B6670' }, g);
    svgEl('rect', { x: 548, y: 322, width: 72, height: 56, fill: '#20262a', stroke: '#5B6670', 'stroke-width': 5 }, g);
    svgEl('circle', { cx: 448, cy: 350, r: 112, fill: '#1b1f23', stroke: '#8D979F', 'stroke-width': 7 }, g);
    svgEl('circle', { cx: 448, cy: 350, r: 84, fill: 'none', stroke: '#343a3f', 'stroke-width': 3 }, g);
    const imp = svgEl('g', {}, g);
    for (let i = 0; i < 6; i++) svgEl('path', { d: 'M448 350 Q 478 322 518 338', fill: 'none', stroke: '#8D979F', 'stroke-width': 9, 'stroke-linecap': 'round', transform: `rotate(${i * 60} 448 350)` }, imp);
    svgEl('circle', { cx: 448, cy: 350, r: 20, fill: '#8D979F' }, g);
    svgEl('circle', { cx: 448, cy: 350, r: 7, fill: '#15181B' }, g);
    const dotRing = svgEl('circle', { cx: 536, cy: 262, r: 18, fill: 'none', stroke: '#C62828', 'stroke-width': 3 }, g);
    const dot = svgEl('circle', { cx: 536, cy: 262, r: 12, fill: '#C62828' }, g);
    set(dot, { s: 0 }); tw(dot, { s: 1 }, 0.4, 0.4, E.pop);
    const hit = ctx.sents[0].s;
    frame((t) => {
      const a = t < hit ? 900 * t : 900 * hit + 80 * (1 - Math.exp(-(t - hit) / 0.12));
      imp.setAttribute('transform', `rotate(${a.toFixed(2)} 448 350)`);
      const jx = t < hit ? 1.2 * Math.sin(t * 90) : (t < hit + 1 ? 7 * Math.sin((t - hit) * 70) * Math.exp(-(t - hit) * 7) : 0);
      g.setAttribute('transform', `translate(${jx.toFixed(2)} 0)`);
      const k = t < hit ? 0 : ((t - hit) * 1.6) % 1;
      dotRing.setAttribute('r', (14 + 26 * k).toFixed(1)); dotRing.setAttribute('opacity', t < hit ? 0 : (1 - k).toFixed(2));
    });
    drift(pump, { vy: -3 });
    // calendar
    const cal = add(w, '<div class="abs" style="left:1170px;top:780px;width:620px;height:190px"></div>');
    const cs = svgEl('svg', { width: 620, height: 190, viewBox: '0 0 620 190' }, cal);
    const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const xs = [];
    days.forEach((d, i) => {
      const x = i * 104;
      svgEl('rect', { x, y: 34, width: 92, height: 92, fill: 'none', stroke: '#343a3f', 'stroke-width': 2 }, cs);
      const tx = svgEl('text', { x: x + 46, y: 22, 'text-anchor': 'middle', 'font-size': 15, fill: '#8D979F', 'letter-spacing': 2 }, cs); tx.textContent = d;
      const l1s = svgEl('line', { x1: x + 22, y1: 56, x2: x + 70, y2: 104, stroke: '#ee6a6a', 'stroke-width': 7, 'stroke-linecap': 'round' }, cs);
      const l2s = svgEl('line', { x1: x + 70, y1: 56, x2: x + 22, y2: 104, stroke: '#ee6a6a', 'stroke-width': 7, 'stroke-linecap': 'round' }, cs);
      [l1s, l2s].forEach((l) => { l.setAttribute('stroke-dasharray', '70'); l.setAttribute('stroke-dashoffset', '70'); });
      xs.push([l1s, l2s]);
    });
    const dayT = (i) => ctx.sents[1].s + 0.1 + i * 0.36;
    const lab = svgEl('text', { x: 0, y: 176, 'font-size': 17, fill: '#A9A69D', 'letter-spacing': 3 }, cs);
    frame((t) => {
      let n = 0;
      xs.forEach(([a, b], i) => {
        const p = clamp((t - dayT(i)) / 0.3);
        a.setAttribute('stroke-dashoffset', (70 * (1 - clamp(p * 2))).toFixed(1));
        b.setAttribute('stroke-dashoffset', (70 * (1 - clamp(p * 2 - 1))).toFixed(1));
        if (p >= 1) n++;
      });
      lab.textContent = 'DAYS OF WORK LOST: ' + n;
    });
    // price tag stamp
    const tag = add(w, '<div class="abs" style="left:1190px;top:150px;width:470px;height:190px;background:#B5523B;padding:22px 30px;color:#F4F1EA"><div style="position:absolute;left:-14px;top:78px;width:28px;height:28px;border-radius:50%;background:#15181B"></div><div class="mono" style="color:#F2D6CC;font-weight:600">One sensor, one machine</div><div class="din" style="font-size:120px;line-height:1;margin-top:6px"><span id="pc">Rs 0</span></div></div>');
    set(tag, { o: 0, s: 1.7, r: -14 }); tw(tag, { o: 1, s: 1, r: -5 }, ctx.items[1], 0.32, K.bez(.2, .9, .25, 1));
    const pc = tag.querySelector('#pc'); frame((t) => { pc.textContent = 'Rs ' + fmtInt(10000 * E.k(clamp((t - ctx.items[1] - 0.15) / 0.9))) + '+'; });
    const hs = add(stage, `<div class="abs" style="left:0;bottom:4px;width:1920px;height:26px">${hz(1920, 26)}</div>`);
    set(hs, { y: 30 }); tw(hs, { y: 0 }, 0.5, 0.8);
  } };

  // ---------------------------------------------------------------- s02 insight (light)
  S.s02_insight = { section: 'The insight', build(ctx, stage) {
    const w = add(stage, '<div class="abs" style="inset:0"></div>'); pushIn(w, ctx.dur, 0.03);
    const hd = add(w, '<div class="abs din" style="left:120px;top:150px;font-size:176px;line-height:.92">Every machine<br>has a phone</div>');
    words(hd, { t0: ctx.sents[0].s, stagger: .1 });
    const sb = add(w, '<div class="abs body" style="left:122px;top:520px;font-size:40px;color:#5B6670">Mechanics listen. Your phone can too.</div>'); riseIn(sb, ctx.sents[0].s + 0.9, { y: 18 });
    const row = add(w, '<div class="abs" style="left:0;top:600px;width:1920px;height:360px"></div>');
    const sv = svgEl('svg', { width: 1920, height: 360, viewBox: '0 0 1920 360' }, row);
    svgEl('line', { x1: 120, y1: 250, x2: 1800, y2: 250, stroke: '#D6D0C4', 'stroke-width': 1 }, sv);
    const ear = svgEl('g', { transform: 'translate(120 60)' }, sv); const eg = svgEl('g', {}, ear);
    svgEl('path', { d: 'M40 120 C34 40 120 10 160 62 C196 108 160 140 138 164 C124 180 122 204 98 212 C70 222 46 204 50 180', fill: 'none', stroke: '#1C1F22', 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, eg);
    svgEl('path', { d: 'M92 112 C86 76 130 66 138 100 C144 128 110 134 104 158', fill: 'none', stroke: '#1C1F22', 'stroke-width': 7, 'stroke-linecap': 'round' }, eg);
    set(eg, { o: 0, y: 20 }); tw(eg, { o: 1, y: 0 }, ctx.sents[0].s + .2, .7);
    const mot = svgEl('g', { transform: 'translate(780 90)' }, sv); const mg = svgEl('g', {}, mot);
    svgEl('rect', { x: 0, y: 40, width: 230, height: 126, rx: 10, fill: '#EFEBE1', stroke: '#1C1F22', 'stroke-width': 5 }, mg);
    for (let i = 0; i < 6; i++) svgEl('line', { x1: 28 + i * 34, y1: 56, x2: 28 + i * 34, y2: 150, stroke: '#1C1F22', 'stroke-width': 4 }, mg);
    svgEl('rect', { x: 230, y: 84, width: 40, height: 38, fill: '#1C1F22' }, mg);
    svgEl('rect', { x: -14, y: 166, width: 258, height: 18, fill: '#1C1F22' }, mg);
    set(mg, { o: 0, y: 20 }); tw(mg, { o: 1, y: 0 }, ctx.sents[0].s + .2, .7);
    const ph = svgEl('g', { transform: 'translate(1480 30)' }, sv); const pg = svgEl('g', {}, ph);
    svgEl('rect', { x: 2, y: 2, width: 132, height: 232, rx: 26, fill: '#F4F1EA', stroke: '#1C1F22', 'stroke-width': 6 }, pg);
    svgEl('rect', { x: 46, y: 18, width: 44, height: 9, rx: 4.5, fill: '#1C1F22' }, pg);
    svgEl('circle', { cx: 68, cy: 208, r: 8, fill: '#F2B705', stroke: '#1C1F22', 'stroke-width': 3 }, pg);
    const eq = []; for (let i = 0; i < 9; i++) eq.push(svgEl('rect', { x: 20 + i * 11, y: 120, width: 6, height: 20, fill: '#1C1F22' }, pg));
    const tp = ctx.sents[1].s;
    set(pg, { o: 0, y: 24, s: .9 }); tw(pg, { o: 1, y: 0, s: 1 }, tp + .05, .6, E.pop);
    frame((t) => { eq.forEach((r, i) => { const a = clamp((t - tp - .5) / .5); const hh = 8 + a * (14 + 44 * Math.abs(Math.sin(t * 7 + i * 1.3)) * Math.exp(-Math.pow((i - 4) / 4, 2) * .6)); r.setAttribute('height', hh.toFixed(1)); r.setAttribute('y', (130 - hh / 2).toFixed(1)); }); });
    const wl = svgEl('path', { fill: 'none', stroke: '#1C1F22', 'stroke-width': 3.5, 'stroke-linejoin': 'round' }, sv);
    const wr = svgEl('path', { fill: 'none', stroke: '#B5523B', 'stroke-width': 3.5, 'stroke-linejoin': 'round' }, sv);
    const wave = (path, xa, xb, head, amp, ph0, t, fq) => {
      const pts = []; const n = 120;
      for (let i = 0; i <= n; i++) {
        const u = i / n; const x = xa + (xb - xa) * u; if (Math.abs(x - xa) > Math.abs(head - xa)) break;
        const env = Math.sin(Math.PI * Math.min(1, u * 1.2)) * (1 - 0.25 * u) * amp;
        const y = 175 + env * (Math.sin(u * fq - t * 14 + ph0) * .75 + Math.sin(u * fq * 2.3 - t * 9) * .25); pts.push(x.toFixed(1) + ',' + y.toFixed(1));
      }
      path.setAttribute('d', pts.length > 1 ? 'M' + pts.join(' L') : '');
    };
    frame((t) => {
      const a = clamp((t - (ctx.sents[0].s + .5)) / 1.3); const head = 760 - (760 - 330) * E.inout(a); wave(wl, 760, 330, head, 52, 0, t, 60);
      const b = clamp((t - (tp + .35)) / 1.1); const hr = 1050 + (1470 - 1050) * E.inout(b); wave(wr, 1050, 1470, hr, 52, 1, t, 44);
    });
    const c1 = add(w, `<div class="abs" style="left:120px;top:880px"><div class="mono" style="color:#1C1F22;font-weight:600">01 / ${ctx.on.items[0].text}</div></div>`); riseIn(c1, ctx.items[0] + .6, { y: 12 });
    const c2 = add(w, `<div class="abs" style="left:1280px;top:880px"><div class="mono" style="color:#B5523B;font-weight:600">02 / ${ctx.on.items[1].text}</div></div>`); riseIn(c2, ctx.items[1] + .3, { y: 12 });
  } };

  // ---------------------------------------------------------------- s03 product
  S.s03_product = { section: 'The product', build(ctx, stage) {
    const w = add(stage, '<div class="abs" style="inset:0"></div>'); pushIn(w, ctx.dur, 0.02);
    const hd = add(w, '<div class="abs din nw" style="left:120px;top:130px;font-size:136px;line-height:.95">Record. Check. <span class="steel">Understand.</span></div>');
    words(hd, { t0: ctx.sents[0].s, stagger: .16 });
    const sb = add(w, '<div class="abs mono" style="left:124px;top:290px;color:#1C1F22;font-weight:600">Kaan turns the phone into a health check / three steps, no sensor</div>'); riseIn(sb, ctx.sents[0].s + 1.3, { y: 12 });
    const times = ctx.items;
    const tits = ['Record it once,<br>while healthy', 'Check any time,<br>10 seconds', 'A plain answer in<br>your language'];
    const tags = ['Step 01 / Enrol / 20 s', 'Step 02 / Check / 10 s', 'Step 03 / Verdict / EN, HI, OR'];
    const marker = add(w, '<div class="abs" style="left:92px;top:360px;width:10px;height:150px;background:#F2B705"></div>');
    set(marker, { o: 0 });
    for (let i = 0; i < 3; i++) {
      const top = 360 + i * 216, t0 = times[i];
      const rule = add(w, `<div class="abs" style="left:120px;top:${top - 18}px;width:1680px;height:2px;background:#1C1F22;transform-origin:left"></div>`); set(rule, { sx: 0 }); tw(rule, { sx: 1 }, t0 - 0.1, 0.9);
      const num = add(w, `<div class="abs din" style="left:120px;top:${top - 4}px;font-size:196px;line-height:.82;color:#F2B705">0${i + 1}</div>`); set(num, { o: 0, x: -30 }); tw(num, { o: 1, x: 0 }, t0, .7);
      const tt = add(w, `<div class="abs din" style="left:430px;top:${top + 6}px;font-size:76px;line-height:.98">${tits[i]}</div>`); words(tt, { t0: t0 + .1, stagger: .09 });
      const tg = add(w, `<div class="abs mono" style="left:430px;top:${top + 166}px;color:#5B6670">${tags[i]}</div>`); riseIn(tg, t0 + .5, { y: 10 });
      const ic = add(w, `<div class="abs" style="left:1380px;top:${top - 2}px;width:420px;height:170px"></div>`); set(ic, { o: 0, x: 40, s: .9 }); tw(ic, { o: 1, x: 0, s: 1 }, t0 + .15, .8);
      const sv = svgEl('svg', { width: 420, height: 170, viewBox: '0 0 420 170' }, ic);
      if (i === 0) {
        svgEl('rect', { x: 150, y: 10, width: 54, height: 92, rx: 27, fill: '#EFEBE1', stroke: '#1C1F22', 'stroke-width': 6 }, sv);
        svgEl('path', { d: 'M126 84 a51 51 0 0 0 102 0', fill: 'none', stroke: '#1C1F22', 'stroke-width': 6, 'stroke-linecap': 'round' }, sv);
        svgEl('line', { x1: 177, y1: 135, x2: 177, y2: 158, stroke: '#1C1F22', 'stroke-width': 6 }, sv); svgEl('line', { x1: 148, y1: 158, x2: 206, y2: 158, stroke: '#1C1F22', 'stroke-width': 6, 'stroke-linecap': 'round' }, sv);
        const bs = []; for (let k = 0; k < 7; k++) bs.push(svgEl('rect', { x: 250 + k * 18, y: 60, width: 9, height: 20, fill: '#F2B705' }, sv));
        frame((t) => bs.forEach((b, k) => { const a = clamp((t - t0 - .4) / .4); const hh = 10 + a * 70 * Math.abs(Math.sin(t * 6 + k * .9) * .7 + Math.sin(t * 3.1 + k) * .3); b.setAttribute('height', hh.toFixed(1)); b.setAttribute('y', (80 - hh / 2).toFixed(1)); }));
      } else if (i === 1) {
        svgEl('rect', { x: 164, y: 4, width: 36, height: 12, fill: '#1C1F22' }, sv);
        svgEl('circle', { cx: 182, cy: 90, r: 66, fill: '#EFEBE1', stroke: '#D6D0C4', 'stroke-width': 12 }, sv);
        const arcp = svgEl('circle', { cx: 182, cy: 90, r: 66, fill: 'none', stroke: '#1C1F22', 'stroke-width': 12, transform: 'rotate(-90 182 90)', 'stroke-dasharray': '415', 'stroke-dashoffset': '415' }, sv);
        const hand = svgEl('line', { x1: 182, y1: 90, x2: 182, y2: 40, stroke: '#B5523B', 'stroke-width': 6, 'stroke-linecap': 'round' }, sv);
        svgEl('circle', { cx: 182, cy: 90, r: 8, fill: '#1C1F22' }, sv);
        const num2 = svgEl('text', { x: 290, y: 106, 'font-size': 56, 'font-weight': 600, fill: '#1C1F22' }, sv);
        frame((t) => { const p = clamp((t - t0 - .3) / 3.0); arcp.setAttribute('stroke-dashoffset', (415 * (1 - p)).toFixed(1)); hand.setAttribute('transform', `rotate(${(p * 360).toFixed(1)} 182 90)`); num2.textContent = (10 * p).toFixed(0) + ' s'; });
      } else {
        const chips = [['EN', 0, 'Segoe UI'], ['हिं', 1, 'Nirmala UI'], ['ଓଡ଼ି', 2, 'Nirmala UI']];
        chips.forEach(([tx, k, ff]) => {
          const g = svgEl('g', {}, sv);
          svgEl('rect', { x: 10 + k * 134, y: 28, width: 120, height: 78, fill: k === 0 ? '#1C1F22' : '#EFEBE1', stroke: '#1C1F22', 'stroke-width': 3 }, g);
          const te = svgEl('text', { x: 70 + k * 134, y: 80, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: k === 0 ? '#F4F1EA' : '#1C1F22' }, g); te.setAttribute('style', `font-family:'${ff}'`); te.textContent = tx;
          set(g, { o: 0, y: 14 }); tw(g, { o: 1, y: 0 }, t0 + .4 + k * .18, .6);
        });
        const nw = svgEl('g', {}, sv);
        svgEl('rect', { x: 10, y: 122, width: 388, height: 40, fill: '#F4F1EA', stroke: '#C62828', 'stroke-width': 3 }, nw);
        const t2 = svgEl('text', { x: 24, y: 150, 'font-size': 17, 'font-weight': 700, fill: '#C62828', 'letter-spacing': 1.2 }, nw); t2.textContent = 'CHECK NOW / LIKELY IMBALANCE';
        set(nw, { o: 0, y: 10 }); tw(nw, { o: 1, y: 0 }, t0 + 1.0, .6);
      }
      if (i === 0) { tw(marker, { o: 1 }, t0, .3); }
      tw(marker, { y: i * 216 }, t0, .7, E.k);
    }
  } };

  // ---------------------------------------------------------------- s07 how
  S.s07_how = { section: 'How it works', build(ctx, stage) {
    const w = add(stage, '<div class="abs" style="inset:0"></div>'); pushIn(w, ctx.dur, 0.02);
    const hd = add(w, '<div class="abs din nw" style="left:120px;top:130px;font-size:126px;line-height:.95">Audio stays <span class="steel">on the phone.</span></div>');
    words(hd, { t0: ctx.sents[0].s, stagger: .1 });
    const br = add(w, '<div class="abs" style="left:120px;top:330px;width:1680px;height:34px"></div>');
    const brl = add(br, '<div class="abs" style="left:0;top:14px;width:1680px;height:2px;background:#1C1F22;transform-origin:left"></div>'); set(brl, { sx: 0 }); tw(brl, { sx: 1 }, .8, 1.2);
    const lab = add(br, '<div class="abs mono" style="left:0;top:0;height:30px;width:276px;background:#F2B705;color:#1C1F22;font-weight:700;letter-spacing:.14em;padding:5px 14px">All on the phone</div>'); set(lab, { o: 0 }); tw(lab, { o: 1 }, .8, .5);
    const nodes = [['01', 'Phone mic', 'Web Audio, AudioWorklet', 'Echo cancel and auto gain are switched off.'], ['02', 'FFT, 64 bands', 'Web Worker, mel bands', 'Loudness removed, only the shape of the sound kept.'], ['03', 'Own noise floor', 'Enrol take split in half', 'One half scored against the other, per machine.'], ['04', 'Wobble check', 'Envelope, 2 to 60 Hz', 'Catches imbalance a phone mic cannot hear directly.'], ['05', 'Verdict', 'Cut-offs 1.5x and 2x', 'Healthy, Watch or Check now.']];
    const reveal = [ctx.items[0], ctx.items[0] + .6, ctx.items[1], ctx.items[2], ctx.items[2] + 1.0];
    const nw = 296, gap = 50, y0 = 400;
    nodes.forEach((n, i) => {
      const x = 120 + i * (nw + gap), last = i === 4, t0 = reveal[i];
      const box = add(w, `<div class="abs" style="left:${x}px;top:${y0}px;width:${nw}px;height:320px;background:${last ? '#1C1F22' : '#EFEBE1'};border:1.5px solid ${last ? '#1C1F22' : '#D6D0C4'}"></div>`);
      add(box, `<div class="abs mono" style="left:22px;top:16px;font-size:18px;color:${last ? '#F2B705' : '#5B6670'}">${n[0]}</div>`);
      add(box, `<div class="abs din nw" style="left:22px;top:48px;font-size:44px;line-height:1;color:${last ? '#F4F1EA' : '#1C1F22'}">${n[1]}</div>`);
      add(box, `<div class="abs mono" style="left:22px;top:104px;font-size:14px;letter-spacing:.08em;color:${last ? '#A9A69D' : '#5B6670'}">${n[2]}</div>`);
      add(box, `<div class="abs" style="left:22px;top:140px;width:252px;font-size:19px;line-height:1.35;color:${last ? '#D9D5CB' : '#1C1F22'}">${n[3]}</div>`);
      const bar = add(box, '<div class="abs" style="left:-1.5px;top:-1.5px;width:296px;height:6px;background:#F2B705;transform-origin:left"></div>'); set(bar, { sx: 0 }); tw(bar, { sx: 1 }, t0 + .1, .6);
      set(box, { o: .22, y: 16 }); tw(box, { o: 1, y: 0 }, t0, .7);
      if (i > 0) { const ar = add(w, `<div class="abs" style="left:${x - gap + 4}px;top:${y0 + 150}px;width:${gap - 8}px;height:24px"><svg width="${gap - 8}" height="24" viewBox="0 0 ${gap - 8} 24"><line x1="0" y1="12" x2="${gap - 10}" y2="12" stroke="#1C1F22" stroke-width="3"/><path d="M${gap - 22} 4 L${gap - 10} 12 L${gap - 22} 20" fill="none" stroke="#1C1F22" stroke-width="3"/></svg></div>`); set(ar, { o: 0, x: -10 }); tw(ar, { o: 1, x: 0 }, t0 - .1, .5); }
      const vz = svgEl('svg', { width: 252, height: 70, viewBox: '0 0 252 70', style: 'position:absolute;left:22px;top:228px' }, box);
      if (i === 0) { const pl = svgEl('polyline', { fill: 'none', stroke: '#1C1F22', 'stroke-width': 2.2 }, vz); frame((t) => { let p = ''; for (let k = 0; k <= 126; k++) { const a = clamp((t - t0) / .5); p += (k * 2) + ',' + (35 + a * 28 * (Math.sin(k / 3 + t * 12) * .6 + Math.sin(k / 1.4 - t * 7) * .3 + Math.sin(k * 7.1 + t) * .1) * Math.sin(Math.PI * k / 126 + .3)).toFixed(1) + ' '; } pl.setAttribute('points', p); }); }
      if (i === 1 || i === 2) {
        const bars = []; for (let k = 0; k < 36; k++) bars.push(svgEl('rect', { x: k * 7, y: 40, width: 5, height: 20, fill: '#1C1F22' }, vz));
        const fl = i === 2 ? svgEl('polyline', { fill: 'none', stroke: '#B5523B', 'stroke-width': 3, 'stroke-dasharray': '6 4' }, vz) : null;
        const baseH = (k) => 10 + 46 * Math.exp(-Math.pow((k - 9) / 12, 2));
        frame((t) => {
          const a = clamp((t - t0) / .5); const room = i === 2 ? 1 + .55 * clamp((t - t0 - 2.2) / .8) : 1; let fp = '';
          bars.forEach((b, k) => { const hh = a * baseH(k) * room * (.85 + .15 * Math.sin(t * 8 + k * 1.7)); b.setAttribute('height', hh.toFixed(1)); b.setAttribute('y', (66 - hh).toFixed(1)); if (fl) fp += (k * 7 + 2.5) + ',' + (66 - (baseH(k) * room * 1.12 + 4)).toFixed(1) + ' '; });
          if (fl) fl.setAttribute('points', fp);
        });
      }
      if (i === 3) { const pl = svgEl('polyline', { fill: 'none', stroke: '#1C1F22', 'stroke-width': 2 }, vz); const env = svgEl('polyline', { fill: 'none', stroke: '#B5523B', 'stroke-width': 3 }, vz); frame((t) => { let p = '', q = ''; const a = clamp((t - t0) / .5); for (let k = 0; k <= 126; k++) { const m = .55 + .45 * Math.sin(k / 126 * Math.PI * 4 - t * 3); p += (k * 2) + ',' + (35 + a * 26 * m * Math.sin(k * 1.3 - t * 20)).toFixed(1) + ' '; q += (k * 2) + ',' + (35 - a * 26 * m).toFixed(1) + ' '; } pl.setAttribute('points', p); env.setAttribute('points', q); }); }
      if (i === 4) {
        [['#2E7D32', 'Healthy', 0], ['#E08A00', 'Watch', 1], ['#C62828', 'Check now', 2]].forEach(([c, tx, k]) => {
          const g = svgEl('g', {}, vz); svgEl('rect', { x: k * 86, y: 8, width: 78, height: 54, fill: c, opacity: k === 2 ? 1 : .35 }, g);
          const te = svgEl('text', { x: k * 86 + 39, y: 40, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: '#F4F1EA', 'letter-spacing': .5 }, g); te.textContent = tx.toUpperCase();
        });
      }
    });
    const tl = ctx.sents[3].s;
    const lock = add(w, `<div class="abs" style="left:${120 + 296 - 44}px;top:${y0 - 30}px;width:72px;height:72px;border-radius:50%;background:#F2B705;border:3px solid #1C1F22"><svg width="66" height="66" viewBox="0 0 72 72"><rect x="22" y="33" width="28" height="22" fill="#1C1F22"/><path d="M27 33 v-8 a9 9 0 0 1 18 0 v8" fill="none" stroke="#1C1F22" stroke-width="5"/><circle cx="36" cy="44" r="3.4" fill="#F2B705"/></svg></div>`);
    set(lock, { o: 0, s: .3, r: -20 }); tw(lock, { o: 1, s: 1, r: 0 }, tl, .5, E.pop);
    const vx = 120 + 4 * (nw + gap);
    const ai = add(w, `<div class="abs" style="left:${vx - 330}px;top:${y0 + 320 + 36}px;width:${330 + nw}px;height:86px;border:2px dashed #B5523B;padding:12px 20px"><div class="mono" style="color:#B5523B;font-size:16px">Optional / numbers only, no audio</div><div class="din" style="font-size:36px;margin-top:4px">AI: rewords the answer only</div></div>`);
    const aiLine = add(w, `<div class="abs" style="left:${vx + nw / 2}px;top:${y0 + 320}px;width:0;height:36px;border-left:2.5px dashed #B5523B"></div>`);
    const tai = tl + 2.9;
    set(ai, { o: 0, y: 14 }); tw(ai, { o: 1, y: 0 }, tai, .7); set(aiLine, { o: 0 }); tw(aiLine, { o: 1 }, tai - .1, .4);
    const caps = ctx.on.items.map((it, i) => add(w, `<div class="abs" style="left:120px;top:780px;width:1100px"><div class="mono" style="color:#1C1F22;font-weight:600">0${i + 1} / 04</div><div class="din" style="font-size:78px;margin-top:10px;line-height:1">${it.text.replace('. AI only rewords.', '.<br><span class="lat">AI only rewords.</span>')}</div></div>`));
    caps.forEach((c, i) => {
      set(c, { o: 0, y: 22 }); tw(c, { o: 1, y: 0 }, ctx.items[i], .6);
      if (i < caps.length - 1) tw(c, { o: 0, y: -18 }, ctx.items[i + 1] - .15, .3, E.inout);
    });
  } };

  // ---------------------------------------------------------------- s08 honest
  S.s08_honest = { section: 'Honest engineering', build(ctx, stage) {
    const w = add(stage, '<div class="abs" style="inset:0"></div>'); pushIn(w, ctx.dur, 0.02);
    const hd = add(w, '<div class="abs din nw" style="left:120px;top:130px;font-size:126px;line-height:.95">Tested. <span class="steel">Honest about limits.</span></div>');
    words(hd, { t0: ctx.sents[0].s, stagger: .12 });
    const t60 = ctx.items[0], tpar = ctx.items[1], tnote = ctx.items[2];
    const ml = add(w, '<div class="abs mono" style="left:124px;top:330px;color:#1C1F22;font-weight:600">Unit tests</div>'); riseIn(ml, t60 - .4, { y: 10 });
    const big = add(w, '<div class="abs din" style="left:112px;top:352px;font-size:300px;line-height:.85;color:#1C1F22"><span id="n60">0</span></div>');
    set(big, { o: 0, y: 40 }); tw(big, { o: 1, y: 0 }, t60 - .1, .5);
    count(big.querySelector('#n60'), t60, 1.3, 0, 60);
    const tk = add(w, '<div class="abs" style="left:520px;top:400px;width:140px;height:140px"><svg width="140" height="140" viewBox="0 0 140 140"><circle cx="70" cy="70" r="62" fill="none" stroke="#2E7D32" stroke-width="10"/><path id="tkp" d="M38 72 L62 96 L104 48" fill="none" stroke="#2E7D32" stroke-width="12" stroke-linecap="square"/></svg></div>');
    const tkp = tk.querySelector('#tkp'); tkp.setAttribute('stroke-dasharray', '120'); frame((t) => tkp.setAttribute('stroke-dashoffset', (120 * (1 - E.k(clamp((t - t60 - 1.2) / .5)))).toFixed(1)));
    set(tk, { o: 0, s: .8 }); tw(tk, { o: 1, s: 1 }, t60 + 1.1, .5, E.pop);
    const sl = add(w, '<div class="abs body" style="left:124px;top:628px;font-size:32px">unit tests pass</div>'); riseIn(sl, t60 + .9, { y: 12 });
    const pb = add(w, '<div class="abs" style="left:860px;top:330px;width:940px;height:300px;border:2px solid #1C1F22;padding:24px 30px"></div>');
    add(pb, '<div class="mono" style="color:#1C1F22;font-weight:700">Python parity / same maths, two languages</div>');
    const rows = add(pb, '<div style="margin-top:20px"></div>');
    const mk = (lab) => { const r = add(rows, `<div style="display:flex;align-items:center;gap:22px;height:84px"><div class="mono" style="width:150px;color:#1C1F22;font-weight:600">${lab}</div><div class="v"></div></div>`); const sv = svgEl('svg', { width: 560, height: 70, viewBox: '0 0 560 70' }, r.querySelector('.v')); const R = rng(77); const hs = []; for (let k = 0; k < 56; k++) hs.push(.2 + .8 * Math.exp(-Math.pow((k - 18) / 16, 2)) * (.7 + R() * .3)); const bs = hs.map((v, k) => svgEl('rect', { x: k * 10, y: 70, width: 7, height: 0, fill: '#1C1F22' }, sv)); return { bs, hs }; };
    const a = mk('TypeScript'), b = mk('Python');
    const ok = add(pb, '<div class="abs mono" style="right:30px;bottom:22px;color:#2E7D32;font-weight:700;border:2px solid #2E7D32;padding:6px 14px">Match</div>');
    set(pb, { o: 0, y: 26 }); tw(pb, { o: 1, y: 0 }, tpar - .3, .7);
    set(ok, { o: 0, s: .8 }); tw(ok, { o: 1, s: 1 }, tpar + 1.6, .4, E.pop);
    frame((t) => { [a, b].forEach((r, q) => r.bs.forEach((e, k) => { const p = clamp((t - (tpar + .1 + q * .5) - k * .012) / .5); const hh = 66 * r.hs[k] * E.k(p); e.setAttribute('height', hh.toFixed(1)); e.setAttribute('y', (70 - hh).toFixed(1)); })); });
    const note = add(w, '<div class="abs" style="left:120px;top:690px;width:1680px;height:270px;background:#EAE5D9;border-left:10px solid #B5523B;padding:28px 40px"></div>');
    add(note, '<div class="mono" style="color:#B5523B;font-weight:700">DCASE 2020 fan data / public factory-noise benchmark</div>');
    const nt = add(note, '<div class="din" style="font-size:92px;margin-top:14px;line-height:.98;width:880px">Close to chance.<br>Reported, not hidden.</div>');
    words(nt, { t0: tnote + .2, stagger: .1 });
    set(note, { o: 0, y: 30 }); tw(note, { o: 1, y: 0 }, tnote - .1, .8);
    const au = add(note, '<div class="abs" style="left:900px;top:36px;width:760px;height:210px"></div>');
    const sv = svgEl('svg', { width: 760, height: 210, viewBox: '0 0 760 210' }, au);
    const X = (v) => (v - .4) / .4 * 700;
    for (let v = .4; v <= .801; v += .1) { svgEl('line', { x1: X(v), y1: 36, x2: X(v), y2: 160, stroke: '#D6D0C4', 'stroke-width': 1.5 }, sv); const tx = svgEl('text', { x: X(v), y: 188, 'text-anchor': 'middle', 'font-size': 16, fill: '#5B6670' }, sv); tx.textContent = v.toFixed(1); }
    const kb = svgEl('rect', { x: X(.48), y: 52, width: X(.65) - X(.48), height: 34, fill: '#B5523B' }, sv);
    const bb = svgEl('rect', { x: X(.54), y: 108, width: X(.73) - X(.54), height: 34, fill: '#5B6670' }, sv);
    const t1 = svgEl('text', { x: X(.5) + 12, y: 44, 'font-size': 17, 'font-weight': 700, fill: '#1C1F22', 'letter-spacing': 1, style: 'paint-order:stroke;stroke:#EAE5D9;stroke-width:6px' }, sv); t1.textContent = 'KAAN 0.48 TO 0.65';
    const t2 = svgEl('text', { x: X(.54), y: 102, 'font-size': 17, 'font-weight': 700, fill: '#1C1F22', 'letter-spacing': 1, style: 'paint-order:stroke;stroke:#EAE5D9;stroke-width:6px' }, sv); t2.textContent = 'OFFICIAL BASELINE 0.54 TO 0.73';
    svgEl('line', { x1: X(.5), y1: 24, x2: X(.5), y2: 164, stroke: '#1C1F22', 'stroke-width': 3 }, sv);
    const ct = svgEl('text', { x: X(.5), y: 16, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: '#1C1F22', 'letter-spacing': 2 }, sv); ct.textContent = 'CHANCE';
    [kb, bb].forEach((e, i) => { e.style.transformOrigin = 'left center'; e.style.transformBox = 'fill-box'; set(e, { sx: 0 }); tw(e, { sx: 1 }, tnote + .5 + i * .3, .8); });
  } };

  // ---------------------------------------------------------------- s09 pays
  S.s09_pays = { section: 'Who pays', build(ctx, stage) {
    const w = add(stage, '<div class="abs" style="inset:0"></div>'); pushIn(w, ctx.dur, 0.02);
    const hd = add(w, '<div class="abs din nw" style="left:120px;top:130px;font-size:132px;line-height:.95">Dealers pay, <span class="steel">per machine.</span></div>');
    words(hd, { t0: ctx.sents[0].s, stagger: .14 });
    const [td, tr, tf, tp, tc] = ctx.items;
    const chip = (y, t0, tagt, title) => { const c = add(w, `<div class="abs" style="left:120px;top:${y}px;width:600px;height:150px;border:2px solid #1C1F22;background:#EFEBE1;padding:22px 28px"><div class="mono" style="color:#B5523B;font-weight:700">${tagt}</div><div class="din" style="font-size:54px;margin-top:8px;line-height:1">${title}</div></div>`); set(c, { o: 0, x: -50 }); tw(c, { o: 1, x: 0 }, t0, .8); return c; };
    chip(330, td, 'Buyer 01', 'Pump and motor dealers');
    chip(510, tr, 'Buyer 02', 'Motor rewinding shops');
    const ar = add(w, '<div class="abs" style="left:740px;top:330px;width:200px;height:330px"></div>');
    const asv = svgEl('svg', { width: 200, height: 330, viewBox: '0 0 200 330' }, ar);
    const p1 = svgEl('path', { d: 'M0 75 C90 75 90 165 190 165', fill: 'none', stroke: '#1C1F22', 'stroke-width': 3 }, asv);
    const p2 = svgEl('path', { d: 'M0 255 C90 255 90 165 190 165', fill: 'none', stroke: '#1C1F22', 'stroke-width': 3 }, asv);
    const ah = svgEl('path', { d: 'M176 153 L192 165 L176 177', fill: 'none', stroke: '#1C1F22', 'stroke-width': 3 }, asv);
    [[p1, td + .4], [p2, tr + .4]].forEach(([p, t0]) => { p.setAttribute('stroke-dasharray', '400'); frame((t) => p.setAttribute('stroke-dashoffset', (400 * (1 - E.k(clamp((t - t0) / .8)))).toFixed(1))); });
    set(ah, { o: 0 }); tw(ah, { o: 1 }, tr + 1, .3);
    const gridL = 1000, gridT = 330, cw = 190, ch = 150, gp = 24;
    for (let i = 0; i < 8; i++) {
      const col = i % 4, row = Math.floor(i / 4), x = gridL + col * (cw + gp), y = gridT + row * (ch + 30);
      const free = i === 0;
      const m = add(w, `<div class="abs" style="left:${x}px;top:${y}px;width:${cw}px;height:${ch}px;border:2px solid ${free ? '#1C1F22' : '#D6D0C4'};background:${free ? '#F2B705' : '#EFEBE1'}"></div>`);
      const sv = svgEl('svg', { width: cw - 4, height: 84, viewBox: '0 0 186 84', style: 'position:absolute;left:0;top:14px' }, m);
      const kind = i % 3; const c = '#1C1F22';
      if (kind === 0) { svgEl('rect', { x: 36, y: 30, width: 60, height: 36, fill: 'none', stroke: c, 'stroke-width': 4 }, sv); svgEl('circle', { cx: 122, cy: 48, r: 22, fill: 'none', stroke: c, 'stroke-width': 4 }, sv); svgEl('rect', { x: 28, y: 68, width: 130, height: 6, fill: c }, sv); }
      if (kind === 1) { svgEl('rect', { x: 40, y: 22, width: 106, height: 44, rx: 6, fill: 'none', stroke: c, 'stroke-width': 4 }, sv); for (let k = 0; k < 4; k++) svgEl('line', { x1: 62 + k * 20, y1: 30, x2: 62 + k * 20, y2: 58, stroke: c, 'stroke-width': 3 }, sv); svgEl('rect', { x: 30, y: 68, width: 126, height: 6, fill: c }, sv); }
      if (kind === 2) { svgEl('circle', { cx: 93, cy: 40, r: 30, fill: 'none', stroke: c, 'stroke-width': 4 }, sv); for (let k = 0; k < 3; k++) svgEl('path', { d: 'M93 40 L93 16', stroke: c, 'stroke-width': 7, 'stroke-linecap': 'round', transform: `rotate(${k * 120} 93 40)` }, sv); svgEl('rect', { x: 60, y: 76, width: 66, height: 5, fill: c }, sv); }
      const lb = add(m, `<div class="mono" style="position:absolute;left:0;right:0;bottom:14px;text-align:center;font-size:15px;font-weight:700;color:#1C1F22">M-0${i + 1}</div>`);
      set(m, { o: 0, y: 24 }); tw(m, { o: 1, y: 0 }, td + .5 + i * .22, .6);
      if (free) { const f = add(m, '<div class="mono" style="position:absolute;left:-2px;top:-34px;background:#1C1F22;color:#F2B705;font-weight:700;padding:5px 14px;white-space:nowrap">1 machine free</div>'); set(f, { o: 0, y: 10 }); tw(f, { o: 1, y: 0 }, tf, .4, E.pop); frame((t) => { lb.textContent = t >= tf ? 'FREE' : 'M-01'; }); }
      else { const pr = add(m, '<div class="mono" style="position:absolute;right:-2px;top:-30px;background:#B5523B;color:#F4F1EA;font-weight:700;padding:4px 10px;font-size:15px;white-space:nowrap">Rs 49-99</div>'); set(pr, { o: 0, y: 8 }); tw(pr, { o: 1, y: 0 }, tp + (i - 1) * .12, .4); }
    }
    const bd = add(w, '<div class="abs" style="left:1000px;top:690px;width:800px;height:262px;background:#1C1F22;padding:26px 40px;color:#F4F1EA"><div class="mono" style="color:#F2B705;font-weight:700">Price</div><div class="din" style="font-size:150px;line-height:1;margin-top:6px"><span class="yl">Rs <span id="pa">0</span>-<span id="pb">0</span></span></div><div class="mono" style="color:#A9A69D;margin-top:4px">per machine per month</div></div>');
    set(bd, { o: 0, s: 1.12, y: 16 }); tw(bd, { o: 1, s: 1, y: 0 }, tp, .5, K.bez(.2, .9, .25, 1));
    count(bd.querySelector('#pa'), tp + .1, .9, 0, 49); count(bd.querySelector('#pb'), tp + .1, 1.1, 0, 99);
    const ln = add(w, '<div class="abs" style="left:120px;top:780px;width:760px"><div style="height:2px;background:#1C1F22;transform-origin:left" id="r9"></div><div class="mono" style="margin-top:16px;color:#2E7D32;font-weight:700">Cost to serve</div><div class="din" style="font-size:66px;margin-top:6px;line-height:1">Near zero.<br><span class="steel">It runs on the phone.</span></div></div>');
    const r9 = ln.querySelector('#r9'); set(r9, { sx: 0 }); tw(r9, { sx: 1 }, tc - .1, .8);
    [...ln.children].slice(1).forEach((k, i) => { set(k, { o: 0, y: 18 }); tw(k, { o: 1, y: 0 }, tc + .1 + i * .15, .7); });
  } };

  // ---------------------------------------------------------------- s10 close (dark)
  S.s10_close = { dark: true, section: 'Close', build(ctx, stage) {
    const w = add(stage, '<div class="abs" style="inset:0"></div>'); pushIn(w, ctx.dur, 0.03);
    const wv = add(w, '<div class="abs" style="left:0;top:0;width:1920px;height:1080px"></div>');
    const sv = svgEl('svg', { width: 1920, height: 1080, viewBox: '0 0 1920 1080' }, wv);
    const ps = []; for (let i = 0; i < 6; i++) ps.push(svgEl('path', { fill: 'none', stroke: i === 2 ? '#3a4046' : '#2c3135', 'stroke-width': i === 2 ? 3 : 2 }, sv));
    set(wv, { o: 0 }); tw(wv, { o: 1 }, 0.2, 1.4);
    frame((t) => ps.forEach((p, i) => { let d = ''; for (let x = 0; x <= 1920; x += 16) { const env = Math.exp(-Math.pow((x - 960) / 620, 2)); const y = 560 + (i - 2.5) * 56 + env * (60 - i * 8) * Math.sin(x / (120 + i * 25) - t * (1.2 + i * .25) + i); d += (x ? 'L' : 'M') + x + ' ' + y.toFixed(1) + ' '; } p.setAttribute('d', d); }));
    const kn = add(w, '<div class="abs din" style="left:0;width:1920px;top:150px;text-align:center;font-size:440px;line-height:.85;color:#F4F1EA;font-stretch:75%;font-weight:700;letter-spacing:-.02em">Kaan</div>');
    words(kn, { t0: 0.45, stagger: .1, d: 1.1 });
    const tg = add(w, '<div class="abs din" style="left:0;width:1920px;top:560px;text-align:center;font-size:78px;line-height:1">Hear trouble before it stops the shop.</div>');
    words(tg, { t0: ctx.items[0], stagger: .08 });
    const ur = add(w, '<div class="abs din" style="left:0;width:1920px;top:690px;text-align:center;font-size:150px;line-height:1;color:#F2B705">kaan-nine.vercel.app</div>');
    const url = ctx.items[1];
    set(ur, { o: 0, y: 30, s: 1.04 }); tw(ur, { o: 1, y: 0, s: 1 }, url, .7);
    const ul = add(w, '<div class="abs" style="left:430px;top:862px;width:1060px;height:6px;background:#F2B705;transform-origin:left"></div>'); set(ul, { sx: 0 }); tw(ul, { sx: 1 }, url + .2, .9);
    const gh = add(w, '<div class="abs mono" style="left:0;width:1920px;top:900px;text-align:center;color:#8D979F">github.com/abhi-0404/kaan</div>'); riseIn(gh, url + 1.0, { y: 10 });
    const fade = ctx.dur - 1.2; set(w, { o: 1 }); tw(w, { o: 0 }, fade, 1.1, E.inout);
    const hs = add(stage, `<div class="abs" style="left:0;bottom:4px;width:1920px;height:26px">${hz(1920, 26)}</div>`);
    set(hs, { y: 30 }); tw(hs, { y: 0 }, 0.6, 0.8); tw(hs, { o: 0 }, fade, 1.1);
  } };
})();
