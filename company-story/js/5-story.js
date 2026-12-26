/* Step 5. Put the results into words. Every sentence is built from calculated values. */
(function (CS) {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const nf = d => new Intl.NumberFormat('en-IN', { maximumFractionDigits: d });
  const fmt = {
    num: (n, d = 2) => n === null || n === undefined ? 'not reported' : (n < 0 ? '−' : '') + nf(d).format(Math.abs(n)),
    money: (n, sign) => n === null || n === undefined ? 'not reported' : (n < 0 ? '−' : sign && n > 0 ? '+' : '') + '₹' + nf(2).format(Math.abs(n)) + ' lakh',
    pct: (n, sign) => n === null || n === undefined ? 'not available' : (n < 0 ? '−' : sign && n > 0 ? '+' : '') + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(Math.abs(n)) + '%',
    date: (iso, short) => { if (!iso) return 'date unknown'; const [y, m, d] = iso.split('-').map(Number); return d + ' ' + (short ? MONTHS[m - 1].slice(0, 3) : MONTHS[m - 1]) + ' ' + y; }
  };
  CS.fmt = fmt;
  const { joinList, plural, fyLabel, fyOfDate } = CS;
  const profitWords = p => p === null ? 'profit not reported' : p < 0 ? 'a loss of ' + fmt.money(-p) : p === 0 ? 'no profit or loss' : 'a profit of ' + fmt.money(p);
  const labels = (ys, n = 5) => ys.length > n ? ys.length + ' years' : joinList(ys.map(y => y.label));

  function headline(s) {
    const { first: a, latest: b } = s;
    if (!b) return 'The filings are here, but no revenue figure could be read';
    if (a === b) return `Reported revenue was ${fmt.money(b.revenue)} in ${b.label}`;
    const n = b.start - a.start;
    const verb = b.revenue > a.revenue ? 'grew' : b.revenue < a.revenue ? 'fell' : 'moved';
    return `Revenue ${verb} from ${fmt.money(a.revenue)} to ${fmt.money(b.revenue)} in ${n < 11 ? ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] : n} ${n === 1 ? 'year' : 'years'}`;
  }

  function summary(m) {
    const out = [], s = m.stats, inc = m.data.unique.find(r => r.type === 'incorporation');
    if (inc) out.push(`Incorporated on ${fmt.date(inc.date)}` + (inc.directors.length ? ` with ${joinList(inc.directors)} as ${inc.directors.length > 1 ? 'directors' : 'director'}` : '') + (inc.capital !== null ? ` and ${fmt.money(inc.capital)} of capital` : '') + '.');
    if (s.profitable.length + s.losses.length) {
      const total = s.profitable.length + s.losses.length;
      out.push(`It made a profit in ${s.profitable.length} of the ${total} ${total === 1 ? 'year' : 'years'} with accounts` + (s.losses.length ? ` and a loss in ${labels(s.losses)}.` : '.'));
    }
    const open = m.issues.filter(i => i.status === 'open' && i.severity === 'High');
    if (open.length) {
      const bits = open.map(i => i.key === 'unusual' ? `the ${m.years.find(y => y.start === i.years[0]).label} revenue figure` : i.key === 'loan' ? 'the loan dates' : i.key === 'missing' ? `the missing ${i.years.length === 1 ? fyLabel(i.years[0]) : ''} accounts`.replace('  ', ' ') : i.title.toLowerCase().replace(/^a /, 'a '));
      const u = [...new Set(bits)];
      out.push(`Before relying on it, check ${u.length > 4 ? u.length + ' open questions' : joinList(u)}.`);
    }
    return out;
  }

  function chapterTitle(y, m) {
    const s = m.stats;
    if (!y) return 'Other events';
    if (y.missing) return 'No accounts on file';
    if (y.flagged) return 'A revenue figure that needs checking';
    if (y.revenue === null) return 'Accounts filed without a usable revenue figure';
    const lossBefore = y.previous && y.previous.profit !== null && y.previous.profit < 0;
    if (y === s.first) return y.profit < 0 ? 'First accounts, with a loss' : 'First accounts';
    if (y === s.topRevenue && y === s.topProfit) return 'Highest revenue and profit so far';
    if (y.profit < 0) return y.sincePrevious < 0 ? 'Revenue dips and the company makes a loss' : 'Revenue grows, but at a loss';
    const g = y.sincePrevious, gap = y.previous && y.start - y.previous.start > 1;
    const grow = g >= 300 ? `Revenue is ${Math.floor(g / 100 + 1)} times higher` : g >= 100 ? 'Revenue more than doubles' : g > 0 ? `Revenue grows ${fmt.pct(g)}` : g < 0 ? `Revenue falls ${fmt.pct(-g)}` : 'Revenue holds steady';
    if (lossBefore && y.profit > 0) return m.years.some(x => x.start < y.start && x.profit > 0) ? (gap ? 'Back in profit, with revenue ' + (g >= 100 ? 'more than double' : g >= 0 ? 'above' : 'below') + ` ${y.previous.label}` : 'Back in profit') : 'The first profit';
    return gap ? grow + ` since ${y.previous.label}` : grow;
  }

  function describe(r, m) {
    const facts = [];
    const add = (k, v) => v !== null && v !== undefined && v !== '' && facts.push([k, v]);
    let title = r.form, icon = 'file';
    switch (r.type) {
      case 'incorporation': title = 'Company incorporated'; icon = 'flag'; add('Directors', joinList(r.directors)); add('Starting capital', r.capital === null ? null : fmt.money(r.capital)); break;
      case 'accounts':
        icon = 'chart';
        title = r.role === 'replaced' ? (r.replacedBy.revised ? 'First version of the accounts, later replaced' : 'Another set of accounts, not used in the charts') : r.role === 'revised' ? 'Revised accounts filed' : 'Accounts filed';
        add('Revenue', fmt.money(r.revenue)); add('Profit or loss', fmt.money(r.profit)); add('As written in the filing', r.raw.revenue == null ? null : `${r.raw.revenue} and ${r.raw.profit} ${r.unitRaw || '(no unit)'}`); break;
      case 'return': {
        icon = 'people';
        const before = m.data.unique.filter(x => x.type === 'return' && x.fy !== null && x.fy < r.fy && x.shareholders !== null).sort((a, b) => b.fy - a.fy)[0];
        title = r.shareholders === null ? 'Annual return filed' : `Annual return: ${plural(r.shareholders, 'shareholder')}`;
        if (before && r.shareholders !== null && before.shareholders !== r.shareholders) title += `, ${r.shareholders > before.shareholders ? 'up' : 'down'} from ${before.shareholders}`;
        add('Shareholders', r.shareholders); if (before) add('Previous return on file', `${before.shareholders} in ${fyLabel(before.fy)} (${before.id})`); break;
      }
      case 'shares': icon = 'coins'; title = r.raised === null ? 'New shares issued' : `${fmt.money(r.raised)} raised by issuing shares`; add('Shares issued', r.shares === null ? null : fmt.num(r.shares)); add('Amount raised', r.raised === null ? null : fmt.money(r.raised)); if (r.shares > 0 && r.raised !== null) add('Price per share (calculated)', '₹' + fmt.num(r.raised * 100000 / r.shares)); break;
      case 'loan': icon = 'bank'; title = `${r.amount === null ? 'Loan' : fmt.money(r.amount) + ' loan'} registered${r.lender ? ' with ' + r.lender : ''}`; add('Lender', r.lender); add('Amount', r.amount === null ? null : fmt.money(r.amount)); break;
      case 'repaid': icon = 'bank'; title = `${r.amount === null ? 'Loan' : fmt.money(r.amount) + ' loan'} marked as repaid${r.lender ? ' to ' + r.lender : ''}`; add('Lender', r.lender); add('Amount', r.amount === null ? null : fmt.money(r.amount)); break;
      case 'left': icon = 'people'; title = `${r.name || 'A director'} left the board`; break;
      case 'joined': icon = 'people'; title = `${r.name || 'A director'} joined the board`; break;
      default: Object.entries(r.raw && typeof r.raw === 'object' ? r.raw : {}).filter(([k, v]) => !['id', 'form', 'filed', 'financial_year'].includes(k) && v !== null).slice(0, 8).forEach(([k, v]) => add(k.replace(/_/g, ' '), typeof v === 'object' ? JSON.stringify(v) : String(v)));
    }
    if (r.linked) add(r.type === 'loan' ? 'Marked as repaid' : 'Registered', `${fmt.date(r.linked.date)} (${r.linked.id})`);
    return { title, icon, facts };
  }

  /** One line for the filing table. */
  function detailLine(r, m) {
    if (r.type === 'accounts') return `Revenue ${fmt.money(r.revenue)}, ${r.profit < 0 ? 'loss ' + fmt.money(-r.profit) : 'profit ' + fmt.money(r.profit)}`;
    if (r.type === 'incorporation') return [r.directors.length ? 'Directors: ' + joinList(r.directors) : '', r.capital !== null ? 'capital ' + fmt.money(r.capital) : ''].filter(Boolean).join(', ');
    if (r.type === 'return') return r.shareholders === null ? 'Shareholders not reported' : plural(r.shareholders, 'shareholder');
    if (r.type === 'shares') return `${fmt.num(r.shares)} shares, ${fmt.money(r.raised)} raised`;
    if (r.type === 'loan' || r.type === 'repaid') return [r.lender, fmt.money(r.amount)].filter(Boolean).join(', ');
    if (r.type === 'left' || r.type === 'joined') return r.name || 'Name not reported';
    return r.note || describe(r, m).facts.map(x => x.join(': ')).join(', ').slice(0, 160) || 'No details';
  }

  function chapters(m) {
    const map = new Map(m.years.map(y => [y.start, { start: y.start, label: y.label, year: y, events: [] }])), undated = [];
    m.data.unique.forEach(r => {
      const s = (r.type === 'accounts' || r.type === 'return') && r.fy !== null ? r.fy : fyOfDate(r.date);
      if (s === null) { undated.push(r); return; }
      if (!map.has(s)) map.set(s, { start: s, label: fyLabel(s), year: null, events: [] });
      map.get(s).events.push(r);
    });
    const out = [...map.values()].sort((a, b) => a.start - b.start);
    out.forEach(c => { c.events.sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1); c.title = chapterTitle(c.year, m); });
    if (undated.length) out.push({ start: null, label: 'Date unknown', year: null, events: undated, title: 'Filings we could not place in a year' });
    return out;
  }

  /** Observations: figure, sentence, how it was worked out, and the filings behind it. */
  function insights(m) {
    const s = m.stats, out = [], ref = ys => ys.filter(y => y && y.record).map(y => y.record.id);
    const add = (group, figure, text, how, refs) => out.push({ group, figure, text, how, refs });
    if (s.topRevenue) add('good', fmt.money(s.topRevenue.revenue), `Largest revenue on file, in ${s.topRevenue.label}.`, `Highest of ${plural(s.withRevenue.length, 'year')} with a revenue figure.`, ref([s.topRevenue]));
    if (s.topProfit) add('good', fmt.money(s.topProfit.profit), `Highest profit on file, in ${s.topProfit.label}.`, `Highest of ${plural(s.profitable.length + s.losses.length, 'year')} with a profit figure.`, ref([s.topProfit]));
    if (s.profitable.length) add('good', `${s.profitable.length} of ${s.profitable.length + s.losses.length}`, `Years with a profit: ${labels(s.profitable, 8)}.`, 'Counts years where filed profit is above zero.', ref(s.profitable));
    if (s.latest && s.base && s.sinceBase !== null && !s.latest.flagged) add(s.sinceBase >= 0 ? 'good' : 'bad', fmt.pct(s.sinceBase, true), `Revenue change from ${s.base.label} to ${s.latest.label}.` + (s.latest.start - s.base.start > 1 ? ' This compares the two nearest years with no open question on the figure.' : ''), `${fmt.num(s.latest.revenue)} ÷ ${fmt.num(s.base.revenue)} − 1`, ref([s.base, s.latest]));
    if (s.latest && s.base && s.latest.margin !== null && s.base.margin !== null) { const d = s.latest.margin - s.base.margin; add(d >= 0 ? 'good' : 'bad', fmt.pct(s.latest.margin), `Profit margin in ${s.latest.label}, ${Math.abs(d) < .05 ? 'level with' : d > 0 ? 'up from' : 'down from'} ${fmt.pct(s.base.margin)} in ${s.base.label}. That is ₹${fmt.num(s.latest.margin, 1)} kept from every ₹100 of revenue.`, 'Profit ÷ revenue', ref([s.base, s.latest])); }
    const worst = s.losses.slice().sort((a, b) => a.profit - b.profit)[0];
    if (worst) add('bad', fmt.money(worst.profit), `Largest loss, in ${worst.label}. ` + (s.losses.length > 1 ? `The company also made a loss in ${labels(s.losses.filter(y => y !== worst))}.` : 'It is the only loss on file.'), 'Lowest filed profit figure.', ref([worst, ...s.losses.filter(y => y !== worst)]));
    const falls = m.years.filter(y => y.growth !== null && y.growth < 0 && !y.flagged);
    if (falls.length) { const w = falls.sort((a, b) => a.growth - b.growth)[0]; add('bad', fmt.pct(w.growth, true), `Revenue fell in ${w.label}, from ${fmt.money(w.previous.revenue)} to ${fmt.money(w.revenue)}.` + (falls.length > 1 ? ` It fell in ${falls.length} years in all.` : ''), `${fmt.num(w.revenue)} ÷ ${fmt.num(w.previous.revenue)} − 1`, ref([w.previous, w])); }
    m.years.filter(y => y.flagged).slice(0, 3).forEach(y => add('check', fmt.money(y.revenue), `Reported revenue for ${y.label}, against ${fmt.money(y.previous.revenue)} in ${y.previous.label}. The filings don’t explain the change.`, `${fmt.num(y.revenue)} ÷ ${fmt.num(y.previous.revenue)} − 1 = ${fmt.pct(y.sincePrevious, true)}`, ref([y.previous, y])));
    if (s.missing.length) add('check', plural(s.missing.length, 'year'), `No accounts for ${labels(s.missing)}, so any growth across the gap can’t be split by year.`, 'Years between the first and latest accounts with none on file.', ref([m.years[m.years.indexOf(s.missing[0]) - 1], m.years.find(y => y.start > s.missing[s.missing.length - 1].start)]));
    const inc = m.data.unique.find(r => r.type === 'incorporation');
    if (inc && inc.date && s.first && fyOfDate(inc.date) === s.first.start) { const months = Math.floor((Date.UTC(s.first.start + 1, 2, 31) - Date.parse(inc.date)) / 864e5 / 30.44); if (months < 11) add('check', plural(months, 'month'), `The first year was a short one, from ${fmt.date(inc.date)} to 31 March ${s.first.start + 1}. Growth into the next year looks larger for that reason.`, 'Incorporation date to the end of the financial year, in whole months.', [inc.id, ...ref([s.first])]); }
    return out;
  }

  /** One short reading under each chart. */
  function notes(years) {
    const s = CS.stats(years), g = years.filter(y => y.growth !== null), mg = years.filter(y => y.margin !== null), n = {};
    const flagged = years.filter(y => y.flagged), assumed = years.find(y => y.assumed);
    const caveat = assumed ? ` This view assumes ${assumed.label} was in another unit. That is not confirmed.` : '';
    n.revenue = s.latest ? (s.first === s.latest ? `Only ${s.latest.label} has a revenue figure.` : `Revenue went from ${fmt.money(s.first.revenue)} in ${s.first.label} to ${fmt.money(s.latest.revenue)} in ${s.latest.label}.`) + (flagged.length ? ` ${labels(flagged)} ${flagged.length > 1 ? 'break' : 'breaks'} the pattern and needs checking.` : '') + caveat : 'No revenue figure could be read.';
    n.profit = s.topProfit || s.losses.length ? [s.losses.length ? `Losses in ${labels(s.losses)}.` : 'No loss on file.', s.topProfit ? `The best year was ${s.topProfit.label}, with ${fmt.money(s.topProfit.profit)}.` : ''].join(' ') + caveat : 'No profit figure could be read.';
    n.compare = s.latest && s.latest.margin !== null ? `Both bars in a pair use the same scale. In ${s.latest.label} the company ${s.latest.margin >= 0 ? 'kept' : 'lost'} ₹${fmt.num(Math.abs(s.latest.margin), 1)} for every ₹100 it earned.` + caveat : 'Revenue and profit are both needed for this comparison.';
    if (mg.length) { const a = mg.reduce((x, y) => y.margin < x.margin ? y : x), b = mg.reduce((x, y) => y.margin > x.margin ? y : x), tail = []; for (let i = mg.length - 1; i > 0 && mg[i].margin >= mg[i - 1].margin; i--) tail.push(i); n.margin = `The margin ranged from ${fmt.pct(a.margin)} in ${a.label} to ${fmt.pct(b.margin)} in ${b.label}.` + (tail.length > 1 ? ` It has risen in each of the last ${tail.length} years with a figure.` : '') + caveat; } else n.margin = 'Margin needs both revenue and profit.';
    const clear = g.filter(y => !y.flagged && !(y.previous && y.previous.flagged)), up = clear.filter(y => y.growth > 0), down = clear.filter(y => y.growth < 0);
    n.growth = g.length ? `Leaving aside years that need checking, revenue rose in ${up.length} of ${plural(clear.length, 'year')}` + (down.length ? ` and fell in ${labels(down)}.` : '.') + ' Growth needs two years in a row, so there is no figure next to a gap.' + caveat : 'Growth needs accounts for two years in a row.';
    return n;
  }

  function build(source) {
    const data = CS.normalise(source), years = CS.buildYears(data), issues = CS.runChecks(data, years);
    const m = { data, years, issues, stats: CS.stats(years) };
    m.performance = CS.performance(m.stats);
    m.incorporated = data.unique.find(r => r.type === 'incorporation') || null;
    m.headline = headline(m.stats); m.summary = summary(m); m.chapters = chapters(m); m.insights = insights(m);
    m.hint = (issues.find(i => i.hint) || {}).hint || null;
    return m;
  }

  Object.assign(CS, { build, describe, detailLine, notes, profitWords });
})(window.CS);
