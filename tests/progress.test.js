import test from 'node:test';
import assert from 'node:assert/strict';
import { computeProgress, CORE_STEPS_TOTAL, TRACKS, hasLabCompletion } from '../src/progress.js';
import { QUIZ_QUESTIONS } from '../src/training/quiz-data.js';

function emptyState() {
  return {
    company: { gstin: '' },
    learn: { learned: {}, checks: {}, lastTopic: '' },
    quiz: { answered: {}, sessions: [] },
    contacts: [], items: [], invoices: [], challans: [], notes: [], purchases: [], quotations: [],
    purchaseOrders: [], requisitions: [], expenses: [], payments: [], journals: [], objects: [], tickets: [],
    training: {
      gstApplications: [], gstReturns: { gstr1: [], gstr3b: [], gstr9: [] }, taxpayers: [], itrs: [],
      itrChallans: [], tan: [], tdsChallans: [], tdsStatements: [], establishments: [], employees: [],
      ecrReturns: [], esiReturns: [], fastds: [],
    },
  };
}

function findStep(progress, id) {
  for (const t of progress.tracks) {
    const s = t.steps.find((x) => x.id === id);
    if (s) return s;
  }
  return null;
}

function answerQuiz(state, category, count, { wrong = false } = {}) {
  const qs = QUIZ_QUESTIONS.filter((q) => q.cat === category).slice(0, count);
  qs.forEach((q, i) => {
    const chosen = wrong ? (q.answer + 1) % q.options.length : q.answer;
    state.quiz.answered[q.id] = { chosen, correct: chosen === q.answer, at: `2026-12-2${i % 5}` };
  });
}

function completeCore(state) {
  state.learn.learned = {
    'accounting-basics': '2026-12-25', 'gst-registration': '2026-12-25',
    'itr-choose': '2026-12-25', 'itr-1': '2026-12-25', 'tan-registration': '2026-12-25',
    'pf-registration': '2026-12-25', 'esi-registration': '2026-12-25',
  };
  state.contacts = [{ id: 'c1', type: 'Customer' }];
  state.items = [{ id: 'i1' }];
  state.invoices = [{ id: 'inv1', status: 'Saved' }];
  state.purchases = [{ id: 'p1' }];
  const t = state.training;
  t.gstApplications = [{ id: 'g1', status: 'Approved', gstin: '36AAAPA0000A1Z5' }];
  t.gstReturns.gstr1 = [{ id: 'r1', status: 'Filed' }];
  t.gstReturns.gstr3b = [{ id: 'r3', status: 'Filed' }];
  t.taxpayers = [{ id: 'tp1', pan: 'AAAPA0000A' }];
  t.itrs = [{ id: 'itr1', status: 'Filed' }];
  t.tan = [{ id: 'tan1', status: 'Allotted', tan: 'HYDR00000A' }];
  t.tdsChallans = [{ id: 'tc1', status: 'Paid' }];
  t.tdsStatements = [{ id: 'ts1', status: 'Filed' }];
  t.establishments = [{ id: 'e1' }];
  t.employees = [{ id: 'emp1' }];
  t.ecrReturns = [{ id: 'ecr1', status: 'Filed' }];
  t.esiReturns = [{ id: 'esi1', status: 'Paid' }];
  answerQuiz(state, 'Accounting', 2);
  answerQuiz(state, 'GST', 3);
  answerQuiz(state, 'Income Tax', 3);
  answerQuiz(state, 'TDS & TCS', 2);
  answerQuiz(state, 'Payroll & Social Security', 3);
  return state;
}

