// Timed mock exam data and pure helpers. Practice questions come from the
// Question Bank; mock attempts are stored separately from quiz answers and XP.

import {
  QUIZ_QUESTIONS, QUIZ_CATEGORIES, questionById, isValidAnswer, isAnswerCorrect,
} from './quiz-data.js';

export const MOCK_ATTEMPT_LIMIT = 50;

export const MOCK_SECTIONS = [
  {
    id: 'full',
    title: 'Full mock exam',
    shortTitle: 'Full',
    description: '20 mixed questions across GST, Income Tax, Capital Gains, TDS, payroll, registrations and accounting · 30 minutes',
    count: 20,
    durationMin: 30,
    categories: [...QUIZ_CATEGORIES],
  },
  {
    id: 'gst',
    title: 'GST sectional mock',
    shortTitle: 'GST',
    description: '10 GST questions on registration, returns, ITC, composition and e-invoicing · 15 minutes',
    count: 10,
    durationMin: 15,
    categories: ['GST'],
  },
  {
    id: 'income-tax',
    title: 'Income Tax & Capital Gains sectional mock',
    shortTitle: 'Income Tax',
    description: '10 Income Tax and Capital Gains questions on heads, deductions, ITR forms and capital gains · 15 minutes',
    count: 10,
    durationMin: 15,
    categories: ['Income Tax', 'Capital Gains'],
  },
  {
    id: 'tds-payroll',
    title: 'TDS, Payroll & Registrations sectional mock',
    shortTitle: 'TDS & Payroll',
    description: '10 questions on TDS/TCS, PF/ESI payroll and registrations · 15 minutes',
    count: 10,
    durationMin: 15,
    categories: ['TDS & TCS', 'Payroll & Social Security', 'Registrations'],
  },
  {
    id: 'accounting',
    title: 'Accounting sectional mock',
    shortTitle: 'Accounting',
    description: 'All 4 applied accounting questions on equation, journal and GST accounting · 10 minutes',
    count: 4,
    durationMin: 10,
    categories: ['Accounting'],
  },
];

export function sectionById(id) {
  return MOCK_SECTIONS.find((s) => s.id === id) || null;
}

