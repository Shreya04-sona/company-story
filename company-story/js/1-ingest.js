/* Step 1. Read the file and check its overall shape. Never changes the source. */
window.CS = window.CS || {};
(function (CS) {
  class InputError extends Error {
    constructor(kind, title, message) { super(message); this.kind = kind; this.title = title; }
  }

  function deepFreeze(o) {
    if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(deepFreeze); }
    return o;
  }

  /** Text in, frozen source object out. Throws InputError with wording fit for the reader. */
  function parse(text) {
    if (!String(text || '').trim()) throw new InputError('empty', 'This file is empty', 'There is nothing in it to read. Choose a filings file that has records in it.');
    let data;
    try { data = JSON.parse(String(text).replace(/^\uFEFF/, '')); }
    catch (e) { throw new InputError('wrong', 'We couldn’t read this file', 'It isn’t valid JSON. It may be a different kind of file, or it may have been cut short while downloading.'); }
    return validate(data);
  }

  function validate(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.filings))
      throw new InputError('wrong', 'This isn’t a filings file', 'It opened, but it has no list called “filings”, so there is no company history to show.');
    if (!data.filings.length)
      throw new InputError('empty', 'No filings yet', (typeof data.company === 'string' && data.company.trim() ? data.company.trim() : 'This company') + ' has no filings in this file. The story will appear once there is at least one.');
    if (!data.filings.some(f => f && typeof f === 'object' && !Array.isArray(f)))
      throw new InputError('wrong', 'We couldn’t read any of the filings', 'The list is there, but none of its entries look like filing records.');
    return deepFreeze(data);
  }

  CS.InputError = InputError;
  CS.parse = parse;
  CS.validate = d => validate(JSON.parse(JSON.stringify(d)));
})(window.CS);
