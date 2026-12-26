/* Made-up test files, so anyone can see how the page copes with empty, wrong, messy and very long input. */
(function (CS) {
  const messy = {
    company: 'Messy Records Private Limited (test)', filings: [
      { id: 'T1', form: 'Incorporation', filed: '2018-05-02', directors: [], capital_inr: null },
      { id: 'T2', form: 'Accounts', filed: '31/02/2020', financial_year: '2018-19', unit: 'lakhs', revenue: 40, profit: null },
      { id: 'T3', form: 'Accounts', filed: '2020-10-20', financial_year: '2019-20', unit: 'dozens', revenue: 55, profit: 3 },
      { id: 'T4', form: 'Accounts', filed: '2021-10-20', financial_year: '', unit: 'lakhs', revenue: 61, profit: 4 },
      { id: 'T5', form: 'Accounts', filed: '2022-10-20', financial_year: '2021-22', unit: 'lakhs', revenue: '1,070.5', profit: 0 },
      { id: 'T5', form: 'Accounts', filed: '2022-10-20', financial_year: '2021-22', unit: 'lakhs', revenue: 92, profit: 6 },
      { form: 'Something new', filed: 'soon', colour: 'blue' },
      null,
      { id: 'T8', form: 'Loan repaid', filed: '2022-01-10', lender: 'Test Bank', amount_inr: 500000 }
    ]
  };
  function long() {
    const f = [], id = () => 'L' + (10001 + f.length);
    f.push({ id: id(), form: 'Incorporation', filed: '1979-04-12', financial_year: null, directors: ['A. First', 'B. Second', 'C. Third', 'D. Fourth', 'E. Fifth'], capital_inr: 100000 });
    let rev = 4;
    for (let y = 1979; y < 2025; y++) {
      rev = Math.round(rev * (1.12 + 0.22 * Math.sin(y * 1.7)) * 100) / 100 + 1;
      const fy = y + '-' + String((y + 1) % 100).padStart(2, '0');
      f.push({ id: id(), form: 'Director joined', filed: y + '-08-14', financial_year: null, name: 'Director number ' + (y - 1978) });
      f.push({ id: id(), form: 'Share allotment', filed: y + '-12-05', financial_year: null, shares: 1000 * (y - 1970), raised_inr: 2500000 * (y - 1970) });
      f.push({ id: id(), form: 'Accounts', filed: (y + 1) + '-10-28', financial_year: fy, unit: 'crores', revenue: Math.round(rev * 100) / 100, profit: Math.round(rev * 8 * Math.sin(y * 0.9)) / 100 });
      f.push({ id: id(), form: 'Annual return', filed: (y + 1) + '-11-27', financial_year: fy, shareholders: 5 + (y - 1979) * 13 });
      f.push({ id: id(), form: 'Director left', filed: (y + 1) + '-12-19', financial_year: null, name: 'Director number ' + (y - 1978) });
    }
    return { company: 'The Very Long Established and Even Longer Named Consolidated Packaging, Printing, Paperboard and Allied Industries (India) Private Limited', filings: f };
  }
  CS.samples = {
    empty: { label: 'Empty: no filings', text: () => JSON.stringify({ company: 'New Company Private Limited', filings: [] }) },
    wrong: { label: 'Wrong: not a filings file', text: () => '{"company": "Cut short", "fil' },
    messy: { label: 'Messy: gaps and bad values', text: () => JSON.stringify(messy) },
    long: { label: 'Very long: 46 years', text: () => JSON.stringify(long()) }
  };
})(window.CS);
