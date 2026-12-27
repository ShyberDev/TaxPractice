import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Modules that touch the browser store expect localStorage at import time.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
};

const common = await import('../src/training/common.js');
const itr = await import('../src/training/itr-schema.js');
const vault = await import('../src/training/sample-vault-data.js');
const sampleDocs = await import('../src/training/sample-documents.js');
const rtk = await import('../src/training/right-to-know.js');
const acct = await import('../src/accounting.js');
const scenarios = await import('../src/scenarios.js');

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const unique = (values) => new Set(values).size === values.length;

test('state / UT helpers cover 28 states and 8 union territories and match the ITR schema', () => {
  assert.equal(common.STATES.length, 36);
  const names = common.STATES.map(([name]) => name);
  const codes = common.STATES.map(([, code]) => code);
  assert.ok(unique(names), 'state names are unique');
  assert.ok(unique(codes), 'state codes are unique');
  assert.equal(common.UNION_TERRITORIES.length, 8);
  assert.ok(unique(common.UNION_TERRITORIES));
  assert.deepEqual(Object.keys(common.STATE_DISTRICTS).sort(), [...names].sort());
  assert.deepEqual(Object.keys(common.STATE_CAPITALS).sort(), [...names].sort());

  for (const [name, code] of common.STATES) {
    assert.match(code, /^\d{2}$/, `two-digit code for ${name}`);
    assert.equal(common.stateCodeOf(name), code);
    assert.equal(common.stateNameOfCode(code), name);
    assert.equal(common.stateNameOfCode(Number(code)), name);
    assert.ok(common.STATE_DISTRICTS[name].length > 0, `districts for ${name}`);
    assert.ok(common.STATE_DISTRICTS[name].every((d) => typeof d === 'string' && d.length > 0));
    assert.deepEqual(common.districtsForState(name), common.STATE_DISTRICTS[name]);
    assert.ok(common.stateCapital(name).length > 0, `capital for ${name}`);
    assert.equal(common.isUnionTerritory(name), common.UNION_TERRITORIES.includes(name));
  }
  for (const ut of common.UNION_TERRITORIES) assert.ok(names.includes(ut), `${ut} is listed in STATES`);
  const unionCount = names.filter((name) => common.isUnionTerritory(name)).length;
  assert.equal(unionCount, 8);
  assert.equal(names.length - unionCount, 28);

  assert.deepEqual(common.districtsForState('Atlantis'), ['Other']);
  assert.equal(common.stateCapital('Atlantis'), 'Atlantis');
  assert.equal(common.stateCapital(''), '');
  assert.equal(common.stateCodeOf('Atlantis'), '');
  assert.equal(common.stateNameOfCode('99'), '');
  assert.equal(common.stateNameOfCode(''), '');

  const opts = common.stateOptions('Karnataka');
  assert.equal((opts.match(/<option /g) || []).length, 36);
  assert.match(opts, /value="Karnataka" selected>Karnataka \(29\)/);
  const codeOpts = common.stateCodeOptions('29');
  assert.equal((codeOpts.match(/<option /g) || []).length, 36);
  assert.match(codeOpts, /value="29" selected>Karnataka \(29\)/);

  const itrStates = itr.fieldById('ITR-1', 'state').options;
  assert.equal(itrStates.length, 36);
  assert.deepEqual([...itrStates].sort(), [...names].sort());
});

test('every starter scenario maps to a defined workspace theme', () => {
  assert.equal(Object.keys(scenarios.SCENARIO_THEMES).length, 5);
  assert.ok(scenarios.SCENARIO_THEMES.aurora);
  const themeIds = scenarios.SCENARIOS.map((s) => s.theme);
  assert.equal(new Set(themeIds).size, scenarios.SCENARIOS.length);
  for (const s of scenarios.SCENARIOS) {
    assert.ok(scenarios.SCENARIO_THEMES[s.theme], `unknown theme ${s.theme} on ${s.id}`);
    const theme = scenarios.scenarioThemeOf({ choice: 'scenario', scenarioId: s.id });
    assert.equal(theme.id, s.theme);
    assert.equal(theme.name, scenarios.SCENARIO_THEMES[s.theme].name);
    assert.ok(theme.note.length > 5);
  }
  for (const setup of [null, undefined, {}, { choice: 'skip' }, { choice: 'scenario', scenarioId: 'missing' }]) {
    assert.equal(scenarios.scenarioThemeOf(setup).id, 'aurora');
  }
});

