/* Draws the page from the finished model and handles clicks, filters and files. */
(function (CS) {
  const { h, icon, fmt } = CS, $ = id => document.getElementById(id), HOME = 'home';
  const CHAPTERS = 12, ROWS = 25;
  let model = null, view = {};

  /* ---------- getting the data ---------- */
  function script(src) { return new Promise((ok, no) => { const e = h('script', { src }); e.onload = ok; e.onerror = no; document.head.append(e); }); }
  async function homeText() {
    if (location.protocol !== 'file:') {
      const r = await fetch('data/filings.json', { cache: 'no-cache' });
      if (!r.ok) throw new CS.InputError('wrong', 'We couldn’t load the filings', 'The file data/filings.json could not be reached. Check your connection, then try again.');
      return r.text();
    }
    if (!window.FILINGS_OFFLINE) await script('data/filings-offline.js');
    return JSON.stringify(window.FILINGS_OFFLINE);
  }
  async function open(key, text, name) {
    try {
      const t = key === HOME ? await homeText() : text;
      render(CS.build(CS.parse(t)));
    } catch (e) { problem(e); if (!e.kind) console.error(e); }
    sampleBar(key, name);
  }
  function problem(e) {
    model = null; CS.resetCharts(); $('content').hidden = true; $('loading').hidden = true; $('problem').hidden = false; $('nav').hidden = true; $('menu-btn').hidden = true;
    const known = !!e.kind; document.title = known ? e.title : 'Company story';
    $('problem').replaceChildren(icon(e.kind === 'empty' ? 'file' : 'alert'), h('h1', {}, known ? e.title : 'Something went wrong'), h('p', {}, known ? e.message : 'We couldn’t load the filings. Check your connection, then try again.'),
      h('p', { class: 'row' }, h('button', { class: 'btn solid', type: 'button', onclick: () => go(HOME) }, 'Show the Tarangini story'), h('button', { class: 'btn', type: 'button', onclick: () => $('file').click() }, 'Choose another file')));
  }
  function sampleBar(key, name) {
    const b = $('sample-bar'); b.hidden = key === HOME;
    $('note').textContent = model && typeof model.data.source.note === 'string' ? model.data.source.note : 'This company and every figure are made up.';
    if (key !== HOME) { b.replaceChildren(h('div', { class: 'wrap' }, h('span', {}, name ? `Showing your file: ${name}` : `Showing a test file. ${CS.samples[key].label}.`), h('button', { type: 'button', onclick: () => go(HOME) }, 'Back to Tarangini'))); if (name) $('note').textContent = 'You are viewing your own file. It has not left this device.'; }
  }
  function go(key) {
    const u = new URL(location.href); u.hash = ''; key === HOME ? u.searchParams.delete('sample') : u.searchParams.set('sample', key);
    try { history.replaceState(null, '', u.pathname + u.search); } catch (e) { /* some browsers block this for local files */ }
    scrollTo(0, 0); return open(key, key === HOME ? null : CS.samples[key].text());
  }

  /* ---------- drawing ---------- */
  function render(m) {
    model = m; view = { alt: false, chapters: CHAPTERS, rows: ROWS, open: false };
    $('problem').hidden = $('loading').hidden = true; $('content').hidden = false; $('nav').hidden = $('menu-btn').hidden = false;
    document.title = m.data.company.replace(/ Private Limited$/, '') + ': company story';
    $('expand').textContent = 'Open all events'; $('expand').setAttribute('aria-pressed', 'false'); $('twin').open = false;
    hero(); chapters(); whatIfSwitch(); charts(); insights(); issues(); filters(); table();
  }
  const src = id => h('button', { class: 'src', type: 'button', onclick: () => details(id), 'aria-label': 'Open filing ' + id }, id);
  const sources = ids => { const u = [...new Set(ids)]; return h('span', { class: 'srcs' }, u.slice(0, 9).map(src), u.length > 9 ? h('span', {}, `and ${u.length - 9} more`) : null); };

  /* One colour rule for a year, shared by the hero and the timeline. */
  const mood = y => !y ? 'm-none' : y.missing ? 'm-gap' : y.flagged ? 'm-flag' : y.profit === null ? 'm-none' : y.profit < 0 ? 'm-loss' : 'm-profit';

  function hero() {
    const m = model, s = m.stats, L = s.latest, ys = m.years.slice(-12), max = Math.max(1e-9, ...ys.map(y => y.revenue || 0));
    const openN = m.issues.filter(i => i.status === 'open').length;
    const rows = ys.length ? h('div', { class: 'journey' }, h('div', { class: 'journey-h' }, h('h2', {}, 'Revenue by year, ₹ lakh'), h('p', { class: 'legend' }, [['m-profit', 'Profit'], ['m-loss', 'Loss'], ['m-flag', 'Needs checking']].filter(([c]) => ys.some(y => mood(y) === c)).map(([c, t]) => h('span', {}, h('i', { class: 'k ' + c }), t)))),
      h('ol', {}, ys.map(y => h('li', {}, h('a', { href: '#fy-' + y.start, class: 'j ' + mood(y) + (y === L ? ' now' : ''), style: `--n:${y.revenue === null ? 0 : Math.max(.008, y.revenue / max).toFixed(4)};--i:${ys.indexOf(y)}`, 'aria-label': `${y.label}: ${y.missing ? 'no accounts on file' : 'revenue ' + fmt.money(y.revenue) + ', ' + CS.profitWords(y.profit)}${y.flagged ? ', needs checking' : ''}. Go to this year` },
        h('span', { class: 'j-y' }, y.label), h('span', { class: 'j-t' + (y.missing ? ' gap' : '') }, y.revenue !== null ? h('i') : null, y.missing ? h('em', {}, 'No accounts on file') : null),
        h('span', { class: 'j-v' }, y.missing ? '' : [CS.warnIcon(y), y.revenue === null ? '–' : fmt.num(y.revenue)]), h('span', { class: 'j-p' + (y.profit < 0 ? ' loss' : '') }, y.profit === null ? '' : y.profit < 0 ? 'Loss' : 'Profit'))))),
      m.years.length > ys.length ? h('p', { class: 'hint' }, `Latest ${ys.length} of ${m.years.length} years.`) : null,
      h('p', { class: 'hint' }, 'Select a year to read what happened.')) : h('div', { class: 'journey' }, h('p', { class: 'none' }, 'There are no accounts in this file, so there is no revenue to show. The other filings are below.'));
    const fact = (k, v, note, cls) => h('div', { class: cls }, h('dt', {}, k), h('dd', {}, v, note ? h('small', {}, note) : null));
    const cr = L && L.revenue >= 1000 ? `₹${fmt.num(L.revenue / 100, 2)} crore` : null, p = m.performance;
    const amounts = m.headline.split(/(₹[\d,.]+ lakh)/), lastAmount = amounts.length - 2;
    $('overview').replaceChildren(h('div', { class: 'hero-top' }, h('div', { class: 'wrap' }, h('div', { class: 'hero-grid' },
      h('div', { class: 'lead' }, h('h1', { id: 'company' }, m.data.company), h('p', { class: 'headline' }, amounts.map((t, i) => i % 2 ? h('span', { class: 'amt' + (i === lastAmount ? ' hl' : '') }, t) : t))),
      h('div', { class: 'aside' }, m.summary.map(t => h('p', { class: 'sum' }, t)),
        h('p', { class: 'row' }, h('a', { class: 'btn solid', href: '#story' }, 'Read the story'), openN ? h('a', { class: 'btn', href: '#checks' }, `See ${CS.plural(openN, 'open question')}`) : null))), rows)),
      h('div', { class: 'wrap' }, h('dl', { class: 'facts' },
        fact('Latest revenue', L ? fmt.money(L.revenue) : 'Not reported', L ? [L.label, cr].filter(Boolean).join(', ') : null, 'big f-rev'),
        fact(L && L.profit < 0 ? 'Latest loss' : 'Latest profit', L && L.profit !== null ? fmt.money(Math.abs(L.profit)) : 'Not reported', L ? L.label : null, 'big f-' + (L && L.profit < 0 ? 'loss' : 'profit')),
        fact('Profit margin', L ? fmt.pct(L.margin) : 'Not available', L ? L.label : null, 'big f-margin'),
        h('div', { class: 'big perf ' + p.tone }, h('dt', {}, 'Performance'), h('dd', {}, p.label, h('small', {}, p.basis))),
        fact('Incorporated', m.incorporated ? fmt.date(m.incorporated.date) : 'Not on file'),
        fact('Accounts cover', m.years.length ? (m.years.length > 1 ? `${m.years[0].label} to ${m.years[m.years.length - 1].label}` : m.years[0].label) : 'None on file'),
        fact('Unique filings', fmt.num(m.data.unique.length), m.data.duplicates.length ? `${fmt.num(m.data.records.length)} records, ${CS.plural(m.data.duplicates.length, 'duplicate')} removed` : null),
        fact('Data checks', `${openN} open`, `${m.issues.length - openN} handled`))));
  }

  function chapters() {
    const all = model.chapters, shown = all.slice(0, view.chapters);
    $('chapters').replaceChildren(...shown.map(c => {
      const y = c.year;
      const fig = !y ? null : y.missing ? h('p', { class: 'c-none' }, 'No revenue or profit is shown for this year because no accounts are on file. It does not mean zero.')
        : h('dl', { class: 'c-fig' }, h('div', {}, h('dt', {}, 'Revenue'), h('dd', {}, fmt.money(y.revenue))), h('div', { class: y.profit < 0 ? 'loss' : '' }, h('dt', {}, y.profit < 0 ? 'Loss' : 'Profit'), h('dd', {}, y.profit === null ? 'not reported' : fmt.money(Math.abs(y.profit)))));
      const notes = y && y.flagged ? h('p', { class: 'callout' }, icon('alert'), h('span', {}, `Filed as ${fmt.money(y.revenue)}, against ${fmt.money(y.previous.revenue)} in ${y.previous.label}. `, h('a', { href: '#checks' }, 'See why this needs checking'))) : null;
      return h('li', { class: 'ch ' + mood(y) + (y && y.missing ? ' ch-gap' : ''), id: c.start === null ? 'fy-unknown' : 'fy-' + c.start }, h('div', { class: 'c-side' }, h('p', { class: 'c-y' }, c.label), fig), h('div', { class: 'c-main' }, h('h3', {}, c.title), notes, c.events.length ? h('ul', { class: 'events' }, c.events.map(event)) : h('p', { class: 'none' }, 'No other filings in this year.')));
    }));
    const left = all.length - shown.length, b = $('more-chapters'); b.hidden = left <= 0; b.textContent = `Show ${CS.plural(left, 'more year')}`;
  }
  function event(r) {
    const d = CS.describe(r, model), check = r.issues.filter(i => i.status === 'open' && !['returns', 'late'].includes(i.key) && !(i.key === 'unusual' && !(model.years.find(y => y.record === r) || {}).flagged));
    return h('li', {}, h('details', { open: view.open }, h('summary', {}, icon(d.icon), h('span', { class: 'e-t' }, h('b', {}, d.title), h('span', { class: 'e-d' }, `${r.date ? 'Filed ' + fmt.date(r.date) : 'Filing date unknown'}, ${r.id}`)), check.length ? h('span', { class: 'tag open' }, 'Check') : null, icon('chevron')),
      h('div', { class: 'e-b' }, d.facts.length ? h('dl', {}, d.facts.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))) : null, check.map(i => h('p', {}, h('b', {}, i.title + '. '), i.found)), h('button', { class: 'link', type: 'button', onclick: () => details(r.id) }, `Open filing ${r.id}`))));
  }

  function whatIfSwitch() {
    const box = $('whatif'), k = model.hint; box.replaceChildren(); if (!k) return;
    const opt = (alt, t) => h('button', { type: 'button', id: alt ? 'alt-on' : 'alt-off', 'aria-pressed': String(view.alt === alt), onclick: () => { view.alt = alt; whatIfSwitch(); charts(); $(alt ? 'alt-on' : 'alt-off').focus({ preventScroll: true }); } }, t);
    box.append(h('div', { class: 'whatif' + (view.alt ? ' on' : '') }, h('div', {}, h('b', {}, `The ${k.label} figure may be in the wrong unit`), h('p', {}, view.alt ? `You are seeing a what-if: ${k.id} read in ${k.unit}, not ${model.years.find(y => y.start === k.start).record.unitRaw}. This is not what was filed and has not been confirmed.` : `It is drawn here exactly as filed. Switch to see how the charts would look if ${k.id} was meant to be in ${k.unit}.`)), h('div', { class: 'seg', role: 'group', 'aria-label': 'Which figures to show' }, opt(false, 'As filed'), opt(true, `If in ${k.unit}`))));
  }
  function charts() {
    CS.resetCharts();
    const all = view.alt ? CS.whatIf(model.years, model.hint) : model.years, n = CS.notes(all), box = $('charts');
    if (!all.length) { box.replaceChildren(h('p', { class: 'none' }, 'There are no accounts in this file, so there is nothing to chart.')); $('twin').hidden = true; return; }
    $('twin').hidden = false;
    const recent = all.slice(-12), cut = all.length > 12 ? h('p', { class: 'axis-note' }, `Latest 12 of ${all.length} years. The table below has them all.`) : null;
    const key = (...k) => h('p', { class: 'legend' }, k.filter(Boolean).map(([c, t]) => h('span', {}, h('i', { class: 'k ' + c }), t)));
    const any = f => all.some(f), marks = [any(y => y.replaced.length) && ['k-rev', 'Revised accounts'], any(y => y.missing) && ['k-gap', 'No accounts'], any(y => y.flagged) && ['k-flag', 'Needs checking']];
    const fig = (cls, title, legend, body, note) => h('figure', { class: 'chart ' + cls }, h('h3', {}, title), legend, body, h('figcaption', {}, note));
    const p1 = h('div', { class: 'plot' }), p2 = h('div', { class: 'plot' }), p3 = h('div', { class: 'plot' });
    box.replaceChildren(
      fig('wide', 'Revenue', key(...marks), p1, n.revenue),
      fig('', 'Profit or loss', key(['pos', 'Profit'], ['neg', 'Loss']), p2, n.profit), fig('', 'Profit margin', key(['pos', 'Share of revenue kept as profit'], any(y => y.margin < 0) && ['neg', 'Loss']), p3, n.margin),
      fig('', 'Revenue next to profit', key(['rev', 'Revenue'], ['pos', 'Profit'], ['neg', 'Loss']), h('div', {}, CS.compareRows(recent), cut && cut.cloneNode(true)), n.compare),
      fig('', 'Revenue growth on the year before', key(['rev', 'Growth'], ['neg', 'Fall'], any(y => y.growth > 1000) && ['k-cut', 'Too long to draw in full']), h('div', {}, CS.growthRows(recent), cut), n.growth));
    const sign = k => y => y[k] < 0 ? 'neg' : 'pos';
    CS.plot(p1, all, { key: 'revenue', title: 'Revenue by financial year', color: () => 'rev', height: 320 });
    CS.plot(p2, all, { key: 'profit', title: 'Profit or loss by financial year', color: sign('profit') });
    CS.plot(p3, all, { key: 'margin', kind: 'line', pct: true, title: 'Profit margin by financial year', color: sign('margin') });
    $('year-table').replaceChildren(h('table', { class: 'stack' }, h('thead', {}, h('tr', {}, ['Year', 'Revenue, ₹ lakh', 'Profit, ₹ lakh', 'Margin', 'Growth', 'Source', 'Note'].map((t, i) => h('th', { scope: 'col', class: i && i < 5 ? 'n' : '' }, t)))), h('tbody', {}, all.map(y => row([y.label, y.missing ? 'No accounts' : fmt.num(y.revenue), y.missing ? '' : fmt.num(y.profit), y.missing ? '' : fmt.pct(y.margin), y.growth === null ? '' : fmt.pct(y.growth, true), y.record ? src(y.record.id) : '', y.assumed ? 'What-if, not as filed' : y.flagged ? 'Needs checking' : y.replaced.length ? `Revised, replaces ${y.replaced.map(r => r.id).join(', ')}` : ''], ['Year', 'Revenue', 'Profit', 'Margin', 'Growth', 'Source', 'Note'], i => i && i < 5 ? 'n' : '')))));
  }
  const row = (cells, labels, cls, attrs) => h('tr', attrs || {}, cells.map((c, i) => c === '' ? h('td', { class: 'nil' }) : h('td', { 'data-l': labels[i], class: cls(i) }, c)));

  function insights() {
    const groups = [['good', 'Going well'], ['bad', 'Setbacks'], ['check', 'Read with care']];
    $('insight-list').replaceChildren(...groups.map(([k, t]) => { const l = model.insights.filter(i => i.group === k); return l.length ? h('div', { class: 'ins ' + k }, h('h3', {}, t), h('ul', {}, l.map(i => h('li', {}, h('p', { class: 'i-f' }, i.figure), h('div', {}, h('p', {}, i.text), h('p', { class: 'how' }, h('span', {}, i.how), sources(i.refs))))))) : null; }).filter(Boolean));
    if (!model.insights.length) $('insight-list').append(h('p', { class: 'none' }, 'There isn’t enough financial data in this file to draw any findings.'));
  }

  function issues() {
    const open = model.issues.filter(i => i.status === 'open'), done = model.issues.filter(i => i.status !== 'open');
    $('checks-sum').textContent = model.issues.length ? `We found ${CS.plural(model.issues.length, 'issue')} in this file. ${done.length} could be handled safely. ${open.length} ${open.length === 1 ? 'needs' : 'need'} someone to look at the original documents.` : 'We checked for duplicates, revisions, units, missing years, dates and unusual figures, and found nothing to report.';
    const item = (i, first) => h('details', { class: 'issue', open: first }, h('summary', {}, h('span', { class: 'st ' + i.status }, icon(i.status === 'open' ? 'alert' : 'check')), h('span', { class: 'is-t' }, h('b', {}, i.title), h('span', { class: 'sev' }, `${i.severity} severity`)), icon('chevron')),
      h('dl', {}, [['What we found', i.found], ['What we did', i.handled], ['Effect on this page', i.impact], [i.status === 'open' ? 'What to check' : 'Further check', i.verify]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))), i.refs.length ? h('div', {}, h('dt', {}, 'Filings'), h('dd', {}, sources(i.refs))) : null));
    const group = (cls, t, sub, l, n) => l.length ? h('div', { class: 'ig ' + cls }, h('div', { class: 'ig-h' }, h('p', { class: 'ig-n' }, l.length), h('h3', {}, t), h('p', {}, sub)), h('div', {}, l.map((i, x) => item(i, x < n)))) : null;
    const meter = model.issues.length ? h('div', { class: 'meter', 'aria-hidden': 'true' }, [...open, ...done].map(i => h('i', { class: i.status }))) : null;
    $('issue-list').replaceChildren(...[meter, group('g-open', 'Needs checking', 'Nothing was changed. Compare these with the source documents.', open, 2), group('g-done', 'Handled', 'Dealt with by a fixed rule. The original record is kept.', done, 0)].filter(Boolean));
  }

  /* ---------- filing table ---------- */
  const yearOf = r => r.fy !== null ? CS.fyLabel(r.fy) : 'Not stated';
  function filters() {
    const fill = (id, all, vals) => $(id).replaceChildren(h('option', { value: '' }, all), ...[...new Set(vals)].map(v => h('option', {}, v)));
    fill('f-type', 'All types', model.data.records.map(r => r.form).sort()); fill('f-year', 'All years', model.data.records.map(yearOf).sort()); fill('f-status', 'Any status', model.data.records.map(r => r.status).sort()); $('q').value = '';
  }
  function matching() {
    const q = $('q').value.trim().toLowerCase().split(/\s+/).filter(Boolean), t = $('f-type').value, y = $('f-year').value, st = $('f-status').value;
    return model.data.records.filter(r => { if (t && r.form !== t || y && yearOf(r) !== y || st && r.status !== st) return false; if (!q.length) return true; const hay = [r.id, r.form, fmt.date(r.date), r.dateRaw, yearOf(r), CS.detailLine(r, model), r.status, r.note].join(' ').toLowerCase(), plain = hay.replace(/,/g, ''); return q.every(w => hay.includes(w) || plain.includes(w.replace(/,/g, ''))); });
  }
  const statusTag = r => h('span', { class: 'tag ' + ({ 'Needs checking': 'open', 'Duplicate, not counted': 'off', 'Replaced by revision': 'off', 'Not used in charts': 'off' }[r.status] || 'ok') }, r.status);
  function table() {
    const l = matching(), shown = l.slice(0, view.rows), total = model.data.records.length;
    $('count').textContent = l.length === total ? CS.plural(total, 'record') : `${l.length} of ${CS.plural(total, 'record')}`;
    const L = ['Filing', 'Type', 'Filed', 'Year', 'Details', 'Status', ''];
    $('filing-table').replaceChildren(l.length ? h('table', { class: 'stack files' }, h('thead', {}, h('tr', {}, L.map(t => h('th', { scope: 'col' }, t || h('span', { class: 'sr' }, 'Open'))))), h('tbody', {}, shown.map(r => row([h('b', {}, r.id), h('span', { class: 'form' }, icon(CS.describe(r, model).icon), r.form), r.date ? fmt.date(r.date, true) : 'Can’t be read', yearOf(r) === 'Not stated' ? h('span', { class: 'mute' }, 'Not stated') : yearOf(r), CS.detailLine(r, model), statusTag(r), h('button', { class: 'link', type: 'button', 'aria-label': 'Open filing ' + r.id, onclick: () => details(r.id) }, 'Open')], L, () => '', { class: r.role === 'duplicate' || r.role === 'replaced' ? 'faded' : '' }))))
      : h('div', { class: 'empty' }, h('h3', {}, 'No filings match'), h('p', {}, 'Try a shorter search or clear the filters.'), h('button', { class: 'btn', type: 'button', onclick: () => $('filters').reset() }, 'Clear filters')));
    const left = l.length - shown.length, b = $('more-filings'); b.hidden = left <= 0; b.textContent = `Show ${Math.min(ROWS * 2, left)} more of ${left}`;
  }
  function csv() {
    const safe = v => { let t = v === null || v === undefined ? '' : String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
    const rows = [['Filing ID', 'Type', 'Filed', 'Filed (as written)', 'Financial year', 'Revenue (lakh)', 'Profit (lakh)', 'Details', 'Status'], ...matching().map(r => [r.id, r.form, r.date, r.dateRaw, yearOf(r), r.revenue, r.profit, CS.detailLine(r, model), r.status])];
    const a = h('a', { href: URL.createObjectURL(new Blob(['\uFEFF' + rows.map(x => x.map(safe).join(',')).join('\r\n')], { type: 'text/csv' })), download: 'filings-cleaned.csv' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  function details(id) {
    const rs = model.data.records.filter(r => r.id === id), d = $('dialog'); if (!rs.length) return; CS.hideTip();
    const iss = rs[0].issues;
    d.replaceChildren(h('div', { class: 'd-h' }, h('h2', { id: 'dialog-h' }, id), h('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Close')), ...rs.map((r, n) => { const x = CS.describe(r, model);
      return h('section', {}, rs.length > 1 ? h('p', { class: 'd-n' }, `Record ${n + 1} of ${rs.length}`) : null, h('p', { class: 'd-t' }, x.title, ' ', statusTag(r)),
        h('h3', {}, 'How this page reads it'), h('dl', {}, [['Type', r.form], ['Filed', fmt.date(r.date)], ['Financial year', yearOf(r)], ...x.facts].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
        h('h3', {}, 'Original record, unchanged'), h('pre', { tabindex: 0 }, JSON.stringify(r.raw, null, 2))); }),
      iss.length ? h('section', {}, h('h3', {}, 'Related data checks'), h('ul', {}, iss.map(i => h('li', {}, `${i.title} (${i.status === 'open' ? 'needs checking' : 'handled'})`)))) : '');
    d.showModal(); d.scrollTop = 0;
  }

  /* ---------- controls ---------- */
  function wire() {
    const nav = $('nav'), mb = $('menu-btn'), menu = o => { nav.classList.toggle('open', o); mb.setAttribute('aria-expanded', String(o)); };
    mb.addEventListener('click', () => menu(!nav.classList.contains('open'))); nav.addEventListener('click', () => menu(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { CS.hideTip(); if (nav.classList.contains('open')) { menu(false); mb.focus(); } } });
    document.addEventListener('click', e => { if (!e.target.closest('.top')) menu(false); });
    addEventListener('scroll', CS.hideTip, { passive: true });
    $('expand').addEventListener('click', () => { view.open = !view.open; $('expand').textContent = view.open ? 'Close all events' : 'Open all events'; $('expand').setAttribute('aria-pressed', String(view.open)); document.querySelectorAll('#chapters details').forEach(d => { d.open = view.open; }); });
    $('more-chapters').addEventListener('click', () => { view.chapters = Infinity; chapters(); });
    $('more-filings').addEventListener('click', () => { view.rows += ROWS * 2; table(); });
    const refilter = () => { view.rows = ROWS; table(); };
    $('filters').addEventListener('input', refilter); $('filters').addEventListener('submit', e => e.preventDefault()); $('filters').addEventListener('reset', () => setTimeout(refilter)); $('csv').addEventListener('click', csv);
    $('dialog').addEventListener('click', e => { if (e.target === $('dialog')) $('dialog').close(); });
    $('file').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; const t = f.size > 2e7 ? null : await f.text(); e.target.value = ''; scrollTo(0, 0); if (t === null) { problem(new CS.InputError('wrong', 'This file is too large', 'Choose a filings file smaller than 20 MB.')); sampleBar('file', f.name); } else open('file', t, f.name); });
    $('sample-btns').append(...Object.keys(CS.samples).map(k => h('button', { class: 'btn light', type: 'button', onclick: () => go(k) }, CS.samples[k].label)));
    // The hero links to years that may still be folded away in a long history.
    document.addEventListener('click', e => { const a = e.target.closest('a[href^="#fy-"]'); if (a && !document.querySelector(a.getAttribute('href'))) { view.chapters = Infinity; chapters(); } });
    const links = [...nav.querySelectorAll('a')], io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) links.forEach(a => a.getAttribute('href') === '#' + x.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }), { rootMargin: '-30% 0px -65% 0px' });
    document.querySelectorAll('#content > section').forEach(x => io.observe(x));
  }
  wire();
  const want = new URLSearchParams(location.search).get('sample'), hash = location.hash;
  (Object.prototype.hasOwnProperty.call(CS.samples, want || '') ? open(want, CS.samples[want].text()) : open(HOME)).then(() => { const t = hash.length > 1 && document.getElementById(hash.slice(1)); if (t) t.scrollIntoView(); });
})(window.CS);
