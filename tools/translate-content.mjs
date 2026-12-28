// Draft study content for one language with an online translation aid.
// Usage: node tools/translate-content.mjs te
// The output is a draft pack: technical terms, form names and codes stay in
// English. Keep the English pack as the reference and review before release.
// Downloads are cached in .cache/translate-<lang>.json (gitignored).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LANGS = { te: 'te' };
const lang = process.argv[2];
if (!lang || !LANGS[lang]) {
  console.error('Usage: node tools/translate-content.mjs <lang>   (supported: te)');
  process.exit(1);
}

const { LEARN_TOPICS, GLOSSARY_TERMS, FAQ_ITEMS } = await import(new URL('../src/training/learn-data.js', import.meta.url));
const { QUIZ_QUESTIONS } = await import(new URL('../src/training/quiz-data.js', import.meta.url));
const { LABS } = await import(new URL('../src/training/tutor/labs/catalog.js', import.meta.url));
const { REAL_CASES, LEGAL_TERMS } = await import(new URL('../src/training/right-to-know.js', import.meta.url));

// All-caps acronyms, form codes, section numbers and listed proper names stay
// in English inside the translated sentence.
const KEEP = [
  'e-way bill', 'E-way bill', 'Aadhaar', 'Tally', 'Sahaj', 'Sugam', 'Udyam',
  'Income-tax Act', 'Income Tax Act', 'GSTN', 'GeM', 'MSME', 'EPFO', 'ESIC',
];
const KEEP_RE = new RegExp(
  [
    '\\b(?:[A-Z]{2,}[A-Z0-9]*(?:[-/][A-Z0-9]+)*)\\b',
    '\\b\\d+[A-Z]{1,3}\\b',
    '\\b\\d+\\([a-z0-9]+\\)',
    '\\b(?:Form|Rule|Chapter|Schedule|Table)\\s+[A-Z0-9][A-Z0-9()/-]*',
    ...KEEP.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
  ].join('|'),
  'g',
);

function protect(text) {
  const kept = [];
  const out = String(text).replace(KEEP_RE, (m) => {
    const i = kept.length;
    kept.push(m);
    return `__T${i}__`;
  });
  return { out, kept };
}

function restore(text, kept) {
  let missing = false;
  const out = String(text).replace(/__T(\d+)__/g, (_, n) => {
    const v = kept[Number(n)];
    if (v === undefined) { missing = true; return ''; }
    return v;
  });
  // Every kept token must still be present in the result.
  for (let i = 0; i < kept.length; i += 1) {
    if (!out.includes(kept[i])) missing = true;
  }
  return { out, missing };
}

// ---------------------------------------------------------------------------
// Collect every English string with a stable key per output field.
// ---------------------------------------------------------------------------
const fields = []; // { key, text }
const add = (key, text) => {
  if (typeof text === 'string' && text.trim()) fields.push({ key, text });
};

