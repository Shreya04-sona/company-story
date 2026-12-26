/* Step 3. Pick one set of accounts per year and calculate from it. No figure here is typed in by hand. */
(function (CS) {
  const { round, fyLabel } = CS;

  /** Marked revisions win, then the latest filing. Records with no usable figure lose to those with one. */
  function pickAccounts(list) {
    const score = r => [r.revenue !== null || r.profit !== null ? 1 : 0, r.revised ? 1 : 0, r.date || ''];
    return list.slice().sort((a, b) => {
      const x = score(a), y = score(b);
      for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? 1 : -1;
      return 0;
    });
  }

  function derive(years) {
    let previous = null;
    years.forEach((y, i) => {
      y.margin = y.revenue > 0 && y.profit !== null ? y.profit / y.revenue * 100 : null;
      const p = years[i - 1];
      y.growth = p && p.revenue > 0 && y.revenue !== null ? (y.revenue / p.revenue - 1) * 100 : null;
      y.previous = previous; // last earlier year that has revenue, even across a gap
      y.sincePrevious = previous && previous.revenue > 0 && y.revenue !== null ? (y.revenue / previous.revenue - 1) * 100 : null;
      if (y.revenue !== null) previous = y;
    });
    return years;
  }

  function buildYears(data) {
    const byYear = new Map();
    data.unique.filter(r => r.type === 'accounts' && r.fy !== null).forEach(r => {
      if (!byYear.has(r.fy)) byYear.set(r.fy, []);
      byYear.get(r.fy).push(r);
    });
    if (!byYear.size) return [];
    const starts = [...byYear.keys()].sort((a, b) => a - b), years = [];
    // A mistyped year such as 1016-17 must not create a thousand empty rows.
    const last = starts[starts.length - 1], first = Math.max(starts[0], last - 150);
    for (let s = first; s <= last; s++) {
      const list = byYear.get(s);
      if (!list) { years.push({ start: s, label: fyLabel(s), missing: true, revenue: null, profit: null, record: null, replaced: [] }); continue; }
      const [use, ...rest] = pickAccounts(list);
      use.role = rest.length && use.revised ? 'revised' : 'used';
      rest.forEach(r => { r.role = 'replaced'; r.replacedBy = use; });
      years.push({ start: s, label: fyLabel(s), missing: false, revenue: use.revenue, profit: use.profit, record: use, replaced: rest });
    }
    return derive(years);
  }

  /** A separate what-if copy. The filed figures are left alone. */
  function whatIf(years, hint) {
    return derive(years.map(y => {
      const c = Object.assign({}, y);
      if (hint && y.start === hint.start) Object.assign(c, { revenue: hint.revenue, profit: hint.profit, assumed: true, flagged: false });
      return c;
    }));
  }

  function stats(years) {
    const rev = years.filter(y => y.revenue !== null), prof = years.filter(y => y.profit !== null);
    const max = (l, k) => l.reduce((a, b) => (!a || b[k] > a[k] ? b : a), null);
    const latest = rev[rev.length - 1] || null;
    const base = latest ? rev.filter(y => y !== latest && !y.flagged).pop() || null : null;
    return {
      reported: years.filter(y => !y.missing), missing: years.filter(y => y.missing), withRevenue: rev,
      first: rev[0] || null, latest, base,
      profitable: prof.filter(y => y.profit > 0), losses: prof.filter(y => y.profit < 0),
      topRevenue: max(rev, 'revenue'), topProfit: max(prof.filter(y => y.profit > 0), 'profit'),
      sinceBase: latest && base && base.revenue > 0 ? round((latest.revenue / base.revenue - 1) * 100) : null
    };
  }

  /** Plain rule: is revenue up on the last year without an open question, and is the latest year in profit? */
  function performance(s) {
    if (!s.latest) return { label: 'Not enough data', tone: 'neutral', basis: 'No revenue figure could be read.' };
    if (s.latest.flagged) return { label: 'Unclear', tone: 'warn', basis: 'The latest year has a figure that needs checking.' };
    if (!s.base || s.latest.profit === null) return { label: 'Not enough data', tone: 'neutral', basis: 'It takes two clear years of revenue and a profit figure.' };
    const up = s.latest.revenue > s.base.revenue, profit = s.latest.profit > 0;
    return {
      label: up ? (profit ? 'Growing and profitable' : 'Growing, not yet profitable') : (profit ? 'Profitable, not growing' : 'Shrinking, at a loss'),
      tone: up && profit ? 'good' : !up && !profit ? 'bad' : 'warn',
      basis: s.latest.label + ' compared with ' + s.base.label + ', the last earlier year with no open question.'
    };
  }

  Object.assign(CS, { buildYears, whatIf, stats, performance });
})(window.CS);
