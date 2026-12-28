// One search index over the study content: guides, accounting glossary,
// Right to Know cases and legal terms, Practice Labs and Question Bank.
// Pure data helpers (no DOM or storage) so they can be unit-tested. The
// browser imports this file on demand when the student opens Search.

import { LEARN_TOPICS, GLOSSARY_TERMS } from './training/learn-data.js';
import { REAL_CASES, LEGAL_TERMS } from './training/right-to-know.js';
import { LABS } from './training/tutor/labs/catalog.js';
import { QUIZ_QUESTIONS } from './training/quiz-data.js';
import {
  normalizeLang, guideTitle, glossaryTerm,
  guideContent, glossaryContent, labContent, quizContent, caseContent, legalContent,
} from './i18n.js';

export const SEARCH_KINDS = ['Guide', 'Glossary', 'Lab', 'Question', 'Legal term', 'Case'];

function clean(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

// Build the index for one language. Guide titles and glossary term names use
// the loaded language pack; the English title stays in the searchable text.
export function buildSearchIndex(lang = 'en') {
  const code = normalizeLang(lang);
  const items = [];
  for (const t of LEARN_TOPICS) {
    const title = clean(guideTitle(t, code));
    const tg = guideContent(t, code);
    items.push({
      kind: 'Guide',
      id: t.id,
      title,
      sub: clean(t.category),
      text: clean([title, t.title, tg.summary, t.summary, t.category, t.level, ...(t.tags || [])].join(' ')),
      href: `#training?tab=learn&topic=${encodeURIComponent(t.id)}`,
    });
  }
  for (const t of GLOSSARY_TERMS) {
    const title = clean(glossaryTerm(t, code));
    const gc = glossaryContent(t, code);
    items.push({
      kind: 'Glossary',
      id: t.id,
      title,
      sub: clean(t.group && t.group !== '—' ? t.group : 'Accounting term'),
      text: clean([title, t.term, gc.definition, gc.example, t.definition, t.example, t.group, ...(t.tags || [])].join(' ')),
      href: '#training?tab=learn&view=glossary',
    });
  }
  for (const lab of LABS) {
    const lc = labContent(lab, code);
    items.push({
      kind: 'Lab',
      id: lab.id,
      title: clean(lc.title),
      sub: clean(`${lab.category} · ${lc.type}`),
      text: clean([lc.title, lc.description, lab.title, lab.description, lab.category, lc.type].join(' ')),
      href: `#training?tab=labs&lab=${encodeURIComponent(lab.id)}`,
    });
  }
  for (const q of QUIZ_QUESTIONS) {
    const qc = quizContent(q, code);
    items.push({
      kind: 'Question',
      id: q.id,
      title: clean(qc.q),
      sub: clean(`${q.cat} · ${q.difficulty}`),
      text: clean([qc.q, q.q, q.cat, q.difficulty, qc.explain, q.explain, ...(Array.isArray(qc.options) ? qc.options : [])].join(' ')),
      href: `#training?tab=quiz&cat=${encodeURIComponent(q.cat || '')}`,
    });
  }
  for (const c of REAL_CASES) {
    const cc = caseContent(c, code);
    items.push({
      kind: 'Case',
      id: c.id,
      title: clean(cc.title),
      sub: clean(`${c.cat} · ${c.status || 'Solved'}`),
      text: clean([cc.title, c.title, c.cat, cc.problem, c.problem, cc.lesson, c.lesson, c.status, ...(Array.isArray(c.tags) ? c.tags : [])].join(' ')),
      href: '#right-to-know',
    });
  }
  for (const t of LEGAL_TERMS) {
    const lt = legalContent(t, code);
    items.push({
      kind: 'Legal term',
      id: t.term,
      title: clean(t.term),
      sub: 'Legal term',
      text: clean([t.term, lt.meaning, t.meaning].join(' ')),
      href: `#right-to-know?q=${encodeURIComponent(t.term)}`,
    });
  }
  return items;
}

const indexCache = new Map();

export function getSearchIndex(lang = 'en') {
  const code = normalizeLang(lang);
  if (!indexCache.has(code)) indexCache.set(code, buildSearchIndex(code));
  return indexCache.get(code);
}

// Ranked keyword search: every query word must appear in title or text.
// A hit in the title ranks higher than a hit in the body only.
export function searchContent(query, { limit = 30, index = null } = {}) {
  const source = index || getSearchIndex();
  const q = clean(query).toLowerCase();
  const words = q.split(' ').filter(Boolean);
  if (!words.length) return [];
  const scored = [];
  for (const item of source) {
    const hay = item.text.toLowerCase();
    if (!words.every((w) => hay.includes(w))) continue;
    const title = item.title.toLowerCase();
    let score = 0;
    for (const w of words) {
      if (title.startsWith(w)) score += 6;
      else if (title.includes(w)) score += 4;
      else if (item.sub && item.sub.toLowerCase().includes(w)) score += 2;
      else score += 1;
    }
    scored.push({ item, score });
  }
  scored.sort((a, b) => (b.score - a.score) || a.item.title.localeCompare(b.item.title));
  const max = Math.max(1, Math.round(Number(limit) || 30));
  return scored.slice(0, max).map((s) => s.item);
}

export function searchCounts(items) {
  const counts = {};
  for (const kind of SEARCH_KINDS) counts[kind] = 0;
  for (const item of items || []) {
    if (counts[item.kind] === undefined) counts[item.kind] = 0;
    counts[item.kind] += 1;
  }
  return counts;
}
