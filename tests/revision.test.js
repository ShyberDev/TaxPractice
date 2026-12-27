import test from 'node:test';
import assert from 'node:assert/strict';

// In-memory localStorage must exist before importing store or quiz helpers.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
};

const { questionById, recordAnswer } = await import('../src/training/quiz-data.js');
const {
  normalizeRevision, deriveMistakes, answerLabel, correctAnswerLabel,
} = await import('../src/training/revision-data.js');
const store = await import('../src/store.js');

const Q_ACC = questionById('acc-equation'); // correct index 1
const Q_GST = questionById('gst-3b-due'); // correct index 2
const Q_NUM = questionById('tut-individual-practical-20-03'); // correct answer 74100, tolerance 1

const wrongMcq = (q) => (Number(q.answer) + 1) % q.options.length;

test('normalizeRevision keeps only known questions with non-empty string event keys', () => {
  assert.deepEqual(normalizeRevision(null), { cleared: {} });
  assert.deepEqual(normalizeRevision('junk'), { cleared: {} });
  assert.deepEqual(normalizeRevision({ cleared: [] }), { cleared: {} });
  const raw = {
    cleared: {
      'acc-equation': 'quiz:2026-12-27T10:00:00.000Z:0',
      'gst-3b-due': '',
      'not-a-question': 'quiz:x:1',
      'tut-individual-practical-20-03': 42,
    },
  };
  const clean = normalizeRevision(raw);
  assert.deepEqual(clean, { cleared: { 'acc-equation': 'quiz:2026-12-27T10:00:00.000Z:0' } });
  assert.notEqual(clean.cleared, raw.cleared);
});

