/**
 * CIN / LLPIN validation. Pure functions: no DOM, no network.
 * Works as a browser global (window.CinValidator) and as a Node module.
 *
 * Result shape:
 *   { raw, value, type: 'company'|'llp'|'unknown', valid, errors[], warnings[],
 *     segments[] (companies), company{} | llp{} }
 * errors[] / warnings[] are { rule, message }. A result is valid iff errors is empty.
 * Warnings mark things that are unusual or ambiguous but not provably wrong.
 */
(function (root) {
  'use strict';
  const T = (typeof module === 'object' && module.exports) ? require('./tables.js') : root.CinTables;

  const MIN_YEAR = 1850;
  const SEGMENTS = [
    { key: 'listing', label: 'Listing', start: 0, end: 1 },
    { key: 'industry', label: 'Industry', start: 1, end: 6 },
    { key: 'state', label: 'State', start: 6, end: 8 },
    { key: 'year', label: 'Year', start: 8, end: 12 },
    { key: 'category', label: 'Category', start: 12, end: 15 },
    { key: 'registration', label: 'Reg. no.', start: 15, end: 21 },
  ];

  /** Remove copy-paste noise without changing what the identifier says. */
  function normalise(raw) {
    return String(raw)
      .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')   // zero-width characters and BOM
      .replace(/[\u2010-\u2015\u2212]/g, '-')        // typographic dashes
      .trim()                                        // includes tabs, NBSP, \r
      .replace(/^["'“”‘’]+|["'“”‘’,;]+$/g, '')       // wrapping quotes, trailing separators
      .trim()
      .toUpperCase();
  }

  /** Split pasted text into entries, keeping order and source line numbers. */
  function splitLines(text) {
    const out = [];
    const lines = String(text).split(/\r\n|\r|\n/);
    for (let i = 0; i < lines.length; i++) {
      if (normalise(lines[i]) !== '') out.push({ line: i + 1, raw: lines[i] });
    }
    return out;
  }

  const issue = (rule, message) => ({ rule, message });
  const quote = (s) => `“${s}”`;

  /** Explain a digits-only segment that contains something else. */
  function digitsMessage(name, part, from, to) {
    const hint = /[OIL]/.test(part) ? ' Check for the letter O typed for zero, or I or L typed for one.' : '';
    return `${name} (characters ${from}–${to}) must be ${to - from + 1} digits; found ${quote(part)}.${hint}`;
  }

  function validateCin(value, currentYear) {
    const errors = [];
    const warnings = [];
    const parts = {};
    const segments = SEGMENTS.map((d) => {
      const text = value.slice(d.start, d.end);
      parts[d.key] = text;
      return { key: d.key, label: d.label, text, ok: true, meaning: '' };
    });
    const seg = Object.fromEntries(segments.map((x) => [x.key, x]));
    const fail = (key, rule, message) => { seg[key].ok = false; seg[key].meaning = 'Not valid'; errors.push(issue(rule, message)); };

    // 1. Listing status
    const listed = parts.listing === 'L' ? true : parts.listing === 'U' ? false : null;
    if (listed === null) fail('listing', 'prefix', `Prefix (character 1) must be L (listed) or U (unlisted); found ${quote(parts.listing)}.`);
    else seg.listing.meaning = listed ? 'Listed' : 'Unlisted';

    // 2. Industry code
    let industry = null;
    if (!/^\d{5}$/.test(parts.industry)) fail('industry', 'industry', digitsMessage('Industry code', parts.industry, 2, 6));
    else {
      const div = parts.industry.slice(0, 2);
      industry = { code: parts.industry, division: div, nic2004: T.NIC2004[div] || null, nic2008: T.NIC2008[div] || null };
      const names = [...new Set([industry.nic2004, industry.nic2008].filter(Boolean))];
      if (!names.length) {
        seg.industry.meaning = `Division ${div} not listed`;
        warnings.push(issue('industry-division', `Industry division ${div} is in neither NIC 2004 nor NIC 2008. It may come from an older classification; check MCA master data.`));
      } else seg.industry.meaning = names.join(' / ');
    }

    // 3. State
    const state = T.STATES[parts.state] || null;
    if (!state) {
      const hint = T.STATE_HINTS[parts.state] ? ' ' + T.STATE_HINTS[parts.state] : '';
      fail('state', 'state', `State code (characters 7–8) ${quote(parts.state)} is not a recognised CIN state or registrar code.${hint}`);
    } else seg.state.meaning = state.name;

    // 4. Year
    let year = null;
    if (!/^\d{4}$/.test(parts.year)) fail('year', 'year-format', digitsMessage('Year', parts.year, 9, 12));
    else if (+parts.year < MIN_YEAR) fail('year', 'year-range', `Year of incorporation ${parts.year} is before ${MIN_YEAR}.`);
    else if (+parts.year > currentYear) fail('year', 'year-range', `Year of incorporation ${parts.year} is in the future.`);
    else { year = +parts.year; seg.year.meaning = `Incorporated ${year}`; }

    // 5. Category
    const own = T.OWNERSHIP[parts.category] || null;
    if (!own) fail('category', 'category', `Company category (characters 13–15) ${quote(parts.category)} is not a recognised code (${Object.keys(T.OWNERSHIP).join(', ')}).`);
    else seg.category.meaning = own.label;

    // 6. Registration number
    if (!/^\d{6}$/.test(parts.registration)) fail('registration', 'registration', digitsMessage('Registration number', parts.registration, 16, 21));
    else {
      seg.registration.meaning = 'Registrar’s serial number';
      if (parts.registration === '000000') warnings.push(issue('registration-zero', 'Registration number 000000 is unlikely to have been allotted.'));
    }

    // Cross-field observations (warnings only: conversions keep the original year)
    if (own && own.note) warnings.push(issue('category-note', own.note));
    if (state && state.note) warnings.push(issue('state-note', state.note));
    if (state && state.since && year && year < state.since) {
      warnings.push(issue('state-year', `Registrar code ${parts.state} is new in ${state.since} but the year is ${year}. This is possible only if the CIN was re-issued later.`));
    }
    if (listed && own && (own.cls === 'Private' || own.cls === 'OPC')) {
      warnings.push(issue('listed-private', 'A listed prefix on a private or one-person company is unusual. Check MCA master data.'));
    }
    if (own && own.cls === 'OPC' && year && year < 2014) {
      warnings.push(issue('opc-year', 'One Person Companies began in 2014. An earlier year suggests a later conversion; check MCA master data.'));
    }

    return {
      type: 'company', errors, warnings, segments,
      company: {
        listed, industry, year,
        state: state ? { code: parts.state, name: state.name } : null,
        category: own ? {
          code: parts.category, label: own.label, cls: own.cls,
          government: own.government || null, foreignSubsidiary: !!own.foreign,
        } : null,
        registration: /^\d{6}$/.test(parts.registration) ? parts.registration : null,
      },
    };
  }

  /** Decide what a non-21-character entry was probably meant to be. */
  function diagnoseOther(value) {
    const unknown = (rule, message, suggestion) => ({ type: 'unknown', errors: [issue(rule, message)], warnings: [], suggestion });
    const llp = (rule, message, suggestion) => ({ type: 'llp', errors: [issue(rule, message)], warnings: [], suggestion });

    const compact = value.replace(/\s+/g, '');
    if (/\s/.test(value)) {
      const fixes = compact.length === 21 || /^[A-Z]{3}-\d{4}$/.test(compact);
      return unknown('spaces', fixes
        ? 'Contains spaces or tabs inside the number. Remove them and check again.'
        : 'Contains spaces or tabs. Enter one CIN or LLPIN per line, without names or other columns.',
      fixes ? compact : undefined);
    }
    if (/^[A-Z]{3}-?\d{4}$/.test(value)) return llp('llpin-hyphen', 'LLPIN is missing the hyphen between the letters and the digits.', value.slice(0, 3) + '-' + value.slice(3));
    if (/^F\d{5}$/.test(value)) return unknown('fcrn', 'This looks like a Foreign Company Registration Number (FCRN). It is neither a CIN nor an LLPIN, and this tool does not check it.');
    if (value.includes('-') && value.length <= 12) {
      const [a, ...rest] = value.split('-');
      const b = rest.join('-');
      if (rest.length > 1) return llp('llpin-format', 'LLPIN has more than one hyphen. The format is AAA-1234.');
      if (!/^[A-Z]{3}$/.test(a)) return llp('llpin-letters', `LLPIN must start with exactly three letters; found ${quote(a)} before the hyphen.`);
      return llp('llpin-digits', `LLPIN must end with exactly four digits; found ${quote(b)} after the hyphen.`);
    }
    if (/[^A-Z0-9]/.test(value)) {
      const bad = [...new Set(value.match(/[^A-Z0-9]/g))].join(' ');
      return unknown('characters', `Contains characters that neither format allows: ${bad}`);
    }
    if (value.length >= 15) return unknown('length', `Length is ${value.length}; a CIN has exactly 21 characters.`);
    return unknown('length', `Length is ${value.length}. A CIN has 21 characters; an LLPIN has 8, written AAA-1234.`);
  }

  /**
   * Validate one entry.
   * @param {string} raw  text of a single line
   * @param {{currentYear?: number}} [options]  injectable for tests
   */
  function validate(raw, options) {
    const currentYear = (options && options.currentYear) || new Date().getFullYear();
    const value = normalise(raw);
    let r;
    if (value === '') r = { type: 'unknown', errors: [issue('empty', 'Nothing to check.')], warnings: [] };
    else if (/^[A-Z]{3}-\d{4}$/.test(value)) r = { type: 'llp', errors: [], warnings: [], llp: { series: value.slice(0, 3), serial: value.slice(4) } };
    else if (value.length === 21 && /^[A-Z0-9]+$/.test(value)) r = validateCin(value, currentYear);
    else r = diagnoseOther(value);
    return Object.assign({ raw, value, valid: r.errors.length === 0 }, r);
  }

  /** Validate a whole pasted block. Order follows the input. */
  function validateAll(text, options) {
    const results = splitLines(text).map((e) => Object.assign(validate(e.raw, options), { line: e.line }));
    const summary = { total: results.length, valid: 0, invalid: 0, companies: 0, llps: 0, flagged: 0 };
    for (const r of results) {
      if (!r.valid) { summary.invalid++; continue; }
      summary.valid++;
      if (r.type === 'company') summary.companies++; else summary.llps++;
      if (r.warnings.length) summary.flagged++;
    }
    return { results, summary };
  }

  const api = { validate, validateAll, normalise, splitLines, SEGMENTS, MIN_YEAR };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CinValidator = api;
})(typeof self !== 'undefined' ? self : this);
