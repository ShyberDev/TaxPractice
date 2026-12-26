// Pure helpers for Practice Labs progress. No DOM, store or persistence imports.

export function answersMatch(expected, actual, tolerance = 1) {
  if (typeof expected === 'number') {
    const n = typeof actual === 'number' ? actual : (typeof actual === 'string' && actual.trim() !== '' ? Number(actual) : NaN);
    if (!Number.isFinite(n)) return false;
    return Math.abs(n - expected) <= Math.abs(Number(tolerance) || 0);
  }
  const norm = (v) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return norm(expected) === norm(actual);
}

// fields: array of { id, expected, tolerance?, type? }
export function caseScore(fields, answers, defaultTolerance = 1) {
  const list = Array.isArray(fields) ? fields : [];
  const map = answers && typeof answers === 'object' ? answers : {};
  let correct = 0;
  const results = {};
  for (const f of list) {
    if (!f || !f.id) continue;
    const tol = f.tolerance !== undefined ? f.tolerance : (f.type === 'number' || f.type === 'money' ? defaultTolerance : 0);
    const ok = answersMatch(f.expected, map[f.id], tol);
    results[f.id] = ok;
    if (ok) correct += 1;
  }
  return { correct, total: list.length, results, passed: list.length > 0 && correct === list.length };
}

export function casePassed(result, tolerance = 1) {
  if (!result || typeof result !== 'object') return false;
  if (typeof result.passed === 'boolean') return result.passed;
  if (typeof result.correct === 'number' && typeof result.total === 'number') return result.total > 0 && result.correct === result.total;
  void tolerance;
  return false;
}

export function isLabCompleted(attempt) {
  return Boolean(attempt && typeof attempt === 'object' && typeof attempt.completedAt === 'string' && attempt.completedAt.length > 0);
}

export function labMarkCompleted(attempt, when = new Date().toISOString()) {
  if (!attempt || typeof attempt !== 'object') return '';
  if (!attempt.completedAt) attempt.completedAt = when;
  attempt.updatedAt = when;
  return attempt.completedAt;
}

export function labSummary(meta, attempt) {
  const a = attempt && typeof attempt === 'object' ? attempt : null;
  const cases = a && a.cases && typeof a.cases === 'object' ? Object.values(a.cases) : [];
  const passed = cases.filter((c) => c && (c.passed === true || casePassed(c.score))).length;
  const progress = a && a.progress && typeof a.progress === 'object' ? a.progress : {};
  const checked = Number(progress.checkedCount) || 0;
  const correct = Number(progress.correct) || 0;
  const completed = isLabCompleted(a);
  const started = Boolean(a && (a.openedAt || a.updatedAt || passed > 0 || checked > 0 || completed || Object.keys(a.inputs || {}).length));
  return {
    started,
    completed,
    passedCases: passed,
    caseCount: Array.isArray(cases) ? cases.length : 0,
    checked,
    correct,
    updatedAt: a ? (a.updatedAt || a.openedAt || '') : '',
    label: completed ? 'Completed' : started ? 'In progress' : 'Not started',
    meta: meta || null,
  };
}
