import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const search = await import('../src/search-index.js');
const learn = await import('../src/training/learn-data.js');
const rtk = await import('../src/training/right-to-know.js');
const { LABS } = await import('../src/training/tutor/labs/catalog.js');
const { QUIZ_QUESTIONS } = await import('../src/training/quiz-data.js');

const ROOT = new URL('../', import.meta.url);
const read = (rel) => fs.readFileSync(new URL(rel, ROOT), 'utf8');

test('search index covers guides, glossary, labs, questions, cases and legal terms', () => {
  const index = search.buildSearchIndex();
  const counts = search.searchCounts(index);
  assert.equal(counts.Guide, learn.LEARN_TOPICS.length);
  assert.equal(counts.Glossary, learn.GLOSSARY_TERMS.length);
  assert.equal(counts.Lab, LABS.length);
  assert.equal(counts.Question, QUIZ_QUESTIONS.length);
  assert.equal(counts.Case, rtk.REAL_CASES.length);
  assert.equal(counts['Legal term'], rtk.LEGAL_TERMS.length);
  for (const item of index) {
    assert.ok(search.SEARCH_KINDS.includes(item.kind), `unknown kind ${item.kind}`);
    assert.ok(item.id && item.title, 'item needs an id and title');
    assert.match(item.href, /^#/, `item href must be an in-app hash link: ${item.href}`);
    assert.ok(item.text && item.text.length >= item.title.length, 'item needs searchable text');
  }
  assert.equal(search.getSearchIndex(), search.getSearchIndex(), 'index is cached');
});

test('searchContent ranks title hits and requires every query word', () => {
  const index = search.buildSearchIndex();
  const results = search.searchContent('depreciation', { index });
  assert.ok(results.length > 0, 'depreciation should match content');
  assert.ok(results.some((r) => r.kind === 'Glossary'), 'depreciation matches the glossary term');
  assert.ok(results.some((r) => r.kind === 'Lab'), 'depreciation matches a practice lab');
  const itr4 = search.searchContent('ITR-4', { index });
  assert.ok(itr4.some((r) => r.kind === 'Guide' && r.id === 'itr-4'), 'ITR-4 finds the guide');
  const both = search.searchContent('depreciation voucher', { index });
  for (const item of both) {
    assert.ok(item.text.toLowerCase().includes('depreciation') && item.text.toLowerCase().includes('voucher'));
  }
  const legal = search.searchContent('assessment', { index }).filter((r) => r.kind === 'Legal term');
  assert.ok(legal.length > 0, 'assessment finds a legal term');
  assert.match(legal[0].href, /^#right-to-know\?q=/);
  assert.deepEqual(search.searchContent('', { index }), []);
  assert.deepEqual(search.searchContent('   ', { index }), []);
  assert.ok(search.searchContent('a', { index, limit: 5 }).length <= 5);
  assert.ok(search.searchContent('zzzz-no-such-study-item', { index }).length === 0);
});

test('search index uses the selected language for guide and glossary titles', async () => {
  const i18n = await import('../src/i18n.js');
  assert.equal(await i18n.ensureLangPack('te'), true);
  const te = (await import('../src/i18n/te.js')).default;
  const index = search.buildSearchIndex('te');
  const guide = index.find((item) => item.kind === 'Guide' && item.id === learn.LEARN_TOPICS[0].id);
  assert.equal(guide.title, te.guideTitles[learn.LEARN_TOPICS[0].id]);
  const term = learn.GLOSSARY_TERMS.find((t) => te.glossaryTerms[t.id]?.includes(' ')) || learn.GLOSSARY_TERMS[0];
  const glossary = index.find((item) => item.kind === 'Glossary' && item.id === term.id);
  assert.equal(glossary.title, te.glossaryTerms[term.id]);
  assert.ok(guide.text.includes(learn.LEARN_TOPICS[0].title), 'English title stays searchable');
  const cached = search.getSearchIndex('te');
  assert.equal(search.getSearchIndex('te'), cached, 'one cached index per language');
  assert.notEqual(cached, search.getSearchIndex('en'));
  const teTitle = te.guideTitles[learn.LEARN_TOPICS[0].id];
  assert.ok(search.searchContent(teTitle, { index: cached }).some((r) => r.id === learn.LEARN_TOPICS[0].id), 'Telugu title finds the guide');
  const dialog = read('src/global-search.js');
  assert.match(dialog, /getSearchIndex\(lang\)/);
  assert.match(dialog, /langAttrs\(lang\)/);
});

test('global search dialog loads the index on demand and is wired in the top bar', () => {
  const app = read('src/app.js');
  const dialog = read('src/global-search.js');
  assert.match(app, /id="searchBtn"/);
  assert.match(app, /import\('\.\/global-search\.js'\)/);
  assert.doesNotMatch(app, /from '\.\/search-index\.js'/, 'app.js must not import the search index at start');
  assert.match(dialog, /import\('\.\/search-index\.js'\)/);
  assert.match(dialog, /showModal\(/);
  assert.match(dialog, /global-search-input/);
  assert.doesNotMatch(app + dialog, /https?:\/\/|www\.|@gmail\.com/i);
});
