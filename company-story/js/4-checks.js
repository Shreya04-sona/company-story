/* Step 4. Look for problems. Each check returns issues of one shape:
   status "handled" = we could deal with it safely; "open" = someone should check the source document. */
(function (CS) {
  const f = () => CS.fmt;
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const some = (a, n = 6) => a.length > n ? a.slice(0, n).join(', ') + ' and ' + (a.length - n) + ' more' : list(a);
  const ids = rs => [...new Set(rs.map(r => r.id))];
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

  function duplicates(d) {
    if (!d.duplicates.length) return [];
    const mixed = d.duplicates.some(r => r.dateRaw !== r.duplicateOf.dateRaw), names = ids(d.duplicates);
    const eg = d.duplicates[0];
    return [{
      key: 'duplicate', title: names.length === 1 ? 'The same filing is listed twice' : 'Some filings are listed more than once', severity: 'Low', status: 'handled', refs: names,
      found: `${some(names)} ${names.length === 1 ? 'appears' : 'appear'} more than once with matching details.` + (mixed ? ` Only the way the date is written differs: “${eg.duplicateOf.dateRaw}” and “${eg.dateRaw}”.` : ''),
      handled: 'Counted once. The extra copy stays in the filing history, marked as a duplicate.',
      impact: `${d.records.length} records in the file become ${d.unique.length} unique filings. No revenue or profit is counted twice.`,
      verify: 'No further check needed.'
    }];
  }

  function conflicts(d) {
    return d.conflicts.map(([a]) => a.id).filter((v, i, x) => x.indexOf(v) === i).map(id => ({
      key: 'conflict', title: 'One filing ID, two different records', severity: 'High', status: 'open', refs: [id],
      found: `${id} is used by records whose details do not match.`,
      handled: 'Both are kept and shown. We did not guess which one is right.',
      impact: 'If both are accounts for one year, only one is used in the charts.', verify: `Look up ${id} in the original register.`
    }));
  }

  function revisions(d, years) {
    return years.filter(y => y.replaced && y.replaced.length).map(y => {
      const old = y.replaced[0], now = y.record, m = f().money;
      const clear = now.revised && y.replaced.every(r => !r.revised);
      return {
        key: 'revised', title: clear ? `The ${y.label} accounts were revised` : `More than one set of accounts for ${y.label}`, severity: clear ? 'Low' : 'Medium', status: clear ? 'handled' : 'open', refs: ids([now, ...y.replaced]), years: [y.start],
        found: `${old.id} (${f().date(old.date)}) reported revenue of ${m(old.revenue)} and profit of ${m(old.profit)}. ${now.id} (${f().date(now.date)}) reports ${m(now.revenue)} and ${m(now.profit)}.`,
        handled: clear ? `The revised figures from ${now.id} are used everywhere. ${old.id} is kept in the history as replaced.` : `The latest, ${now.id}, is used. None is clearly marked as the only revision.`,
        impact: old.revenue !== null && now.revenue !== null && old.profit !== null && now.profit !== null ? `Revenue changes by ${m(CS.round(now.revenue - old.revenue), true)} and profit by ${m(CS.round(now.profit - old.profit), true)}.` : 'The two sets cannot be fully compared.',
        verify: clear ? 'Optional: the filing does not say why the figures changed.' : 'Confirm which set of accounts is final.'
      };
    });
  }

  function units(d) {
    const acc = d.unique.filter(r => r.type === 'accounts'), out = [];
    const used = ['rupees', 'lakhs', 'crores'].filter(u => acc.some(r => r.unit === u));
    if (used.length > 1) {
      const odd = acc.filter(r => r.unit !== 'lakhs' && r.unit);
      out.push({
        key: 'units', title: 'Amounts are written in different units', severity: 'Medium', status: 'handled', refs: ids(odd),
        found: `Accounts are reported in ${list(used)}. Read side by side without converting, they would be badly out of scale.`,
        handled: 'Everything is converted to ₹ lakh before any calculation: rupees ÷ 1,00,000, crores × 100, lakhs as they are.',
        impact: odd.slice(0, 3).map(r => `${r.id}: ${f().num(CS.parseNumber(r.raw.revenue))} ${r.unit} becomes ${f().money(r.revenue)}.`).join(' '),
        verify: 'No further check needed for the conversion itself.'
      });
    }
    const unknown = acc.filter(r => !r.unit);
    if (unknown.length) out.push({
      key: 'unit-unknown', title: 'A unit we don’t recognise', severity: 'High', status: 'open', refs: ids(unknown),
      found: `${some(ids(unknown))} ${unknown.length === 1 ? 'does' : 'do'} not say rupees, lakhs or crores.`,
      handled: 'The amounts are left out, not guessed.', impact: 'Those years show no figure in the charts. They are not shown as zero.', verify: 'Find the unit in the original accounts.'
    });
    return out;
  }

  function values(d) {
    const out = [], acc = d.unique.filter(r => r.type === 'accounts');
    const gap = acc.filter(r => r.unit && (r.revenue === null || r.profit === null));
    if (gap.length) out.push({
      key: 'value', title: 'Revenue or profit is missing from some accounts', severity: 'Medium', status: 'open', refs: ids(gap),
      found: `${some(ids(gap))} ${gap.length === 1 ? 'is' : 'are'} missing a usable figure for revenue, profit or both.`, handled: 'Shown as “not reported”, never as zero.',
      impact: 'Margin and growth are left out wherever they depend on the missing figure.', verify: 'Read the figure from the original accounts.'
    });
    const badDate = d.unique.filter(r => !r.date);
    if (badDate.length) out.push({
      key: 'date', title: 'Some dates can’t be read', severity: 'Medium', status: 'open', refs: ids(badDate),
      found: `${some(badDate.map(r => `${r.id} (“${r.dateRaw == null || r.dateRaw === '' ? 'blank' : r.dateRaw}”)`))}.`, handled: 'The filings are kept and marked “date unknown”.',
      impact: 'They can’t be placed on the timeline by date.', verify: 'Look up the filing date.'
    });
    const badFy = acc.filter(r => r.fy === null);
    if (badFy.length) out.push({
      key: 'fy', title: 'Accounts with no usable financial year', severity: 'High', status: 'open', refs: ids(badFy),
      found: `${some(badFy.map(r => `${r.id} (“${r.fyRaw == null || r.fyRaw === '' ? 'blank' : r.fyRaw}”)`))}.`, handled: 'Kept in the filing history and left out of the charts.',
      impact: 'Their revenue and profit are not included in any total or trend.', verify: 'Confirm which year these accounts cover.'
    });
    return out;
  }

  function missingYears(d, years) {
    const gaps = years.filter(y => y.missing);
    if (!gaps.length) return [];
    const after = years.filter(y => !y.missing && y.previous && y.start - y.previous.start > 1);
    return [{
      key: 'missing', title: gaps.length === 1 ? `No accounts for ${gaps[0].label}` : `No accounts for ${gaps.length} years`, severity: 'High', status: 'open', refs: [], years: gaps.map(y => y.start),
      found: `The file has accounts before and after ${some(gaps.map(y => y.label))}, but none for ${gaps.length === 1 ? 'that year' : 'those years'}.`,
      handled: 'Shown as a gap. It is not treated as zero, and no figure is estimated.',
      impact: after.length ? `There is no one-year growth figure for ${some([...gaps, ...after].map(y => y.label).sort())}, because each needs the missing accounts.` : 'Growth cannot be calculated across the gap.',
      verify: 'Find out whether these accounts were filed. They may only be missing from this file.'
    }];
  }

  function sequenceOutliers(d) {
    // Longest run of filing numbers whose dates also move forward. Whatever is left is out of step.
    const r = d.unique.filter(x => x.date && /\d+$/.test(x.id)).map(x => ({ r: x, n: Number(/\d+$/.exec(x.id)[0]) })).sort((a, b) => a.n - b.n);
    if (r.length < 4 || r.length > 3000) return { sorted: r, out: [] };
    const len = [], prev = []; let best = 0;
    r.forEach((x, i) => { len[i] = 1; prev[i] = -1; for (let j = 0; j < i; j++) if (r[j].r.date <= x.r.date && len[j] + 1 > len[i]) { len[i] = len[j] + 1; prev[i] = j; } if (len[i] > len[best]) best = i; });
    const keep = new Set(); for (let i = best; i >= 0; i = prev[i]) keep.add(i);
    return { sorted: r, out: r.filter((_, i) => !keep.has(i)).map(x => x.r) };
  }

  function loans(d, seq) {
    const out = [], reg = d.unique.filter(r => r.type === 'loan'), used = new Set();
    d.unique.filter(r => r.type === 'repaid').forEach(p => {
      const same = reg.filter(r => !used.has(r) && r.lender === p.lender && r.amount === p.amount);
      const ok = same.find(r => r.date && p.date && r.date <= p.date);
      const m = ok || same[0]; if (m) used.add(m);
      if (ok || (m && (!m.date || !p.date))) return;
      const what = `${f().money(p.amount)}${p.lender ? ' ' + p.lender : ''} loan`;
      if (!m) { out.push({ key: 'loan', title: 'A loan is repaid but was never registered', severity: 'Medium', status: 'open', refs: [p.id], found: `${p.id} records repayment of a ${what}. No matching registration is in the file.`, handled: 'Shown as filed.', impact: 'The loan history is incomplete.', verify: 'Look for the loan registration.' }); return; }
      const i = seq.sorted.findIndex(x => x.r === p), a = seq.sorted[i - 1], b = seq.sorted[i + 1];
      const clue = seq.out.includes(p) && a && b ? ` One clue: ${p.id} is numbered between ${a.r.id} (${f().date(a.r.date)}) and ${b.r.id} (${f().date(b.r.date)}), so its date looks out of step with its number. That is not proof.` : '';
      m.linked = p; p.linked = m;
      out.push({
        key: 'loan', title: 'A loan is repaid before it was registered', severity: 'High', status: 'open', refs: [p.id, m.id],
        found: `The ${what} is marked repaid on ${f().date(p.date)} (${p.id}) but registered on ${f().date(m.date)} (${m.id}).${clue}`,
        handled: 'Both filings are shown with the dates they were filed with. We have not decided which one is wrong.',
        impact: 'Revenue and profit are not affected. We can’t say from this file whether the loan is still outstanding.',
        verify: 'Check both dates against the bank’s letter and the charge register.'
      });
    });
    return out;
  }

  const FALL = 0.2, RISE = 10;
  function unusual(d, years) {
    const r = years.filter(y => y.revenue !== null && y.revenue > 0), out = [];
    r.forEach((y, i) => {
      const p = r[i - 1], n = r[i + 1];
      if (!p || p.flagged && !(n)) return;
      const down = y.revenue / p.revenue, next = n ? n.revenue / y.revenue : null;
      const dip = down <= FALL, spike = down >= 1 / FALL && next !== null && next <= FALL, jump = down >= RISE && !p.flagged;
      if (!dip && !spike && !jump) return;
      if (dip && p.flagged) return; // the fall back after a flagged spike is part of the same issue
      y.flagged = true;
      let hint = null;
      if (n && (dip || spike)) {
        const mid = Math.sqrt(p.revenue * n.revenue);
        ['rupees', 'lakhs', 'crores'].filter(u => u !== y.record.unit).forEach(u => {
          const v = CS.toLakh(y.record.raw.revenue, u);
          if (v && v / mid > 0.5 && v / mid < 2) hint = { start: y.start, label: y.label, unit: u, revenue: v, profit: CS.toLakh(y.record.raw.profit, u), id: y.record.id };
        });
      }
      y.hint = hint;
      const m = f().money, chg = (y.revenue / p.revenue - 1) * 100;
      out.push({
        key: 'unusual', title: `${y.label} revenue looks out of line`, severity: 'High', status: 'open', refs: ids([p.record, y.record].concat(n ? [n.record] : [])), years: [y.start], hint,
        found: `Revenue goes from ${m(p.revenue)} in ${p.label} to ${m(y.revenue)} in ${y.label} (${f().pct(chg, true)})` + (n ? `, then to ${m(n.revenue)} in ${n.label}.` : '.') +
          (hint ? ` The filing says “${y.record.unitRaw}”. If the same numbers were in ${hint.unit}, revenue would be ${m(hint.revenue)} and profit ${m(hint.profit)}, which would sit in line with the years around it.` : ''),
        handled: 'The figure is shown exactly as filed and marked in every chart. We have not corrected it or called it an error.' + (hint ? ' You can switch the charts to see the other reading.' : ''),
        impact: `Growth into and out of ${y.label} is very large and should not be relied on yet.`,
        verify: `Open the signed ${y.label} accounts (${y.record.id}) and confirm the ${hint ? 'unit' : 'amount'}.`
      });
    });
    return out;
  }

  function annualReturns(d, years) {
    const have = new Set(d.unique.filter(r => r.type === 'return' && r.fy !== null).map(r => r.fy));
    if (!have.size) return [];
    const none = years.filter(y => !have.has(y.start));
    if (!none.length) return [];
    return [{
      key: 'returns', title: `Annual returns are on file for only ${years.length - none.length} of ${years.length} years`, severity: 'Medium', status: 'open', refs: ids(d.unique.filter(r => r.type === 'return')),
      found: `There is no annual return for ${some(none.map(y => y.label), 8)}.`,
      handled: 'Shareholder numbers appear only for years with a return. Nothing is filled in between.',
      impact: 'We can see that the number of shareholders changed, but not when.', verify: 'Check whether the other returns were filed and are only missing here.'
    }];
  }

  function lateAccounts(d, years) {
    const first = years.filter(y => y.record).map(y => {
      const r = [y.record, ...y.replaced].filter(x => x.date && !x.revised).sort((a, b) => a.date < b.date ? -1 : 1)[0];
      return r && { y, r, days: Math.round((Date.parse(r.date) - Date.UTC(y.start + 1, 2, 31)) / 864e5) };
    }).filter(Boolean);
    if (first.length < 4) return [];
    const usual = first.map(x => x.days).sort((a, b) => a - b)[Math.floor(first.length / 2)];
    const late = first.filter(x => x.days - usual > 45);
    if (!late.length) return [];
    return [{
      key: 'late', title: late.length === 1 ? `The ${late[0].y.label} accounts came later than usual` : 'Some accounts came later than usual', severity: 'Low', status: 'open', refs: late.map(x => x.r.id),
      found: `${some(late.map(x => `${x.r.id} was filed on ${f().date(x.r.date)}, ${plural(Math.round((x.days - usual) / 7), 'week')} later in the cycle than this company’s usual accounts`), 3)}.`,
      handled: 'The date is used as filed.', impact: 'No effect on the figures.', verify: 'Check whether a longer deadline applied that year, or whether a late fee was due.'
    }];
  }

  function outOfOrder(d, seq, loanIssues) {
    const covered = new Set(loanIssues.flatMap(i => i.refs)), rest = seq.out.filter(r => !covered.has(r.id));
    if (!rest.length) return [];
    return [{
      key: 'order', title: 'Filing numbers and dates are not in the same order', severity: 'Low', status: 'handled', refs: ids(rest),
      found: `${some(ids(rest))} ${rest.length === 1 ? 'has a date' : 'have dates'} that ${rest.length === 1 ? 'does' : 'do'} not follow the order of the filing numbers.`,
      handled: 'The timeline is ordered by date, not by filing number.', impact: 'No effect on the figures.', verify: 'No further check needed unless the exact filing date matters to you.'
    }];
  }

  const RANK = { High: 0, Medium: 1, Low: 2 };
  function runChecks(d, years) {
    const seq = sequenceOutliers(d), odd = unusual(d, years), ln = loans(d, seq);
    const issues = [...odd, ...ln, ...missingYears(d, years), ...conflicts(d), ...units(d), ...values(d), ...annualReturns(d, years), ...revisions(d, years), ...duplicates(d), ...lateAccounts(d, years), ...outOfOrder(d, seq, ln)];
    issues.sort((a, b) => (a.status === b.status ? 0 : a.status === 'open' ? -1 : 1) || RANK[a.severity] - RANK[b.severity]);
    const checking = new Set([...odd.flatMap(i => years.filter(y => i.years.includes(y.start)).map(y => y.record.id)), ...issues.filter(i => i.status === 'open' && !['unusual', 'returns'].includes(i.key)).flatMap(i => i.refs)]);
    d.records.forEach(r => {
      r.issues = issues.filter(i => i.refs.includes(r.id));
      r.status = r.role === 'duplicate' ? 'Duplicate, not counted' : r.role === 'replaced' ? (r.replacedBy.revised ? 'Replaced by revision' : 'Not used in charts') : checking.has(r.id) ? 'Needs checking' : r.role === 'revised' ? 'Revised, in use' : 'In use';
    });
    return issues;
  }

  Object.assign(CS, { runChecks, joinList: list, plural });
})(window.CS);
