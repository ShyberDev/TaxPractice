import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const i18n = await import('../src/i18n.js');
const learn = await import('../src/training/learn-data.js');

const ROOT = new URL('../', import.meta.url);
const read = (rel) => fs.readFileSync(new URL(rel, ROOT), 'utf8');

// Native script range for each non-English language.
const SCRIPTS = {
  te: /[\u0C00-\u0C7F]/,
  hi: /[\u0900-\u097F]/,
  bn: /[\u0980-\u09FF]/,
  mr: /[\u0900-\u097F]/,
  ta: /[\u0B80-\u0BFF]/,
  gu: /[\u0A80-\u0AFF]/,
  kn: /[\u0C80-\u0CFF]/,
  ml: /[\u0D00-\u0D7F]/,
  or: /[\u0B00-\u0B7F]/,
  pa: /[\u0A00-\u0A7F]/,
  as: /[\u0980-\u09FF]/,
  ur: /[\u0600-\u06FF]/,
};
const NON_EN = i18n.LANGS.filter((code) => code !== 'en');

async function loadPack(code) {
  const mod = await import(new URL(`../src/i18n/${code}.js`, import.meta.url));
  return mod.default;
}

function placeholders(text) {
  return [...String(text).matchAll(/%(\w+)%/g)].map((m) => m[1]).sort();
}

test('language list starts with English, Telugu and Hindi, then other Indian languages', () => {
  assert.deepEqual(i18n.LANGS.slice(0, 3), ['en', 'te', 'hi']);
  assert.ok(i18n.LANGS.length >= 13);
  assert.equal(i18n.LANGS[0], i18n.DEFAULT_LANG);
  assert.equal(i18n.DEFAULT_LANG, 'en');
  assert.equal(i18n.normalizeLang(undefined), 'en');
  assert.equal(i18n.normalizeLang('fr'), 'en');
  assert.equal(i18n.normalizeLang('te'), 'te');
  assert.equal(i18n.normalizeLang('hi'), 'hi');
  assert.equal(i18n.languageNative('te'), 'తెలుగు');
  assert.equal(i18n.languageNative('en'), 'English');
  for (const lang of i18n.LANGUAGES) {
    assert.ok(lang.name && lang.name.trim(), `${lang.code} needs an English name`);
    assert.ok(lang.native && lang.native.trim(), `${lang.code} needs a native name`);
  }
  for (const code of ['bn', 'mr', 'ta', 'gu', 'kn', 'ml', 'or', 'pa', 'as', 'ur']) {
    assert.ok(i18n.LANGS.includes(code), `language list should include ${code}`);
  }
});

test('English stays the fallback before a pack loads', () => {
  const topic = learn.LEARN_TOPICS[0];
  const term = learn.GLOSSARY_TERMS[0];
  assert.equal(i18n.guideTitle(topic, 'en'), topic.title);
  assert.equal(i18n.guideTitle(null, 'te'), '');
  assert.equal(i18n.glossaryTerm(term, 'en'), term.term);
  assert.equal(i18n.glossaryTerm({ id: 'missing', term: 'Business' }, 'te'), 'Business');
  assert.equal(i18n.uiText('hub.shown', 'en', { n: 3 }), '3 guides shown');
  assert.equal(i18n.uiText('missing.key', 'en'), 'missing.key');
  for (const [key, row] of Object.entries(i18n.UI_TEXT)) {
    assert.ok(row.en && row.en.trim(), `${key} needs English text`);
  }
});