test('Practice Vault data: taxpayers, professions, lab names and doc counts are consistent', () => {
  assert.equal(vault.VAULT_TAXPAYERS.length, 7);
  assert.equal(vault.PROFESSION_CASES.length, 25);
  assert.equal(vault.LAB_NAMES.length, 11);
  assert.equal(vault.PROFESSION_CATEGORIES[0], 'All');
  assert.ok(unique(vault.VAULT_TAXPAYERS.map((p) => p.id)));
  assert.equal(vault.VAULT_TAXPAYERS.reduce((sum, p) => sum + p.docCount, 0), 19);
  for (const p of vault.VAULT_TAXPAYERS) {
    assert.match(p.pan, PAN_RE, `bad PAN on ${p.id}`);
    assert.ok(Number.isInteger(p.docCount) && p.docCount > 0, `doc count on ${p.id}`);
    for (const key of ['name', 'city', 'tag', 'profile', 'filing', 'itr', 'taxPaid', 'taxResult', 'taxNote']) {
      assert.ok(typeof p[key] === 'string' && p[key].length > 0, `missing ${key} on ${p.id}`);
    }
  }

  assert.ok(unique(vault.PROFESSION_CASES.map((c) => c.id)));
  const taxpayerIds = new Set(vault.VAULT_TAXPAYERS.map((p) => p.id));
  for (const c of vault.PROFESSION_CASES) {
    assert.ok(vault.PROFESSION_CATEGORIES.includes(c.cat) && c.cat !== 'All', `bad category on ${c.id}`);
    for (const key of ['title', 'who', 'earn', 'costs', 'filing', 'records']) {
      assert.ok(typeof c[key] === 'string' && c[key].length > 15, `thin ${key} on ${c.id}`);
    }
    assert.ok(Array.isArray(c.facts) && c.facts.length >= 1, `facts on ${c.id}`);
    for (const fact of c.facts) {
      assert.equal(fact.length, 2, `malformed fact on ${c.id}`);
      assert.ok(fact[0].length > 0 && fact[1].length > 0);
    }
    if (c.docTaxpayer) assert.ok(taxpayerIds.has(c.docTaxpayer), `missing doc taxpayer on ${c.id}`);
    if (c.docTaxpayer) assert.ok(c.docLabel && c.docLabel.length > 3, `doc label on ${c.id}`);
    if (c.sampleHref) assert.ok(c.sampleHref.startsWith('#'), `sample href on ${c.id}`);
  }

  const allNames = [...vault.VAULT_TAXPAYERS, ...vault.LAB_NAMES];
  assert.ok(unique(allNames.map((p) => p.name)), 'practice names are unique');
  assert.ok(unique(allNames.map((p) => p.pan)), 'practice PANs are unique');
  for (const p of vault.LAB_NAMES) {
    assert.match(p.pan, PAN_RE, `bad lab PAN ${p.pan}`);
    assert.ok(p.name && p.profile && p.form && p.href.startsWith('#'), `incomplete lab name ${p.name}`);
  }

  // Every category used by a profession case has a filter chip.
  const usedCats = new Set(vault.PROFESSION_CASES.map((c) => c.cat));
  const chipCats = new Set(vault.PROFESSION_CATEGORIES.filter((c) => c !== 'All'));
  assert.deepEqual([...usedCats].sort(), [...chipCats].sort());

  // The salaried-with-TDS sample must quote FD interest consistently with its facts.
  const salaried = vault.PROFESSION_CASES.find((c) => c.id === 'salaried-with-tds');
  assert.ok(salaried);
  assert.ok(salaried.facts.some(([, value]) => value.includes('FD interest ₹25,000')));
  assert.match(salaried.costs, /₹25,000 FD interest/);
  assert.doesNotMatch(salaried.costs, /₹75,000 FD interest/);
});

