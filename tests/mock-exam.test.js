import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
};

const {
  MOCK_SECTIONS, sectionById, buildMockAttempt, seededShuffle,
  formatMockClock, remainingSeconds, isMockExpired, answerMockQuestion,
  submitMockAttempt, mockReview, mockHistoryStats, mockScorecardText,
  normalizeMockExams, mockAnswerLabel, mockCorrectAnswerLabel,
} = await import('../src/training/mock-data.js');
const { QUIZ_QUESTIONS, questionById, isAnswerCorrect, isValidAnswer } = await import('../src/training/quiz-data.js');

const NOW = Date.parse('2026-12-27T09:00:00.000Z');

function finishedAttempt(sectionId = 'gst', seed = 'test-seed', plan = []) {
  const active = buildMockAttempt({ sectionId, seed, nowMs: NOW });
  active.questionIds.forEach((id, i) => {
    const q = questionById(id);
    const how = plan[i] || 'unanswered';
    if (how === 'unanswered') return;
    if (how === 'wrong') {
      if (q.type === 'number') answerMockQuestion(active, q, (Number(q.answer) + 100000) % 100000000, NOW + 1000);
      else answerMockQuestion(active, q, (Number(q.answer) + 1) % q.options.length, NOW + 1000);
    } else if (q.type === 'number') {
      answerMockQuestion(active, q, q.answer, NOW + 1000);
    } else {
      answerMockQuestion(active, q, q.answer, NOW + 1000);
    }
  });
  return { active, attempt: submitMockAttempt(active, { nowMs: NOW + 120000 }) };
}

test('mock sections cover every category and always fit the available question bank', () => {
  assert.ok(Array.isArray(MOCK_SECTIONS) && MOCK_SECTIONS.length >= 5);
  const ids = new Set(MOCK_SECTIONS.map((s) => s.id));
  assert.equal(ids.size, MOCK_SECTIONS.length, 'section ids must be unique');
  assert.ok(ids.has('full'));
  for (const s of MOCK_SECTIONS) {
    assert.ok(s.id && s.title && s.description, `section metadata incomplete: ${s.id}`);
    assert.ok(Number.isInteger(s.count) && s.count > 0, `bad count on ${s.id}`);
    assert.ok(Number.isInteger(s.durationMin) && s.durationMin >= 1, `bad duration on ${s.id}`);
    assert.ok(Array.isArray(s.categories) && s.categories.length > 0, `bad categories on ${s.id}`);
    const eligible = QUIZ_QUESTIONS.filter((q) => s.categories.includes(q.cat));
    assert.ok(eligible.length >= s.count, `${s.id} needs ${s.count} questions but bank has ${eligible.length}`);
  }
  assert.equal(sectionById('full').count, 20);
  assert.equal(sectionById('full').durationMin, 30);
  assert.equal(sectionById('missing'), null);
  const cats = new Set(MOCK_SECTIONS.flatMap((s) => s.categories));
  for (const q of QUIZ_QUESTIONS) assert.ok(cats.has(q.cat), `category ${q.cat} not covered by any mock section`);
});

test('seeded attempt selection is deterministic, unique and respects sectional categories', () => {
  const a = buildMockAttempt({ sectionId: 'full', seed: 'abc123', nowMs: NOW });
  const b = buildMockAttempt({ sectionId: 'full', seed: 'abc123', nowMs: NOW });
  assert.deepEqual(a.questionIds, b.questionIds);
  assert.equal(a.questionIds.length, 20);
  assert.equal(new Set(a.questionIds).size, 20);
  assert.equal(a.durationSec, 30 * 60);
  assert.equal(a.startedAt, NOW);
  assert.equal(a.endsAt, NOW + 30 * 60 * 1000);
  assert.equal(a.status, 'active');
  assert.deepEqual(a.answers, {});
  assert.match(a.id, /^mock-/);

  const c = buildMockAttempt({ sectionId: 'full', seed: 'different-seed', nowMs: NOW });
  assert.notDeepEqual(a.questionIds, c.questionIds, 'different seeds should shuffle/select differently');

  const gst = buildMockAttempt({ sectionId: 'gst', seed: 'g1', nowMs: NOW });
  assert.equal(gst.questionIds.length, 10);
  for (const id of gst.questionIds) assert.equal(questionById(id).cat, 'GST');
  const acc = buildMockAttempt({ sectionId: 'accounting', seed: 'a1', nowMs: NOW });
  assert.equal(acc.questionIds.length, 4);
  for (const id of acc.questionIds) assert.equal(questionById(id).cat, 'Accounting');

  assert.throws(() => buildMockAttempt({ sectionId: 'nope' }), /Unknown mock exam section/);
  assert.throws(() => buildMockAttempt({ sectionId: 'full', questions: [] }), /Not enough questions/);
  const shuffled = seededShuffle([1, 2, 3, 4, 5], 'seed');
  assert.deepEqual([...shuffled].sort(), [1, 2, 3, 4, 5]);
  assert.deepEqual(shuffled, seededShuffle([1, 2, 3, 4, 5], 'seed'));
});

