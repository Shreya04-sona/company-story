/* Expected values below were worked out by hand from filings.json, not copied from the app. */
(async function () {
  const results = [], eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); results.push({ name, ok, got, want }); };
  const near = (name, got, want, tol = 0.05) => results.push({ name, ok: got !== null && Math.abs(got - want) <= tol, got, want });
  const kind = t => { try { CS.parse(t); return 'ok'; } catch (e) { return e.kind || 'crash: ' + e.message; } };

  const before = JSON.stringify(window.FILINGS_OFFLINE), m = CS.build(CS.validate(window.FILINGS_OFFLINE)), y = l => m.years.find(x => x.label === l);
  eq('19 records, 18 unique, 1 duplicate', [m.data.records.length, m.data.unique.length, m.data.duplicates.map(r => r.id)], [19, 18, ['S1081']]);
  eq('Revenue by year in lakh', m.years.map(x => x.revenue), [18.4, 96.4, 214.7, 198.3, null, 412.9, 638, 8.91, 1124.6]);
  eq('Profit by year in lakh', m.years.map(x => x.profit), [-3.1, 4.1, 18.2, -22.6, null, 29.8, 54, 0.77, 102.3]);
  [['2016-17', -16.85], ['2017-18', 4.25], ['2018-19', 8.48], ['2019-20', -11.40], ['2021-22', 7.22], ['2022-23', 8.46], ['2023-24', 8.64], ['2024-25', 9.10]].forEach(([l, v]) => near('Margin ' + l, y(l).margin, v, .006));
  [['2017-18', 423.91], ['2018-19', 122.72], ['2019-20', -7.64], ['2022-23', 54.52], ['2023-24', -98.60], ['2024-25', 12521.77]].forEach(([l, v]) => near('Growth ' + l, y(l).growth, v, .006));
  eq('No growth beside the gap', [y('2016-17').growth, y('2020-21').growth, y('2021-22').growth], [null, null, null]);
  eq('2020-21 is missing, not zero', [y('2020-21').missing, y('2020-21').revenue], [true, null]);
  eq('Revised accounts used, original kept', [y('2021-22').record.id, y('2021-22').replaced.map(r => r.id)], ['S1171', ['S1166']]);
  eq('Issues found', m.issues.map(i => i.key + ':' + i.status).sort(), ['duplicate:handled', 'late:open', 'loan:open', 'missing:open', 'order:handled', 'returns:open', 'revised:handled', 'units:handled', 'unusual:open']);
  eq('Only 2023-24 is flagged', m.years.filter(x => x.flagged).map(x => x.label), ['2023-24']);
  eq('Crore reading offered, not applied', [m.hint.revenue, m.hint.profit, y('2023-24').revenue], [891, 77, 8.91]);
  const w = CS.whatIf(m.years, m.hint); near('What-if growth 2023-24', w[7].growth, 39.66, .01); near('What-if growth 2024-25', w[8].growth, 26.22, .01);
  eq('What-if leaves filed years alone', y('2023-24').revenue, 8.91);
  near('Growth since last clear year', m.stats.sinceBase, 76.27, .01);
  eq('Performance', m.performance.label, 'Growing and profitable');
  eq('Source data untouched', JSON.stringify(window.FILINGS_OFFLINE) === before, true);
  eq('Every insight cites a real filing', m.insights.every(i => i.refs.length && i.refs.every(r => m.data.unique.some(u => u.id === r))), true);

  eq('Dates', ['2019-10-29', '29/10/2019', '31/02/2020', '2019-13-01', '', null, 'soon'].map(d => CS.parseDate(d).iso), ['2019-10-29', '2019-10-29', null, null, null, null, null]);
  eq('Units', [CS.toLakh(1840000, 'rupees'), CS.toLakh(6.38, 'crores'), CS.toLakh(8.91, 'lakhs'), CS.toLakh(5, 'dozens'), CS.toLakh(null, 'lakhs'), CS.toLakh('', 'lakhs')], [18.4, 638, 8.91, null, null, null]);
  eq('Financial years', ['2016-17', '1999-00', '2016-18', '', null].map(CS.fyStart), [2016, 1999, null, null, null]);
  eq('Bad input', ['', '   ', '{oops', '[]', 'null', '{"filings":5}', '{"filings":[]}', '{"filings":[null,3]}'].map(kind), ['empty', 'empty', 'wrong', 'wrong', 'wrong', 'wrong', 'empty', 'wrong']);
  const messy = CS.build(CS.parse(CS.samples.messy.text()));
  eq('Messy file: issues', ['conflict', 'date', 'fy', 'loan', 'missing', 'unit-unknown', 'value'].filter(k => !messy.issues.some(i => i.key === k)), []);
  eq('Messy file: gaps stay empty', messy.years.map(x => x.profit), [null, null, null, 0]);
  const long = CS.build(CS.parse(CS.samples.long.text())); eq('Long file', [long.years.length, long.data.unique.length], [46, 231]);
  const one = CS.build(CS.validate({ filings: [{ id: 'A', form: 'Director joined', filed: '2020-01-01' }] })); eq('No accounts at all', [one.years.length, one.performance.label], [0, 'Not enough data']);
  if (location.protocol.startsWith('http')) { const j = await (await fetch('../data/filings.json')).json(); eq('filings.json and the offline copy match', JSON.stringify(j) === before, true); }

  const bad = results.filter(r => !r.ok);
  document.getElementById('result').textContent = bad.length ? `${bad.length} of ${results.length} tests failed` : `All ${results.length} tests passed`;
  results.forEach(r => { const li = document.createElement('li'); li.className = r.ok ? '' : 'fail'; li.textContent = r.name + (r.ok ? '' : ': got ' + JSON.stringify(r.got) + ', expected ' + JSON.stringify(r.want)); document.getElementById('list').append(li); });
})();