test('progress shape on an empty state: 7 tracks, 29 core steps, 13 optional', () => {
  const p = computeProgress(emptyState());
  assert.equal(CORE_STEPS_TOTAL, 29);
  assert.deepEqual(p.overall, { done: 0, total: 29, pct: 0 });
  assert.deepEqual(p.tracks.map((t) => [t.id, t.total]), [
    ['accounting', 6], ['gst', 6], ['income-tax', 5], ['tds', 5], ['pf-esi', 7], ['fastds', 5], ['exercise-files', 8],
  ]);
  assert.equal(p.coreTracks.length, 5);
  assert.equal(p.optionalTracks.length, 2);
  assert.deepEqual(p.optionalTracks.map((t) => t.id), ['fastds', 'exercise-files']);
  assert.ok(p.optionalTracks.every((t) => t.optional === true));
  assert.ok(p.coreTracks.every((t) => !t.optional));
  assert.equal(p.tracks.length, 7);
  for (const t of p.tracks) {
    assert.equal(t.done, 0);
    assert.equal(t.pct, 0);
    assert.equal(t.complete, false);
    assert.equal(t.steps[0].status, 'next');
    assert.ok(t.steps.slice(1).every((s) => s.status === 'upcoming'));
  }
  assert.equal(p.nextStep.id, 'acc-guide');
  assert.equal(p.nextStep.trackId, 'accounting');
  assert.equal(p.nextStep.trackTitle, 'Accounting');
  assert.equal(p.nextStep.optional, false);
  assert.equal(p.nextSteps.length, 3);
  assert.deepEqual(p.nextSteps.map((s) => s.id), ['acc-guide', 'acc-contact', 'acc-item']);
  // Exported metadata matches computed shape and has no predicate leaked in steps.
  assert.equal(TRACKS.length, 7);
  assert.equal(TRACKS.reduce((n, t) => n + (!t.optional ? t.steps.length : 0), 0), 29);
  assert.equal(TRACKS.reduce((n, t) => n + (t.optional ? t.steps.length : 0), 0), 13);
  assert.equal(TRACKS.find((t) => t.id === 'exercise-files').optional, true);
  assert.equal('done' in TRACKS[0].steps[0], false);
});

