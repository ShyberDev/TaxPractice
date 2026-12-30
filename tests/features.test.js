import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The approvals module pulls in the browser store (localStorage). Give Node a
// tiny in-memory localStorage before importing it so the pure helpers can be
// tested without a browser.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
};

const learn = await import('../src/training/learn-data.js');
const quiz = await import('../src/training/quiz-data.js');
const approvals = await import('../src/approvals.js');

test('Learning Hub topics: unique ids, valid categories, complete content', () => {
  const ids = new Set();
  assert.ok(learn.LEARN_TOPICS.length >= 25, 'expected a substantial study library');
  for (const t of learn.LEARN_TOPICS) {
    assert.ok(t.id && !ids.has(t.id), `duplicate or empty topic id: ${t.id}`);
    ids.add(t.id);
    assert.ok(learn.LEARN_CATEGORIES.includes(t.category), `unknown category ${t.category} on ${t.id}`);
    assert.ok(t.title.length > 3 && t.summary.length > 30, `thin summary on ${t.id}`);
    assert.ok(Array.isArray(t.documents) && t.documents.length >= 1, `no documents on ${t.id}`);
    assert.ok(Array.isArray(t.facts) && t.facts.length >= 1, `no facts on ${t.id}`);
    assert.ok(Array.isArray(t.mistakes) && t.mistakes.length >= 1, `no mistakes on ${t.id}`);
    for (const d of t.documents) assert.ok(d.name, `document name missing on ${t.id}`);
    for (const f of t.facts) assert.equal(f.length, 2, `fact pair malformed on ${t.id}`);
    for (const m of t.mistakes) assert.ok(m.mistake && m.result, `mistake malformed on ${t.id}`);
    if (t.practice && !Array.isArray(t.practice)) {
      assert.ok(['gstreg', 'gstret', 'itax', 'tds', 'pfesi', 'fastds', 'journal'].includes(t.practice.tab), `bad practice tab on ${t.id}`);
    }
  }
});

