// One search index over the study content: guides, accounting glossary,
// Right to Know cases and legal terms, Practice Labs and Question Bank.
// Pure data helpers (no DOM or storage) so they can be unit-tested. The
// browser imports this file on demand when the student opens Search.

import { LEARN_TOPICS, GLOSSARY_TERMS } from './training/learn-data.js';
import { REAL_CASES, LEGAL_TERMS } from './training/right-to-know.js';
import { LABS } from './training/tutor/labs/catalog.js';
import { QUIZ_QUESTIONS } from './training/quiz-data.js';
import { normalizeLang, guideTitle, glossaryTerm } from './i18n.js';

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
    items.push({
      kind: 'Guide',
      id: t.id,
      title,
      sub: clean(t.category),
      text: clean([title, t.title, t.summary, t.category, t.level, ...(t.tags || [])].join(' ')),
      href: `#training?tab=learn&topic=${encodeURIComponent(t.id)}`,
    });
  }
  for (const t of GLOSSARY_TERMS) {
    const title = clean(glossaryTerm(t, code));
    items.push({
      kind: 'Glossary',
      id: t.id,
      title,
      sub: clean(t.group && t.group !== '—' ? t.group : 'Accounting term'),
      text: clean([title, t.term, t.definition, t.example, t.group, ...(t.tags || [])].join(' ')),
      href: '#training?tab=learn&view=glossary',
    });
  }
  for (const lab of LABS) {
    items.push({
      kind: 'Lab',
      id: lab.id,
      title: clean(lab.title),
      sub: clean(`${lab.category} · ${lab.type}`),
      text: clean([lab.title, lab.description, lab.category, lab.type].join(' ')),
      href: `#training?tab=labs&lab=${encodeURIComponent(lab.id)}`,
    });
  }
  for (const q of QUIZ_QUESTIONS) {
    items.push({
      kind: 'Question',
      id: q.id,
      title: clean(q.q),
      sub: clean(`${q.cat} · ${q.difficulty}`),
      text: clean([q.q, q.cat, q.difficulty, q.explain, ...(Array.isArray(q.options) ? q.options : [])].join(' ')),
      href: `#training?tab=quiz&cat=${encodeURIComponent(q.cat || '')}`,
    });
  }
  for (const c of REAL_CASES) {
    items.push({
      kind: 'Case',
      id: c.id,
      title: clean(c.title),
      sub: clean(`${c.cat} · ${c.status || 'Solved'}`),
      text: clean([c.title, c.cat, c.problem, c.lesson, c.status, ...(Array.isArray(c.tags) ? c.tags : [])].join(' ')),
      href: '#right-to-know',
    });
  }
  for (const t of LEGAL_TERMS) {
    items.push({
      kind: 'Legal term',
      id: t.term,
      title: clean(t.term),
      sub: 'Legal term',
      text: clean([t.term, t.meaning].join(' ')),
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