test('every core step completes from its saved record and has the spec action link', () => {
  const expectedHref = {
    'acc-guide': '#training?tab=learn&topic=accounting-basics',
    'acc-contact': '#contacts?type=Customer',
    'acc-item': '#catalog',
    'acc-invoice': '#invoice',
    'acc-purchase': '#purchases',
    'acc-quiz': '#training?tab=quiz&cat=Accounting',
    'gst-guide': '#training?tab=learn&topic=gst-registration',
    'gst-gstin': '#training?tab=gstreg',
    'gst-invoice': '#invoice',
    'gst-gstr1': '#training?tab=gstret',
    'gst-gstr3b': '#training?tab=gstret',
    'gst-quiz': '#training?tab=quiz&cat=GST',
    'it-guide-form': '#training?tab=learn&topic=itr-choose',
    'it-guide-itr1': '#training?tab=learn&topic=itr-1',
    'it-taxpayer': '#training?tab=itax',
    'it-filed': '#training?tab=itax',
    'it-quiz': '#training?tab=quiz&cat=Income%20Tax',
    'tds-guide-tan': '#training?tab=learn&topic=tan-registration',
    'tds-tan': '#training?tab=tds&view=tan',
    'tds-challan': '#training?tab=tds&view=pay',
    'tds-statement': '#training?tab=tds&view=statement',
    'tds-quiz': '#training?tab=quiz&cat=TDS%20%26%20TCS',
    'pf-guide-pf': '#training?tab=learn&topic=pf-registration',
    'pf-guide-esi': '#training?tab=learn&topic=esi-registration',
    'pf-establishment': '#training?tab=pfesi',
    'pf-employee': '#training?tab=pfesi',
    'pf-ecr': '#training?tab=pfesi&view=ecr',
    'pf-esi': '#training?tab=pfesi&view=esi',
    'pf-quiz': '#training?tab=quiz&cat=Payroll%20%26%20Social%20Security',
    'fastds-submit': '#training?tab=fastds',
    'fastds-order': '#training?tab=fastds',
    'fastds-pay': '#training?tab=fastds',
    'fastds-form3': '#training?tab=fastds',
    'fastds-certificate': '#training?tab=fastds',
    'ex-itr-case': '#training?tab=labs&lab=itr1-cases',
    'ex-hp-case': '#training?tab=labs&lab=house-property',
    'ex-deductions': '#training?tab=labs&lab=deductions',
    'ex-capital-gains': '#training?tab=labs&lab=capital-gains',
    'ex-gst-workbook': '#training?tab=labs&lab=gst-practice-workbook',
    'ex-tds-payer': '#training?tab=labs&lab=tds-calculator',
    'ex-compliance': '#training?tab=labs&lab=compliance-checker',
    'ex-accounting': '#training?tab=labs&lab=tally-vouchers',
  };
  const base = computeProgress(emptyState());
  for (const t of base.tracks) for (const s of t.steps) {
    assert.equal(expectedHref[s.id], s.href, `bad href on ${s.id}`);
    assert.equal(s.done, false, `${s.id} should start incomplete`);
    assert.ok(s.title && s.detail && s.trackTitle && s.trackId, `missing text on ${s.id}`);
  }

  const cases = [
    ['acc-guide', (s) => { s.learn.learned['accounting-basics'] = '2026-12-25'; }],
    ['acc-contact', (s) => { s.contacts = [{ id: 'c1', type: 'Supplier' }]; }],
    ['acc-item', (s) => { s.items = [{ id: 'i1' }]; }],
    ['acc-invoice', (s) => { s.invoices = [{ id: 'i1', status: 'Saved' }]; }],
    ['acc-purchase', (s) => { s.purchases = [{ id: 'p1' }]; }],
    ['acc-quiz', (s) => { answerQuiz(s, 'Accounting', 2); }],
    ['gst-guide', (s) => { s.learn.learned['gst-registration'] = '2026-12-25'; }],
    ['gst-gstin', (s) => { s.training.gstApplications = [{ id: 'a1', status: 'Approved', gstin: '36AAAPA0000A1Z5' }]; }],
    ['gst-invoice', (s) => { s.invoices = [{ id: 'i1', status: 'Saved' }]; }],
    ['gst-gstr1', (s) => { s.training.gstReturns.gstr1 = [{ id: 'r1', status: 'Filed' }]; }],
    ['gst-gstr3b', (s) => { s.training.gstReturns.gstr3b = [{ id: 'r3', status: 'Filed' }]; }],
    ['gst-quiz', (s) => { answerQuiz(s, 'GST', 3); }],
    ['it-guide-form', (s) => { s.learn.learned['itr-choose'] = '2026-12-25'; }],
    ['it-guide-itr1', (s) => { s.learn.learned['itr-1'] = '2026-12-25'; }],
    ['it-taxpayer', (s) => { s.training.taxpayers = [{ id: 'tp1' }]; }],
    ['it-filed', (s) => { s.training.itrs = [{ id: 'itr1', status: 'Filed' }]; }],
    ['it-quiz', (s) => { answerQuiz(s, 'Income Tax', 3); }],
    ['tds-guide-tan', (s) => { s.learn.learned['tan-registration'] = '2026-12-25'; }],
    ['tds-tan', (s) => { s.training.tan = [{ id: 't1', status: 'Allotted', tan: 'HYDR00000A' }]; }],
    ['tds-challan', (s) => { s.training.tdsChallans = [{ id: 'c1', status: 'Paid' }]; }],
    ['tds-statement', (s) => { s.training.tdsStatements = [{ id: 's1', status: 'Filed' }]; }],
    ['tds-quiz', (s) => { answerQuiz(s, 'TDS & TCS', 2); }],
    ['pf-guide-pf', (s) => { s.learn.learned['pf-registration'] = '2026-12-25'; }],
    ['pf-guide-esi', (s) => { s.learn.learned['esi-registration'] = '2026-12-25'; }],
    ['pf-establishment', (s) => { s.training.establishments = [{ id: 'e1' }]; }],
    ['pf-employee', (s) => { s.training.employees = [{ id: 'emp1' }]; }],
    ['pf-ecr', (s) => { s.training.ecrReturns = [{ id: 'ecr1', status: 'Filed' }]; }],
    ['pf-esi', (s) => { s.training.esiReturns = [{ id: 'esi1', status: 'Paid' }]; }],
    ['pf-quiz', (s) => { answerQuiz(s, 'Payroll & Social Security', 3); }],
    ['fastds-submit', (s) => { s.training.fastds = [{ id: 'f1', status: 'Submitted' }]; }],
    ['fastds-order', (s) => { s.training.fastds = [{ id: 'f1', status: 'Order issued', orderDate: '2026-12-20', orderNo: 'FDS/1' }]; }],
    ['fastds-pay', (s) => { s.training.fastds = [{ id: 'f1', status: 'Paid', paidOn: '2026-12-21', challanNo: '289000' }]; }],
    ['fastds-form3', (s) => { s.training.fastds = [{ id: 'f1', status: 'Form 3 filed', form3On: '2026-12-22', form3Ack: 'F3000' }]; }],
    ['fastds-certificate', (s) => { s.training.fastds = [{ id: 'f1', status: 'Certificate issued', certDate: '2026-12-23', certNo: 'F4/1' }]; }],
    ['ex-itr-case', (s) => { s.labs = { attempts: { 'itr1-cases': { cases: { p1: { passed: true } } } } }; }],
    ['ex-hp-case', (s) => { s.labs = { attempts: { 'house-property': { cases: { hp1: { passed: true } } } } }; }],
    ['ex-deductions', (s) => { s.labs = { attempts: { deductions: { cases: { d1: { passed: true } } } } }; }],
    ['ex-capital-gains', (s) => { s.labs = { attempts: { 'capital-gains': { cases: { c1: { passed: true } } } } }; }],
    ['ex-gst-workbook', (s) => { s.labs = { attempts: { 'gst-practice-workbook': { progress: { topicChecked: { supply: true } } } } }; }],
    ['ex-tds-payer', (s) => { s.labs = { attempts: { 'tds-calculator': { progress: { lastResult: { result: { tds: 500 } } } } } }; }],
    ['ex-compliance', (s) => { s.labs = { attempts: { 'compliance-checker': { completedAt: '2026-12-25T10:00:00.000Z' } } }; }],
    ['ex-accounting', (s) => { s.labs = { attempts: { 'tally-vouchers': { progress: { correct: 1 } } } }; }],
  ];
  for (const [id, mutate] of cases) {
    const s = emptyState();
    mutate(s);
    const step = findStep(computeProgress(s), id);
    assert.ok(step, `missing step ${id}`);
    assert.equal(step.done, true, `${id} did not complete`);
    assert.equal(step.status, 'done');
  }

  // An expense also satisfies the accounting purchase/expense step; a Customer contact works.
  const expenseState = emptyState();
  expenseState.contacts = [{ id: 'c1', type: 'Customer' }];
  expenseState.expenses = [{ id: 'x1' }];
  const ep = computeProgress(expenseState);
  assert.equal(findStep(ep, 'acc-contact').done, true);
  assert.equal(findStep(ep, 'acc-purchase').done, true);
});