test('clock formatting and expiry helpers handle boundaries', () => {
  assert.equal(formatMockClock(0), '00:00');
  assert.equal(formatMockClock(59), '00:59');
  assert.equal(formatMockClock(60), '01:00');
  assert.equal(formatMockClock(3599), '59:59');
  assert.equal(formatMockClock(3600), '1:00:00');
  assert.equal(formatMockClock(3661), '1:01:01');
  assert.equal(formatMockClock(-5), '00:00');
  const active = buildMockAttempt({ sectionId: 'gst', seed: 'clock', nowMs: NOW });
  assert.equal(remainingSeconds(active, NOW), 15 * 60);
  assert.equal(remainingSeconds(active, NOW + 500), 15 * 60);
  assert.equal(remainingSeconds(active, NOW + 899_500), 1);
  assert.equal(remainingSeconds(active, NOW + 900_000), 0);
  assert.equal(isMockExpired(active, NOW + 899_999), false);
  assert.equal(isMockExpired(active, NOW + 900_000), true);
});

test('answering validates question membership, option bounds and numeric values', () => {
  const active = buildMockAttempt({ sectionId: 'accounting', seed: 'answers', nowMs: NOW });
  const id = active.questionIds[0];
  const q = questionById(id);
  const numeric = active.questionIds.map(questionById).find((x) => x.type === 'number');
  assert.ok(q && q.type !== 'number' || numeric, 'expected a question to answer');
  const target = q.type === 'number' ? q : active.questionIds.map(questionById).find((x) => x.type !== 'number');
  const other = QUIZ_QUESTIONS.find((x) => !active.questionIds.includes(x.id));
  assert.equal(answerMockQuestion(active, other, 0, NOW), null, 'questions outside the attempt are rejected');
  if (target.type === 'number') {
    assert.equal(answerMockQuestion(active, target, '', NOW), null);
    assert.equal(answerMockQuestion(active, target, 'abc', NOW), null);
    assert.ok(answerMockQuestion(active, target, ' 1234.5 ', NOW));
    assert.equal(active.answers[target.id].chosen, 1234.5);
  } else {
    assert.equal(answerMockQuestion(active, target, -1, NOW), null);
    assert.equal(answerMockQuestion(active, target, target.options.length, NOW), null);
    assert.ok(answerMockQuestion(active, target, target.options.length - 1, NOW));
    assert.equal(active.answers[target.id].chosen, target.options.length - 1);
  }
  assert.equal(answerMockQuestion(null, target, 0, NOW), null);
  assert.equal(answerMockQuestion(active, null, 0, NOW), null);
  assert.deepEqual(normalizeMockExams({ active, attempts: [] }).active.answers, active.answers);
});