test('quiz answers record a full timestamp by default so repeat wrong answers are distinct events', () => {
  const q = Q_ACC;
  const answered = {};
  const entry = recordAnswer(answered, q, wrongMcq(q));
  assert.match(entry.at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  // An explicit date still wins, preserving older callers and fixtures.
  const pinned = recordAnswer({}, q, wrongMcq(q), '2026-12-24');
  assert.equal(pinned.at, '2026-12-24');
});

test('quiz mistakes derive from the latest saved choice, and revision clears them until a new wrong answer', () => {
  const at1 = '2026-12-27T10:00:00.000Z';
  const at2 = '2026-12-27T10:05:00.000Z';
  const answered = { [Q_ACC.id]: { chosen: wrongMcq(Q_ACC), correct: false, at: at1 } };
  const derived = deriveMistakes({ answered, mockAttempts: [], cleared: {} });
  assert.equal(derived.openCount, 1);
  assert.equal(derived.resolvedCount, 0);
  assert.equal(derived.totalCount, 1);
  const item = derived.open[0];
  assert.equal(item.id, Q_ACC.id);
  assert.equal(item.q, Q_ACC);
  assert.equal(item.cat, 'Accounting');
  assert.deepEqual(item.sources, ['quiz']);
  assert.equal(item.quizWrong, true);
  assert.equal(item.mockWrong, false);
  assert.equal(item.mockStatus, '');
  assert.equal(item.guideHref, '#training?tab=learn&topic=accounting-basics');
  assert.equal(item.explanation, Q_ACC.explain);
  assert.match(item.eventKey, /^quiz:/);
  assert.deepEqual(derived.weakTopics, [{ cat: 'Accounting', count: 1 }]);

  // Clearing that exact event resolves it without touching the original answer.
  const cleared = { [Q_ACC.id]: item.eventKey };
  const resolved = deriveMistakes({ answered, mockAttempts: [], cleared });
  assert.equal(resolved.openCount, 0);
  assert.equal(resolved.resolvedCount, 1);
  assert.equal(resolved.open.length, 0);
  assert.equal(resolved.resolved[0].id, Q_ACC.id);
  assert.equal(resolved.resolved[0].isCleared, true);
  assert.deepEqual(resolved.weakTopics, []);
  assert.equal(answered[Q_ACC.id].chosen, wrongMcq(Q_ACC), 'derivation never mutates saved answers');

  // A later wrong answer on the same question produces a new event key and reopens it.
  const reanswered = { [Q_ACC.id]: { chosen: wrongMcq(Q_ACC), correct: false, at: at2 } };
  const reopened = deriveMistakes({ answered: reanswered, mockAttempts: [], cleared });
  assert.equal(reopened.openCount, 1);
  assert.equal(reopened.resolvedCount, 0);
  assert.notEqual(reopened.open[0].eventKey, item.eventKey);

  // A later correct answer removes the mistake; a stale clear entry is not counted as resolved.
  const fixed = deriveMistakes({
    answered: { [Q_ACC.id]: { chosen: Q_ACC.answer, correct: true, at: at2 } },
    mockAttempts: [],
    cleared,
  });
  assert.equal(fixed.totalCount, 0);
  assert.equal(fixed.openCount, 0);
  assert.equal(fixed.resolvedCount, 0);

  // Correctness comes from the chosen option, not a stale stored flag; corrupt choices are ignored.
  assert.equal(deriveMistakes({ answered: { [Q_ACC.id]: { chosen: Q_ACC.answer, correct: false, at: at2 } } }).openCount, 0);
  assert.equal(deriveMistakes({ answered: { [Q_ACC.id]: { chosen: 99, correct: false, at: at2 } } }).openCount, 0);
  assert.equal(deriveMistakes({ answered: { [Q_ACC.id]: { chosen: wrongMcq(Q_ACC), correct: true, at: at2 } } }).openCount, 1);
});

test('mock mistakes use the latest attempt containing the question and handle wrong and unanswered', () => {
  const mock1 = {
    id: 'mock-1',
    questionIds: [Q_GST.id, Q_ACC.id],
    responses: { [Q_GST.id]: { chosen: wrongMcq(Q_GST), correct: false } },
    submittedAt: '2026-12-27T09:00:00.000Z',
  };
  const first = deriveMistakes({ mockAttempts: [mock1] });
  assert.equal(first.openCount, 2);
  const gst = first.open.find((m) => m.id === Q_GST.id);
  const acc = first.open.find((m) => m.id === Q_ACC.id);
  assert.deepEqual(gst.sources, ['mock']);
  assert.equal(gst.mockStatus, 'wrong');
  assert.equal(gst.quizWrong, false);
  assert.equal(gst.mockAttemptId, 'mock-1');
  assert.deepEqual(acc.sources, ['mock']);
  assert.equal(acc.mockStatus, 'unanswered');
  assert.equal(acc.guideHref, '#training?tab=learn&topic=accounting-basics');
  // Tie on count keeps the Question Bank category order (GST before Accounting).
  assert.deepEqual(first.weakTopics, [{ cat: 'GST', count: 1 }, { cat: 'Accounting', count: 1 }]);

  // A later attempt that answers the question correctly drops it from mock mistakes.
  const mock2 = {
    id: 'mock-2',
    questionIds: [Q_GST.id],
    responses: { [Q_GST.id]: { chosen: Q_GST.answer, correct: true } },
    submittedAt: '2026-12-27T09:30:00.000Z',
  };
  const afterCorrect = deriveMistakes({ mockAttempts: [mock1, mock2] });
  assert.deepEqual(afterCorrect.open.map((m) => m.id), [Q_ACC.id], 'Q_ACC latest containing attempt is still mock-1');

  // A later attempt that misses again reopens it with a new event key.
  const mock3 = {
    id: 'mock-3',
    questionIds: [Q_GST.id],
    responses: {},
    submittedAt: '2026-12-27T10:00:00.000Z',
  };
  const afterMiss = deriveMistakes({ mockAttempts: [mock1, mock2, mock3] });
  const gstAgain = afterMiss.open.find((m) => m.id === Q_GST.id);
  assert.equal(gstAgain.mockStatus, 'unanswered');
  assert.match(gstAgain.eventKey, /mock-3/);
  assert.notEqual(gstAgain.eventKey, gst.eventKey);

  // Clearing the latest mock event resolves only that question, and a newer attempt reopens it.
  const cleared = { [Q_ACC.id]: acc.eventKey };
  const resolvedAcc = deriveMistakes({ mockAttempts: [mock1, mock2, mock3], cleared });
  assert.equal(resolvedAcc.openCount, 1);
  assert.equal(resolvedAcc.resolvedCount, 1);
  assert.equal(resolvedAcc.open[0].id, Q_GST.id);
  assert.equal(resolvedAcc.resolved[0].id, Q_ACC.id);
  const mock4 = {
    id: 'mock-4',
    questionIds: [Q_ACC.id],
    responses: { [Q_ACC.id]: { chosen: wrongMcq(Q_ACC), correct: false } },
    submittedAt: '2026-12-27T11:00:00.000Z',
  };
  const reopenedAcc = deriveMistakes({ mockAttempts: [mock1, mock2, mock3, mock4], cleared });
  assert.equal(reopenedAcc.resolvedCount, 0);
  assert.ok(reopenedAcc.open.some((m) => m.id === Q_ACC.id && m.mockStatus === 'wrong'));

  // Corrupt attempts or responses are ignored rather than throwing.
  assert.equal(deriveMistakes({ mockAttempts: [null, 'junk', {}, { id: 'bad', questionIds: [Q_GST.id] }] }).openCount, 1);
});

test('a question wrong in both quiz and mock is one entry, and resolved source events stay cleared as sources improve', () => {
  const quizEntry = { chosen: wrongMcq(Q_ACC), correct: false, at: '2026-12-27T10:00:00.000Z' };
  const mockMiss = {
    id: 'mock-a',
    questionIds: [Q_ACC.id],
    responses: { [Q_ACC.id]: { chosen: wrongMcq(Q_ACC), correct: false } },
  };
  const both = deriveMistakes({
    answered: { [Q_ACC.id]: quizEntry },
    mockAttempts: [mockMiss],
  });
  assert.equal(both.openCount, 1, 'one entry per question even with both sources');
  const item = both.open[0];
  assert.deepEqual(item.sources, ['quiz', 'mock']);
  assert.equal(item.quizWrong, true);
  assert.equal(item.mockWrong, true);
  assert.match(item.eventKey, /^quiz:/);
  assert.match(item.eventKey, /mock:mock-a/);
  assert.deepEqual(both.weakTopics, [{ cat: 'Accounting', count: 1 }]);

  // Revision resolves the combined event.
  const cleared = { [Q_ACC.id]: item.eventKey };
  assert.equal(deriveMistakes({ answered: { [Q_ACC.id]: quizEntry }, mockAttempts: [mockMiss], cleared }).openCount, 0);
  assert.equal(deriveMistakes({ answered: { [Q_ACC.id]: quizEntry }, mockAttempts: [mockMiss], cleared }).resolvedCount, 1);

  // A later correct mock attempt removes only the mock source; the quiz source was already revised, so it stays resolved.
  const mockHit = {
    id: 'mock-b',
    questionIds: [Q_ACC.id],
    responses: { [Q_ACC.id]: { chosen: Q_ACC.answer, correct: true } },
  };
  const improved = deriveMistakes({ answered: { [Q_ACC.id]: quizEntry }, mockAttempts: [mockMiss, mockHit], cleared });
  assert.equal(improved.totalCount, 1);
  assert.equal(improved.openCount, 0);
  assert.equal(improved.resolvedCount, 1);
  assert.deepEqual(improved.items[0].sources, ['quiz']);
  assert.equal(improved.items[0].isCleared, true);

  // But a fresh wrong mock attempt creates a new unreviewed event and reopens it.
  const mockMiss2 = { ...mockMiss, id: 'mock-c' };
  const reopened = deriveMistakes({ answered: { [Q_ACC.id]: quizEntry }, mockAttempts: [mockMiss, mockHit, mockMiss2], cleared });
  assert.equal(reopened.openCount, 1);
  assert.equal(reopened.resolvedCount, 0);
  assert.deepEqual(reopened.items[0].sources, ['quiz', 'mock']);

  // A fresh wrong quiz answer also reopens a combined cleared entry.
  const quizEntry2 = { ...quizEntry, at: '2026-12-27T12:00:00.000Z' };
  const reopenedQuiz = deriveMistakes({ answered: { [Q_ACC.id]: quizEntry2 }, mockAttempts: [mockMiss], cleared });
  assert.equal(reopenedQuiz.openCount, 1);
  assert.equal(reopenedQuiz.resolvedCount, 0);
});

test('answer labels format MCQ and numeric values for revision feedback', () => {
  assert.equal(answerLabel(Q_ACC, 1), 'B. Assets = Liabilities + Capital');
  assert.equal(answerLabel(Q_ACC, null), 'Not answered');
  assert.equal(answerLabel(Q_ACC, 9), 'Not answered');
  assert.equal(answerLabel(Q_ACC, ''), 'Not answered');
  assert.equal(answerLabel(Q_NUM, 75000), '₹75,000');
  assert.equal(answerLabel(Q_NUM, '74000.5'), '₹74,000.5');
  assert.equal(correctAnswerLabel(Q_ACC), 'B. Assets = Liabilities + Capital');
  assert.equal(correctAnswerLabel(Q_NUM), '₹74,100');
  assert.equal(correctAnswerLabel(null), '');
});

test('store defaults, backup, resets and scenarios include revision clears', () => {
  store.resetAll();
  assert.deepEqual(store.state.revision, { cleared: {} });
  const d1 = store.defaultState();
  const d2 = store.defaultState();
  assert.notEqual(d1.revision, d2.revision);
  assert.notEqual(d1.revision.cleared, d2.revision.cleared);

  store.state.revision.cleared[Q_ACC.id] = 'quiz:2026-12-27T10:00:00.000Z:0';
  store.save();
  const backup = JSON.parse(store.exportBackup());
  assert.deepEqual(backup.revision, { cleared: { [Q_ACC.id]: 'quiz:2026-12-27T10:00:00.000Z:0' } });

  // Business resets and scenario loads keep revision progress.
  store.resetBusinessData();
  assert.equal(store.state.revision.cleared[Q_ACC.id], 'quiz:2026-12-27T10:00:00.000Z:0');
  store.startScenario('gst-goods-trader');
  assert.equal(store.state.revision.cleared[Q_ACC.id], 'quiz:2026-12-27T10:00:00.000Z:0');

  // Restoring normalises corrupt revision data.
  store.importBackup(JSON.stringify({
    ...backup,
    revision: { cleared: { [Q_ACC.id]: backup.revision.cleared[Q_ACC.id], bogus: 'x', [Q_GST.id]: 42 } },
  }));
  assert.deepEqual(store.state.revision, { cleared: { [Q_ACC.id]: 'quiz:2026-12-27T10:00:00.000Z:0' } });

  // Older backups without a revision field migrate to an empty map.
  const legacy = { ...backup };
  delete legacy.revision;
  store.importBackup(JSON.stringify(legacy));
  assert.deepEqual(store.state.revision, { cleared: {} });

  // Reset everything clears revision along with the other study data.
  store.state.revision.cleared[Q_ACC.id] = 'quiz:2026-12-27T10:00:00.000Z:0';
  store.save();
  store.resetAll();
  assert.deepEqual(store.state.revision, { cleared: {} });
});
