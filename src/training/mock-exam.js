// Timed mock exam hall: setup, running exam with countdown, auto-submit,
// attempt history and wrong-answer review with scorecard download/print.
// Mock attempts live in state.mockExams, separate from quiz answers and XP.

import { state, save } from '../store.js';
import { esc, $, $$, toast, confirmDialog, printView } from '../ui.js';
import { refresh } from './common.js';
import { todayISO } from '../calc.js';
import { downloadBlobFile } from '../backup.js';
import { questionById, isValidAnswer } from './quiz-data.js';
import {
  MOCK_SECTIONS, MOCK_ATTEMPT_LIMIT, sectionById, buildMockAttempt, remainingSeconds,
  formatMockClock, answerMockQuestion, submitMockAttempt, mockReview, mockHistoryStats,
  mockScorecardText, mockAnswerLabel, mockCorrectAnswerLabel,
} from './mock-data.js';
import { isMockSectionUnlocked, mockRequirement, FULL_MOCK_PATHS_REQUIRED } from './progression.js';

function ensureMockExams() {
  if (!state.mockExams || typeof state.mockExams !== 'object' || Array.isArray(state.mockExams)) {
    state.mockExams = { active: null, attempts: [] };
  }
  if (!Array.isArray(state.mockExams.attempts)) state.mockExams.attempts = [];
  if (!state.mockExams.active || typeof state.mockExams.active !== 'object') state.mockExams.active = null;
  return state.mockExams;
}