test('incomplete or wrong-status records do not tick steps', () => {
  const s = emptyState();
  s.contacts = [{ id: 'c1', type: 'Vendor' }];
  s.invoices = [{ id: 'i1', status: 'Draft' }];
  s.training.gstApplications = [
    { id: 'a1', status: 'Pending', gstin: '36AAAPA0000A1Z5' },
    { id: 'a2', status: 'Approved', gstin: '36AAAPA0000A1Z5', cancelled: true },
    { id: 'a3', status: 'Approved', gstin: '' },
  ];
  s.training.gstReturns.gstr1 = [{ id: 'r1', status: 'Draft' }];
  s.training.gstReturns.gstr3b = [{ id: 'r3', status: 'Draft' }];
  s.training.taxpayers = [];
  s.training.itrs = [{ id: 'itr1', status: 'Draft' }];
  s.training.tan = [{ id: 't1', status: 'Pending', tan: 'HYDR00000A' }, { id: 't2', status: 'Allotted', tan: '' }];
  s.training.tdsChallans = [{ id: 'tc1', status: 'Pending' }];
  s.training.tdsStatements = [{ id: 'ts1', status: 'Draft' }];
  s.training.ecrReturns = [{ id: 'e1', status: 'Draft' }];
  s.training.esiReturns = [{ id: 'e1', status: 'Pending' }];
  s.training.fastds = [{ id: 'f1', status: 'Draft', entries: [] }];
  const p = computeProgress(s);
  for (const id of ['acc-contact', 'acc-invoice', 'gst-gstin', 'gst-invoice', 'gst-gstr1', 'gst-gstr3b',
    'it-taxpayer', 'it-filed', 'tds-tan', 'tds-challan', 'tds-statement', 'pf-ecr', 'pf-esi']) {
    assert.equal(findStep(p, id).done, false, `${id} should stay incomplete`);
  }
  for (const id of ['fastds-submit', 'fastds-order', 'fastds-pay', 'fastds-form3', 'fastds-certificate']) {
    assert.equal(findStep(p, id).done, false, `${id} should stay incomplete`);
  }
  // Partial FAST-DS later stages require both fields on the declaration.
  s.training.fastds = [{ id: 'f1', status: 'Submitted', orderDate: '2026-12-20', orderNo: '', paidOn: '2026-12-21' }];
  const partial = computeProgress(s);
  assert.equal(findStep(partial, 'fastds-submit').done, true);
  assert.equal(findStep(partial, 'fastds-order').done, false);
  assert.equal(findStep(partial, 'fastds-pay').done, false);
});