for (const t of LEARN_TOPICS) {
  add(`guides/${t.id}/summary`, t.summary);
  (t.documents || []).forEach((d, i) => {
    add(`guides/${t.id}/documents/${i}/name`, d.name);
    add(`guides/${t.id}/documents/${i}/note`, d.note);
  });
  (t.facts || []).forEach((f, i) => {
    add(`guides/${t.id}/facts/${i}/0`, f[0]);
    add(`guides/${t.id}/facts/${i}/1`, f[1]);
  });
  (t.dueDates || []).forEach((d, i) => {
    add(`guides/${t.id}/dueDates/${i}/what`, d.what);
    add(`guides/${t.id}/dueDates/${i}/when`, d.when);
    add(`guides/${t.id}/dueDates/${i}/note`, d.note);
  });
  (t.mistakes || []).forEach((m, i) => {
    add(`guides/${t.id}/mistakes/${i}/mistake`, m.mistake);
    add(`guides/${t.id}/mistakes/${i}/result`, m.result);
  });
  (t.notes || []).forEach((n, i) => add(`guides/${t.id}/notes/${i}`, n));
  if (t.practice && !Array.isArray(t.practice)) {
    add(`guides/${t.id}/practice/label`, t.practice.label);
    add(`guides/${t.id}/practice/hint`, t.practice.hint);
  }
  (t.sections || []).forEach((b, i) => {
    const p = `guides/${t.id}/sections/${i}`;
    add(`${p}/title`, b.title);
    add(`${p}/text`, b.text);
    (b.headers || []).forEach((h, j) => add(`${p}/headers/${j}`, h));
    (b.rows || []).forEach((r, j) => (r || []).forEach((c, k) => add(`${p}/rows/${j}/${k}`, String(c))));
    (b.items || []).forEach((x, j) => add(`${p}/items/${j}`, x));
    (b.steps || []).forEach((x, j) => add(`${p}/steps/${j}`, x));
    (b.lines || []).forEach((x, j) => add(`${p}/lines/${j}`, x));
    if (b.left) {
      add(`${p}/left/title`, b.left.title);
      (b.left.items || []).forEach((x, j) => add(`${p}/left/items/${j}`, x));
    }
    if (b.right) {
      add(`${p}/right/title`, b.right.title);
      (b.right.items || []).forEach((x, j) => add(`${p}/right/items/${j}`, x));
    }
  });
}
for (const t of GLOSSARY_TERMS) {
  add(`glossary/${t.id}/definition`, t.definition);
  add(`glossary/${t.id}/example`, t.example);
  add(`glossary/${t.id}/doubleEntry`, t.doubleEntry);
}
FAQ_ITEMS.forEach((f, i) => {
  add(`faq/${i}/q`, f.q);
  add(`faq/${i}/a`, f.a);
});
for (const q of QUIZ_QUESTIONS) {
  add(`quiz/${q.id}/q`, q.q);
  (q.options || []).forEach((o, i) => add(`quiz/${q.id}/options/${i}`, o));
  add(`quiz/${q.id}/explain`, q.explain);
}
for (const l of LABS) {
  add(`labs/${l.id}/title`, l.title);
  add(`labs/${l.id}/description`, l.description);
  add(`labs/${l.id}/type`, l.type);
  add(`labs/${l.id}/sourceCount`, l.sourceCount);
}
for (const c of REAL_CASES) {
  add(`cases/${c.id}/title`, c.title);
  add(`cases/${c.id}/problem`, c.problem);
  add(`cases/${c.id}/legal`, c.legal);
  add(`cases/${c.id}/solved`, c.solved);
  add(`cases/${c.id}/lesson`, c.lesson);
  add(`cases/${c.id}/reason`, c.reason);
}
for (const t of LEGAL_TERMS) {
  add(`legal/${encodeURIComponent(t.term)}/meaning`, t.meaning);
}

// ---------------------------------------------------------------------------
// Translate with batching and a local cache.
// ---------------------------------------------------------------------------
const cacheFile = path.join(ROOT, '.cache', `translate-${lang}.json`);
fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : {};
const saveCache = () => fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));

const SEP = '\n<<<82>>>\n';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(text) {
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en'
    + `&tl=${LANGS[lang]}&dt=t&q=${encodeURIComponent(text)}`;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(40000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return (data[0] || []).map((x) => x[0]).join('');
    } catch (err) {
      if (attempt === 5) throw err;
      await sleep(800 * (attempt + 1) * (attempt + 1));
    }
  }
  return '';
}

const results = new Map();
const todo = [];
const seen = new Set();
for (const { key, text } of fields) {
  if (cache[text] !== undefined) { results.set(key, cache[text]); continue; }
  if (seen.has(text)) continue;
  seen.add(text);
  todo.push(text);
}
console.log(`${fields.length} fields, ${seen.size} new unique strings to translate`);

let batch = [];
let batchChars = 0;
const batches = [];
for (const text of todo) {
  const { out } = protect(text);
  if (batch.length && (batchChars + out.length > 3200 || batch.length >= 20)) {
    batches.push(batch);
    batch = [];
    batchChars = 0;
  }
  batch.push(text);
  batchChars += out.length + SEP.length;
}
if (batch.length) batches.push(batch);

let done = 0;
for (const items of batches) {
  const prepared = items.map((text) => protect(text));
  const joined = prepared.map((p) => p.out).join(SEP);
  let translated;
  try {
    translated = await api(joined);
  } catch (err) {
    console.error('Batch failed, falling back to single calls:', err.message);
    translated = '';
  }
  let parts = translated.split(SEP);
  if (parts.length !== items.length) parts = null;
  for (let i = 0; i < items.length; i += 1) {
    const text = items[i];
    let outText = null;
    if (parts) {
      const r = restore(parts[i], prepared[i].kept);
      if (!r.missing) outText = r.out;
    }
    if (outText === null) {
      // Safe fallback: translate this string alone, keep English if it fails.
      try {
        const single = await api(protect(text).out);
        const r = restore(single, prepared[i].kept);
        outText = r.missing ? text : r.out;
      } catch {
        outText = text;
      }
      await sleep(120);
    }
    cache[text] = outText;
    done += 1;
  }
  saveCache();
  console.log(`  ${Math.min(done, todo.length)}/${todo.length}`);
  await sleep(120);
}
// Map keys whose text came from cache before the loop.
for (const { key, text } of fields) {
  if (!results.has(key)) results.set(key, cache[text] ?? text);
}
saveCache();