function fmtDateTime(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso || '—';
  return new Date(ms).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function durationLabel(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m ? `${m}m ${rem}s` : `${rem}s`;
}

function pctLabel(n) {
  const v = Math.round((Number(n) || 0) * 10) / 10;
  return `${Number.isInteger(v) ? v : v.toFixed(1)}%`;
}

function answeredCount(active) {
  const answers = active?.answers || {};
  return (active?.questionIds || []).filter((id) => {
    const q = questionById(id);
    return q && answers[id] && isValidAnswer(q, answers[id].chosen);
  }).length;
}

function trainingNote() {
  return `<div class="training-banner" role="note"><b>TRAINING ONLY.</b> Mock exams are timed practice for self-assessment. Attempts stay in this browser only, award no XP and do not affect Question Bank progress, missions or badges.</div>`;
}

function trendHtml(stats) {
  if (!stats.totalAttempts) return '';
  const bars = stats.trend.map((t) => `<div class="mock-trend-bar" title="${esc(t.label)} · ${pctLabel(t.scorePct)}">
      <span class="mock-trend-fill" style="height:${Math.max(4, Math.round(t.scorePct))}%"></span>
      <span class="small muted">${esc(t.label)}</span>
      <b class="small">${pctLabel(t.scorePct)}</b>
    </div>`).join('');
  return `<section class="card mock-stats-card" data-mock-stats>
    <div class="card-title-row">
      <div><div class="eyebrow">Attempt history &amp; trends</div><h2>Mock exam performance</h2></div>
      <span class="badge">${stats.totalAttempts} attempt${stats.totalAttempts === 1 ? '' : 's'}</span>
    </div>
    <div class="mock-stat-grid">
      <div class="mock-stat"><span class="small muted">Last score</span><b data-mock-stat="last">${pctLabel(stats.lastScorePct)}</b></div>
      <div class="mock-stat"><span class="small muted">Best score</span><b data-mock-stat="best">${pctLabel(stats.bestScorePct)}</b></div>
      <div class="mock-stat"><span class="small muted">Average</span><b data-mock-stat="avg">${pctLabel(stats.avgScorePct)}</b></div>
      <div class="mock-stat"><span class="small muted">Last 5 average</span><b data-mock-stat="last5">${pctLabel(stats.last5Avg)}</b></div>
    </div>
    <div class="mock-trend" role="img" aria-label="Recent mock scores: ${esc(stats.trend.map((t) => `${t.label} ${pctLabel(t.scorePct)}`).join(', '))}">${bars}</div>
    <div class="mock-section-stats small muted">${stats.bySection.map((s) => `<span data-mock-section-stat="${esc(s.sectionId)}"><b>${esc(s.label)}</b>: ${s.attempts} attempt${s.attempts === 1 ? '' : 's'} · best ${pctLabel(s.bestScorePct)} · avg ${pctLabel(s.avgScorePct)}</span>`).join('')}</div>
  </section>`;
}

function historyHtml(attempts) {
  if (!attempts.length) return '';
  const rows = attempts.slice().reverse().map((a) => `<div class="mock-history-row" data-mock-history-item="${esc(a.id)}">
      <div class="mock-history-main">
        <b>${esc(a.sectionTitle)}</b>
        <span class="small muted">${esc(fmtDateTime(a.submittedAt))} · ${durationLabel(a.timeTakenSec)}${a.autoSubmitted ? ' · auto-submitted on timer' : ''}</span>
      </div>
      <div class="mock-history-score">
        <span class="badge ${a.scorePct >= 70 ? 'ok' : a.scorePct >= 40 ? 'warn' : ''}">${a.correct}/${a.total} · ${pctLabel(a.scorePct)}</span>
        <a class="btn xs ghost" href="#mock-exam?attempt=${encodeURIComponent(a.id)}">Review &amp; scorecard</a>
      </div>
    </div>`).join('');
  return `<section class="card mock-history-card" data-mock-history>
      <div class="card-title-row"><div><div class="eyebrow">Saved on this browser</div><h2>Your mock attempts</h2></div></div>
      <div class="mock-history-list">${rows}</div>
    </section>`;
}

function setupView(active) {
  const attempts = state.mockExams.attempts;
  const stats = mockHistoryStats(attempts);
  const activeSection = active ? sectionById(active.sectionId) : null;
  const resumeHtml = active ? `<div class="inline-note warn-note mock-resume" data-mock-resume>
      <b>Mock exam in progress:</b> ${esc(activeSection?.title || active.sectionTitle)} · ${formatMockClock(remainingSeconds(active))} left ·
      <a href="#mock-exam">Resume mock exam →</a>
      <span class="small muted">The timer keeps running while you visit other pages.</span>
    </div>` : '';
  const cards = MOCK_SECTIONS.map((s) => {
    const unlocked = isMockSectionUnlocked(s.id);
    const req = unlocked ? null : mockRequirement(s.id);
    const lockNote = req?.kind === 'paths'
      ? `Locked · finish ${FULL_MOCK_PATHS_REQUIRED} learning paths (${req.done}/${req.required} done) to unlock the full mock.`
      : `Locked · finish all guides in ${(req?.categories || []).join(', ')} to unlock this mock.`;
    return `<article class="card mock-section-card ${unlocked ? '' : 'is-locked'}" data-mock-section="${esc(s.id)}" data-locked="${unlocked ? 'false' : 'true'}">
      <div class="mock-section-top">
        <div>
          <span class="eyebrow">${s.id === 'full' ? 'Full length' : 'Sectional'}</span>
          <h2>${unlocked ? '' : '🔒 '}${esc(s.title)}</h2>
        </div>
        <div class="mock-section-meta"><span class="badge">${s.count} questions</span><span class="badge warn">${s.durationMin} minutes</span>${unlocked ? '' : '<span class="badge warn">Locked</span>'}</div>
      </div>
      <p class="small muted">${esc(s.description)}</p>
      <p class="small muted mock-section-topics">Topics: ${s.categories.map(esc).join(' · ')}</p>
      ${unlocked
        ? `<button class="btn sm" type="button" data-start-mock="${esc(s.id)}">${active ? 'Start fresh attempt' : 'Start mock exam'}</button>`
        : `<p class="small topic-lock-req">🔒 ${esc(lockNote.replace(/^Locked · /, ''))}</p><a class="btn sm ghost" href="#training?tab=learn">Open Learning Hub</a>`}
    </article>`;
  }).join('');

  return `<div class="mock-page">
    ${trainingNote()}
    <div class="page-head">
      <div>
        <div class="eyebrow">Mock exam hall · timed practice</div>
        <h1>Mock exams</h1>
        <p class="small muted" style="margin-bottom:0">Take a timed full or sectional mock. Questions are drawn and ordered from the Question Bank, answers save as you go, the exam auto-submits when time runs out, and every attempt gets a scorecard with wrong-answer review linked to the guides.</p>
      </div>
      <div class="toolbar"><a class="btn sm ghost" href="#training?tab=quiz">Question Bank</a><a class="btn sm ghost" href="#learning">Learning overview</a></div>
    </div>
    ${resumeHtml}
    ${trendHtml(stats)}
    <div class="mock-section-grid">${cards}</div>
    ${historyHtml(attempts)}
  </div>`;
}

function paletteHtml(active, currentIdx) {
  const answers = active.answers || {};
  return (active.questionIds || []).map((id, i) => {
    const q = questionById(id);
    const isAnswered = Boolean(q && answers[id] && isValidAnswer(q, answers[id].chosen));
    const cls = `${i === currentIdx ? 'is-current' : ''} ${isAnswered ? 'is-answered' : ''}`.trim();
    return `<button type="button" class="mock-palette-btn ${cls}" data-mock-goto="${i}" aria-label="Question ${i + 1}${isAnswered ? ', answered' : ', not answered'}${i === currentIdx ? ', current' : ''}" ${i === currentIdx ? 'aria-current="true"' : ''}>${i + 1}</button>`;
  }).join('');
}

function runView(active) {
  const total = active.questionIds.length;
  const idx = Math.min(total - 1, Math.max(0, Number(active.index) || 0));
  const q = questionById(active.questionIds[idx]);
  const entry = active.answers?.[q.id];
  const chosen = entry && isValidAnswer(q, entry.chosen) ? Number(entry.chosen) : null;
  const section = sectionById(active.sectionId);
  const done = answeredCount(active);
  let bodyHtml = '';
  if (q.type === 'number') {
    bodyHtml = `<div class="mock-numeric">
      <label class="small muted" for="mock-num-input">Your numeric answer (₹)</label>
      <div class="quiz-num-row">
        <span class="quiz-unit" aria-hidden="true">₹</span>
        <input id="mock-num-input" type="number" inputmode="decimal" step="any" min="0" data-mock-num value="${chosen === null ? '' : esc(String(chosen))}" aria-label="Numeric answer">
        <button type="button" class="btn sm" data-mock-save-num>Save answer</button>
      </div>
      <div class="small muted">${q.tolerance ? `Answers within ±₹${esc(String(q.tolerance))} are accepted for rounding.` : 'Enter the exact rupee amount.'} You can change your answer until you submit.</div>
    </div>`;
  } else {
    bodyHtml = `<div class="quiz-opts mock-opts" role="group" aria-label="Answer options">
      ${q.options.map((opt, i) => `<button type="button" class="quiz-opt ${chosen === i ? 'is-selected' : ''}" data-mock-opt="${i}" aria-pressed="${chosen === i ? 'true' : 'false'}">
        <span class="opt-key">${'ABCD'[i]}</span><span>${esc(opt)}</span>${chosen === i ? '<span class="opt-mark" aria-hidden="true">●</span>' : ''}
      </button>`).join('')}
    </div>`;
  }
  return `<div class="mock-page mock-run" data-mock-run data-mock-attempt="${esc(active.id)}">
    ${trainingNote()}
    <div class="mock-run-head">
      <div>
        <div class="eyebrow">${esc(section?.title || active.sectionTitle)}</div>
        <h1>Mock exam in progress</h1>
        <p class="small muted" style="margin-bottom:0" data-mock-progress>Question ${idx + 1} of ${total} · ${done} answered · ${total - done} left</p>
      </div>
      <div class="mock-timer" data-mock-timer-box>
        <span class="small muted">Time remaining</span>
        <b data-mock-clock role="timer" aria-label="Time remaining">${formatMockClock(remainingSeconds(active))}</b>
        <span class="small muted">Auto-submits at 00:00</span>
      </div>
    </div>
    <div class="mock-run-grid">
      <aside class="card mock-palette" aria-label="Question palette">
        <div class="small muted mock-palette-title">Questions</div>
        <div class="mock-palette-grid">${paletteHtml(active, idx)}</div>
        <div class="mock-palette-legend small muted"><span><i class="is-current"></i>Current</span><span><i class="is-answered"></i>Answered</span><span><i></i>Not answered</span></div>
        <button type="button" class="btn danger mock-submit-btn" data-mock-submit>Submit mock exam</button>
        <a class="btn xs ghost mock-pause-link" href="#mock-exam?view=setup">Pause &amp; exit (timer keeps running)</a>
      </aside>
      <section class="card mock-question" data-mock-q="${esc(q.id)}" data-mock-index="${idx}">
        <div class="quiz-qhead">
          <span class="qnum">Q${idx + 1}</span>
          <span class="badge">${esc(q.cat)}</span>
          <span class="badge">${esc(q.difficulty)}</span>
          <span class="badge ${chosen === null ? '' : 'ok'}">${chosen === null ? 'Not answered' : 'Answer saved'}</span>
        </div>
        <h2 class="mock-q-text">${esc(q.q)}</h2>
        ${bodyHtml}
        <div class="mock-q-actions">
          <button type="button" class="btn ghost sm" data-mock-prev ${idx === 0 ? 'disabled' : ''}>← Previous</button>
          ${chosen !== null ? '<button type="button" class="btn ghost sm" data-mock-clear>Clear answer</button>' : ''}
          <button type="button" class="btn sm" data-mock-next ${idx >= total - 1 ? 'disabled' : ''}>Next →</button>
        </div>
      </section>
    </div>
  </div>`;
}

function printScorecardHtml(attempt) {
  const review = mockReview(attempt).filter((r) => r.status !== 'correct');
  const breakdown = (attempt.categoryBreakdown || []).map((row) => `<tr><td>${esc(row.cat)}</td><td class="num">${row.total}</td><td class="num">${row.answered}</td><td class="num">${row.correct}</td><td class="num">${row.wrong}</td></tr>`).join('');
  const pending = review.length
    ? review.map((r, i) => `<div class="box"><b>${i + 1}. [${esc(r.q.cat)}] ${esc(r.q.q)}</b>
        <p><b>Status:</b> ${r.status === 'unanswered' ? 'Unanswered' : 'Wrong'}<br>
        <b>Your answer:</b> ${esc(r.yourAnswer)}<br>
        <b>Correct answer:</b> ${esc(r.correctAnswer)}</p>
        <p>${esc(r.explanation)}</p>
        <p class="muted">Read the guide: ${esc(r.guideHref)}</p></div>`).join('')
    : '<p>All questions answered correctly — nothing to review.</p>';
  return `<div class="box">
      <h1>TaxPractice mock exam scorecard</h1>
      <p class="muted">TRAINING ONLY — practice scorecard, not an official result or certificate.</p>
      <p><b>${esc(attempt.sectionTitle)}</b> · ${esc(fmtDateTime(attempt.submittedAt))}${attempt.autoSubmitted ? ' · auto-submitted when the timer ended' : ''}</p>
      <p><b>Score: ${attempt.correct} / ${attempt.total} (${pctLabel(attempt.scorePct)})</b><br>
      Correct ${attempt.correct} · Wrong ${attempt.wrong} · Unanswered ${attempt.unanswered}<br>
      Accuracy of answered questions: ${pctLabel(attempt.accuracyPct)} · Time taken: ${durationLabel(attempt.timeTakenSec)} of ${durationLabel(attempt.durationSec)}</p>
    </div>
    <h2>Category breakdown</h2>
    <table><thead><tr><th>Category</th><th class="num">Total</th><th class="num">Answered</th><th class="num">Correct</th><th class="num">Wrong</th></tr></thead><tbody>${breakdown}</tbody></table>
    <h2>Review — wrong and unanswered questions</h2>${pending}
    <p class="muted">TRAINING / PRACTICE NOTE: This scorecard is for self-assessment only. Mock exam attempts are kept separate from Question Bank XP and do not affect levels, missions or badges.</p>`;
}

function reviewView(attempt) {
  const section = sectionById(attempt.sectionId);
  const review = mockReview(attempt);
  const pending = review.filter((r) => r.status !== 'correct');
  const breakdown = (attempt.categoryBreakdown || []).map((row) => `<tr><td>${esc(row.cat)}</td><td>${row.total}</td><td>${row.answered}</td><td>${row.correct}</td><td>${row.wrong}</td></tr>`).join('');
  const reviewCards = pending.length
    ? pending.map((r) => `<article class="card mock-review-card" data-mock-review="${esc(r.id)}" data-review-status="${esc(r.status)}">
        <div class="quiz-qhead">
          <span class="badge ${r.status === 'unanswered' ? 'warn' : 'bad'}">${r.status === 'unanswered' ? 'Unanswered' : 'Wrong'}</span>
          <span class="badge">${esc(r.q.cat)}</span>
          <span class="badge">${esc(r.q.difficulty)}</span>
        </div>
        <h3 class="quiz-q">${esc(r.q.q)}</h3>
        <div class="kv mock-review-answers">
          <span class="k">Your answer</span><span class="v">${esc(r.yourAnswer)}</span>
          <span class="k">Correct answer</span><span class="v"><b>${esc(r.correctAnswer)}</b></span>
        </div>
        <div class="quiz-explain bad"><b>Explanation:</b> ${esc(r.explanation)}</div>
        <a class="btn xs ghost mock-guide-link" href="${esc(r.guideHref)}">Read the guide →</a>
      </article>`).join('')
    : '<div class="inline-note ok-note" data-mock-perfect>All questions answered correctly — nothing to review.</div>';

  return `<div class="mock-page mock-review" data-mock-attempt-review="${esc(attempt.id)}">
    ${trainingNote()}
    <div class="page-head">
      <div>
        <div class="eyebrow">Mock exam scorecard &amp; review</div>
        <h1>${esc(section?.title || attempt.sectionTitle)}</h1>
        <p class="small muted" style="margin-bottom:0">${esc(fmtDateTime(attempt.submittedAt))}${attempt.autoSubmitted ? ' · auto-submitted when the timer ended' : ''} · time taken ${esc(durationLabel(attempt.timeTakenSec))} of ${esc(durationLabel(attempt.durationSec))}</p>
      </div>
      <div class="toolbar">
        ${pending.length ? '<a class="btn sm" href="#training?tab=quiz&view=mistakes" data-mock-revise>Revise these mistakes →</a>' : ''}
        <button type="button" class="btn sm ghost" data-mock-download-txt>Download TXT scorecard</button>
        <button type="button" class="btn sm ghost" data-mock-print>Print scorecard</button>
        <a class="btn sm ghost" href="#mock-exam?view=setup">← Mock exam hall</a>
      </div>
    </div>
    <section class="card mock-result-card" data-mock-result>
      <div class="mock-result-score">
        <div class="score-big" data-mock-score>${attempt.correct}<span> / ${attempt.total}</span></div>
        <div class="small muted">${pctLabel(attempt.scorePct)} score · ${pctLabel(attempt.accuracyPct)} accuracy on answered questions</div>
      </div>
      <div class="mock-result-stats">
        <div class="mock-stat"><span class="small muted">Correct</span><b>${attempt.correct}</b></div>
        <div class="mock-stat"><span class="small muted">Wrong</span><b>${attempt.wrong}</b></div>
        <div class="mock-stat"><span class="small muted">Unanswered</span><b>${attempt.unanswered}</b></div>
        <div class="mock-stat"><span class="small muted">Time taken</span><b>${esc(durationLabel(attempt.timeTakenSec))}</b></div>
      </div>
    </section>
    <section class="card mock-breakdown">
      <h2>Category breakdown</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Category</th><th>Total</th><th>Answered</th><th>Correct</th><th>Wrong</th></tr></thead>
        <tbody>${breakdown}</tbody>
      </table></div>
    </section>
    <h2 class="mock-review-title">Wrong-answer review <span class="small muted">(${pending.length} to review${attempt.unanswered ? `, including ${attempt.unanswered} unanswered` : ''})</span></h2>
    <div class="mock-review-list">${reviewCards}</div>
  </div>`;
}

function notFoundView(id) {
  return `<div class="mock-page">
    ${trainingNote()}
    <div class="page-head"><div><div class="eyebrow">Mock exam scorecard</div><h1>Attempt not found</h1></div></div>
    <div class="card"><p>No mock attempt with ID <code>${esc(id)}</code> is saved on this browser. It may have been cleared by a reset or restore.</p>
      <a class="btn sm" href="#mock-exam?view=setup">Back to mock exam hall</a></div>
  </div>`;
}

export function mockExamPage(params) {
  ensureMockExams();
  const attemptId = params.get('attempt');
  if (attemptId) {
    const attempt = state.mockExams.attempts.find((a) => a.id === attemptId);
    if (!attempt) return { html: notFoundView(attemptId), mount() {} };
    return {
      html: reviewView(attempt),
      mount(root) {
        const current = state.mockExams.attempts.find((a) => a.id === attemptId);
        if (!current) return;
        $('[data-mock-download-txt]', root)?.addEventListener('click', () => {
          const name = `taxpractice-mock-scorecard-${current.sectionId}-${todayISO()}.txt`;
          downloadBlobFile(name, mockScorecardText(current), 'text/plain;charset=utf-8');
          toast(`Mock scorecard downloaded (${name})`);
        });
        $('[data-mock-print]', root)?.addEventListener('click', () => {
          printView(`TaxPractice mock scorecard — ${current.sectionTitle}`, printScorecardHtml(current));
        });
      },
    };
  }

  const view = params.get('view') || '';
  const active = state.mockExams.active;
  if (active && view !== 'setup') return runViewPage(active);
  return setupPage(active);
}

function setupPage(active) {
  return {
    html: setupView(active),
    mount(root) {
      $$('[data-start-mock]', root).forEach((btn) => btn.addEventListener('click', async () => {
        const sectionId = btn.getAttribute('data-start-mock');
        if (!isMockSectionUnlocked(sectionId)) return;
        const meta = ensureMockExams();
        if (meta.active) {
          const ok = await confirmDialog(
            'A mock exam is already in progress. Starting a fresh attempt will discard the active one and its timer.',
            { title: 'Replace active mock exam?', okText: 'Start new mock' },
          );
          if (!ok) return;
        }
        if (ensureMockExams().active) return;
        const started = buildMockAttempt({ sectionId, nowMs: Date.now() });
        ensureMockExams().active = started;
        save();
        toast(`${sectionById(sectionId).title} started — ${sectionById(sectionId).durationMin} minutes on the clock`);
        if (location.hash === '#mock-exam') refresh(); else location.hash = '#mock-exam';
      }));
    },
  };
}

function runViewPage(active) {
  return {
    html: runView(active),
    mount(root) {
      const activeNow = ensureMockExams().active;
      if (!activeNow || activeNow.id !== active.id) { refresh(); return undefined; }
      let stopped = false;
      let submitting = false;
      let timerId = null;
      const cleanup = () => {
        stopped = true;
        if (timerId) { clearInterval(timerId); timerId = null; }
      };
      const finalize = (autoSubmitted) => {
        if (stopped || submitting) return;
        const meta = ensureMockExams();
        const current = meta.active;
        if (!current || current.id !== active.id) return;
        submitting = true;
        cleanup();
        const attempt = submitMockAttempt(current, { nowMs: Date.now(), autoSubmitted });
        meta.attempts.push(attempt);
        if (meta.attempts.length > MOCK_ATTEMPT_LIMIT) meta.attempts = meta.attempts.slice(-MOCK_ATTEMPT_LIMIT);
        meta.active = null;
        save();
        toast(autoSubmitted ? 'Time is up — mock exam submitted automatically' : 'Mock exam submitted');
        const target = `#mock-exam?attempt=${encodeURIComponent(attempt.id)}`;
        if (location.hash === target) refresh(); else location.hash = target;
      };
      const tick = () => {
        if (stopped) return;
        const remaining = remainingSeconds(activeNow, Date.now());
        const clock = $('[data-mock-clock]', root);
        if (clock) clock.textContent = formatMockClock(remaining);
        $('[data-mock-timer-box]', root)?.classList.toggle('is-low', remaining <= 60);
        if (remaining <= 0) finalize(true);
      };
      tick();
      if (!stopped && !submitting) {
        timerId = setInterval(tick, 500);
        mountMockHandlers(root, activeNow, finalize, () => stopped);
      }
      return cleanup;
    },
  };
}

function mountMockHandlers(root, active, finalize, isStopped) {
  const total = active.questionIds.length;
  const currentQ = () => {
    const idx = Math.min(total - 1, Math.max(0, Number(active.index) || 0));
    return questionById(active.questionIds[idx]);
  };
  const commit = () => { save(); refresh(); };

  $$('[data-mock-opt]', root).forEach((btn) => btn.addEventListener('click', () => {
    if (isStopped()) return;
    const q = currentQ();
    const value = Number(btn.getAttribute('data-mock-opt'));
    if (!answerMockQuestion(active, q, value, Date.now())) { toast('That option is not valid'); return; }
    commit();
  }));

  $('[data-mock-save-num]', root)?.addEventListener('click', () => {
    if (isStopped()) return;
    const q = currentQ();
    const input = $('#mock-num-input', root);
    const raw = input ? input.value.trim() : '';
    if (raw === '') { toast('Enter a numeric answer first'); input?.focus(); return; }
    if (!answerMockQuestion(active, q, raw, Date.now())) { toast('Enter a valid non-negative rupee amount'); input?.focus(); return; }
    commit();
  });

  $('[data-mock-clear]', root)?.addEventListener('click', () => {
    if (isStopped()) return;
    const q = currentQ();
    if (active.answers && active.answers[q.id]) delete active.answers[q.id];
    commit();
  });

  $('[data-mock-prev]', root)?.addEventListener('click', () => {
    if (isStopped()) return;
    active.index = Math.max(0, (Number(active.index) || 0) - 1);
    commit();
  });
  $('[data-mock-next]', root)?.addEventListener('click', () => {
    if (isStopped()) return;
    active.index = Math.min(total - 1, (Number(active.index) || 0) + 1);
    commit();
  });

  $$('[data-mock-goto]', root).forEach((btn) => btn.addEventListener('click', () => {
    if (isStopped()) return;
    const idx = Number(btn.getAttribute('data-mock-goto'));
    if (!Number.isInteger(idx) || idx < 0 || idx >= total) return;
    active.index = idx;
    commit();
  }));

  $('[data-mock-submit]', root)?.addEventListener('click', async () => {
    if (isStopped()) return;
    const left = total - answeredCount(active);
    if (left > 0) {
      const ok = await confirmDialog(
        `You still have ${left} unanswered question${left === 1 ? '' : 's'}. Submit the mock exam now? Unanswered questions score zero.`,
        { title: 'Submit mock exam?', okText: 'Submit exam' },
      );
      if (!ok) return;
    }
    finalize(false);
  });
}

export { mockScorecardText };