test('quiz steps count distinct valid answers only, right or wrong', () => {
  const requirements = [
    ['Accounting', 2, 'acc-quiz'],
    ['GST', 3, 'gst-quiz'],
    ['Income Tax', 3, 'it-quiz'],
    ['TDS & TCS', 2, 'tds-quiz'],
    ['Payroll & Social Security', 3, 'pf-quiz'],
  ];
  for (const [cat, need, stepId] of requirements) {
    const qs = QUIZ_QUESTIONS.filter((q) => q.cat === cat);
    assert.ok(qs.length >= need, `not enough questions in ${cat}`);
    const s = emptyState();
    answerQuiz(s, cat, need - 1);
    assert.equal(findStep(computeProgress(s), stepId).done, false, `${stepId} at ${need - 1}`);
    answerQuiz(s, cat, need, { wrong: true });
    assert.equal(findStep(computeProgress(s), stepId).done, true, `${stepId} should accept valid wrong answers`);

    const bad = emptyState();
    const invalid = [qs[0].options.length, '1', 1.5, -1, null]; // out of range, string, non-integer, negative, missing
    qs.forEach((q, i) => {
      if (i < invalid.length) bad.quiz.answered[q.id] = invalid[i] === null ? null : { chosen: invalid[i] };
    });
    bad.quiz.answered.bogus = { chosen: 0 };
    assert.equal(findStep(computeProgress(bad), stepId).done, false, `${stepId} counted invalid answers`);
  }
});

test('numeric quiz answers count safely in progress', () => {
  const s = emptyState();
  const numeric = QUIZ_QUESTIONS.filter((q) => q.type === 'number');
  assert.ok(numeric.length >= 2);
  numeric.slice(0, 3).forEach((q) => { s.quiz.answered[q.id] = { chosen: q.answer, correct: true }; });
  assert.doesNotThrow(() => computeProgress(s));
  const cat = numeric[0].cat;
  const need = { Accounting: 2, GST: 3, 'Income Tax': 3, 'TDS & TCS': 2, 'Payroll & Social Security': 3 }[cat];
  const qs = QUIZ_QUESTIONS.filter((q) => q.cat === cat);
  const needStep = { Accounting: 'acc-quiz', GST: 'gst-quiz', 'Income Tax': 'it-quiz', 'TDS & TCS': 'tds-quiz', 'Payroll & Social Security': 'pf-quiz' }[cat];
  answerQuiz(s, cat, Math.max(0, need - numeric.filter((q) => q.cat === cat).slice(0, 3).length));
  assert.ok(qs.length >= need);
  assert.equal(findStep(computeProgress(s), needStep).done, true, 'numeric and MCQ answers both count toward category quiz steps');
});