// ---------------------------------------------------------------------------
// Build the content object.
// ---------------------------------------------------------------------------
const get = (key, fallback) => results.get(key) ?? fallback;
const obj = {};
const arr = (list) => (Array.isArray(list) ? list : []);

const guides = {};
for (const t of LEARN_TOPICS) {
  const p = `guides/${t.id}`;
  const g = { summary: get(`${p}/summary`, t.summary) };
  g.documents = (t.documents || []).map((d, i) => ({
    name: get(`${p}/documents/${i}/name`, d.name),
    note: get(`${p}/documents/${i}/note`, d.note),
  }));
  g.facts = (t.facts || []).map((f, i) => [
    get(`${p}/facts/${i}/0`, f[0]),
    get(`${p}/facts/${i}/1`, f[1]),
  ]);
  g.dueDates = (t.dueDates || []).map((d, i) => ({
    what: get(`${p}/dueDates/${i}/what`, d.what),
    when: get(`${p}/dueDates/${i}/when`, d.when),
    note: get(`${p}/dueDates/${i}/note`, d.note || ''),
  }));
  g.mistakes = (t.mistakes || []).map((m, i) => ({
    mistake: get(`${p}/mistakes/${i}/mistake`, m.mistake),
    result: get(`${p}/mistakes/${i}/result`, m.result),
  }));
  g.notes = arr(t.notes).map((n, i) => get(`${p}/notes/${i}`, n));
  if (t.practice && !Array.isArray(t.practice)) {
    g.practice = {
      label: get(`${p}/practice/label`, t.practice.label),
      hint: get(`${p}/practice/hint`, t.practice.hint),
    };
  }
  g.sections = (t.sections || []).map((b, i) => {
    const sp = `${p}/sections/${i}`;
    const out = { t: b.t };
    if (b.title !== undefined) out.title = get(`${sp}/title`, b.title);
    if (b.text !== undefined) out.text = get(`${sp}/text`, b.text);
    if (b.headers) out.headers = b.headers.map((h, j) => get(`${sp}/headers/${j}`, h));
    if (b.rows) out.rows = b.rows.map((r, j) => (r || []).map((c, k) => get(`${sp}/rows/${j}/${k}`, String(c))));
    if (b.items) out.items = b.items.map((x, j) => get(`${sp}/items/${j}`, x));
    if (b.steps) out.steps = b.steps.map((x, j) => get(`${sp}/steps/${j}`, x));
    if (b.lines) out.lines = b.lines.map((x, j) => get(`${sp}/lines/${j}`, x));
    if (b.left) {
      out.left = {
        title: get(`${sp}/left/title`, b.left.title),
        items: (b.left.items || []).map((x, j) => get(`${sp}/left/items/${j}`, x)),
      };
    }
    if (b.right) {
      out.right = {
        title: get(`${sp}/right/title`, b.right.title),
        items: (b.right.items || []).map((x, j) => get(`${sp}/right/items/${j}`, x)),
      };
    }
    return out;
  });
  guides[t.id] = g;
  void g;
}

const glossary = {};
for (const t of GLOSSARY_TERMS) {
  const p = `glossary/${t.id}`;
  glossary[t.id] = {
    definition: get(`${p}/definition`, t.definition),
    example: get(`${p}/example`, t.example),
    doubleEntry: get(`${p}/doubleEntry`, t.doubleEntry),
  };
}

const faq = {};
FAQ_ITEMS.forEach((f, i) => {
  faq[i] = { q: get(`faq/${i}/q`, f.q), a: get(`faq/${i}/a`, f.a) };
});

const quiz = {};
for (const q of QUIZ_QUESTIONS) {
  quiz[q.id] = {
    q: get(`quiz/${q.id}/q`, q.q),
    options: (q.options || []).map((o, i) => get(`quiz/${q.id}/options/${i}`, o)),
    explain: get(`quiz/${q.id}/explain`, q.explain),
  };
}

const labs = {};
for (const l of LABS) {
  labs[l.id] = {
    title: get(`labs/${l.id}/title`, l.title),
    description: get(`labs/${l.id}/description`, l.description),
    type: get(`labs/${l.id}/type`, l.type),
    sourceCount: get(`labs/${l.id}/sourceCount`, l.sourceCount),
  };
}

