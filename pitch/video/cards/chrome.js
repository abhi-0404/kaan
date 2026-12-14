/* Shared chrome: header, footer label, progress rule, wipe transitions. Used by cards.html and the app compositor. */
window.KC = (function () {
  const { E, tw, set, frame, h } = K;
  const FPS = 30;
  function makeCtx(TL, sc, idx) {
    const items = (sc.on_screen.items || []).map((i) => i.reveal_in_scene);
    const sents = ((sc.narration && sc.narration.sentences) || []).map((s) => ({ s: s.start - sc.start, e: s.end - sc.start, text: s.text }));
    const lines = ((sc.narration && sc.narration.lines) || []).map((l) => ({ s: l.start_in_scene, e: l.end_in_scene, text: l.text, key: l.key }));
    const sfx = (sc.sfx || []).map((x) => ({ t: x.time - sc.start, type: x.type }));
    const prev = TL.scenes[idx - 1], next = TL.scenes[idx + 1];
    const whooshAt0 = (s) => !!s && (s.sfx || []).some((x) => x.type === 'whoosh' && Math.abs(x.time - s.start) < 0.05);
    return { TL, sc, idx, dur: sc.duration, total: TL.total_duration, start: sc.start, items, sents, lines, sfx, on: sc.on_screen, wipeIn: whooshAt0(sc), wipeOut: whooshAt0(next), n: TL.scenes.length };
  }
  function chrome(ctx, def) {
    const c = document.getElementById('chrome');
    const num = String(ctx.idx + 1).padStart(2, '0') + ' / ' + String(ctx.n).padStart(2, '0');
    const hdr = h(`<div class="hdr"><span><b>Kaan</b> / ${def.section || ''}</span><span>${num}</span><div class="line"></div></div>`);
    const ftr = h(`<div class="ftr"><span>Kaan / HackOdisha 6.0</span><span>${def.footRight || 'kaan-nine.vercel.app'}</span></div>`);
    const prog = h('<div class="prog"><i></i></div>');
    c.append(hdr, ftr, prog);
    const line = hdr.querySelector('.line');
    line.style.transformOrigin = 'left center';
    set(line, { sx: 0 }); tw(line, { sx: 1 }, 0.1, 0.9, E.k);
    set(hdr.firstElementChild, { o: 0, x: -14 }); tw(hdr.firstElementChild, { o: 1, x: 0 }, 0.15, 0.6);
    set(hdr.lastElementChild.previousElementSibling, {}); 
    set(ftr, { o: 0 }); tw(ftr, { o: 1 }, 0.3, 0.6);
    const fill = prog.firstElementChild;
    frame((t) => { fill.style.width = (((ctx.start + t) / ctx.total) * 100).toFixed(3) + '%'; });
  }
  function wipes(ctx) {
    const w = document.getElementById('wipe');
    const mk = () => {
      const p = h(`<div style="position:absolute;left:0;top:0;width:2048px;height:1080px;"></div>`);
      p.innerHTML = `<div style="position:absolute;left:64px;top:0;width:1920px;height:1080px;background:#F2B705"></div><div style="position:absolute;left:0;top:0;width:64px;height:1080px;">${K.hazardSvg(64, 1080, 'hzL' + Math.random().toString(36).slice(2, 6), -35)}</div><div style="position:absolute;left:1984px;top:0;width:64px;height:1080px;">${K.hazardSvg(64, 1080, 'hzR' + Math.random().toString(36).slice(2, 6), -35)}</div>`;
      w.append(p); return p;
    };
    if (ctx.wipeIn) { const p = mk(); set(p, { x: -64 }); tw(p, { x: 1920 }, 0, 0.5, K.bez(.3, 0, .15, 1)); }
    if (ctx.wipeOut) {
      const p = mk(); const d = 0.4, t0 = ctx.dur - d;
      set(p, { x: -2200 }); tw(p, { x: -64 }, t0, d - 1 / FPS, K.bez(.6, 0, .25, 1));
    }
    if (!ctx.wipeIn && !ctx.wipeOut) { /* nothing */ }
  }
  return { makeCtx, chrome, wipes, FPS };
})();