test('per-track step statuses mark done, next and upcoming correctly', () => {
  const s = emptyState();
  s.learn.learned['accounting-basics'] = '2026-12-25';
  s.contacts = [{ id: 'c1', type: 'Customer' }];
  const p = computeProgress(s);
  const acc = p.tracks.find((t) => t.id === 'accounting');
  assert.equal(acc.done, 2);
  assert.equal(acc.total, 6);
  assert.equal(acc.pct, 33);
  assert.equal(acc.complete, false);
  assert.deepEqual(acc.steps.map((x) => x.status), ['done', 'done', 'next', 'upcoming', 'upcoming', 'upcoming']);
  assert.equal(p.nextStep.id, 'acc-item');
  assert.equal(p.nextSteps[0].id, 'acc-item');
  const gst = p.tracks.find((t) => t.id === 'gst');
  assert.equal(gst.steps[0].status, 'next');

  const doneTrack = computeProgress(completeCore(emptyState())).tracks.find((t) => t.id === 'accounting');
  assert.equal(doneTrack.complete, true);
  assert.equal(doneTrack.done, 6);
  assert.equal(doneTrack.pct, 100);
  assert.ok(doneTrack.steps.every((x) => x.status === 'done'));
});

test('core completion, optional track exclusion and nextStep ordering', () => {
  const coreOnly = completeCore(emptyState());
  const p = computeProgress(coreOnly);
  assert.deepEqual(p.overall, { done: 29, total: 29, pct: 100 });
  assert.ok(p.coreTracks.every((t) => t.complete));
  const optional = p.optionalTracks[0];
  assert.equal(optional.done, 0);
  assert.equal(optional.pct, 0);
  assert.equal(p.optionalTracks[1].done, 0);
  assert.equal(p.optionalTracks[1].id, 'exercise-files');
  assert.equal(p.nextStep.id, 'fastds-submit');
  assert.equal(p.nextStep.optional, true);
  assert.equal(p.nextStep.trackTitle, 'FAST-DS 2026');
  assert.deepEqual(p.nextSteps.map((s) => s.id), ['fastds-submit', 'fastds-order', 'fastds-pay']);

  // Optional progress never affects overall, and only three suggestions are returned after core completion.
  coreOnly.training.fastds = [{
    id: 'f1', status: 'Submitted', orderDate: '2026-12-20', orderNo: 'FDS/1',
    paidOn: '2026-12-21', challanNo: '289000', form3On: '2026-12-22', form3Ack: 'F3',
    certDate: '2026-12-23', certNo: 'F4/1',
  }];
  const p2 = computeProgress(coreOnly);
  assert.deepEqual(p2.overall, { done: 29, total: 29, pct: 100 });
  assert.equal(p2.optionalTracks[0].done, 5);
  assert.equal(p2.optionalTracks[0].complete, true);
  assert.equal(p2.nextStep.id, 'ex-itr-case');
  assert.equal(p2.nextStep.trackTitle, 'Exercise Files');
  assert.deepEqual(p2.nextSteps.map((s) => s.id), ['ex-itr-case', 'ex-hp-case', 'ex-deductions']);

  // Once both optional tracks are complete, there is no next step.
  coreOnly.labs = completeLabsState();
  const pBoth = computeProgress(coreOnly);
  assert.deepEqual(pBoth.overall, { done: 29, total: 29, pct: 100 });
  assert.ok(pBoth.optionalTracks.every((t) => t.complete));
  assert.equal(pBoth.nextStep, null);
  assert.deepEqual(pBoth.nextSteps, []);

  // While core is incomplete, optional steps never appear in suggestions.
  const s = emptyState();
  s.training.fastds = [{ id: 'f1', status: 'Submitted' }];
  s.labs = completeLabsState();
  s.learn.learned['accounting-basics'] = '2026-12-25';
  const p3 = computeProgress(s);
  assert.deepEqual(p3.overall, { done: 1, total: 29, pct: 3 });
  assert.equal(p3.tracks.find((t) => t.id === 'fastds').steps[0].done, true);
  assert.equal(p3.tracks.find((t) => t.id === 'exercise-files').done, 8);
  assert.ok(p3.nextSteps.every((x) => x.optional === false));
  assert.ok(p3.nextSteps.length <= 3);
  assert.equal(p3.nextStep.id, 'acc-contact');
});