test('every language pack covers all guide titles, glossary terms and headings in its own script', async () => {
  assert.ok(learn.LEARN_TOPICS.length >= 50);
  assert.ok(learn.GLOSSARY_TERMS.length >= 50);
  const guideIds = new Set(learn.LEARN_TOPICS.map((t) => t.id));
  const termIds = new Set(learn.GLOSSARY_TERMS.map((t) => t.id));
  const uiKeys = Object.keys(i18n.UI_TEXT).sort();

  for (const code of NON_EN) {
    const pack = await loadPack(code);
    const script = SCRIPTS[code];
    assert.ok(script, `add a script check for ${code}`);
    const label = `${code} pack`;

    // Guide titles.
    const missingGuides = learn.LEARN_TOPICS.filter((t) => !pack.guideTitles?.[t.id]?.trim()).map((t) => t.id);
    assert.deepEqual(missingGuides, [], `${label}: missing guide titles: ${missingGuides.join(', ')}`);
    for (const topic of learn.LEARN_TOPICS) {
      const text = pack.guideTitles[topic.id];
      assert.match(text, script, `${label}: guide title ${topic.id} should use its own script`);
      assert.notEqual(text, topic.title, `${label}: guide title ${topic.id} equals English`);
    }
    for (const id of Object.keys(pack.guideTitles || {})) {
      assert.ok(guideIds.has(id), `${label}: unknown guide id ${id}`);
    }

    // Glossary terms.
    const missingTerms = learn.GLOSSARY_TERMS.filter((t) => !pack.glossaryTerms?.[t.id]?.trim()).map((t) => t.id);
    assert.deepEqual(missingTerms, [], `${label}: missing glossary terms: ${missingTerms.join(', ')}`);
    for (const term of learn.GLOSSARY_TERMS) {
      const text = pack.glossaryTerms[term.id];
      assert.match(text, script, `${label}: glossary term ${term.id} should use its own script`);
      assert.notEqual(text, term.term, `${label}: glossary term ${term.id} equals English`);
    }
    for (const id of Object.keys(pack.glossaryTerms || {})) {
      assert.ok(termIds.has(id), `${label}: unknown glossary id ${id}`);
    }

    // Headings and placeholders.
    assert.deepEqual(Object.keys(pack.ui || {}).sort(), uiKeys, `${label}: heading keys must match UI_TEXT`);
    for (const key of uiKeys) {
      const text = pack.ui[key];
      assert.ok(text && text.trim(), `${label}: empty heading ${key}`);
      assert.match(text, script, `${label}: heading ${key} should use its own script`);
      assert.deepEqual(
        placeholders(text),
        placeholders(i18n.UI_TEXT[key].en),
        `${label}: heading ${key} must keep the same placeholders as English`,
      );
    }
  }
});

test('translated headings carry language and direction attributes', () => {
  assert.equal(i18n.langAttrs('en'), '');
  assert.equal(i18n.langAttrs('te'), ' lang="te" dir="ltr"');
  assert.equal(i18n.langAttrs('hi'), ' lang="hi" dir="ltr"');
  assert.equal(i18n.langAttrs('ur'), ' lang="ur" dir="rtl"');
  assert.equal(i18n.langAttrs('fr'), '');
  const learnSrc = read('src/training/learn.js');
  assert.match(learnSrc, /langAttrs\(/);
  assert.match(learnSrc, /titleAttrs: A\(\)/);
  const commonSrc = read('src/training/common.js');
  assert.match(commonSrc, /titleAttrs = ''/);
  assert.match(commonSrc, /<h1\$\{titleAttrs\}>/);
});

test('ensureLangPack loads a pack on demand and the helpers use it', async () => {
  const topic = learn.LEARN_TOPICS[0];
  const term = learn.GLOSSARY_TERMS[0];
  assert.equal(i18n.hasLangPack('te'), false);
  assert.equal(await i18n.ensureLangPack('te'), true);
  assert.equal(i18n.hasLangPack('te'), true);
  const te = await loadPack('te');
  assert.equal(i18n.guideTitle(topic, 'te'), te.guideTitles[topic.id]);
  assert.equal(i18n.glossaryTerm(term, 'te'), te.glossaryTerms[term.id]);
  assert.equal(i18n.uiText('hub.shown', 'te', { n: 3 }), te.ui['hub.shown'].replace('%n%', '3'));
  assert.equal(i18n.uiText('hub.shown', 'en', { n: 3 }), '3 guides shown');
  assert.equal(await i18n.ensureLangPack('en'), true);
  assert.equal(await i18n.ensureLangPack('fr'), true);
});

test('Learning Hub and top bar use the language model and every pack is precached', () => {
  const learnSrc = read('src/training/learn.js');
  assert.match(learnSrc, /guideTitle\(/);
  assert.match(learnSrc, /glossaryTerm\(/);
  assert.match(learnSrc, /uiText\(/);
  assert.match(learnSrc, /data-lang-note/);
  assert.doesNotMatch(learnSrc, /isHindi|data-hindi-note/);
  const appSrc = read('src/app.js');
  assert.match(appSrc, /id="langSelect"/);
  assert.match(appSrc, /LANGUAGES\.map\(/);
  assert.match(appSrc, /ensureLangPack\(/);
  assert.doesNotMatch(appSrc, /id="langBtn"/);
  const storeSrc = read('src/store.js');
  assert.match(storeSrc, /normalizeLang\(saved\.lang\)/);
  const sw = read('sw.js');
  assert.match(sw, /'\.\/src\/i18n\.js'/);
  for (const code of NON_EN) {
    assert.match(sw, new RegExp(`'\\./src/i18n/${code}\\.js'`), `${code} pack should be in sw.js PRECACHE`);
  }
  assert.doesNotMatch(read('src/i18n.js'), /https?:\/\/|www\.|@gmail\.com/i);
});