test('Sample Documents page renders every document, taxpayer card and profession sample', () => {
  const page = sampleDocs.sampleDocumentsPage();
  assert.equal(typeof page.mount, 'function');
  const html = page.html;
  assert.match(html, /TRAINING ONLY/);
  assert.ok(!/undefined|NaN/.test(html), 'page has no undefined or NaN output');

  const docIds = [...html.matchAll(/data-doc-id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(docIds.length, 19);
  assert.ok(unique(docIds), 'document ids are unique');

  const docCounts = {};
  for (const match of html.matchAll(/data-doc-taxpayer="([^"]+)"/g)) {
    docCounts[match[1]] = (docCounts[match[1]] || 0) + 1;
  }
  for (const taxpayer of vault.VAULT_TAXPAYERS) {
    assert.equal(docCounts[taxpayer.id], taxpayer.docCount, `rendered doc count for ${taxpayer.id}`);
  }
  assert.deepEqual(Object.keys(docCounts).sort(), vault.VAULT_TAXPAYERS.map((p) => p.id).sort());

  const profIds = [...html.matchAll(/data-prof-id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(profIds.length, 25);
  assert.ok(unique(profIds), 'profession ids are unique');

  // Each document has search metadata and a practice sample stamp.
  assert.equal((html.match(/data-doc-search="/g) || []).length, 19);
  assert.ok((html.match(/PRACTICE SAMPLE/g) || []).length >= 19);

  // Jump-to-taxpayer buttons point at real taxpayers.
  const taxpayerIds = new Set(vault.VAULT_TAXPAYERS.map((p) => p.id));
  const jumps = [...html.matchAll(/data-doc-jump="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(jumps.length >= 5);
  for (const jump of jumps) assert.ok(taxpayerIds.has(jump), `doc jump target ${jump}`);

  // Filter hooks and directory sections exist.
  assert.match(html, /id="doc-search"/);
  assert.match(html, /id="prof-search"/);
  assert.match(html, /id="vault-people"/);
  assert.match(html, /id="prof-list"/);
  assert.match(html, /id="profession-samples"/);
  assert.match(html, /₹25,000 FD interest/);
  assert.doesNotMatch(html, /₹75,000 FD interest/);
});

test('Right to Know cases, legal terms, search and filters stay consistent', () => {
  assert.equal(rtk.REAL_CASES.length, 43);
  assert.equal(rtk.LEGAL_TERMS.length, 157);
  assert.ok(unique(rtk.REAL_CASES.map((c) => c.id)));
  assert.ok(unique(rtk.LEGAL_TERMS.map((t) => t.term)));
  for (const c of rtk.REAL_CASES) {
    assert.ok(rtk.CASE_CATEGORIES.includes(c.cat), `bad case category on ${c.id}`);
    assert.ok(['Solved', 'Unsolved'].includes(c.status || 'Solved'), `bad status on ${c.id}`);
    for (const key of ['title', 'problem', 'legal', 'solved', 'lesson']) {
      assert.ok(typeof c[key] === 'string' && c[key].length > 20, `thin ${key} on ${c.id}`);
    }
    assert.ok(Array.isArray(c.terms) && c.terms.length >= 1, `terms on ${c.id}`);
    if (c.status === 'Unsolved') assert.ok(c.reason && c.reason.length > 20, `unsolved reason on ${c.id}`);
  }
  for (const t of rtk.LEGAL_TERMS) {
    assert.ok(t.term && t.term.length > 0 && t.meaning.length > 20, `thin term ${t.term}`);
  }

  assert.equal(rtk.filterCases().length, 43);
  assert.equal(rtk.filterCases('', 'GST').length, 12);
  assert.ok(rtk.filterCases('', 'GST').every((c) => c.cat === 'GST'));
  const unsolved = rtk.filterCases('', 'All', 'Unsolved');
  assert.ok(unsolved.length > 0 && unsolved.every((c) => c.status === 'Unsolved'));
  assert.equal(rtk.filterCases('', 'GST', 'Unsolved').length, rtk.REAL_CASES.filter((c) => c.cat === 'GST' && c.status === 'Unsolved').length);
  assert.equal(rtk.filterCases('   ').length, 43);
  assert.equal(rtk.filterCases('zzzz-no-such-case').length, 0);
  assert.equal(rtk.filterCases('', 'No such category').length, 0);
  assert.ok(rtk.filterCases('139(9)').some((c) => c.id === 'itr-wrong-form'));
  assert.ok(rtk.filterCases('  gstr-2b  ').some((c) => c.id === 'gst-wrong-buyer-gstin'));
  assert.ok(rtk.filterCases('GSTIN', 'GST', 'Unsolved').length >= 1);

  assert.equal(rtk.filterTerms().length, 157);
  assert.equal(rtk.filterTerms('   ').length, 157);
  assert.ok(rtk.filterTerms('GSTR-2B').some((t) => t.term === 'GSTR-2B'));
  assert.ok(rtk.filterTerms('penalty').length > 0);
  assert.equal(rtk.filterTerms('zzzz-no-such-term').length, 0);
  assert.ok(rtk.caseSearchText(rtk.REAL_CASES[0]).includes('place of supply'));
  assert.ok(rtk.termSearchText(rtk.LEGAL_TERMS[0]).includes('return'));

  const page = rtk.rightToKnowPage();
  assert.equal(typeof page.mount, 'function');
  const html = page.html;
  assert.match(html, /TRAINING ONLY/);
  assert.ok(!/undefined|NaN/.test(html), 'page has no undefined or NaN output');
  assert.equal((html.match(/data-rtk-case="/g) || []).length, 43);
  assert.equal((html.match(/data-rtk-status="/g) || []).length, 43 + 3); // cards + 3 status buttons
  assert.equal((html.match(/data-rtk-term/g) || []).length, 157);
  assert.equal((html.match(/data-rtk-search="/g) || []).length, 200);
  assert.match(html, /43 cases · 157 legal terms shown/);
  assert.match(html, /id="rtk-cases"/);
  assert.match(html, /id="rtk-terms"/);
});

test('Help & Support ticket helpers: defaults, numbering, TXT, file names and CSV escaping', () => {
  assert.deepEqual(acct.SUPPORT_KINDS, ['Issue or mistake', 'Real-world case to add', 'Suggestion or improvement']);
  assert.deepEqual(acct.supportDefaultsFor('Issue or mistake'), { category: 'Something is not working', department: 'Technical Support' });
  assert.deepEqual(acct.supportDefaultsFor('Real-world case to add'), { category: 'Right to Know case', department: 'Learning content' });
  assert.deepEqual(acct.supportDefaultsFor('Suggestion or improvement'), { category: 'Suggestion', department: 'General' });
  assert.deepEqual(acct.supportDefaultsFor('unknown'), { category: 'Other', department: 'General' });
  for (const kind of acct.SUPPORT_KINDS) {
    const preset = acct.supportDefaultsFor(kind);
    assert.ok(acct.SUPPORT_CATEGORIES.includes(preset.category), `${kind} category is offered`);
    assert.ok(acct.SUPPORT_DEPARTMENTS.includes(preset.department), `${kind} department is offered`);
  }
  const preset = acct.supportDefaultsFor('Real-world case to add');
  preset.category = 'Mutated';
  assert.equal(acct.supportDefaultsFor('Real-world case to add').category, 'Right to Know case');

  assert.equal(acct.supportSlug(''), 'issue');
  assert.equal(acct.supportSlug('   '), 'issue');
  assert.equal(acct.supportSlug('GST wrong / GSTIN!!'), 'gst-wrong-gstin');
  assert.equal(acct.supportSlug('भारत'), 'issue');
  assert.ok(acct.supportSlug('A'.repeat(80)).length <= 40);
  assert.equal(acct.supportSlug('A'.repeat(80)), 'a'.repeat(40));

  assert.equal(acct.ticketFileName({ no: 'TK-0007', subject: 'GST wrong GSTIN' }), 'issue-TK-0007-gst-wrong-gstin.txt');
  assert.equal(acct.ticketFileName({ no: 'TK-0007', subject: '' }), 'issue-TK-0007-issue.txt');

  assert.equal(acct.nextTicketNo([]), 'TK-0001');
  assert.equal(acct.nextTicketNo(null), 'TK-0001');
  assert.equal(acct.nextTicketNo([{}]), 'TK-0001');
  assert.equal(acct.nextTicketNo([{ no: 'TK-0003' }, { no: 'TK-0007' }]), 'TK-0008');
  assert.equal(acct.nextTicketNo([{ no: 'TK-0009' }, { no: 'TK-0002' }, { no: 'ABC-99' }, { no: 'TK-x' }]), 'TK-0010');

  assert.equal(acct.csvCell('plain'), '"plain"');
  assert.equal(acct.csvCell('a,b'), '"a,b"');
  assert.equal(acct.csvCell('a"b'), '"a""b"');
  assert.equal(acct.csvCell('line one\nline two'), '"line one line two"');
  assert.equal(acct.csvCell('line one\r\nline two'), '"line one line two"');
  assert.equal(acct.csvCell(undefined), '""');
  assert.equal(acct.csvCell(null), '""');

  const ticket = {
    id: 'tk_1', no: 'TK-0009', date: '2026-12-26', student: 'Test Student',
    kind: 'Real-world case to add', category: 'GST and returns', priority: 'High', status: 'Open',
    department: 'Learning content', subject: 'Wrong "GSTIN", test', body: 'Line one\nLine "two"',
    solution: 'Corrected in GSTR-1', tags: 'GSTIN, section 16', notify: 'private@example.test',
  };
  const row = acct.ticketCsvRow(ticket);
  assert.equal(row.length, acct.SUPPORT_CSV_HEAD.length);
  assert.equal(row[0], 'TK-0009');
  assert.equal(row[12], 'help-and-support/issue-TK-0009-wrong-gstin-test.txt');
  const csv = acct.ticketsCsv([ticket]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2, 'embedded newlines are flattened inside CSV cells');
  assert.equal(lines[0], acct.SUPPORT_CSV_HEAD.map(acct.csvCell).join(','));
  assert.match(lines[1], /"Wrong ""GSTIN"", test"/);
  assert.match(lines[1], /"Line one Line ""two"""/);
  assert.equal((lines[1].match(/"/g) || []).length % 2, 0, 'quotes are balanced');

  const text = acct.ticketText(ticket);
  for (const expected of [
    'TaxPractice — Help & Support contribution',
    'Suggested upload path: help-and-support/issue-TK-0009-wrong-gstin-test.txt',
    'Ticket: TK-0009', 'Date: 2026-12-26', 'Student: Test Student',
    'Kind: Real-world case to add', 'Category: GST and returns', 'Status: Open',
    'Priority: High', 'Department: Learning content', 'Tags / legal terms: GSTIN, section 16',
    'Subject: Wrong "GSTIN", test', 'WHAT HAPPENED / SITUATION', 'Line one', 'HOW IT WAS SOLVED / EXPECTED RESULT',
    'Corrected in GSTR-1', 'TRAINING / PRACTICE NOTE: verify the current Act, Rules and notifications',
  ]) assert.ok(text.includes(expected), `ticket text includes ${expected}`);
  assert.ok(!/undefined/.test(text));
  assert.ok(!text.includes(ticket.notify), 'optional contact field is not appended to the contribution text');
});

test('help-and-support contribution files stay sanitised and match the ticket format', () => {
  const dir = new URL('../help-and-support/', import.meta.url);
  const names = fs.readdirSync(dir).sort();
  for (const required of ['README.md', 'issues-log.csv', 'submission-template.txt']) {
    assert.ok(names.includes(required), `${required} exists`);
  }
  for (const name of names) {
    assert.match(name, /\.(md|csv|txt)$/, `unexpected file type in help-and-support: ${name}`);
  }
  const read = (name) => fs.readFileSync(new URL(name, dir), 'utf8');
  const csv = read('issues-log.csv').trim();
  assert.equal(csv.split(/\r?\n/).length, 1, 'issues-log starts with just the header row');
  assert.equal(csv, acct.SUPPORT_CSV_HEAD.join(','));
  assert.ok(unique(acct.SUPPORT_CSV_HEAD), 'CSV header columns are unique');

  const readme = read('README.md');
  for (const term of ['Help & Support', 'New Ticket', 'Real-world case to add', 'Save and download TXT', 'Download all tickets (CSV)', 'help-and-support', 'Always verify the current Act']) {
    assert.ok(readme.includes(term), `README mentions ${term}`);
  }
  const template = read('submission-template.txt');
  for (const line of [
    'TaxPractice — Help & Support contribution', 'Ticket:', 'Date:', 'Student:',
    'Kind:', 'Category:', 'Status:', 'Priority:', 'Department:', 'Tags / legal terms:', 'Subject:',
    'WHAT HAPPENED / SITUATION', 'HOW IT WAS SOLVED / EXPECTED RESULT', 'TRAINING / PRACTICE NOTE:',
    'Do not include real client names, PAN, Aadhaar, bank details or private documents.',
  ]) assert.ok(template.includes(line), `template includes ${line}`);

  // Keep private or promotional details out of the public contribution files.
  const banned = [
    /cadurganjali/i, /durganjali/i, /balusu/i, /whatsapp/i, /wa\.me/i,
    /9014644586/, /shyam@example\.com/i, /@gmail\.com/i, /www\./i, /https?:\/\//i,
    /\bdata:[a-z]/i, /[A-Z]{5}\d{4}[A-Z]/, /\b[6-9]\d{9}\b/,
  ];
  for (const name of names) {
    const text = read(name);
    for (const re of banned) assert.ok(!re.test(text), `${name} contains banned pattern ${re}`);
  }
});

test('contribution bundle packs tickets, CSV and instructions without private contact fields', () => {
  assert.equal(acct.SUPPORT_BUNDLE_SCHEMA, 'taxpractice-help-bundle-v1');
  const tickets = [
    { id: 'tk_1', no: 'TK-0002', date: '2026-12-26', student: 'Test Student', kind: 'Issue or mistake', category: 'GST and returns', priority: 'Normal', status: 'Open', department: 'Accounts and GST', subject: 'Wrong GSTIN', body: 'Typed GSTIN in the wrong box', solution: 'Corrected in GSTR-1', tags: 'GSTIN', notify: 'private@example.test' },
    { id: 'tk_2', no: 'TK-0003', date: '2026-12-27', student: 'Test Student', kind: 'Real-world case to add', category: 'Right to Know case', priority: 'High', status: 'Solved', department: 'Learning content', subject: 'ITC reversal case', body: 'Blocked credit on car', solution: 'Reversed in GSTR-3B', tags: 'section 16', notify: 'private@example.test' },
  ];
  const raw = acct.supportBundle(tickets, { student: 'Test Student', exportedAt: '2026-12-27T10:00:00.000Z' });
  const bundle = JSON.parse(raw);
  assert.equal(bundle.schema, acct.SUPPORT_BUNDLE_SCHEMA);
  assert.equal(bundle.exportedAt, '2026-12-27T10:00:00.000Z');
  assert.equal(bundle.student, 'Test Student');
  assert.match(bundle.note, /TRAINING ONLY/);
  assert.ok(bundle.instructions.length >= 3);
  assert.equal(bundle.files.length, 2);
  assert.equal(bundle.files[0].fileName, 'issue-TK-0002-wrong-gstin.txt');
  assert.match(bundle.files[0].text, /Ticket: TK-0002/);
  assert.match(bundle.files[1].text, /HOW IT WAS SOLVED \/ EXPECTED RESULT/);
  assert.equal(bundle.csv, acct.ticketsCsv(tickets));
  assert.ok(!raw.includes('private@example.test'), 'optional contact details must not be included');
  assert.ok(!raw.includes(tickets[0].notify));
  const empty = JSON.parse(acct.supportBundle(null));
  assert.equal(empty.files.length, 0);
  assert.equal(empty.csv, acct.SUPPORT_CSV_HEAD.map(acct.csvCell).join(','));
});

test('GitHub issue templates request anonymised case and problem details', () => {
  const dir = new URL('../.github/ISSUE_TEMPLATE/', import.meta.url);
  const names = fs.readdirSync(dir).sort();
  for (const required of ['case-contribution.yml', 'problem-report.yml']) assert.ok(names.includes(required), `${required} exists`);
  const caseForm = fs.readFileSync(new URL('case-contribution.yml', dir), 'utf8');
  for (const term of ['name: Add a real-world case or correction', 'TRAINING ONLY', 'Do not include real client names', 'id: kind', 'id: area', 'id: subject', 'id: situation', 'id: solution', 'id: tags', 'required: true']) {
    assert.ok(caseForm.includes(term), `case template mentions ${term}`);
  }
  const problemForm = fs.readFileSync(new URL('problem-report.yml', dir), 'utf8');
  for (const term of ['name: Report a website problem or suggestion', 'TRAINING ONLY', 'id: steps', 'id: expected', 'id: device', 'id: browser', 'required: true']) {
    assert.ok(problemForm.includes(term), `problem template mentions ${term}`);
  }
  const banned = [/cadurganjali/i, /durganjali/i, /balusu/i, /whatsapp/i, /wa\.me/i, /9014644586/, /@gmail\.com/i, /https?:\/\//i, /www\./i];
  for (const name of names) {
    const text = fs.readFileSync(new URL(name, dir), 'utf8');
    for (const re of banned) assert.ok(!re.test(text), `${name} contains banned reference ${re}`);
    assert.ok(!/[A-Z]{5}\d{4}[A-Z]/.test(text), `${name} contains a real-looking PAN`);
  }
});
