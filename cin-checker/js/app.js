/* Interface only. All rules live in validator.js. User text is always inserted
   with textContent, never as HTML. */
(function () {
  'use strict';
  const V = window.CinValidator;
  const PAGE_SIZE = 50;
  const EXAMPLE = [
    'L17110MH1973PLC019786',
    'U72200KA2013PTC097389',
    'AAB-1234',
    'U72900UW2026PTC245678',
    'U65990MH2012FLC234567',
    '  u74999dl2016npl301234 ',
    'U85100TN2019OPC128765',
    'U40100GJ2005SGC046375',
    'L17110XX1973PLC019786',
    'U72900MH2031PTC123456',
    'AAC4521',
    'U7290OMH2015PTC012345',
  ].join('\n');
  const HELP = {
    listing: 'Character 1. L means the company’s securities are listed on a stock exchange; U means unlisted.',
    industry: 'Characters 2–6. The National Industrial Classification code declared when the number was issued.',
    state: 'Characters 7–8. The state, or the Registrar of Companies office, where the company is registered.',
    year: 'Characters 9–12. The year of incorporation.',
    category: 'Characters 13–15. The kind of company, for example PLC (public), PTC (private) or OPC (one person).',
    registration: 'Characters 16–21. The serial number given by the Registrar.',
  };

  const $ = (id) => document.getElementById(id);
  const input = $('input');
  const state = { results: [], summary: null, filter: 'all', page: 1 };

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [k, val] of Object.entries(attrs || {})) {
      if (k === 'class') node.className = val; else node.setAttribute(k, val);
    }
    node.append(...children.filter((c) => c !== null && c !== undefined));
    return node;
  }

  /* ---------- Segment strips (specimen and cards) ---------- */
  function segmentStrip(container, segments, onPick) {
    container.replaceChildren(...segments.map((s) => {
      const cls = 'seg' + (s.pending ? ' pending' : s.ok === false ? ' bad' : '');
      const b = el('button', { type: 'button', class: cls, 'aria-pressed': 'false',
        'aria-label': `${s.label}: ${s.pending ? 'not typed yet' : s.text}. ${s.meaning || ''}` },
      el('span', { class: 'seg-text' }, s.text), el('span', { class: 'seg-label' }, s.label));
      b.addEventListener('click', () => {
        for (const other of container.children) other.setAttribute('aria-pressed', String(other === b));
        onPick(s);
      });
      return b;
    }));
  }

  let picked = 'listing';
  function showSpecimen(segments, source) {
    const explain = (s) => {
      picked = s.key;
      const meaning = s.meaning ? el('strong', {}, `${s.text}: ${s.meaning}. `) : null;
      $('specimen-explain').replaceChildren(...[meaning, HELP[s.key]].filter(Boolean));
    };
    segmentStrip($('specimen'), segments, explain);
    $('specimen-source').textContent = source;
    const i = Math.max(0, segments.findIndex((s) => s.key === picked));
    $('specimen').children[i].setAttribute('aria-pressed', 'true');
    explain(segments[i]);
  }

  const exampleSegments = () => V.validate('L17110MH1973PLC019786').segments;

  /* ---------- Live feedback for the line under the cursor ---------- */
  function currentLine() {
    const upto = input.value.slice(0, input.selectionStart);
    const lines = input.value.split('\n');
    const n = upto.split('\n').length - 1;
    return { number: n + 1, text: lines[n] || '' };
  }

  // Segments for a partly typed CIN. The missing tail is filled from a known-good
  // number so the validator can judge the finished parts; the rest stay pending.
  function partialSegments(value) {
    const good = 'U72900MH2000PTC000001';
    const filled = V.validate(value + good.slice(value.length)).segments;
    return filled.map((s, i) => {
      const d = V.SEGMENTS[i];
      const done = value.length >= d.end;
      return { key: s.key, label: s.label, pending: !done, ok: done ? s.ok : true,
        meaning: done ? s.meaning : '',
        text: value.slice(d.start, d.end).padEnd(d.end - d.start, '·') };
    });
  }

  function updateLive() {
    const { number, text } = currentLine();
    const value = V.normalise(text);
    const live = $('live');
    const set = (s, msg) => { live.dataset.state = s; live.textContent = msg; };

    if (!value) {
      set('idle', 'Start typing to check as you go.');
      showSpecimen(exampleSegments(), 'Example. Select a part to see what it means.');
      return;
    }
    const looksPartialCin = /^[LU][A-Z0-9]{0,19}$/.test(value);
    if (looksPartialCin) {
      const segs = partialSegments(value);
      const bad = segs.find((s) => !s.pending && !s.ok);
      const next = segs.find((s) => s.pending);
      showSpecimen(segs, `Line ${number}, as you type.`);
      if (bad) set('invalid', `Line ${number}: the ${bad.label.toLowerCase()} part “${bad.text}” is not valid.`);
      else set('typing', `Line ${number}: ${value.length} of 21 characters. Next: ${next.label.toLowerCase()}.`);
      return;
    }
    const r = V.validate(value);
    if (r.segments) showSpecimen(r.segments, `Line ${number}.`);
    if (r.valid) set('valid', `Line ${number}: valid ${r.type === 'llp' ? 'LLPIN format' : 'CIN format'}.${r.warnings.length ? ' See the note in the results.' : ''}`);
    else if (/^[A-Z]{1,3}(-\d{0,3})?$/.test(value)) set('typing', `Line ${number}: keep typing. LLPIN format is AAA-1234.`);
    else set('invalid', `Line ${number}: ${r.errors.map((e) => e.message).join(' ')}`);
  }

  /* ---------- Result cards ---------- */
  function facts(pairs) {
    return el('dl', { class: 'facts' }, ...pairs.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v))));
  }

  function companyFacts(r) {
    const c = r.company;
    const cat = c.category;
    let type = 'Not determined';
    if (cat) {
      type = cat.government ? 'Government company'
        : cat.cls === 'OPC' ? 'One Person Company'
        : cat.foreignSubsidiary ? 'Private, foreign subsidiary'
        : cat.cls ? `${cat.cls} company`
        : 'Section 8 (not-for-profit)';
    }
    const ind = c.industry;
    const names = ind ? [...new Set([ind.nic2004, ind.nic2008].filter(Boolean))] : [];
    let industry = 'Not determined';
    if (ind) {
      // Before 2008 only NIC 2004 (or earlier) existed when the number was first issued.
      industry = names.length === 2 && c.year && c.year < 2008 ? `${ind.code}: ${ind.nic2004} (NIC 2004)`
        : names.length === 2 ? `${ind.code}: ${ind.nic2004} (NIC 2004) or ${ind.nic2008} (NIC 2008)`
        : `${ind.code}: ${names[0] || 'division not listed'}`;
    }
    return facts([
      ['Listing', c.listed === null ? 'Not determined' : c.listed ? 'Listed' : 'Unlisted'],
      ['Company type', type],
      ['Category code', cat ? `${cat.code}: ${cat.label}` : 'Not recognised'],
      ['State of registration', c.state ? c.state.name : 'Not recognised'],
      ['Incorporated', c.year ? String(c.year) : 'Not determined'],
      ['Industry', industry],
      ['Registration number', c.registration || 'Not valid'],
    ]);
  }

  function card(r, i, animate) {
    const typeName = r.type === 'company' ? 'Company' : r.type === 'llp' ? 'LLP' : null;
    const li = el('li', { class: `card${r.valid ? '' : ' invalid'}${animate ? ' reveal' : ''}` },
      el('div', { class: 'card-head' },
        el('span', { class: 'line-no' }, `Line ${r.line}`),
        el('span', { class: 'value' }, r.value.length > 80 ? r.value.slice(0, 80) + '…' : r.value),
        el('span', { class: 'badges' },
          typeName ? el('span', { class: 'badge type' }, typeName) : null,
          el('span', { class: `badge ${r.valid ? 'ok' : 'no'}` }, r.valid ? '✓ Valid' : '✕ Invalid'))));
    li.style.setProperty('--i', Math.min(i, 10));

    if (r.errors.length) li.append(el('ul', { class: 'issues' }, ...r.errors.map((e) => el('li', {}, e.message))));
    if (r.suggestion) {
      const fix = el('button', { type: 'button', class: 'btn' }, `Use ${r.suggestion}`);
      fix.addEventListener('click', () => applyFix(r.line, r.suggestion));
      li.append(fix);
    }
    if (r.segments) {
      const strip = el('div', { class: 'segments' });
      const explain = el('p', { class: 'card-note muted', 'aria-live': 'polite' });
      segmentStrip(strip, r.segments, (s) => { explain.textContent = `${s.text}: ${s.meaning}. ${HELP[s.key]}`; });
      li.append(strip, explain, companyFacts(r));
    }
    if (r.type === 'llp' && r.valid) {
      li.append(facts([['Entity type', 'Limited Liability Partnership'], ['Letter series', r.llp.series], ['Serial', r.llp.serial]]),
        el('p', { class: 'card-note muted' }, 'State, year of incorporation and partner details are not encoded in an LLPIN. Check the MCA record for them.'));
    }
    if (r.warnings.length) li.append(el('ul', { class: 'warns', 'aria-label': 'Notes' }, ...r.warnings.map((w) => el('li', {}, w.message))));
    return li;
  }

  function filtered() {
    const f = state.filter;
    return f === 'all' ? state.results
      : state.results.filter((r) => f === 'valid' ? r.valid : f === 'invalid' ? !r.valid : r.warnings.length > 0);
  }

  // Only one page of cards is ever in the DOM, so long lists stay responsive.
  function renderPage(animate) {
    const items = filtered();
    const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    state.page = Math.min(Math.max(1, state.page), pages);
    const start = (state.page - 1) * PAGE_SIZE;
    $('list').replaceChildren(...items.slice(start, start + PAGE_SIZE).map((r, i) => card(r, i, animate)));
    $('none').hidden = items.length > 0;
    document.querySelector('.pager').hidden = pages === 1;
    $('page-info').textContent = `${start + 1}–${Math.min(start + PAGE_SIZE, items.length)} of ${items.length.toLocaleString('en-IN')}`;
    $('prev').disabled = state.page === 1;
    $('next').disabled = state.page === pages;
  }

  function run(animate) {
    const { results, summary } = V.validateAll(input.value);
    state.results = results;
    state.summary = summary;
    state.page = 1;
    $('empty').hidden = summary.total > 0;
    $('report').hidden = summary.total === 0;
    const fmt = (n) => n.toLocaleString('en-IN');
    $('n-total').textContent = fmt(summary.total);
    $('n-valid').textContent = fmt(summary.valid);
    $('n-invalid').textContent = fmt(summary.invalid);
    $('breakdown').textContent = `Valid: ${fmt(summary.companies)} ${summary.companies === 1 ? 'company' : 'companies'}, ${fmt(summary.llps)} ${summary.llps === 1 ? 'LLP' : 'LLPs'}. ${fmt(summary.flagged)} with notes to review.`;
    renderPage(animate);
    announce();
  }

  let announceTimer;
  function announce() {
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => {
      const s = state.summary;
      $('status').textContent = s.total ? `Checked ${s.total} entries: ${s.valid} valid, ${s.invalid} invalid.` : 'List cleared.';
    }, 700);
  }

  function setText(text) {
    input.value = text;
    input.setSelectionRange(0, 0);
    state.filter = 'all';
    syncChips();
    run(true);
    updateLive();
  }

  function applyFix(line, suggestion) {
    const lines = input.value.split('\n');
    lines[line - 1] = suggestion;
    input.value = lines.join('\n');
    const page = state.page;
    run(false);
    state.page = page;
    renderPage(false);
    updateLive();
    $('results').focus({ preventScroll: true });
  }

  function syncChips() {
    for (const chip of document.querySelectorAll('.chip')) chip.setAttribute('aria-pressed', String(chip.dataset.filter === state.filter));
  }

  function exportCsv() {
    // Prefix cells that a spreadsheet could read as a formula.
    const cell = (v) => {
      let s = String(v === null || v === undefined ? '' : v);
      if (/^[=+\-@]/.test(s)) s = "'" + s;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = [['line', 'entry', 'type', 'valid', 'listing', 'state', 'year', 'category', 'industry_code', 'registration_no', 'errors', 'notes']];
    for (const r of state.results) {
      const c = r.company || {};
      rows.push([r.line, r.value, r.type, r.valid ? 'yes' : 'no',
        c.listed === true ? 'listed' : c.listed === false ? 'unlisted' : '',
        c.state && c.state.name, c.year, c.category && c.category.label, c.industry && c.industry.code, c.registration,
        r.errors.map((e) => e.message).join(' | '), r.warnings.map((e) => e.message).join(' | ')]);
    }
    const blob = new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = el('a', { href: URL.createObjectURL(blob), download: 'cin-check-results.csv' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---------- Events ---------- */
  let timer;
  input.addEventListener('input', () => {
    updateLive();
    clearTimeout(timer);
    timer = setTimeout(() => run(false), input.value.length > 20000 ? 350 : 180);
  });
  input.addEventListener('keyup', (e) => { if (/^(Arrow|Home|End|Page)/.test(e.key)) updateLive(); });
  input.addEventListener('click', updateLive);
  function goToResults() {
    clearTimeout(timer);
    run(true);
    if (state.summary.total) $('results').focus();
    else { input.focus(); $('live').textContent = 'Paste at least one number, or load the example.'; }
  }
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); goToResults(); } });
  $('check').addEventListener('click', goToResults);
  $('example').addEventListener('click', () => setText(EXAMPLE));
  document.querySelector('[data-action="example"]').addEventListener('click', () => { setText(EXAMPLE); $('results').focus(); });
  $('clear').addEventListener('click', () => { setText(''); input.focus(); });
  $('export').addEventListener('click', exportCsv);
  document.querySelector('.filters').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    state.filter = chip.dataset.filter;
    state.page = 1;
    syncChips();
    renderPage(true);
  });
  for (const [id, step] of [['prev', -1], ['next', 1]]) {
    $(id).addEventListener('click', () => {
      state.page += step;
      renderPage(true);
      $('results').focus({ preventScroll: true });
      $('results').scrollIntoView();
    });
  }

  updateLive();
  if (input.value) run(false); // browsers may restore the text after a reload
})();