test('Learning Hub content is sanitised (no crawled personal / firm / contact details)', () => {
  const expected = [
    'src/training/learn-data.js', 'src/training/quiz-data.js', 'src/training/learn.js', 'src/training/quiz.js',
    'src/store.js', 'src/app.js', 'src/scenarios.js', 'src/progress.js', 'src/training.js',
    'src/training/common.js', 'src/training/welcome.js', 'src/training/practice-data.js',
    'src/training/path.js', 'src/training/gstreg.js', 'src/training/tds.js',
  ];
  // Scan every JS source file under src/ (new files are covered automatically).
  const discovered = fs.readdirSync(new URL('../src', import.meta.url), { recursive: true })
    .filter((f) => f.endsWith('.js'))
    .map((f) => `src/${f.split('\\').join('/')}`);
  assert.ok(discovered.length >= 15, 'expected a substantial source tree');
  const files = [...new Set([...expected.filter((f) => fs.existsSync(new URL(`../${f}`, import.meta.url))), ...discovered])];
  for (const f of expected) assert.ok(files.includes(f), `${f} should exist and be scanned`);
  const banned = [
    /cadurganjali/i, /durganjali/i, /balusu/i, /whatsapp/i, /wa\.me/i,
    /9014644586/, /shyam@example\.com/i, /@gmail\.com/i,
    /instagram\.com\/cadurganjali/i, /youtube\.com\/@?cadurganjali/i,
    /www\./i, /https?:\/\//i, /\bdata:[a-z]/i, /javascript:/i,
    /download\s+pdf/i, /google\s+drive/i, /submitted\?/i, /iVBORw0KGgo/, /\bYour Name\b.*column/i,
  ];
  const tutorOnly = [
    /<script/i, /<iframe/i, /<img/i, /<svg/i, /\son[a-z]+\s*=/i, /<style/i, /<link/i,
  ];
  const isTutorData = (f) => f.startsWith('src/training/tutor/');
  for (const f of files) {
    const text = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    for (const re of banned) assert.ok(!re.test(text), `${f} contains banned reference ${re}`);
    if (isTutorData(f)) {
      for (const re of tutorOnly) assert.ok(!re.test(text), `tutor data ${f} contains raw markup ${re}`);
      assert.ok(!/<[a-z][\w-]*(\s[^>]*)?>/i.test(text), `tutor data ${f} contains raw HTML tags`);
      assert.ok(!/iVBORw0KGgo|base64,[A-Za-z0-9+/=]{40}/.test(text), `tutor data ${f} contains binary payload`);
    }
    if (f !== 'src/store.js') {
      assert.ok(!/localStorage\.setItem\s*\(/.test(text), `${f} must not write storage directly`);
    }
  }
});

test('No raw exercise binaries, archives, images or local caches are tracked in git', async () => {
  const { execSync } = await import('node:child_process');
  const listed = execSync('git ls-files', { cwd: new URL('..', import.meta.url), encoding: 'utf8' })
    .split('\n').map((s) => s.trim()).filter(Boolean);
  assert.ok(listed.length > 10, 'git ls-files returned too few files');
  const forbiddenExt = /\.(zip|xlsx|xlsm|html|htm|pdf|png|jpe?g|gif|svg|gs|docx?|pptx?)$/i;
  const pwaIcons = new Set(['icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png']);
  const siteImages = new Set(['assets/images/study-desk.jpg', 'assets/images/glass-columns.jpg']);
  for (const f of listed) {
    if (f.startsWith('evidence/') || f === 'index.html' || pwaIcons.has(f) || siteImages.has(f)) continue; // existing evidence, PWA icons and curated site images
    assert.ok(!forbiddenExt.test(f), `raw source file must not be tracked: ${f}`);
    if (f.startsWith('assets/')) assert.ok(siteImages.has(f), `unexpected image asset: ${f}`);
    assert.ok(!f.startsWith('utility_incometax/'), `utility installer folder must not be tracked: ${f}`);
    assert.ok(!f.startsWith('.superpowers/'), `scratch folder must not be tracked: ${f}`);
  }
});

test('.gitignore keeps installers, raw exercise files and scratch folders out of git', () => {
  const ignore = fs.readFileSync(new URL('../.gitignore', import.meta.url), 'utf8');
  for (const pat of ['utility_incometax/', '*.zip', '*.xlsx', '*.xlsm', '*.pdf', '.superpowers/']) {
    assert.ok(ignore.split('\n').some((line) => line.trim() === pat), `.gitignore should contain ${pat}`);
  }
});

test('Learning Hub search, category filter, progress and checklist helpers', () => {
  assert.equal(learn.topicById('gst-registration')?.category, 'GST');
  assert.equal(learn.topicById('nope'), null);

  const gstOnly = learn.topicsByCategory('GST');
  assert.ok(gstOnly.length >= 5);
  assert.ok(gstOnly.every((t) => t.category === 'GST'));
  assert.equal(learn.topicsByCategory('All').length, learn.LEARN_TOPICS.length);

  const search = learn.searchTopics('e-way bill', 'All');
  assert.ok(search.some((t) => t.id === 'gst-e-way-bill'));
  const multiWord = learn.searchTopics('TAN penalty');
  assert.ok(multiWord.some((t) => t.id === 'tan-registration'));
  assert.equal(learn.searchTopics('', 'Income Tax').length, learn.LEARN_TOPICS.filter((t) => t.category === 'Income Tax').length);
  assert.equal(learn.searchTopics('   ').length, learn.LEARN_TOPICS.length);

  const progress = learn.learnProgress({ 'itr-1': '2026-12-24', bogus: '2026-12-24' });
  assert.equal(progress.total, learn.LEARN_TOPICS.length);
  assert.equal(progress.done, 1);
  assert.equal(progress.pct, Math.round((1 / learn.LEARN_TOPICS.length) * 100));
  assert.equal(learn.learnProgress(null).done, 0);
  assert.equal(learn.checklistDone({ 0: true, 1: true, 3: false }), 2);
  assert.equal(learn.checklistDone(null), 0);

  assert.equal(learn.searchFaq('TRN').length >= 1, true);
  assert.ok(learn.searchFaq('PF ceiling').length >= 1);
  assert.equal(learn.searchFaq('zzzz-nothing').length, 0);
  assert.equal(learn.searchFaq('').length, learn.FAQ_ITEMS.length);
  assert.ok(learn.FAQ_ITEMS.length >= 12);
  for (const f of learn.FAQ_ITEMS) assert.ok(f.topic && f.q && f.a.length > 30);
});

test('Question Bank: unique ids, valid answers and explanations, stats and recording', () => {
  const ids = new Set();
  assert.ok(quiz.QUIZ_QUESTIONS.length >= 40);
  assert.ok(quiz.QUIZ_CATEGORIES.length >= 6);
  for (const q of quiz.QUIZ_QUESTIONS) {
    assert.ok(q.id && !ids.has(q.id), `duplicate quiz id ${q.id}`);
    ids.add(q.id);
    assert.ok(quiz.QUIZ_CATEGORIES.includes(q.cat), `bad category on ${q.id}`);
    assert.ok(learn.topicById(q.topicId), `quiz ${q.id} links to missing guide ${q.topicId}`);
    if (q.type === 'number') {
      assert.ok(Number.isFinite(q.answer), `bad numeric answer on ${q.id}`);
    } else {
      assert.equal(q.options.length, 4, `expected 4 options on ${q.id}`);
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, `bad answer index on ${q.id}`);
    }
    assert.ok(q.explain.length > 25, `thin explanation on ${q.id}`);
  }
  assert.equal(quiz.questionById('acc-equation')?.answer, 1);
  assert.equal(quiz.questionById('missing'), null);
  assert.equal(quiz.questionsByCategory('GST').every((q) => q.cat === 'GST'), true);
  assert.equal(quiz.questionsByCategory('All').length, quiz.QUIZ_QUESTIONS.length);

  const q1 = quiz.questionById('acc-equation');
  const q2 = quiz.questionById('reg-society');
  const answered = {};
  assert.equal(quiz.quizStats(quiz.QUIZ_QUESTIONS, answered).remaining, quiz.QUIZ_QUESTIONS.length);
  const wrong = quiz.recordAnswer(answered, q1, 0, '2026-12-24');
  assert.deepEqual(wrong, { chosen: 0, correct: false, at: '2026-12-24' });
  const right = quiz.recordAnswer(answered, q2, q2.answer, '2026-12-24');
  assert.equal(right.correct, true);
  assert.equal(quiz.recordAnswer(answered, q1, 9), null);
  assert.equal(quiz.recordAnswer(answered, q1, -1), null);
  // Answering again replaces the earlier choice.
  quiz.recordAnswer(answered, q1, q1.answer, '2026-12-25');
  const s = quiz.quizStats(quiz.QUIZ_QUESTIONS, answered);
  assert.equal(s.attempted, 2);
  assert.equal(s.correct, 2);
  assert.equal(s.wrong, 0);
  assert.equal(s.remaining, quiz.QUIZ_QUESTIONS.length - 2);
  assert.equal(s.scorePct, 100);
  // Corrupt entries are ignored rather than counted.
  const bad = quiz.quizStats([q1], { [q1.id]: { chosen: 99 } });
  assert.equal(bad.attempted, 0);
});

test('Approval countdown helpers: formatting and timer start', () => {
  assert.equal(approvals.APPROVAL_SECONDS, 30);
  assert.equal(approvals.fmtCountdown(30000), '00:30');
  assert.equal(approvals.fmtCountdown(29200), '00:30'); // ceil so the clock never looks finished early
  assert.equal(approvals.fmtCountdown(1000), '00:01');
  assert.equal(approvals.fmtCountdown(0), '00:00');
  assert.equal(approvals.fmtCountdown(-5000), '00:00');
  assert.equal(approvals.fmtCountdown(61000), '01:01');
  assert.equal(approvals.fmtCountdown(undefined), '00:00');

  const rec = {};
  approvals.startWait(rec, 30);
  assert.equal(rec.approvalSeconds, 30);
  assert.equal(rec.approvalDueAt - rec.approvalStartedAt, 30000);
  const custom = {};
  approvals.startWait(custom, 5);
  assert.equal(custom.approvalDueAt - custom.approvalStartedAt, 5000);
});