// ---------------------------------------------------------------------------
// Deterministic seeded shuffling so an attempt can be rebuilt from its seed.
// ---------------------------------------------------------------------------
function hashSeed(text) {
  let h = 1779033703 ^ String(text ?? '').length;
  for (let i = 0; i < String(text ?? '').length; i += 1) {
    h = Math.imul(h ^ String(text ?? '').charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle(items, seed) {
  const list = Array.isArray(items) ? items.slice() : [];
  const rand = mulberry32(hashSeed(seed)());
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function toMs(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : NaN;
  }
  return NaN;
}

function asString(value) {
  return typeof value === 'string' ? value : '';
}

function plainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function seededSlug(seed) {
  return String(seed ?? '').replace(/[^a-z0-9]/gi, '').slice(0, 12).toLowerCase() || 'seed';
}

// ---------------------------------------------------------------------------
// Active attempt helpers
// ---------------------------------------------------------------------------
export function buildMockAttempt({
  sectionId = 'full', seed = '', nowMs = Date.now(), questions = QUIZ_QUESTIONS,
} = {}) {
  const section = sectionById(sectionId);
  if (!section) throw new Error('Unknown mock exam section');
  const pool = (Array.isArray(questions) ? questions : []).filter((q) => q && section.categories.includes(q.cat));
  if (pool.length < section.count) throw new Error('Not enough questions in the bank for this mock section');
  const useSeed = String(seed || `${nowMs}-${globalThis.crypto.getRandomValues(new Uint32Array(1))[0]}`);
  const picked = seededShuffle(pool, useSeed).slice(0, section.count).map((q) => q.id);
  const durationSec = section.durationMin * 60;
  return {
    id: `mock-${nowMs}-${seededSlug(useSeed)}`,
    status: 'active',
    sectionId: section.id,
    sectionTitle: section.title,
    seed: useSeed,
    createdAt: new Date(nowMs).toISOString(),
    startedAt: nowMs,
    endsAt: nowMs + durationSec * 1000,
    durationSec,
    questionIds: picked,
    index: 0,
    answers: {},
  };
}

export function remainingSeconds(active, nowMs = Date.now()) {
  const endsAt = Number(active?.endsAt);
  if (!Number.isFinite(endsAt)) return 0;
  return Math.max(0, Math.ceil((endsAt - Number(nowMs)) / 1000));
}

export function isMockExpired(active, nowMs = Date.now()) {
  return remainingSeconds(active, nowMs) <= 0;
}

export function formatMockClock(totalSeconds) {
  const sec = Math.max(0, Math.ceil(Number(totalSeconds) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const two = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}

export function answerMockQuestion(active, q, value, nowMs = Date.now()) {
  if (!active || !q || !Array.isArray(active.questionIds) || !active.questionIds.includes(q.id)) return null;
  if (!isValidAnswer(q, value)) return null;
  const chosen = q.type === 'number' ? Number(value) : Number(value);
  if (!active.answers || typeof active.answers !== 'object') active.answers = {};
  const entry = { chosen, answeredAt: new Date(nowMs).toISOString() };
  active.answers[q.id] = entry;
  return entry;
}

function countBreakdown(questionIds, responses) {
  const byCat = new Map();
  for (const id of questionIds) {
    const q = questionById(id);
    if (!q) continue;
    if (!byCat.has(q.cat)) byCat.set(q.cat, { cat: q.cat, total: 0, answered: 0, correct: 0, wrong: 0 });
    const row = byCat.get(q.cat);
    row.total += 1;
    const r = responses[id];
    if (r) {
      row.answered += 1;
      if (r.correct) row.correct += 1;
      else row.wrong += 1;
    }
  }
  return [...byCat.values()];
}

function round1(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}

export function submitMockAttempt(active, { nowMs = Date.now(), autoSubmitted = false } = {}) {
  if (!active || !Array.isArray(active.questionIds) || !active.questionIds.length) {
    throw new Error('No active mock attempt to submit');
  }
  const section = sectionById(active.sectionId);
  const questionIds = active.questionIds.filter((id) => questionById(id));
  const responses = {};
  let correct = 0;
  let answered = 0;
  for (const id of questionIds) {
    const q = questionById(id);
    const raw = plainObject(active.answers)[id];
    if (!raw || !isValidAnswer(q, raw.chosen)) continue;
    const chosen = Number(raw.chosen);
    const isRight = isAnswerCorrect(q, chosen);
    responses[id] = { chosen, correct: isRight };
    answered += 1;
    if (isRight) correct += 1;
  }
  const total = questionIds.length;
  const wrong = answered - correct;
  const unanswered = total - answered;
  const startedAt = Number(active.startedAt) || Number(nowMs);
  const endsAt = Number(active.endsAt) || startedAt + (Number(active.durationSec) || 0) * 1000;
  const durationSec = Number(active.durationSec) || Math.max(0, Math.round((endsAt - startedAt) / 1000));
  const elapsed = Math.round((Math.min(Number(nowMs), endsAt) - startedAt) / 1000);
  const timeTakenSec = Math.max(0, Math.min(durationSec, elapsed));
  return {
    id: active.id,
    sectionId: active.sectionId,
    sectionTitle: section?.title || active.sectionTitle || active.sectionId,
    seed: asString(active.seed),
    startedAt,
    endsAt,
    durationSec,
    durationMin: section?.durationMin || Math.round(durationSec / 60),
    submittedAt: new Date(Number(nowMs)).toISOString(),
    autoSubmitted: Boolean(autoSubmitted),
    timeTakenSec,
    total,
    answered,
    correct,
    wrong,
    unanswered,
    scorePct: total ? round1((correct / total) * 100) : 0,
    accuracyPct: answered ? round1((correct / answered) * 100) : 0,
    questionIds,
    responses,
    categoryBreakdown: countBreakdown(questionIds, responses),
  };
}

// ---------------------------------------------------------------------------
// Review, answer labels, history and printable scorecard text
// ---------------------------------------------------------------------------
export function mockAnswerLabel(q, chosen) {
  if (!q || chosen === null || chosen === undefined || chosen === '') return 'Not answered';
  if (!isValidAnswer(q, chosen)) return 'Not answered';
  if (q.type === 'number') return `₹${Number(chosen).toLocaleString('en-IN')}`;
  const idx = Number(chosen);
  return `${'ABCD'[idx] || String(idx + 1)}. ${q.options[idx]}`;
}

export function mockCorrectAnswerLabel(q) {
  if (!q) return '';
  if (q.type === 'number') return `₹${Number(q.answer).toLocaleString('en-IN')}`;
  const idx = Number(q.answer);
  return `${'ABCD'[idx] || String(idx + 1)}. ${q.options[idx]}`;
}

export function mockReview(attempt) {
  const responses = plainObject(attempt?.responses);
  const ids = Array.isArray(attempt?.questionIds) ? attempt.questionIds : [];
  const out = [];
  for (const id of ids) {
    const q = questionById(id);
    if (!q) continue;
    const raw = responses[id];
    const attempted = Boolean(raw && isValidAnswer(q, raw.chosen));
    const chosen = attempted ? Number(raw.chosen) : null;
    const correct = attempted && isAnswerCorrect(q, chosen);
    out.push({
      id: q.id,
      q,
      chosen,
      attempted,
      correct,
      status: !attempted ? 'unanswered' : correct ? 'correct' : 'wrong',
      guideHref: `#training?tab=learn&topic=${encodeURIComponent(q.topicId || 'itr-1')}`,
      explanation: q.explain || '',
      yourAnswer: mockAnswerLabel(q, chosen),
      correctAnswer: mockCorrectAnswerLabel(q),
    });
  }
  return out;
}

function normalizeAttempt(raw) {
  const src = plainObject(raw);
  const id = asString(src.id);
  if (!id) return null;
  const startedAt = toMs(src.startedAt);
  if (!Number.isFinite(startedAt)) return null;
  const section = sectionById(src.sectionId);
  if (!section) return null;
  const questionIds = Array.isArray(src.questionIds)
    ? [...new Set(src.questionIds.filter((qid) => typeof qid === 'string' && questionById(qid)))]
    : [];
  if (!questionIds.length) return null;
  const durationSec = Number.isFinite(Number(src.durationSec)) && Number(src.durationSec) > 0
    ? Number(src.durationSec)
    : section.durationMin * 60;
  let endsAt = toMs(src.endsAt);
  if (!Number.isFinite(endsAt)) endsAt = startedAt + durationSec * 1000;
  if (endsAt < startedAt) endsAt = startedAt + durationSec * 1000;
  const rawResponses = plainObject(src.responses);
  const responses = {};
  for (const qid of questionIds) {
    const q = questionById(qid);
    const r = rawResponses[qid];
    if (!r || !isValidAnswer(q, r.chosen)) continue;
    const chosen = Number(r.chosen);
    responses[qid] = { chosen, correct: isAnswerCorrect(q, chosen) };
  }
  const total = questionIds.length;
  const answered = Object.keys(responses).length;
  const correct = Object.values(responses).filter((r) => r.correct).length;
  const wrong = answered - correct;
  const submittedMs = toMs(src.submittedAt);
  const submittedAt = Number.isFinite(submittedMs) ? new Date(submittedMs).toISOString() : new Date(startedAt + durationSec * 1000).toISOString();
  const elapsed = Math.round(((Number.isFinite(submittedMs) ? Math.min(submittedMs, endsAt) : endsAt) - startedAt) / 1000);
  return {
    id,
    sectionId: section.id,
    sectionTitle: section.title,
    seed: asString(src.seed),
    startedAt,
    endsAt,
    durationSec,
    durationMin: section.durationMin,
    submittedAt,
    autoSubmitted: Boolean(src.autoSubmitted),
    timeTakenSec: Math.max(0, Math.min(durationSec, Number.isFinite(Number(src.timeTakenSec)) ? Number(src.timeTakenSec) : elapsed)),
    total,
    answered,
    correct,
    wrong,
    unanswered: total - answered,
    scorePct: total ? round1((correct / total) * 100) : 0,
    accuracyPct: answered ? round1((correct / answered) * 100) : 0,
    questionIds,
    responses,
    categoryBreakdown: countBreakdown(questionIds, responses),
  };
}

function normalizeActive(raw) {
  const src = plainObject(raw);
  const section = sectionById(src.sectionId);
  if (!section) return null;
  const startedAt = toMs(src.startedAt);
  if (!Number.isFinite(startedAt)) return null;
  if (src.durationSec !== undefined && src.durationSec !== null
    && !(Number.isFinite(Number(src.durationSec)) && Number(src.durationSec) > 0)) return null;
  const durationSec = Number.isFinite(Number(src.durationSec)) && Number(src.durationSec) > 0
    ? Number(src.durationSec)
    : section.durationMin * 60;
  let endsAt = toMs(src.endsAt);
  if (!Number.isFinite(endsAt) || endsAt <= startedAt) endsAt = startedAt + durationSec * 1000;
  const questionIds = Array.isArray(src.questionIds)
    ? [...new Set(src.questionIds.filter((qid) => typeof qid === 'string' && questionById(qid)))]
    : [];
  if (!questionIds.length) return null;
  const answers = {};
  const rawAnswers = plainObject(src.answers);
  for (const qid of questionIds) {
    const q = questionById(qid);
    const r = rawAnswers[qid];
    if (!r || !isValidAnswer(q, r.chosen)) continue;
    answers[qid] = {
      chosen: Number(r.chosen),
      answeredAt: asString(r.answeredAt),
    };
  }
  const maxIndex = questionIds.length - 1;
  const idx = Number(src.index);
  return {
    id: asString(src.id) || `mock-${startedAt}`,
    status: 'active',
    sectionId: section.id,
    sectionTitle: section.title,
    seed: asString(src.seed),
    createdAt: asString(src.createdAt) || new Date(startedAt).toISOString(),
    startedAt,
    endsAt,
    durationSec,
    questionIds,
    index: Number.isInteger(idx) ? Math.min(maxIndex, Math.max(0, idx)) : 0,
    answers,
  };
}

export function normalizeMockExams(raw) {
  const src = plainObject(raw);
  const active = normalizeActive(src.active);
  const seen = new Set();
  const attempts = [];
  for (const item of Array.isArray(src.attempts) ? src.attempts : []) {
    const clean = normalizeAttempt(item);
    if (!clean || seen.has(clean.id)) continue;
    seen.add(clean.id);
    attempts.push(clean);
  }
  return { active, attempts: attempts.slice(-MOCK_ATTEMPT_LIMIT) };
}

export function mockHistoryStats(attempts) {
  const empty = {
    totalAttempts: 0, avgScorePct: 0, bestScorePct: 0, lastScorePct: 0, last5Avg: 0, trend: [], bySection: [],
  };
  const list = Array.isArray(attempts) ? attempts.filter((a) => a && typeof a === 'object' && Number.isFinite(Number(a.scorePct))) : [];
  if (!list.length) return empty;
  const scores = list.map((a) => Number(a.scorePct) || 0);
  const avg = round1(scores.reduce((n, v) => n + v, 0) / scores.length);
  const recent = scores.slice(-5);
  const last5Avg = round1(recent.reduce((n, v) => n + v, 0) / recent.length);
  const trend = list.slice(-10).map((a) => {
    const sec = sectionById(a.sectionId);
    return {
      id: a.id,
      sectionId: a.sectionId,
      label: sec?.shortTitle || a.sectionTitle || a.sectionId || 'Mock',
      scorePct: Number(a.scorePct) || 0,
      at: a.submittedAt || '',
    };
  });
  const order = new Map(MOCK_SECTIONS.map((s, i) => [s.id, i]));
  const grouped = new Map();
  for (const a of list) {
    if (!grouped.has(a.sectionId)) grouped.set(a.sectionId, []);
    grouped.get(a.sectionId).push(Number(a.scorePct) || 0);
  }
  const bySection = [...grouped.entries()].map(([sectionId, vals]) => {
    const sec = sectionById(sectionId);
    return {
      sectionId,
      label: sec?.shortTitle || sec?.title || sectionId,
      attempts: vals.length,
      bestScorePct: Math.max(...vals),
      avgScorePct: round1(vals.reduce((n, v) => n + v, 0) / vals.length),
    };
  }).sort((a, b) => (order.get(a.sectionId) ?? 99) - (order.get(b.sectionId) ?? 99));
  return {
    totalAttempts: list.length,
    avgScorePct: avg,
    bestScorePct: Math.max(...scores),
    lastScorePct: scores[scores.length - 1],
    last5Avg,
    trend,
    bySection,
  };
}

function pctText(n) {
  const value = round1(Number(n) || 0);
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}

function minutesLabel(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m ? `${m}m ${rem}s` : `${rem}s`;
}

export function mockScorecardText(attempt) {
  const lines = [];
  const section = sectionById(attempt.sectionId);
  const when = Number.isFinite(Date.parse(attempt.submittedAt))
    ? new Date(attempt.submittedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : attempt.submittedAt;
  lines.push('TAXPRACTICE MOCK EXAM SCORECARD');
  lines.push('TRAINING ONLY — practice scorecard, not an official result or certificate.');
  lines.push('');
  lines.push(`Attempt: ${attempt.id}`);
  lines.push(`Section: ${section?.title || attempt.sectionTitle || attempt.sectionId}`);
  lines.push(`Submitted: ${when}`);
  if (attempt.autoSubmitted) lines.push('Submitted automatically when the timer ended: Yes');
  lines.push(`Score: ${attempt.correct} / ${attempt.total} (${pctText(attempt.scorePct)})`);
  lines.push(`Correct: ${attempt.correct} | Wrong: ${attempt.wrong} | Unanswered: ${attempt.unanswered}`);
  lines.push(`Accuracy of answered questions: ${pctText(attempt.accuracyPct)}`);
  lines.push(`Time taken: ${minutesLabel(attempt.timeTakenSec)} of ${minutesLabel(attempt.durationSec)}`);
  lines.push('');
  lines.push('Category breakdown:');
  for (const row of attempt.categoryBreakdown || []) {
    lines.push(`- ${row.cat}: ${row.correct}/${row.total} correct (answered ${row.answered}, wrong ${row.wrong})`);
  }
  lines.push('');
  const review = mockReview(attempt);
  const pending = review.filter((r) => r.status !== 'correct');
  if (attempt.answered === 0) {
    lines.push('No questions were answered — every question is listed in the review below.');
    lines.push('');
  }
  lines.push('Review — wrong and unanswered questions:');
  if (!pending.length) {
    lines.push('All questions answered correctly — nothing to review.');
  } else {
    pending.forEach((r, i) => {
      lines.push(`${i + 1}. [${r.q.cat}${r.q.difficulty ? ` · ${r.q.difficulty}` : ''}] ${r.q.q}`);
      lines.push(`   Status: ${r.status === 'unanswered' ? 'Unanswered' : 'Wrong'}`);
      lines.push(`   Your answer: ${r.yourAnswer}`);
      lines.push(`   Correct answer: ${r.correctAnswer}`);
      if (r.explanation) lines.push(`   Explanation: ${r.explanation}`);
      lines.push(`   Guide: ${r.guideHref}`);
      lines.push('');
    });
  }
  lines.push('TRAINING / PRACTICE NOTE: This scorecard is for self-assessment only. Mock exam attempts are kept separate from Question Bank XP and do not affect levels, missions or badges.');
  lines.push('');
  return lines.join('\n');
}