test('malformed or missing state never throws and reads as zero progress', () => {
  for (const bad of [
    null, undefined, {}, { training: null, learn: null, quiz: null, contacts: 'x' },
    { training: { gstReturns: null, fastds: 'no', itrs: {} }, quiz: { answered: [] }, learn: { learned: [] } },
  ]) {
    const p = computeProgress(bad);
    assert.deepEqual(p.overall, { done: 0, total: 29, pct: 0 });
    assert.equal(p.tracks.length, 7);
    assert.equal(p.nextStep.id, 'acc-guide');
  }
  for (const labs of [null, 'x', [], { attempts: null }, { attempts: [] }, { attempts: { 'itr1-cases': 'x' } }]) {
    assert.equal(hasLabCompletion({ labs }, ['itr1-cases'], () => true), false);
  }
  assert.equal(hasLabCompletion(null, ['x'], () => true), false);
  assert.equal(hasLabCompletion({ labs: { attempts: { x: { a: 1 } } } }, 'x', () => { throw new Error('boom'); }), false);
  assert.equal(hasLabCompletion({ labs: { attempts: { x: { a: 1 } } } }, ['x'], (a) => a.a === 1), true);
});

function completeLabsState() {
  return {
    attempts: {
      'itr1-cases': { cases: { p1: { passed: true } } },
      'house-property': { cases: { hp1: { passed: true } } },
      deductions: { cases: { d1: { passed: true } } },
      'capital-gains': { cases: { c1: { passed: true } } },
      'gst-practice-workbook': { progress: { topicChecked: { supply: true } } },
      'tds-calculator': { progress: { lastResult: { result: { tds: 500 } } } },
      'compliance-checker': { completedAt: '2026-12-25T10:00:00.000Z' },
      'tally-vouchers': { progress: { correct: 1 } },
    },
  };
}

