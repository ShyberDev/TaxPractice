import test from 'node:test';
import assert from 'node:assert/strict';

const { state } = await import('../src/store.js');
const learn = await import('../src/training/learn-data.js');
const quiz = await import('../src/training/quiz-data.js');
const labs = await import('../src/training/tutor/labs/catalog.js');
const prog = await import('../src/training/progression.js');

function reset() {
  state.learn = { learned: {}, checks: {}, lastTopic: '' };
  state.quiz = { answered: {}, sessions: [] };
  state.labs = { attempts: {} };
  state.mockExams = { active: null, attempts: [] };
  state.progression = { teacherUnlocked: false };
}

test('paths follow the eight categories and only the first guide of each path starts open', () => {
  reset();
  assert.equal(prog.PATHS.length, learn.LEARN_CATEGORIES.length);
  for (const path of prog.PATHS) {
    assert.ok(path.guideIds.length >= 1, `${path.category} needs guides`);
    assert.equal(prog.isGuideUnlocked(path.guideIds[0]), true, `${path.guideIds[0]} should start open`);
    for (const id of path.guideIds.slice(1)) {
      assert.equal(prog.isGuideUnlocked(id), false, `${id} should start locked`);
    }
  }
  assert.equal(prog.isPathComplete('GST'), false);
  assert.equal(prog.completedPathCount(), 0);
});

test('marking a guide studied unlocks the next guide in the same path only', () => {
  reset();
  const path = prog.PATHS.find((p) => p.category === 'GST');
  const [first, second, third] = path.guideIds;
  state.learn.learned[first] = '2026-12-28';
  assert.equal(prog.isGuideUnlocked(first), true);
  assert.equal(prog.isGuideUnlocked(second), true);
  assert.equal(prog.isGuideUnlocked(third), false, 'third guide still needs the second guide');
  assert.equal(prog.guideRequirement(third)?.id, second);
  assert.equal(prog.isPathComplete('GST'), false);
  assert.equal(prog.pathProgress('GST').done, 1);
});

test('teacher code opens every guide, quiz, lab, practice module, paper and mock', () => {
  reset();
  assert.equal(prog.checkTeacherCode('wrong-code'), false);
  assert.equal(prog.checkTeacherCode(' tp-teacher-2026 '), true);
  for (const topic of learn.LEARN_TOPICS) {
    const id = topic.id;
    const id2 = prog.pathOfGuide(id);
    const first = prog.PATHS.find((p) => p.category === id2)?.guideIds[0] === id;
    assert.equal(prog.isGuideUnlocked(id), first, `${id} should follow the student-mode rule`);
  }
  state.progression.teacherUnlocked = true;
  for (const id of learn.LEARN_TOPICS) assert.equal(prog.isGuideUnlocked(id), true);
  for (const q of quiz.QUIZ_QUESTIONS) assert.equal(prog.isQuestionUnlocked(q), true);
  for (const l of labs.LABS) assert.equal(prog.isLabUnlocked(l.id), true);
  for (const tab of ['gstreg', 'gstret', 'itax', 'tds', 'pfesi', 'fastds', '26as']) {
    assert.equal(prog.isPracticeTabUnlocked(tab), true);
  }
  for (const p of quiz.QUIZ_PAPERS) assert.equal(prog.isPaperUnlocked(p.id), true);
  for (const id of ['full', 'gst', 'income-tax', 'tds-payroll', 'accounting']) {
    assert.equal(prog.isMockSectionUnlocked(id), true);
  }
});

test('a guide unlocks its quiz questions and linked lab, but not another guide lab', () => {
  reset();
  const question = quiz.QUIZ_QUESTIONS.find((q) => q.topicId === 'itr-1');
  assert.equal(prog.isQuestionUnlocked(question), false);
  state.learn.learned['itr-1'] = '2026-12-28';
  assert.equal(prog.isQuestionUnlocked(question), true);
  const lockedQuestion = quiz.QUIZ_QUESTIONS.find((q) => q.topicId === 'itr-4');
  assert.equal(prog.isQuestionUnlocked(lockedQuestion), false);
  assert.equal(prog.isLabUnlocked('house-property'), false);
  state.learn.learned['house-property'] = '2026-12-28';
  assert.equal(prog.isLabUnlocked('house-property'), true);
  // An unlinked Accounting lab opens once any guide in that path is studied.
  assert.equal(prog.isLabUnlocked('gst-invoice-accounting'), false);
  state.learn.learned['accounting-basics'] = '2026-12-28';
  assert.equal(prog.isLabUnlocked('gst-invoice-accounting'), true);
});

test('practice modules stay locked until their guide is studied', () => {
  reset();
  assert.equal(prog.isPracticeTabUnlocked('gstreg'), false);
  assert.equal(prog.isPracticeTabUnlocked('itax'), false);
  assert.equal(prog.isPracticeTabUnlocked('learn'), true);
  assert.equal(prog.practiceTabGuide('gstreg')?.id, 'gst-registration');
  state.learn.learned['gst-registration'] = '2026-12-28';
  assert.equal(prog.isPracticeTabUnlocked('gstreg'), true);
  assert.equal(prog.isPracticeTabUnlocked('gstret'), false);
});

test('papers unlock after the whole path and mock tests unlock by path completion', () => {
  reset();
  assert.equal(prog.isPaperUnlocked('gst-basics-30'), false);
  for (const id of prog.PATHS.find((p) => p.category === 'GST').guideIds) state.learn.learned[id] = '2026-12-28';
  assert.equal(prog.isPaperUnlocked('gst-basics-30'), true);
  assert.equal(prog.isPaperUnlocked('salaried-20'), false);
  assert.equal(prog.isPathComplete('GST'), true);
  assert.equal(prog.completedPathCount(), 1);
  assert.equal(prog.isMockSectionUnlocked('gst'), true, 'GST sectional mock opens with the GST path');
  assert.equal(prog.isMockSectionUnlocked('income-tax'), false);
  assert.equal(prog.isMockSectionUnlocked('full'), false, 'full mock needs three complete paths');
  // A saved attempt is never locked again.
  state.mockExams.attempts.push({ id: 'a1', sectionId: 'full' });
  assert.equal(prog.isMockSectionUnlocked('full'), true);
});

test('full mock opens after three paths complete and old progress is never relocked', () => {
  reset();
  for (const category of ['Compliance', 'TDS & TCS', 'Payroll & Social Security']) {
    for (const id of prog.PATHS.find((p) => p.category === category).guideIds) state.learn.learned[id] = '2026-12-28';
  }
  assert.equal(prog.completedPathCount(), 3);
  assert.equal(prog.isMockSectionUnlocked('full'), true);
  assert.equal(prog.isMockSectionUnlocked('tds-payroll'), false, 'tds-payroll also needs Registrations');
  assert.equal(prog.isMockSectionUnlocked('accounting'), false);
  for (const id of prog.PATHS.find((p) => p.category === 'Registrations').guideIds) state.learn.learned[id] = '2026-12-28';
  assert.equal(prog.isMockSectionUnlocked('tds-payroll'), true);
  // A studied guide in the middle of a path stays open.
  const itPath = prog.PATHS.find((p) => p.category === 'Income Tax').guideIds;
  state.learn.learned[itPath[4]] = '2026-12-28';
  assert.equal(prog.isGuideUnlocked(itPath[4]), true);
  assert.equal(prog.isGuideUnlocked(itPath[5]), true, 'next guide opens after the studied guide');
});
