import test from 'node:test';
import assert from 'node:assert/strict';
const learn = await import('../src/training/learn-data.js');
const { TUTOR_GUIDES, TUTOR_FAQ } = await import('../src/training/tutor/guides.js');
const { GLOSSARY_TERMS, glossarySearch, glossaryByLetter, glossaryLetters, termById } = await import('../src/training/tutor/glossary.js');
const qd = await import('../src/training/quiz-data.js');

const NEW_IDS = ['income-tax-act-2025', 'salary-hra', 'house-property', 'deductions-old-new', 'capital-gains-basics', 'capital-gains-rates', 'capital-gains-exemptions', 'capital-gains-setoff', 'itr-forms-compare', 'itr-1-provisions', 'gst-supply-pos', 'gst-itc-blocked', 'gst-practice-guide', 'gst-registration-drill', 'itr-registration-login', 'ais-26as', 'tds-payer', 'business-compliance', 'tally-vouchers', 'bank-vouchers', 'final-accounts', 'slab-scenarios'];

test('Glossary: 50 complete terms with search, letter and group filters', () => {
  assert.equal(GLOSSARY_TERMS.length, 50);
  const ids = new Set(); const terms = new Set();
  for (const t of GLOSSARY_TERMS) {
    assert.ok(t.id && !ids.has(t.id), `duplicate glossary id ${t.id}`);
    ids.add(t.id);
    assert.ok(t.term && !terms.has(t.term.toLowerCase()), `duplicate term ${t.term}`);
    terms.add(t.term.toLowerCase());
    for (const k of ['definition', 'example', 'group', 'doubleEntry']) assert.ok(typeof t[k] === 'string' && t[k].trim().length > 0, `${k} missing on ${t.id}`);
    assert.ok(t.letter && t.letter === t.term[0].toUpperCase());
    assert.ok(!/\.(png|jpg|jpeg|gif|pdf)\b/i.test(JSON.stringify(t)), 'image filename leaked');
  }
  assert.equal(glossarySearch('depreciation').length, 1);
  assert.ok(glossarySearch('', 'B').every((t) => t.letter === 'B'));
  assert.ok(glossarySearch('', 'All').length === 50);
  assert.ok(glossarySearch('voucher').length >= 1);
  assert.ok(glossarySearch('', 'All', 'Direct Expenses').length >= 1);
  const letters = glossaryByLetter();
  assert.ok(letters.B.length >= 1);
  assert.equal(Object.values(letters).reduce((n, a) => n + a.length, 0), 50);
  assert.ok(glossaryLetters.includes('A'));
  assert.equal(termById('acc-term-01')?.term, 'Business');
  assert.equal(termById('missing'), null);
  // Malformed inputs are safe.
  assert.equal(glossarySearch(null, null, null).length, 50);
  assert.equal(glossarySearch({ bad: true }).length >= 0, true);
});

test('Tutor guides: at least 22 new guides, all valid fields and section blocks', () => {
  assert.ok(TUTOR_GUIDES.length >= 22);
  assert.ok(learn.LEARN_TOPICS.length >= 30);
  assert.ok(learn.LEARN_CATEGORIES.includes('Capital Gains'));
  assert.ok(learn.LEARN_CATEGORIES.includes('Compliance'));
  for (const id of NEW_IDS) assert.ok(learn.topicById(id), `missing new guide ${id}`);
  for (const id of ['gst-registration', 'gst-returns', 'itr-1', 'itr-choose', 'accounting-basics']) assert.ok(learn.topicById(id), `legacy guide lost ${id}`);
  const allowedBlocks = new Set(['p', 'ul', 'table', 'note', 'example', 'formula', 'compare']);
  const htmlRe = /<\/?[a-z][^>]*>/i;
  const textCheck = (s, where) => {
    assert.ok(typeof s === 'string' && !htmlRe.test(s), `html tag in ${where}: ${s}`);
  };
  for (const t of learn.LEARN_TOPICS) {
    assert.ok(learn.LEARN_CATEGORIES.includes(t.category), `bad category on ${t.id}`);
    assert.ok(t.documents.length >= 1, `no documents on ${t.id}`);
    assert.ok(t.facts.length >= 1, `no facts on ${t.id}`);
    assert.ok(t.mistakes.length >= 1, `no mistakes on ${t.id}`);
    assert.ok(Array.isArray(t.notes) || Array.isArray(t.practice), `notes/practice missing on ${t.id}`);
    if (t.sections) {
      for (const b of t.sections) {
        assert.ok(b && allowedBlocks.has(b.t), `bad section block ${b && b.t} on ${t.id}`);
        const walk = (v, where) => {
          if (typeof v === 'string') textCheck(v, where);
          else if (Array.isArray(v)) v.forEach((x) => walk(x, where));
          else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => { if (k !== 't') walk(x, where); });
        };
        walk(b, t.id);
      }
    }
    for (const id of (t.relatedPapers || [])) assert.ok(qd.paperById(id), `bad related paper ${id} on ${t.id}`);
  }
  for (const q of qd.QUIZ_QUESTIONS) assert.ok(learn.topicById(q.topicId), `quiz ${q.id} has missing topic ${q.topicId}`);
});

test('Search covers structured section text and FAQ additions are searchable', () => {
  // Text that exists only inside a guide section table row.
  const found = learn.searchTopics('marginal relief');
  assert.ok(found.some((t) => t.id === 'slab-scenarios'));
  const found2 = learn.searchTopics('grandfathering');
  assert.ok(found2.some((t) => t.id === 'capital-gains-basics'));
  assert.equal(learn.searchTopics('', 'Capital Gains').length, learn.LEARN_TOPICS.filter((t) => t.category === 'Capital Gains').length);
  assert.ok(TUTOR_FAQ.length >= 8 && TUTOR_FAQ.length <= 12);
  for (const f of TUTOR_FAQ) assert.ok(f.topic && f.q && f.a.length > 30 && Array.isArray(f.tags));
  assert.ok(learn.searchFaq('stcg').length >= 1);
  assert.ok(learn.searchFaq('it i').length >= 1);
  assert.ok(learn.FAQ_ITEMS.length >= 20);
});
