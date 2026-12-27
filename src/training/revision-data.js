// Mistake review data helpers. Mistakes are derived live from the latest
// Question Bank answers and the latest mock attempt that included a question;
// only the small map of reviewed events is persisted under state.revision.

import {
  QUIZ_QUESTIONS, QUIZ_CATEGORIES, questionById, isValidAnswer, isAnswerCorrect,
} from './quiz-data.js';

function plainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function asString(value) {
  return typeof value === 'string' ? value : '';
}

// Keeps only known questions mapped to non-empty event-key strings.
export function normalizeRevision(raw) {
  const src = plainObject(raw);
  const rawCleared = plainObject(src.cleared);
  const cleared = {};
  for (const [id, key] of Object.entries(rawCleared)) {
    if (!id || typeof key !== 'string' || !key.trim()) continue;
    if (!questionById(id)) continue;
    cleared[id] = key;
  }
  return { cleared };
}

function quizEventKey(q, entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return '';
  if (!isValidAnswer(q, entry.chosen)) return '';
  if (isAnswerCorrect(q, entry.chosen)) return '';
  return `quiz:${asString(entry.at)}:${Number(entry.chosen)}`;
}

function mockMistakeFor(q, attempts) {
  const list = Array.isArray(attempts) ? attempts : [];
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const attempt = list[i];
    if (!attempt || typeof attempt !== 'object' || Array.isArray(attempt)) continue;
    const ids = Array.isArray(attempt.questionIds) ? attempt.questionIds : [];
    if (!ids.includes(q.id)) continue;
    const responses = plainObject(attempt.responses);
    const raw = responses[q.id];
    const attempted = Boolean(raw && typeof raw === 'object' && isValidAnswer(q, raw.chosen));
    const chosen = attempted ? Number(raw.chosen) : null;
    if (attempted && isAnswerCorrect(q, chosen)) return null;
    const status = attempted ? 'wrong' : 'unanswered';
    const attemptId = asString(attempt.id) || `idx-${i}`;
    return {
      attemptId,
      status,
      eventKey: `mock:${attemptId}:${status}:${chosen === null ? '' : chosen}`,
    };
  }
  return null;
}

function eventTokens(eventKey) {
  return String(eventKey || '').split('|').filter(Boolean);
}

// A cleared entry may cover one or several source events joined with "|".
// Every currently active source event must have been reviewed for the
// question to stay resolved; a newer wrong attempt adds an unreviewed token.
function isReviewed(clearedValue, eventKey) {
  const active = eventTokens(eventKey);
  if (!active.length || typeof clearedValue !== 'string') return false;
  const reviewed = new Set(eventTokens(clearedValue));
  return active.every((token) => reviewed.has(token));
}

export function deriveMistakes({ answered, mockAttempts, cleared } = {}) {
  const answeredMap = plainObject(answered);
  const clearedMap = plainObject(cleared);
  const items = [];
  for (const q of QUIZ_QUESTIONS) {
    const quizKey = quizEventKey(q, answeredMap[q.id]);
    const mock = mockMistakeFor(q, mockAttempts);
    const mockKey = mock ? mock.eventKey : '';
    if (!quizKey && !mockKey) continue;
    const sources = [];
    if (quizKey) sources.push('quiz');
    if (mockKey) sources.push('mock');
    const eventKey = [quizKey, mockKey].filter(Boolean).join('|');
    items.push({
      id: q.id,
      q,
      cat: q.cat,
      difficulty: q.difficulty,
      sources,
      quizWrong: Boolean(quizKey),
      mockWrong: Boolean(mockKey),
      mockStatus: mock ? mock.status : '',
      mockAttemptId: mock ? mock.attemptId : '',
      eventKey,
      isCleared: isReviewed(clearedMap[q.id], eventKey),
      guideHref: `#training?tab=learn&topic=${encodeURIComponent(q.topicId || 'itr-1')}`,
      explanation: q.explain || '',
    });
  }
  const open = items.filter((item) => !item.isCleared);
  const resolved = items.filter((item) => item.isCleared);
  const counts = new Map();
  for (const item of open) counts.set(item.cat, (counts.get(item.cat) || 0) + 1);
  const order = new Map(QUIZ_CATEGORIES.map((cat, index) => [cat, index]));
  const weakTopics = [...counts.entries()]
    .map(([cat, count]) => ({ cat, count }))
    .sort((a, b) => (b.count - a.count) || ((order.get(a.cat) ?? 99) - (order.get(b.cat) ?? 99)));
  return {
    items,
    open,
    resolved,
    openCount: open.length,
    resolvedCount: resolved.length,
    totalCount: items.length,
    weakTopics,
  };
}

export function answerLabel(q, value) {
  if (!q || value === null || value === undefined || value === '') return 'Not answered';
  if (!isValidAnswer(q, value)) return 'Not answered';
  if (q.type === 'number') return `₹${Number(value).toLocaleString('en-IN')}`;
  const idx = Number(value);
  return `${'ABCD'[idx] || String(idx + 1)}. ${q.options[idx]}`;
}

export function correctAnswerLabel(q) {
  if (!q) return '';
  if (q.type === 'number') return `₹${Number(q.answer).toLocaleString('en-IN')}`;
  const idx = Number(q.answer);
  return `${'ABCD'[idx] || String(idx + 1)}. ${q.options[idx]}`;
}