test('Exercise Files optional track: 8 steps flip independently and only on passed or saved results', () => {
  const ex = computeProgress(emptyState()).tracks.find((t) => t.id === 'exercise-files');
  assert.equal(ex.optional, true);
  assert.equal(ex.total, 8);
  assert.deepEqual(ex.steps.map((s) => s.id), [
    'ex-itr-case', 'ex-hp-case', 'ex-deductions', 'ex-capital-gains',
    'ex-gst-workbook', 'ex-tds-payer', 'ex-compliance', 'ex-accounting',
  ]);
  assert.deepEqual(ex.steps.map((s) => s.title), [
    'Complete an ITR-1 case', 'Work a House Property case', 'Compare deductions old vs new',
    'Work a Capital Gains case or calculation', 'Check a GST workbook answer set',
    'Run a TDS payer calculation', 'Check a business compliance profile',
    'Complete a voucher or final-account exercise',
  ]);
  const mutators = {
    'ex-itr-case': (s) => { s.labs = { attempts: { 'itr1-cases': { cases: { p3: { passed: true } } } } }; },
    'ex-hp-case': (s) => { s.labs = { attempts: { 'house-property': { cases: { hp4: { passed: true } } } } }; },
    'ex-deductions': (s) => { s.labs = { attempts: { deductions: { cases: { d2: { passed: true } } } } }; },
    'ex-capital-gains': (s) => { s.labs = { attempts: { 'capital-gains-calculator': { progress: { lastResult: { result: { tax: 1000 }, inputs: {} } } } } }; },
    'ex-gst-workbook': (s) => { s.labs = { attempts: { 'gst-exam-problems': { cases: { 'abc-ltd': { passed: true } } } } }; },
    'ex-tds-payer': (s) => { s.labs = { attempts: { 'tds-calculator': { progress: { lastResult: { result: { tds: 800 } } } } } }; },
    'ex-compliance': (s) => { s.labs = { attempts: { 'compliance-checker': { completedAt: '2026-12-25T10:00:00.000Z' } } }; },
    'ex-accounting': (s) => { s.labs = { attempts: { 'bank-vouchers': { progress: { correct: 2 } } } }; },
  };
  for (const [id, mutate] of Object.entries(mutators)) {
    const s = emptyState();
    mutate(s);
    const p = computeProgress(s);
    const exTrack = p.tracks.find((t) => t.id === 'exercise-files');
    assert.equal(exTrack.done, 1, `${id} should complete exactly one step`);
    assert.equal(exTrack.steps.find((x) => x.id === id).done, true, `${id} not done`);
    assert.equal(p.overall.done, 0, `${id} must not change core overall`);
    assert.deepEqual(p.overall, { done: 0, total: 29, pct: 0 });
  }
  // Alternative paths for capital gains case, CG calculator, GST workbook topic and final accounts.
  const alt = emptyState();
  alt.labs = { attempts: {
    'capital-gains': { cases: { c2: { passed: true } } },
    'gst-practice-workbook': { progress: { topicChecked: { pos: true } } },
    'painting-final-accounts': { cases: { q03: { passed: true } } },
  } };
  const pa = computeProgress(alt);
  const exa = pa.tracks.find((t) => t.id === 'exercise-files');
  for (const id of ['ex-capital-gains', 'ex-gst-workbook', 'ex-accounting']) assert.equal(exa.steps.find((x) => x.id === id).done, true, id);

  // Reveal-only, failed checks, error results, incomplete calculators and wrong voucher entries do not count.
  const no = emptyState();
  no.labs = { attempts: {
    'itr1-cases': { cases: { p1: { checkedAt: '2026-12-25', passed: false } }, progress: { correct: 0 } },
    'house-property': { cases: { hp1: { answers: { a: 1 } } } },
    deductions: { cases: { d1: { passed: 'true' } } },
    'capital-gains-calculator': { inputs: { amount: 100 }, progress: { lastResult: { error: 'Check inputs' } } },
    'gst-practice-workbook': { progress: { topicChecked: { supply: false }, checkedCount: 3 } },
    'tds-calculator': { inputs: { amount: 100 }, progress: { lastResult: { error: 'bad' } } },
    'compliance-checker': { inputs: {}, completedAt: '' },
    'tally-vouchers': { progress: { correct: 0, attempted: 2 } },
    'bank-vouchers': { progress: { correct: 0 } },
    'painting-final-accounts': { cases: { q01: { passed: false, checkedAt: '2026-12-25' } } },
  } };
  const pn = computeProgress(no);
  assert.equal(pn.tracks.find((t) => t.id === 'exercise-files').done, 0);
  assert.deepEqual(pn.overall, { done: 0, total: 29, pct: 0 });

  // Malformed labs never throw and read as no progress.
  for (const labs of [null, 'str', [], { attempts: [] }, { attempts: { 'itr1-cases': null } }]) {
    const s = emptyState();
    s.labs = labs;
    const p = computeProgress(s);
    assert.equal(p.tracks.find((t) => t.id === 'exercise-files').done, 0);
  }
  // Complete all 8 through labs: track complete and core still 0.
  const all = emptyState();
  all.labs = completeLabsState();
  const pall = computeProgress(all);
  assert.equal(pall.tracks.find((t) => t.id === 'exercise-files').done, 8);
  assert.equal(pall.tracks.find((t) => t.id === 'exercise-files').complete, true);
  assert.deepEqual(pall.overall, { done: 0, total: 29, pct: 0 });
});
