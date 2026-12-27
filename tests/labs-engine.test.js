import test from 'node:test';
import assert from 'node:assert/strict';
const { LABS, CATEGORIES, labById } = await import('../src/training/tutor/labs/catalog.js');
const { labSummary, caseScore, casePassed, answersMatch, isLabCompleted, labMarkCompleted } = await import('../src/training/lab-progress.js');
const learn = await import('../src/training/learn-data.js');

const IDS = ['itr1-cases', 'house-property', 'deductions', 'capital-gains', 'capital-gains-calculator', 'tax-calculator', 'house-property-calculator', 'gst-practice-workbook', 'gst-exam-problems', 'gst-registration-drill', 'itr-portal-registration', 'ais-lab', 'tds-calculator', 'compliance-checker', 'tally-vouchers', 'bank-vouchers', 'painting-final-accounts', 'gst-invoice-accounting', 'depreciation-adjustments', 'accounting-terms'];
const BACKENDS = ['case', 'calculator', 'workbook', 'voucher', 'simulator', 'statement', 'glossary'];
const CATS = ['Income Tax', 'Capital Gains', 'GST', 'Registrations', 'TDS & TCS', 'Compliance', 'Accounting'];

test('Lab catalogue: 20 exact labs, valid metadata and categories', () => {
  assert.equal(LABS.length, 20);
  assert.deepEqual(LABS.map((l) => l.id), IDS);
  assert.equal(new Set(IDS).size, 20);
  for (const l of LABS) {
    assert.ok(CATS.includes(l.category), `bad category ${l.category}`);
    assert.ok(BACKENDS.includes(l.backend), `bad backend ${l.backend}`);
    for (const k of ['title', 'type', 'description', 'sourceCount', 'sourceNote']) assert.ok(typeof l[k] === 'string' && l[k].trim().length > 0, `${k} missing on ${l.id}`);
    assert.ok(Number.isFinite(l.minutes) && l.minutes > 0);
  }
  assert.deepEqual([...new Set(LABS.map((l) => l.category))], CATEGORIES);
  assert.ok(CATS.every((c) => CATEGORIES.includes(c)));
  assert.equal(labById('tds-calculator')?.backend, 'calculator');
  assert.equal(labById('missing'), null);
});

test('Guide relatedLabs and relatedPapers resolve to real labs and papers', () => {
  for (const t of learn.LEARN_TOPICS) {
    for (const id of (t.relatedLabs || [])) assert.ok(labById(id), `guide ${t.id} links to missing lab ${id}`);
  }
});

test('Pure progress helpers: matching, case score, summary and completion', () => {
  assert.equal(answersMatch(100, 100.6), true);
  assert.equal(answersMatch(100, 102), false);
  assert.equal(answersMatch(100, '100'), true);
  assert.equal(answersMatch('Payment', ' payment '), true);
  assert.equal(answersMatch('Payment', 'Receipt', 0), false);
  assert.equal(answersMatch(50, 'abc'), false);
  assert.equal(answersMatch(50, NaN, 1), false);
  const fields = [
    { id: 'a', type: 'number', expected: 1000, tolerance: 1 },
    { id: 'b', type: 'text', expected: 'New regime' },
    { id: 'c', type: 'number', expected: 50 },
  ];
  const r = caseScore(fields, { a: 1000.5, b: 'new regime', c: 47 });
  assert.deepEqual({ correct: r.correct, total: r.total, passed: r.passed }, { correct: 2, total: 3, passed: false });
  assert.equal(r.results.a, true);
  assert.equal(r.results.c, false);
  assert.equal(casePassed(r), false);
  assert.equal(casePassed({ passed: true }), true);
  assert.equal(casePassed({ correct: 2, total: 2 }), true);
  assert.equal(casePassed(null), false);
  const empty = caseScore([], {});
  assert.equal(empty.passed, false);
  assert.equal(caseScore(null, null).total, 0);

  assert.equal(isLabCompleted(null), false);
  assert.equal(isLabCompleted({}), false);
  const attempt = { openedAt: '2026-12-25', inputs: {}, cases: {}, progress: {} };
  assert.equal(labSummary(LABS[0], attempt).started, true);
  assert.equal(labSummary(LABS[0], attempt).completed, false);
  assert.equal(labMarkCompleted(attempt, '2026-12-25T10:00:00Z'), '2026-12-25T10:00:00Z');
  assert.equal(labMarkCompleted(attempt, '2026-12-26T10:00:00Z'), '2026-12-25T10:00:00Z');
  assert.equal(isLabCompleted(attempt), true);
  assert.equal(labSummary(LABS[0], attempt).completed, true);
  // Malformed attempts are safe.
  assert.equal(labSummary(null, 'bad').started, false);
  assert.equal(labSummary(null, []).label, 'Not started');
  assert.equal(labMarkCompleted(null), '');
  attempt.cases = { c1: { passed: true }, c2: { passed: false } };
  assert.equal(labSummary(LABS[0], attempt).passedCases, 1);
});
