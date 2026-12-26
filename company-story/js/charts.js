/* Small chart kit: SVG columns and line, plus HTML bar rows. Text always goes in as text, never as markup. */
(function (CS) {
  const NS = 'http://www.w3.org/2000/svg', fmt = CS.fmt;
  /* Stops a year such as 2019-20 from splitting over two lines. */
  function keepYears(t) {
    return t.split(/\b(\d{4}-\d{2}(?![\d-]))/).map((x, i) => { if (i % 2 === 0) return x; const n = document.createElement('span'); n.className = 'fy'; n.textContent = x; return n; });
  }
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => { if (v === null || v === undefined || v === false) return; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); });
    e.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false).flatMap(k => k instanceof Node ? k : tag === 'option' || tag === 'pre' ? String(k) : keepYears(String(k))));
    return e;
  }
  function s(tag, attrs, text) { const e = document.createElementNS(NS, tag); Object.entries(attrs || {}).forEach(([k, v]) => v !== null && v !== undefined && e.setAttribute(k, v)); if (text !== undefined) e.textContent = text; return e; }

  /* ---- tooltip ---- */
  const tip = () => document.getElementById('tip');
  function showTip(el, y, x) {
    const t = tip(); t.replaceChildren(h('strong', {}, y.label), ...tipLines(y).map(([k, v]) => h('div', {}, h('span', {}, k), h('b', {}, v))), ...tipNotes(y).map(n => h('p', {}, n)));
    t.hidden = false;
    const r = el.getBoundingClientRect(), w = t.offsetWidth, ht = t.offsetHeight, cx = x === undefined ? r.left + r.width / 2 : x;
    t.style.left = Math.max(8, Math.min(innerWidth - w - 8, cx - w / 2)) + 'px';
    t.style.top = (r.top - ht - 8 > 60 ? r.top - ht - 8 : Math.min(innerHeight - ht - 8, r.bottom + 8)) + 'px';
  }
  const hideTip = () => { tip().hidden = true; };
  function tipLines(y) {
    if (y.missing) return [];
    return [['Revenue', fmt.money(y.revenue)], [y.profit < 0 ? 'Loss' : 'Profit', y.profit === null ? fmt.money(null) : fmt.money(Math.abs(y.profit))], ['Margin', fmt.pct(y.margin)], ['Revenue growth', fmt.pct(y.growth, true)]];
  }
  function tipNotes(y) {
    const n = [];
    if (y.missing) n.push('No accounts on file for this year.');
    if (y.flagged) n.push('Shown as filed. Needs checking.');
    if (y.assumed) n.push('What-if figure, not as filed.');
    if (y.replaced && y.replaced.length) n.push(`Revised. First filed as revenue ${fmt.money(y.replaced[0].revenue)}, profit ${fmt.money(y.replaced[0].profit)}.`);
    return n;
  }
  const say = y => [y.label, ...tipLines(y).map(l => l.join(' ')), ...tipNotes(y)].join('. ');
  function hoverable(el, y) {
    el.addEventListener('pointerenter', () => showTip(el, y)); el.addEventListener('pointerleave', hideTip);
    el.addEventListener('focus', () => showTip(el, y)); el.addEventListener('blur', hideTip); el.addEventListener('click', () => showTip(el, y));
  }

  /* ---- scales ---- */
  function ticks(lo, hi, n) {
    const span = hi - lo || 1, raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(m => m * p).find(v => v >= raw) || p * 10;
    const out = []; for (let v = Math.floor(lo / step + 1e-9) * step; v < hi + step * 0.999; v += step) out.push(CS.round(v));
    return out;
  }
  const compact = n => Math.abs(n) >= 1e7 ? new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n).replace('-', '−') : fmt.num(n);

  const observers = [];
  function reset() { observers.splice(0).forEach(o => o.disconnect()); hideTip(); }
  function responsive(box, draw) { let w = 0; const o = new ResizeObserver(() => { const n = Math.floor(box.clientWidth); if (n && n !== w) { w = n; draw(n); } }); o.observe(box); observers.push(o); }

  /* Columns (kind "bar") or a line (kind "line") over financial years. */
  function plot(box, years, o) {
    responsive(box, W => {
      const H = o.height || 280, vals = years.map(y => y[o.key]), have = vals.filter(v => v !== null);
      box.replaceChildren();
      if (!have.length) { box.append(h('p', { class: 'none' }, 'There is no figure to draw here.')); return; }
      const t = ticks(Math.min(0, ...have), Math.max(0, ...have), 4), lo = t[0], hi = t[t.length - 1] || 1;
      const lab = t.map(v => o.pct ? compact(v) + '%' : compact(v)), L = Math.max(...lab.map(x => x.length)) * 7 + 12, T = 26, B = 34, R = 4;
      const Y = v => T + (hi - v) / (hi - lo || 1) * (H - T - B), band = (W - L - R) / years.length, X = i => L + band * (i + .5);
      const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': o.title });
      const id = 'hatch-' + o.key, defs = s('defs'), pat = s('pattern', { id, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
      pat.append(s('line', { x1: 0, y1: 0, x2: 0, y2: 6, class: 'hatch' })); defs.append(pat); svg.append(defs);
      t.forEach((v, i) => { svg.append(s('line', { x1: L, x2: W, y1: Y(v), y2: Y(v), class: v === 0 ? 'base' : 'grid' }), s('text', { x: L - 8, y: Y(v) + 4, class: 'tick', 'text-anchor': 'end' }, lab[i])); });
      const full = band >= 58, every = Math.max(1, Math.ceil((full ? 1 : 32) / band)), wide = band >= (o.pct ? 38 : 34), last = vals.reduce((a, v, i) => v === null ? a : i, -1), top = vals.indexOf(Math.max(...have)), low = vals.indexOf(Math.min(...have));
      if (o.kind === 'line') { let d = '', pen = false; vals.forEach((v, i) => { if (v === null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i) + ' ' + Y(v); pen = true; }); svg.append(s('path', { d, class: 'line' })); }
      years.forEach((y, i) => {
        const v = vals[i], bw = Math.max(2, Math.min(o.kind === 'line' ? 24 : 40, band * .62)), x = X(i) - bw / 2, g = s('g', { class: 'mark' });
        if (y.missing) {
          g.append(s('rect', { x, y: T, width: bw, height: H - T - B, fill: `url(#${id})`, class: 'gap' }));
          if (band >= 26) g.append(s('text', { x: X(i), y: (T + H - B) / 2, class: 'gap-t', 'text-anchor': 'middle', transform: `rotate(-90 ${X(i)} ${(T + H - B) / 2})`, dy: 4 }, 'No accounts'));
        } else if (v !== null) {
          const cls = o.color(y);
          if (o.kind === 'line') g.append(s('circle', { cx: X(i), cy: Y(v), r: 5, class: 'dot ' + cls }));
          else {
            const y0 = Y(0), y1 = Y(v), ht = Math.max(2, Math.abs(y1 - y0)), r = Math.min(4, ht, bw / 2), up = v >= 0, tp = up ? y0 - ht : y0 + ht, k = up ? 1 : -1;
            g.append(s('path', { d: `M${x} ${y0}V${tp + k * r}Q${x} ${tp} ${x + r} ${tp}H${x + bw - r}Q${x + bw} ${tp} ${x + bw} ${tp + k * r}V${y0}Z`, class: cls + (y.assumed ? ' assumed' : '') }));
          }
          const show = wide || i === last || i === top || i === low || y.flagged;
          if (show && (wide || years.length <= 14 || i === top)) g.append(s('text', { x: Math.min(X(i), W - 18), y: v >= 0 ? Y(v) - 8 : Y(v) + 17, class: 'val', 'text-anchor': 'middle' }, o.pct ? fmt.pct(v) : v >= 10000 && wide && band < 64 ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(v) : fmt.num(v)));
          if (y.flagged && band >= 16) g.append(flag(X(i), Y(Math.max(v, 0)) - (show ? 34 : 18)));
        }
        if (i % every === 0) g.append(s('text', { x: X(i), y: H - 12, class: 'tick' + (y.flagged ? ' strong' : ''), 'text-anchor': 'middle' }, full ? y.label : '’' + String((y.start + 1) % 100).padStart(2, '0')));
        if (y.replaced && y.replaced.length && !y.missing && band >= 16) g.append(s('circle', { cx: X(i), cy: H - 4, r: 3, class: 'rev-dot' }));
        const hit = s('rect', { x: L + band * i, y: 0, width: band, height: H, class: 'hit', tabindex: 0, role: 'img', 'aria-label': say(y) });
        hoverable(hit, y); g.prepend(hit); svg.append(g);
      });
      box.append(svg);
      if (!full) box.append(h('p', { class: 'axis-note' }, `’${String((years[0].start + 1) % 100).padStart(2, '0')} means the year ending March ${years[0].start + 1}.`));
    });
  }
  function flag(x, y) { const g = s('g', { class: 'flag', transform: `translate(${x - 9} ${y - 8})`, 'aria-hidden': 'true' }); g.append(s('path', { d: 'M9 1.5 17 16H1Z' }), s('path', { d: 'M9 6.5v4.2M9 13.2v.2', class: 'bang' })); return g; }

  /* Rows for growth. The scale comes from years with no open question; anything larger is cut with a clear break. */
  function growthRows(years) {
    const clear = years.filter(y => y.growth !== null && !y.flagged && !(y.previous && y.previous.flagged)).map(y => y.growth), all = years.filter(y => y.growth !== null).map(y => y.growth);
    const pool = clear.length ? clear : all, hi = Math.max(50, ...pool), lo = Math.max(-hi, Math.min(0, ...all)), span = hi - lo || 1, zero = -lo / span * 100;
    return h('ol', { class: 'rows' }, years.slice(1).map(y => {
      const g = y.growth, cut = g !== null && (g > hi || g < lo), c = g === null ? 0 : Math.max(lo, Math.min(hi, g));
      const li = h('li', { class: 'r', tabindex: 0 }, h('span', { class: 'r-l' }, y.label, warn(y)),
        h('span', { class: 'track' }, h('i', { class: 'zero', style: `left:${zero}%` }), g === null ? null : h('i', { class: 'b ' + (g < 0 ? 'neg' : 'rev') + (cut ? ' cut' : ''), style: `left:${g < 0 ? zero + c / span * 100 : zero}%;width:${Math.max(.6, Math.abs(c) / span * 100)}%` })),
        h('span', { class: 'r-v' + (g === null ? ' mute' : '') }, g === null ? (y.missing ? 'No accounts' : 'No prior year') : fmt.pct(g, true)));
      hoverable(li, y); return li;
    }));
  }
  function compareRows(years) {
    const max = Math.max(1e-9, ...years.map(y => Math.max(y.revenue || 0, Math.abs(y.profit || 0))));
    return h('ol', { class: 'rows' }, years.map(y => {
      const has = y.revenue !== null || y.profit !== null;
      const li = h('li', { class: 'r', tabindex: 0 }, h('span', { class: 'r-l' }, y.label, warn(y)),
        h('span', { class: 'track two' }, has ? [h('i', { class: 'b rev', style: `width:${y.revenue ? Math.max(.6, y.revenue / max * 100) : 0}%` }), h('i', { class: 'b ' + (y.profit < 0 ? 'neg' : 'pos'), style: `width:${y.profit ? Math.max(.6, Math.abs(y.profit) / max * 100) : 0}%` })] : null),
        h('span', { class: 'r-v' + (has ? '' : ' mute') }, !has ? (y.missing ? 'No accounts' : 'Not reported') : [h('span', {}, fmt.num(y.revenue)), h('span', {}, fmt.num(y.profit))]));
      hoverable(li, y); return li;
    }));
  }
  const ICONS = {
    flag: 'M5 21V4h12l-2 4 2 4H5', chart: 'M4 20h16M7 16v-4M12 16V7M17 16v-6', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.2 3.2 0 0 1 0 6M18 14.5c2.2.8 3.5 2.8 3.5 5.5',
    coins: 'M9 14A6 6 0 1 0 9 2a6 6 0 0 0 0 12ZM15.5 8.5A6 6 0 1 1 9.500 17.500', bank: 'M3 9 12 4l9 5H3ZM5 9v9M10 9v9M14 9v9M19 9v9M3 20h18', file: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
    alert: 'M12 3.500 21.500 20h-19ZM12 10v4.500M12 17.300v.2', check: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 12.300l2.800 2.700 5.200-5.700', chevron: 'm6 9 6 6 6-6'
  };
  function icon(n) { const e = s('svg', { viewBox: '0 0 24 24', class: 'ic ic-' + n, 'aria-hidden': 'true' }); e.append(s('path', { d: ICONS[n] || ICONS.file })); return e; }
  const warn = y => y.flagged ? h('span', { class: 'warn-i', title: 'Needs checking' }, icon('alert'), h('span', { class: 'sr' }, ' needs checking')) : null;
  Object.assign(CS, { h, icon, plot, growthRows, compareRows, resetCharts: reset, hoverable, hideTip, warnIcon: warn });
})(window.CS);
