/* Step 2. Turn every raw record into one common shape: ISO dates, ₹ lakh, tidy financial years.
   Each clean record keeps a pointer (`raw`) to the untouched original. */
(function (CS) {
  const round = n => Math.round(n * 1e6) / 1e6;
  const PER_LAKH = { rupees: n => n / 100000, lakhs: n => n, crores: n => n * 100 };
  const UNIT_ALIASES = { rupee: 'rupees', rupees: 'rupees', inr: 'rupees', lakh: 'lakhs', lakhs: 'lakhs', crore: 'crores', crores: 'crores' };
  const TYPES = {
    'incorporation': 'incorporation', 'accounts': 'accounts', 'annual return': 'return', 'share allotment': 'shares',
    'loan registered': 'loan', 'loan repaid': 'repaid', 'director left': 'left', 'director joined': 'joined'
  };

  function number(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'string' && /^\s*-?[\d,]*\.?\d+\s*$/.test(v)) return Number(v.replace(/[,\s]/g, ''));
    return null;
  }

  function unit(v) { return UNIT_ALIASES[String(v == null ? '' : v).trim().toLowerCase()] || null; }

  /** Returns null when the value is missing or the unit is unknown. Never returns 0 for a gap. */
  function toLakh(v, u) {
    const n = number(v), k = unit(u);
    return n === null || !k ? null : round(PER_LAKH[k](n));
  }

  /** Accepts 2019-10-29, 29/10/2019 and 29-10-2019. Rejects impossible dates such as 31 February. */
  function date(v) {
    const s = String(v == null ? '' : v).trim();
    let m, y, mo, d, format;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) { [y, mo, d] = [+m[1], +m[2], +m[3]]; format = 'YYYY-MM-DD'; }
    else if ((m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s))) { [d, mo, y] = [+m[1], +m[2], +m[3]]; format = 'DD/MM/YYYY'; }
    else return { iso: null, format: s ? 'unreadable' : 'missing' };
    const t = new Date(Date.UTC(y, mo - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return { iso: null, format: 'unreadable' };
    return { iso: t.toISOString().slice(0, 10), format };
  }

  const fyLabel = start => start + '-' + String((start + 1) % 100).padStart(2, '0');

  /** "2016-17" gives 2016. Anything that isn't two consecutive years gives null. */
  function fyStart(v) {
    const m = /^(\d{4})\s*[-–/]\s*(\d{2}|\d{4})$/.exec(String(v == null ? '' : v).trim());
    if (!m) return null;
    return Number(m[2]) % 100 === (Number(m[1]) + 1) % 100 ? Number(m[1]) : null;
  }

  /** The Indian financial year (April to March) that a date falls in. */
  function fyOfDate(iso) {
    if (!iso) return null;
    const [y, m] = iso.split('-').map(Number);
    return m >= 4 ? y : y - 1;
  }

  function record(raw, index) {
    const f = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const d = date(f.filed);
    const form = typeof f.form === 'string' && f.form.trim() ? f.form.trim() : 'Unknown form';
    const text = k => (typeof f[k] === 'string' && f[k].trim() ? f[k].trim() : null);
    return {
      index, raw,
      id: f.id == null || f.id === '' ? 'No ID (row ' + (index + 1) + ')' : String(f.id),
      form, type: TYPES[form.toLowerCase()] || 'other',
      date: d.iso, dateRaw: f.filed, dateFormat: d.format,
      fy: fyStart(f.financial_year), fyRaw: f.financial_year,
      unit: unit(f.unit), unitRaw: f.unit,
      revenue: toLakh(f.revenue, f.unit), profit: toLakh(f.profit, f.unit),
      revised: /revis/i.test(String(f.note || '')),
      directors: Array.isArray(f.directors) ? f.directors.map(String) : [],
      capital: toLakh(f.capital_inr, 'rupees'), raised: toLakh(f.raised_inr, 'rupees'), amount: toLakh(f.amount_inr, 'rupees'),
      shares: number(f.shares), shareholders: number(f.shareholders),
      name: text('name'), lender: text('lender'), note: text('note'),
      status: 'used', role: 'used'
    };
  }

  /* Two records are the same filing when everything matches once the date format is set aside. */
  function fingerprint(r) {
    const o = Object.assign({}, r.raw, { filed: r.date || r.dateRaw });
    return JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]]));
  }

  function normalise(source) {
    const records = source.filings.map(record);
    const seen = new Map(), unique = [], duplicates = [], conflicts = [];
    records.forEach(r => {
      const first = seen.get(r.id);
      if (!first) { seen.set(r.id, r); unique.push(r); return; }
      if (fingerprint(first) === fingerprint(r)) {
        r.role = 'duplicate'; r.duplicateOf = first; duplicates.push(r);
      } else { conflicts.push([first, r]); unique.push(r); }
    });
    const name = typeof source.company === 'string' && source.company.trim() ? source.company.trim() : 'Unnamed company';
    return { company: name, source, records, unique, duplicates, conflicts };
  }

  Object.assign(CS, { normalise, round, toLakh, parseDate: date, fyStart, fyLabel, fyOfDate, parseNumber: number, parseUnit: unit });
})(window.CS);
