'use strict';
// Run with:  node --test      (Node 18 or later, no dependencies)
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../js/validator.js');
const T = require('../js/tables.js');

const opts = { currentYear: 2026 };
const v = (s) => V.validate(s, opts);
const rules = (s) => v(s).errors.map((e) => e.rule);
const warns = (s) => v(s).warnings.map((e) => e.rule);
const EXAMPLE = 'L17110MH1973PLC019786';

test('brief example CIN passes and decodes', () => {
  const r = v(EXAMPLE);
  assert.equal(r.valid, true);
  assert.equal(r.type, 'company');
  assert.equal(r.company.listed, true);
  assert.equal(r.company.state.name, 'Maharashtra');
  assert.equal(r.company.year, 1973);
  assert.equal(r.company.category.cls, 'Public');
  assert.equal(r.company.registration, '019786');
  assert.equal(r.company.industry.nic2004, 'Textiles');
  assert.equal(r.segments.map((s) => s.text).join(''), EXAMPLE);
});

test('every category code is accepted', () => {
  for (const code of Object.keys(T.OWNERSHIP)) {
    assert.equal(v(`U72900KA2015${code}012345`).valid, true, code);
  }
});

test('every state and registrar code is accepted', () => {
  for (const code of Object.keys(T.STATES)) {
    assert.equal(v(`U72900${code}2026PTC012345`).valid, true, code);
  }
});

test('each segment fails with its own rule', () => {
  assert.deepEqual(rules('X17110MH1973PLC019786'), ['prefix']);
  assert.deepEqual(rules('L1711AMH1973PLC019786'), ['industry']);
  assert.deepEqual(rules('L17110XX1973PLC019786'), ['state']);
  assert.deepEqual(rules('L17110MH19A3PLC019786'), ['year-format']);
  assert.deepEqual(rules('L17110MH1973ABC019786'), ['category']);
  assert.deepEqual(rules('L17110MH1973PLC01978X'), ['registration']);
});

test('all failing segments are reported together', () => {
  assert.deepEqual(rules('X17110XX2999ABC019786'), ['prefix', 'state', 'year-range', 'category']);
});

test('year boundaries', () => {
  const y = (n) => v(`U72900MH${n}PTC012345`).valid;
  assert.equal(y(1849), false);
  assert.equal(y(1850), true);
  assert.equal(y(2026), true);
  assert.equal(y(2027), false);
});

test('length errors name the length', () => {
  assert.match(v(EXAMPLE.slice(0, 20)).errors[0].message, /Length is 20/);
  assert.match(v(EXAMPLE + '1').errors[0].message, /Length is 22/);
});

test('valid LLPIN exposes no state, year or type', () => {
  const r = v('aab-1234');
  assert.equal(r.valid, true);
  assert.equal(r.type, 'llp');
  assert.deepEqual(r.llp, { series: 'AAB', serial: '1234' });
});

test('invalid LLPINs get specific reasons', () => {
  assert.deepEqual(rules('AAB1234'), ['llpin-hyphen']);
  assert.equal(v('AAB1234').suggestion, 'AAB-1234');
  assert.deepEqual(rules('AB-1234'), ['llpin-letters']);
  assert.deepEqual(rules('AAB-123'), ['llpin-digits']);
  assert.deepEqual(rules('AAB-12345'), ['llpin-digits']);
  assert.deepEqual(rules('AAB--1234'), ['llpin-format']);
});

test('other malformed input', () => {
  assert.deepEqual(rules('F01234'), ['fcrn']);
  assert.deepEqual(rules('L17110 MH1973 PLC019786'), ['spaces']);
  assert.equal(v('L17110 MH1973 PLC019786').suggestion, EXAMPLE);
  assert.deepEqual(rules('Acme Private Limited'), ['spaces']);
  assert.deepEqual(rules('AAB_1234'), ['characters']);
  assert.deepEqual(rules('<script>alert(1)</script>'), ['characters']);
  assert.deepEqual(rules('12345'), ['length']);
});

test('copy-paste noise is removed', () => {
  for (const s of [`  ${EXAMPLE.toLowerCase()}\t`, `"${EXAMPLE}",`, `\uFEFF${EXAMPLE}\u200B`, `\u00A0${EXAMPLE};`]) {
    assert.equal(v(s).value, EXAMPLE, JSON.stringify(s));
  }
  assert.equal(v('AAB\u20131234').valid, true);
});

test('CRLF, CR, blank lines: order and line numbers are kept', () => {
  const { results, summary } = V.validateAll(`\r\n${EXAMPLE}\r\n\r\n   \t\r\nAAB-1234\rbad`, opts);
  assert.deepEqual(results.map((r) => r.line), [2, 5, 6]);
  assert.deepEqual(summary, { total: 3, valid: 2, invalid: 1, companies: 1, llps: 1, flagged: 0 });
});

test('empty input is not an error', () => {
  assert.deepEqual(V.validateAll(' \n\n', opts).results, []);
});

test('ambiguities are warnings, not failures', () => {
  assert.ok(warns('U72900MH2015FLC012345').includes('category-note'));
  assert.ok(warns('U04000MH2015PTC012345').includes('industry-division'));
  assert.ok(warns('L72900MH2015PTC012345').includes('listed-private'));
  assert.ok(warns('U72900MH2010OPC012345').includes('opc-year'));
  assert.ok(warns('U72900UW2019PTC012345').includes('state-year'));
  assert.ok(warns('U72900MH2015PTC000000').includes('registration-zero'));
  assert.equal(v('U72900MH2010OPC012345').valid, true);
});

test('common wrong state codes get a hint', () => {
  assert.match(v('U72900CG2015PTC012345').errors[0].message, /CT for Chhattisgarh/);
});

test('long input: 20,000 lines in order, under 2 seconds', () => {
  const lines = Array.from({ length: 20000 }, (_, i) =>
    i % 4 === 3 ? 'nonsense' : `U72900MH2015PTC${String(i).padStart(6, '0')}`);
  const start = Date.now();
  const { results, summary } = V.validateAll(lines.join('\r\n'), opts);
  assert.ok(Date.now() - start < 2000);
  assert.equal(summary.total, 20000);
  assert.equal(summary.invalid, 5000);
  assert.equal(results[19998].company.registration, '019998');
});
