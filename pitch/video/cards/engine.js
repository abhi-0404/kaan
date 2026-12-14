/* Kaan video engine: deterministic, time-driven animation. window.seek(t) sets every element for scene time t. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const bez = (x1, y1, x2, y2) => (t) => {
    if (t <= 0) return 0; if (t >= 1) return 1;
    let a = t;
    for (let i = 0; i < 14; i++) {
      const x = 3 * (1 - a) * (1 - a) * a * x1 + 3 * (1 - a) * a * a * x2 + a * a * a - t;
      const dx = 3 * (1 - a) * (1 - a) * x1 + 6 * (1 - a) * a * (x2 - x1) + 3 * a * a * (1 - x2);
      if (Math.abs(dx) < 1e-7) break;
      a -= x / dx;
      a = Math.min(1, Math.max(0, a));
    }
    return 3 * (1 - a) * (1 - a) * a * y1 + 3 * (1 - a) * a * a * y2 + a * a * a;
  };
  const E = {
    k: bez(.2, .8, .2, 1), inout: bez(.65, 0, .35, 1), in: bez(.5, 0, .85, .3), lin: (t) => Math.min(1, Math.max(0, t)),
    wipeIn: bez(.55, 0, .25, 1), pop: bez(.2, 1.4, .3, 1), soft: bez(.3, .0, .2, 1),
  };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const D = { x: 0, y: 0, s: 1, sx: 1, sy: 1, r: 0, o: 1 };
  const regs = new Map();
  const frames = [];
  let sorted = false;
  const reg = (el) => { let r = regs.get(el); if (!r) { r = { init: {}, last: {}, tw: {}, drift: null }; regs.set(el, r); if (el instanceof SVGElement && !el.style.transformOrigin) { el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center'; } } return r; };
  const dv = (r, p) => (p in r.last ? r.last[p] : (p in D ? D[p] : 0));
  function set(el, props) { const r = reg(el); Object.assign(r.init, props); Object.assign(r.last, props); return el; }
  function tw(el, props, t0, d = 0.7, ease = E.k) {
    const r = reg(el);
    for (const p in props) {
      let v = props[p], from;
      const first = !(r.tw[p] && r.tw[p].length);
      if (Array.isArray(v)) { from = v[0]; v = v[1]; if (first) r.init[p] = from; } else from = dv(r, p);
      if (first && !(p in r.init)) r.init[p] = from;
      (r.tw[p] = r.tw[p] || []).push({ t0, d, a: from, b: v, e: ease });
      r.last[p] = v;
    }
    sorted = false;
    return el;
  }
  function drift(el, o) { reg(el).drift = o; return el; }
  function frame(fn) { frames.push(fn); }
  function val(r, p, t) {
    let v = p in r.init ? r.init[p] : (p in D ? D[p] : 0);
    const list = r.tw[p];
    if (list) for (const w of list) { if (t >= w.t0) v = w.a + (w.b - w.a) * w.e(clamp((t - w.t0) / w.d)); }
    return v;
  }
  function seek(t) {
    if (!sorted) { for (const r of regs.values()) for (const p in r.tw) r.tw[p].sort((a, b) => a.t0 - b.t0); sorted = true; }
    for (const [el, r] of regs) {
      let x = val(r, 'x', t), y = val(r, 'y', t), s = val(r, 's', t), sx = val(r, 'sx', t), sy = val(r, 'sy', t), rot = val(r, 'r', t), o = val(r, 'o', t);
      if (r.drift) { x += (r.drift.vx || 0) * t; y += (r.drift.vy || 0) * t; s *= 1 + (r.drift.vs || 0) * t; }
      el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${rot.toFixed(3)}deg) scale(${(s * sx).toFixed(4)},${(s * sy).toFixed(4)})`;
      el.style.opacity = clamp(o).toFixed(3);
      if ('cl' in r.init || 'cr' in r.init || 'ct' in r.init || 'cb' in r.init || r.tw.cl || r.tw.cr || r.tw.ct || r.tw.cb) {
        const g = (p) => (r.tw[p] || p in r.init ? val(r, p, t) : 0);
        el.style.clipPath = `inset(${g('ct').toFixed(2)}% ${g('cr').toFixed(2)}% ${g('cb').toFixed(2)}% ${g('cl').toFixed(2)}%)`;
      }
    }
    for (const f of frames) f(t);
  }
  function h(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; }
  function svgEl(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function words(el, o = {}) {
    const fs = parseFloat(getComputedStyle(el).fontSize);
    const out = [];
    (function walk(node) {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((p) => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.append(' '); return; }
            const w = document.createElement('span'); w.className = 'w';
            const i = document.createElement('span'); i.className = 'wi'; i.textContent = p; w.append(i); frag.append(w); out.push(i);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    })(el);
    const { t0 = 0, stagger = 0.08, d = 0.8 } = o;
    out.forEach((i, k) => { set(i, { y: fs * 1.15, o: 0 }); tw(i, { y: 0, o: 1 }, t0 + k * stagger, d); });
    return out;
  }
  function count(el, t0, d, from, to, fmt, ease = E.k) {
    const f = fmt || ((v) => Math.round(v).toLocaleString('en-US'));
    frame((t) => { el.textContent = f(from + (to - from) * ease(clamp((t - t0) / d))); });
  }
  const polar = (cx, cy, r, deg) => { const a = deg * Math.PI / 180; return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
  const arc = (cx, cy, r, d0, d1) => { const [x0, y0] = polar(cx, cy, r, d0), [x1, y1] = polar(cx, cy, r, d1); const large = Math.abs(d0 - d1) > 180 ? 1 : 0; return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
  const rng = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

  function hazardSvg(w, hgt, id, skew = -35, a = '#F2B705', b = '#15181B') {
    return `<svg width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}"><defs><pattern id="${id}" width="60" height="30" patternUnits="userSpaceOnUse" patternTransform="skewX(${skew})"><rect width="30" height="30" fill="${a}"/><rect x="30" width="30" height="30" fill="${b}"/></pattern></defs><rect width="${w}" height="${hgt}" fill="url(#${id})"/></svg>`;
  }
  // gauge as in the deck; returns {setValue}
  function gauge(parent, o = {}) {
    const W = o.w || 640, H = o.h || 380, cx = W / 2, cy = H - 40, r = (W / 2) - 30, t = o.th || 40;
    const dark = o.dark !== false;
    const ang = (v) => 180 - 60 * v;
    const zones = [[0, 1.5, '#2E7D32'], [1.5, 2, '#E08A00'], [2, 3, '#C62828']];
    const svg = svgEl('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` }, parent);
    const zel = zones.map(([a, b, c]) => svgEl('path', { d: arc(cx, cy, r, ang(a) - .8, ang(b) + .8), fill: 'none', stroke: c, 'stroke-width': t }, svg));
    for (let v = 0; v <= 3.001; v += .25) {
      const major = Math.abs(v * 2 - Math.round(v * 2)) < .01;
      const [x0, y0] = polar(cx, cy, r - t / 2 - 10, ang(v)), [x1, y1] = polar(cx, cy, r - t / 2 - (major ? 34 : 22), ang(v));
      svgEl('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: dark ? '#8D979F' : '#5B6670', 'stroke-width': major ? 3 : 2 }, svg);
      if (major) { const [lx, ly] = polar(cx, cy, r - t / 2 - 62, ang(v)); const tx = svgEl('text', { x: lx, y: ly + 6, 'text-anchor': 'middle', 'font-size': 19, fill: dark ? '#A9A69D' : '#5B6670', 'letter-spacing': 1 }, svg); tx.textContent = v + 'x'; }
    }
    const needle = svgEl('line', { x1: cx, y1: cy, x2: cx, y2: cy - 100, stroke: dark ? '#F4F1EA' : '#1C1F22', 'stroke-width': 8, 'stroke-linecap': 'round' }, svg);
    svgEl('circle', { cx, cy, r: 20, fill: dark ? '#F4F1EA' : '#1C1F22' }, svg);
    svgEl('circle', { cx, cy, r: 7, fill: dark ? '#15181B' : '#F4F1EA' }, svg);
    return { svg, zones: zel, setValue(v) { const [nx, ny] = polar(cx, cy, r - 70, ang(clamp(v, 0, 3))); needle.setAttribute('x2', nx); needle.setAttribute('y2', ny); } };
  }
  window.K = { E, bez, clamp, set, tw, drift, frame, seek, h, svgEl, words, count, polar, arc, rng, hazardSvg, gauge, NS, regs };
  window.seek = seek;
})();