const cases = {};
for (const c of REAL_CASES) {
  cases[c.id] = {
    title: get(`cases/${c.id}/title`, c.title),
    problem: get(`cases/${c.id}/problem`, c.problem),
    legal: get(`cases/${c.id}/legal`, c.legal),
    solved: get(`cases/${c.id}/solved`, c.solved),
    lesson: get(`cases/${c.id}/lesson`, c.lesson),
    ...(c.reason ? { reason: get(`cases/${c.id}/reason`, c.reason) } : {}),
  };
}

const legal = {};
for (const t of LEGAL_TERMS) {
  legal[t.term] = { meaning: get(`legal/${encodeURIComponent(t.term)}/meaning`, t.meaning) };
}

const content = { guides, glossary, faq, quiz, labs, cases, legal };
const i18nDir = path.join(ROOT, 'src', 'i18n');
// Keep every generated module under the 140 KB per-file budget.
const MAX_BYTES = 110 * 1024;
const chunks = [];
function splitObject(obj, prefix) {
  let cur = {};
  let bytes = 2;
  let n = 1;
  for (const [k, v] of Object.entries(obj)) {
    const entryBytes = Buffer.byteLength(JSON.stringify({ [k]: v })) - 1;
    if (Object.keys(cur).length && bytes + entryBytes > MAX_BYTES) {
      const file = `content-${lang}-${prefix}-${n}.js`;
      fs.writeFileSync(path.join(i18nDir, file), `export default ${JSON.stringify(cur)};\n`);
      chunks.push(file);
      cur = {};
      bytes = 2;
      n += 1;
    }
    cur[k] = v;
    bytes += entryBytes;
  }
  if (Object.keys(cur).length) {
    const file = `content-${lang}-${prefix}-${n}.js`;
    fs.writeFileSync(path.join(i18nDir, file), `export default ${JSON.stringify(cur)};\n`);
    chunks.push(file);
  }
}

// Remove old generated content files for this language before writing.
for (const name of fs.readdirSync(i18nDir)) {
  if (name.startsWith(`content-${lang}-`) && name.endsWith('.js')) fs.unlinkSync(path.join(i18nDir, name));
}
splitObject(guides, 'guides');
splitObject(quiz, 'quiz');
fs.writeFileSync(
  path.join(i18nDir, `content-${lang}-reference.js`),
  `export default ${JSON.stringify({ glossary, faq, labs })};\n`,
);
chunks.push(`content-${lang}-reference.js`);
fs.writeFileSync(path.join(i18nDir, `content-${lang}-cases.js`), `export default ${JSON.stringify(cases)};\n`);
chunks.push(`content-${lang}-cases.js`);
fs.writeFileSync(path.join(i18nDir, `content-${lang}-legal.js`), `export default ${JSON.stringify(legal)};\n`);
chunks.push(`content-${lang}-legal.js`);

const importLines = chunks.map((file, i) => `import c${i} from './${file}';`).join('\n');
const guideFiles = chunks.map((f, i) => (f.includes('-guides-') ? i : -1)).filter((i) => i >= 0);
const quizFiles = chunks.map((f, i) => (f.includes('-quiz-') ? i : -1)).filter((i) => i >= 0);
const idx = (part) => chunks.findIndex((f) => f === `content-${lang}-${part}.js`);
const header = `// ${lang} study content: guide summaries and sections, glossary explanations,\n// FAQ, quiz explanations, lab text, Right to Know cases and legal meanings.\n// Draft translation with technical terms and form names kept in English.\n// English stays the reference; English is also the fallback for missing keys.\n// Split into small modules to stay under the bundle size limit.\n\n${importLines}\n\nexport default {\n  guides: { ${guideFiles.map((i) => `...c${i}`).join(', ')} },\n  glossary: c${idx('reference')}.glossary,\n  faq: c${idx('reference')}.faq,\n  labs: c${idx('reference')}.labs,\n  quiz: { ${quizFiles.map((i) => `...c${i}`).join(', ')} },\n  cases: c${idx('cases')},\n  legal: c${idx('legal')},\n};\n`;
const outFile = path.join(i18nDir, `content-${lang}.js`);
fs.writeFileSync(outFile, header);
const totalKb = chunks.reduce((sum, f) => sum + fs.statSync(path.join(i18nDir, f)).size, 0) / 1024;
console.log(`Wrote ${path.relative(ROOT, outFile)} + ${chunks.length} chunks (${totalKb.toFixed(0)} KB)`);
