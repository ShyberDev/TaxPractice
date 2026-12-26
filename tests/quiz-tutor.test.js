import test from 'node:test';
import assert from 'node:assert/strict';
const learn = await import('../src/training/learn-data.js');
const qd = await import('../src/training/quiz-data.js');
const { TUTOR_PAPERS } = await import('../src/training/tutor/quiz.js');

test('Tutor papers: exact counts, unique IDs and valid question shapes', () => {
  assert.deepEqual(TUTOR_PAPERS.map((p) => p.id), ['salaried-20', 'home-loan-15', 'itr-eligibility-10', 'capital-gains-22', 'itr-forms-20', 'gst-basics-30', 'individual-practical-20']);
  assert.deepEqual(TUTOR_PAPERS.map((p) => p.count), [20, 15, 10, 22, 20, 30, 20]);
  for (const p of TUTOR_PAPERS) {
    assert.ok(p.title && p.description && p.category);
    assert.equal(qd.questionsByPaper(p.id).length, p.count);
  }
  const ids = new Set();
  const prompts = new Set();
  for (const q of qd.QUIZ_QUESTIONS) {
    assert.ok(!ids.has(q.id), `duplicate id ${q.id}`);
    ids.add(q.id);
    if (q.paper) assert.ok(qd.paperById(q.paper), `bad paper ${q.paper}`);
    assert.ok(learn.topicById(q.topicId), `missing topic ${q.topicId} for ${q.id}`);
    assert.ok(q.cat && q.difficulty && q.q);
    if (q.type === 'number') {
      assert.equal(typeof q.answer, 'number');
      assert.ok(Number.isFinite(q.answer));
      assert.ok(!q.options);
    } else {
      assert.equal(q.options.length, 4);
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4);
    }
    // Tutor papers have unique prompts across papers.
    if (q.paper) {
      assert.ok(!prompts.has(q.q), `duplicate prompt ${q.id}`);
      prompts.add(q.q);
    }
  }
  for (const q of qd.questionsByPaper('individual-practical-20')) assert.equal(q.type, 'number');
  assert.ok(qd.QUIZ_CATEGORIES.includes('Capital Gains'));
  assert.ok(qd.QUIZ_CATEGORIES.includes('Compliance'));
  assert.ok(qd.QUIZ_PAPERS.length === 7);
});

test('Numeric answers and recordAnswer validation', () => {
  const num = qd.questionById('tut-individual-practical-20-03');
  assert.equal(num.type, 'number');
  assert.equal(num.answer, 74100);
  const map = {};
  // Within tolerance
  assert.equal(qd.recordAnswer(map, num, 74101)?.correct, true);
  assert.equal(qd.recordAnswer(map, num, 74102)?.correct, false);
  assert.equal(map[num.id].chosen, 74102);
  const before = JSON.stringify(map);
  for (const bad of [NaN, Infinity, -Infinity, 'abc', null, undefined, -10, 1e15, '']) {
    assert.equal(qd.recordAnswer(map, num, bad), null, `bad value ${String(bad)}`);
  }
  assert.equal(JSON.stringify(map), before);
  // String numeric input is accepted
  assert.equal(qd.recordAnswer(map, num, '74100')?.correct, true);
  // MCQ existing validation
  const mcq = qd.questionById('gst-goods-threshold');
  assert.equal(qd.recordAnswer(map, mcq, 5), null);
  assert.equal(qd.recordAnswer(map, mcq, 1)?.correct, true);
  assert.equal(qd.isValidAnswer(mcq, 1), true);
  assert.equal(qd.isValidAnswer(num, 'abc'), false);
});

test('quizStats and paperProgress handle both types and malformed input', () => {
  const qs = qd.questionsByPaper('salaried-20');
  const answered = {
    [qs[0].id]: { chosen: qs[0].answer, correct: true },
    [qs[1].id]: { chosen: (qs[1].answer + 1) % 4, correct: false },
  };
  const st = qd.quizStats(qs, answered);
  assert.equal(st.total, 20);
  assert.equal(st.attempted, 2);
  assert.equal(st.correct, 1);
  assert.equal(st.wrong, 1);
  const numQs = qd.questionsByPaper('individual-practical-20');
  const a2 = { [numQs[0].id]: { chosen: numQs[0].answer + 1, correct: true }, [numQs[1].id]: { chosen: 'bad' } };
  const st2 = qd.quizStats(numQs, a2);
  assert.equal(st2.attempted, 1);
  assert.equal(st2.correct, 1);
  const pr = qd.paperProgress('salaried-20', answered);
  assert.deepEqual(pr, { total: 20, attempted: 2, correct: 1, complete: false, pct: 10 });
  assert.equal(qd.paperProgress('missing', answered).total, 0);
  assert.equal(qd.quizStats(null, null).total > 0, true);
  assert.equal(qd.questionsByCategory('Capital Gains').length, 22);
});