test('submitting computes score, breakdown, time and review with guide links', () => {
  const { active, attempt } = finishedAttempt('gst', 'score-seed', ['correct', 'correct', 'wrong', 'wrong', 'unanswered']);
  assert.equal(attempt.id, active.id);
  assert.equal(attempt.sectionId, 'gst');
  assert.equal(attempt.total, 10);
  assert.equal(attempt.answered, 4);
  assert.equal(attempt.correct, 2);
  assert.equal(attempt.wrong, 2);
  assert.equal(attempt.unanswered, 6);
  assert.equal(attempt.scorePct, 20);
  assert.equal(attempt.accuracyPct, 50);
  assert.equal(attempt.timeTakenSec, 120);
  assert.equal(attempt.autoSubmitted, false);
  assert.equal(attempt.submittedAt, new Date(NOW + 120000).toISOString());
  assert.ok(Array.isArray(attempt.categoryBreakdown) && attempt.categoryBreakdown.length === 1);
  assert.deepEqual(attempt.categoryBreakdown[0], { cat: 'GST', total: 10, answered: 4, correct: 2, wrong: 2 });
  assert.equal(Object.keys(attempt.responses).length, 4);
  for (const [id, r] of Object.entries(attempt.responses)) {
    const q = questionById(id);
    assert.equal(r.correct, isAnswerCorrect(q, r.chosen));
    assert.equal(isValidAnswer(q, r.chosen), true);
  }

  const review = mockReview(attempt);
  assert.equal(review.length, 10);
  assert.equal(review.filter((r) => r.status === 'correct').length, 2);
  assert.equal(review.filter((r) => r.status === 'wrong').length, 2);
  assert.equal(review.filter((r) => r.status === 'unanswered').length, 6);
  for (const r of review) {
    assert.ok(r.q && r.q.id && r.q.topicId, 'review entry must carry its question and guide topic');
    assert.match(r.guideHref, /^#training\?tab=learn&topic=/);
    if (r.status !== 'correct') {
      assert.ok(r.explanation && r.explanation.length > 10, 'wrong/unanswered review needs an explanation');
      assert.ok(mockCorrectAnswerLabel(r.q).length > 0);
    }
  }

  // Auto-submit clamps time at the deadline and flags the attempt.
  const overtime = buildMockAttempt({ sectionId: 'accounting', seed: 'late', nowMs: NOW });
  const late = submitMockAttempt(overtime, { nowMs: NOW + 5 * 60 * 60 * 1000, autoSubmitted: true });
  assert.equal(late.autoSubmitted, true);
  assert.equal(late.timeTakenSec, overtime.durationSec);
  assert.equal(late.answered, 0);
  assert.equal(late.scorePct, 0);
  assert.equal(late.unanswered, 4);
});

test('history stats summarise averages, best, last and recent trend', () => {
  assert.deepEqual(mockHistoryStats([]), {
    totalAttempts: 0, avgScorePct: 0, bestScorePct: 0, lastScorePct: 0, last5Avg: 0, trend: [], bySection: [],
  });
  const attempts = [];
  for (const [i, plan] of [
    ['correct', 'correct', 'wrong'],
    ['correct', 'wrong', 'wrong'],
    ['correct', 'correct', 'correct'],
  ].entries()) {
    const a = buildMockAttempt({ sectionId: 'gst', seed: `hist-${i}`, nowMs: NOW + i * 1000 });
    const qs = a.questionIds.map(questionById);
    for (const q of qs.slice(0, plan.length)) {
      const raw = plan[qs.indexOf(q)];
      if (raw === 'unanswered') continue;
      if (raw === 'correct') answerMockQuestion(a, q, q.answer, NOW + i * 1000 + 10);
      else if (q.type === 'number') answerMockQuestion(a, q, Number(q.answer) + 100000, NOW + i * 1000 + 10);
      else answerMockQuestion(a, q, (q.answer + 1) % q.options.length, NOW + i * 1000 + 10);
    }
    attempts.push(submitMockAttempt(a, { nowMs: NOW + i * 1000 + 5000 }));
  }
  const stats = mockHistoryStats(attempts);
  assert.equal(stats.totalAttempts, 3);
  assert.equal(stats.lastScorePct, 30);
  assert.equal(stats.bestScorePct, 30);
  assert.equal(stats.avgScorePct, 20);
  assert.equal(stats.last5Avg, 20);
  assert.equal(stats.trend.length, 3);
  assert.deepEqual(stats.trend.map((t) => t.scorePct), [20, 10, 30]);
  assert.equal(stats.trend[0].label, 'GST');
  assert.equal(stats.trend[0].sectionId, 'gst');
  assert.ok(stats.bySection.some((s) => s.sectionId === 'gst' && s.attempts === 3));
  assert.equal(stats.bySection.find((s) => s.sectionId === 'gst').bestScorePct, 30);
});

test('scorecard text includes training note, breakdown, wrong answers and guide links', () => {
  const { attempt } = finishedAttempt('accounting', 'txt-seed', ['correct', 'wrong', 'unanswered', 'correct']);
  const text = mockScorecardText(attempt);
  for (const expected of [
    'TAXPRACTICE MOCK EXAM SCORECARD',
    'TRAINING ONLY',
    'Section: Accounting',
    'Score: 2 / 4 (50%)',
    'Unanswered: 1',
    'Category breakdown:',
    'Accounting: 2/4 correct',
    'Review — wrong and unanswered questions:',
    '#training?tab=learn&topic=',
    'Correct answer:',
    'Explanation:',
    'TRAINING / PRACTICE NOTE:',
  ]) assert.ok(text.includes(expected), `scorecard text should include: ${expected}`);
  const unansweredOnly = buildMockAttempt({ sectionId: 'accounting', seed: 'empty', nowMs: NOW });
  const blank = submitMockAttempt(unansweredOnly, { nowMs: NOW + 1000 });
  assert.match(mockScorecardText(blank), /No questions were answered/);
  assert.equal(mockAnswerLabel(questionById(blank.questionIds[0]), null), 'Not answered');
});

test('normalizeMockExams drops corrupt active attempts and keeps valid history', () => {
  assert.deepEqual(normalizeMockExams(undefined), { active: null, attempts: [] });
  assert.deepEqual(normalizeMockExams('nope'), { active: null, attempts: [] });
  assert.deepEqual(normalizeMockExams({ active: [], attempts: 'x' }), { active: null, attempts: [] });

  const active = buildMockAttempt({ sectionId: 'gst', seed: 'norm', nowMs: NOW });
  const qid = active.questionIds[0];
  const q = questionById(qid);
  active.answers[qid] = { chosen: q.answer, answeredAt: new Date(NOW).toISOString() };
  active.answers.bogus = { chosen: 0 };
  active.index = 999;
  const activeBad = { ...active, questionIds: [], answers: {} };
  const { attempt } = finishedAttempt('accounting', 'norm2', ['correct']);
  const normalized = normalizeMockExams({
    active,
    attempts: [attempt, null, 'junk', { ...attempt, id: '' }, attempt],
  });
  assert.equal(normalized.active.id, active.id);
  assert.equal(normalized.active.answers[qid].chosen, q.answer);
  assert.equal(normalized.active.answers.bogus, undefined);
  assert.equal(normalized.active.index, active.questionIds.length - 1);
  assert.equal(normalized.attempts.length, 1, 'duplicate ids, corrupt entries and blanks are dropped');
  assert.equal(normalized.attempts[0].id, attempt.id);

  const corruptActive = normalizeMockExams({ active: { ...activeBad, startedAt: NOW }, attempts: [] });
  assert.equal(corruptActive.active, null);
  const zeroDuration = normalizeMockExams({ active: { ...active, durationSec: 0 }, attempts: [] });
  assert.equal(zeroDuration.active, null);
  const outOfOrder = { ...attempt, startedAt: NOW + 100, endsAt: NOW + 50 };
  assert.equal(normalizeMockExams({ active: null, attempts: [{ ...outOfOrder }] }).attempts.length, 1);
});

test('store includes mock exams in defaults, backup and reset behaviour without touching XP', async () => {
  const store = await import('../src/store.js');
  store.resetAll();
  assert.deepEqual(store.state.mockExams, { active: null, attempts: [] });
  const d1 = store.defaultState();
  const d2 = store.defaultState();
  assert.notEqual(d1.mockExams, d2.mockExams);
  assert.notEqual(d1.mockExams.attempts, d2.mockExams.attempts);

  const active = buildMockAttempt({ sectionId: 'gst', seed: 'store', nowMs: NOW });
  const q = questionById(active.questionIds[0]);
  answerMockQuestion(active, q, q.answer, NOW);
  const attempt = submitMockAttempt(active, { nowMs: NOW + 5000 });
  store.state.mockExams = { active: null, attempts: [attempt] };
  store.state.company.name = 'MOCK KEEP';
  const xpBefore = store.state.gamification.xp;
  store.save();

  const backup = JSON.parse(store.exportBackup());
  assert.equal(backup.mockExams.attempts.length, 1);
  assert.equal(backup.mockExams.attempts[0].id, attempt.id);
  store.inspectBackup(JSON.stringify(backup));

  // Normalising bad backup mock data does not throw.
  store.importBackup(JSON.stringify({ ...backup, mockExams: { active: 'bad', attempts: [null, attempt] } }));
  assert.equal(store.state.mockExams.active, null);
  assert.equal(store.state.mockExams.attempts.length, 1);
  assert.equal(store.state.gamification.xp, xpBefore);

  // Reset practice books keeps mock history; reset all clears it.
  store.resetBusinessData();
  assert.equal(store.state.mockExams.attempts.length, 1);
  store.resetAll();
  assert.deepEqual(store.state.mockExams, { active: null, attempts: [] });

  // Starting a scenario keeps mock history too.
  store.state.mockExams = { active: null, attempts: [attempt] };
  store.startScenario('gst-goods-trader');
  assert.equal(store.state.mockExams.attempts.length, 1);
  store.resetAll();
});
