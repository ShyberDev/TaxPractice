import test from 'node:test';
import assert from 'node:assert/strict';

const i18n = await import('../src/i18n.js');
const learn = await import('../src/training/learn-data.js');
const quiz = await import('../src/training/quiz-data.js');
const labs = await import('../src/training/tutor/labs/catalog.js');
const rtk = await import('../src/training/right-to-know.js');

const TE = /[\u0C00-\u0C7F]/;

test('other languages fall back to English until their content pack is translated', async () => {
  await i18n.ensureLangPack('hi');
  assert.equal(i18n.hasContent('hi'), false);
  const topic = learn.LEARN_TOPICS[0];
  const term = learn.GLOSSARY_TERMS[0];
  const q = quiz.QUIZ_QUESTIONS[0];
  assert.equal(i18n.guideContent(topic, 'hi').summary, topic.summary);
  assert.equal(i18n.glossaryContent(term, 'hi').definition, term.definition);
  assert.equal(i18n.quizContent(q, 'hi').q, q.q);
  assert.equal(i18n.hasContent('en'), false);
  assert.equal(i18n.guideContent(topic, 'en').summary, topic.summary);
});

test('Telugu pack translates guide summaries, sections, glossary, quiz, FAQ, labs, cases and legal meanings', async () => {
  assert.equal(await i18n.ensureLangPack('te'), true);
  assert.equal(i18n.hasContent('te'), true);

  for (const topic of learn.LEARN_TOPICS) {
    const tg = i18n.guideContent(topic, 'te');
    assert.match(tg.summary, TE, `${topic.id} summary should be Telugu`);
    assert.notEqual(tg.summary, topic.summary, `${topic.id} summary should not be English`);
    assert.doesNotMatch(JSON.stringify(tg), /__T\d+__/, `${topic.id} has an unrestored term placeholder`);
    assert.equal(tg.documents.length, topic.documents.length);
    assert.equal(tg.facts.length, topic.facts.length);
    assert.equal(tg.mistakes.length, topic.mistakes.length);
    assert.equal(tg.sections.length, (topic.sections || []).length);
    if (topic.sections?.length) {
      assert.match(JSON.stringify(tg.sections), TE, `${topic.id} sections should be Telugu`);
    }
    if (typeof tg.practice === 'object' && tg.practice && !Array.isArray(tg.practice)) {
      assert.match(tg.practice.label, TE, `${topic.id} practice label should be Telugu`);
    }
  }

  for (const term of learn.GLOSSARY_TERMS) {
    const gc = i18n.glossaryContent(term, 'te');
    assert.match(gc.definition, TE, `${term.id} definition should be Telugu`);
    assert.match(gc.example, TE, `${term.id} example should be Telugu`);
    assert.match(gc.doubleEntry, TE, `${term.id} double entry should be Telugu`);
  }

  for (const q of quiz.QUIZ_QUESTIONS) {
    const qc = i18n.quizContent(q, 'te');
    assert.match(qc.q, TE, `${q.id} question should be Telugu`);
    assert.match(qc.explain, TE, `${q.id} explanation should be Telugu`);
    assert.equal(qc.options.length, (q.options || []).length);
    assert.equal(qc.answer, q.answer);
  }

  learn.FAQ_ITEMS.forEach((f, i) => {
    const fc = i18n.faqContent(f, i, 'te');
    assert.match(fc.q, TE, `FAQ ${i} question should be Telugu`);
    assert.match(fc.a, TE, `FAQ ${i} answer should be Telugu`);
  });

  for (const lab of labs.LABS) {
    const lc = i18n.labContent(lab, 'te');
    assert.match(lc.title, TE, `${lab.id} lab title should be Telugu`);
    assert.match(lc.description, TE, `${lab.id} lab description should be Telugu`);
  }

  for (const c of rtk.REAL_CASES) {
    const cc = i18n.caseContent(c, 'te');
    assert.match(cc.title, TE, `${c.id} case title should be Telugu`);
    assert.match(cc.problem, TE, `${c.id} case problem should be Telugu`);
    assert.match(cc.lesson, TE, `${c.id} case lesson should be Telugu`);
  }

  for (const t of rtk.LEGAL_TERMS) {
    const lc = i18n.legalContent(t, 'te');
    assert.match(lc.meaning, TE, `${t.term} legal meaning should be Telugu`);
    assert.equal(lc.term, t.term, 'legal term names stay in English');
  }
});
