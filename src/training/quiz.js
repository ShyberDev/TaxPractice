import { state, save } from '../store.js';
import { esc, $, $$, toast, confirmDialog } from '../ui.js';
import { refresh, trainingShell } from './common.js';
import {
  QUIZ_CATEGORIES, QUIZ_QUESTIONS, QUIZ_PAPERS, questionsByCategory, questionsByPaper,
  quizStats, recordAnswer, questionById, paperById, paperProgress, isValidAnswer, isAnswerCorrect,
} from './quiz-data.js';
import { deriveMistakes, answerLabel, correctAnswerLabel } from './revision-data.js';
import { FAQ_ITEMS, searchFaq } from './learn-data.js';
import { quizContent, faqContent, normalizeLang, guideTitle } from '../i18n.js';
import {
  isQuestionUnlocked, questionRequirement, isPaperUnlocked, paperRequirement,
  lockPanelHtml, isTeacherUnlocked,
} from './progression.js';

const lang = () => normalizeLang(state.lang);

function ensureQuiz() {
  if (!state.quiz || typeof state.quiz !== 'object') state.quiz = {};
  if (!state.quiz.answered || typeof state.quiz.answered !== 'object') state.quiz.answered = {};
  if (!Array.isArray(state.quiz.sessions)) state.quiz.sessions = [];
}

function ensureRevision() {
  if (!state.revision || typeof state.revision !== 'object' || Array.isArray(state.revision)) {
    state.revision = { cleared: {} };
  }
  if (!state.revision.cleared || typeof state.revision.cleared !== 'object' || Array.isArray(state.revision.cleared)) {
    state.revision.cleared = {};
  }
  return state.revision;
}

function revisionContext() {
  ensureQuiz();
  const revision = ensureRevision();
  return {
    answered: state.quiz.answered,
    mockAttempts: Array.isArray(state.mockExams?.attempts) ? state.mockExams.attempts : [],
    cleared: revision.cleared,
  };
}

function currentMistakes() {
  return deriveMistakes(revisionContext());
}

const subTabs = (view) => {
  const mistakes = currentMistakes();
  return `<div class="sub-tabs" role="navigation" aria-label="Question bank sections">
  <a class="sub-tab ${view === 'practice' ? 'active' : ''}" href="#training?tab=quiz">Multiple-choice quiz <span class="count">${QUIZ_QUESTIONS.length}</span></a>
  <a class="sub-tab ${view === 'mistakes' ? 'active' : ''}" href="#training?tab=quiz&view=mistakes">Mistakes <span class="count" data-mistakes-count>${mistakes.openCount}</span></a>
  <a class="sub-tab ${view === 'faq' ? 'active' : ''}" href="#training?tab=quiz&view=faq">FAQ <span class="count">${FAQ_ITEMS.length}</span></a>
</div>`;
};

// ---------------------------------------------------------------------------
// MCQ and numeric practice
// ---------------------------------------------------------------------------
const PAGE_SIZE = 40;

function optionsHtml(q, entry) {
  return q.options.map((opt, i) => {
    if (!entry) {
      return `<button type="button" class="quiz-opt" data-opt="${i}"><span class="opt-key">${'ABCD'[i]}</span><span>${esc(opt)}</span></button>`;
    }
    const isAnswer = i === q.answer;
    const isChosen = i === entry.chosen;
    const cls = isAnswer ? 'is-correct' : isChosen ? 'is-wrong' : '';
    const mark = isAnswer ? '✓' : isChosen ? '✗' : '';
    return `<div class="quiz-opt ${cls}" aria-disabled="true"><span class="opt-key">${'ABCD'[i]}</span><span>${esc(opt)}</span>${mark ? `<span class="opt-mark" aria-hidden="true">${mark}</span>` : ''}</div>`;
  }).join('');
}

function numericHtml(q, entry) {
  const unit = q.unit === '%' ? '%' : q.unit === '₹' ? '₹' : '';
  const val = entry ? esc(String(entry.chosen)) : '';
  const disabled = entry ? ' disabled' : '';
  return `<div class="quiz-numeric">
    <label class="small muted" for="num-${esc(q.id)}">Your answer${unit ? ` (${unit})` : ''}</label>
    <div class="quiz-num-row">
      ${unit === '₹' ? '<span class="quiz-unit" aria-hidden="true">₹</span>' : ''}
      <input id="num-${esc(q.id)}" type="number" inputmode="decimal" step="any" min="0" data-num-input value="${val}"${disabled} aria-label="Numeric answer">
      ${unit === '%' ? '<span class="quiz-unit" aria-hidden="true">%</span>' : ''}
      <button type="button" class="btn sm" data-num-check${entry ? ' disabled' : ''}>Check</button>
    </div>
    <div class="small" data-num-feedback aria-live="polite">${entry ? `Expected ₹${Number(q.answer).toLocaleString('en-IN')} (tolerance ±₹${q.tolerance || 0}).` : `Enter a rupee amount. Tolerance ±₹${q.tolerance || 0} for rounding.`}</div>
  </div>`;
}

function cardHtml(q, number, entry) {
  if (!isQuestionUnlocked(q)) {
    const req = questionRequirement(q);
    return `<article class="card quiz-card is-locked" data-qcard="${esc(q.id)}" data-locked="true">
      <div class="quiz-qhead">
        <span class="qnum">Q${number}</span>
        <span class="badge warn">🔒 Locked</span>
        <span class="badge">${esc(q.cat)}</span>
        <span class="badge">${esc(q.difficulty)}</span>
      </div>
      <p class="lock-line">${req && !isTeacherUnlocked() ? `🔒 Complete the guide first: <a href="#training?tab=learn&topic=${esc(req.id)}">${esc(guideTitle(req, lang()))}</a>` : '🔒 Locked'}</p>
    </article>`;
  }
  q = quizContent(q, lang());
  const explain = entry
    ? `<div class="quiz-explain ${entry.correct ? 'ok' : 'bad'}"><b>${entry.correct ? '✓ Correct.' : '✗ Not quite.'}</b> ${esc(q.explain)} <a class="small" href="#training?tab=learn&topic=${esc(q.topicId)}">Read the guide →</a></div>`
    : '';
  const body = q.type === 'number'
    ? numericHtml(q, entry)
    : `<div class="quiz-opts" role="group" aria-label="Answer options">${optionsHtml(q, entry)}</div>`;
  return `<article class="card quiz-card" data-qcard="${esc(q.id)}" data-qtype="${esc(q.type || 'mcq')}">
    <div class="quiz-qhead">
      <span class="qnum">Q${number}</span>
      <span class="badge">${esc(q.cat)}</span>
      <span class="badge">${esc(q.difficulty)}</span>
      ${q.paper ? `<span class="badge">${esc((paperById(q.paper) || {}).title || q.paper)}</span>` : ''}
      ${entry ? `<span class="badge ${entry.correct ? 'ok' : 'bad'}">${entry.correct ? 'Correct' : 'Incorrect'}</span>` : ''}
    </div>
    <h3 class="quiz-q">${esc(q.q)}</h3>
    ${body}
    ${explain}
  </article>`;
}

function papersHtml(activePaper) {
  const cards = QUIZ_PAPERS.map((p) => {
    const pr = paperProgress(p.id, state.quiz.answered);
    const active = activePaper === p.id;
    if (!isPaperUnlocked(p.id)) {
      const req = paperRequirement(p.id);
      return `<div class="quiz-paper is-locked" data-paper-locked="${esc(p.id)}" aria-disabled="true">
        <span class="small muted">${esc(p.category)} · ${p.count} Qs</span>
        <b>🔒 ${esc(p.title)}</b>
        <span class="small muted">Locked · finish all ${esc(p.category)} guides (${req ? `${req.done}/${req.total}` : '0/0'} done) to unlock this paper.</span>
      </div>`;
    }
    return `<a class="quiz-paper ${active ? 'active' : ''}" href="#training?tab=quiz&paper=${encodeURIComponent(p.id)}" ${active ? 'aria-current="true"' : ''}>
      <span class="small muted">${esc(p.category)} · ${p.count} Qs</span>
      <b>${esc(p.title)} ${pr.complete ? '<span aria-label="complete">✓</span>' : ''}</b>
      <span class="meter" aria-hidden="true"><span style="width:${pr.pct}%"></span></span>
      <span class="small muted">${pr.attempted}/${pr.total} answered${pr.attempted ? ` · ${pr.correct} correct` : ''}</span>
    </a>`;
  }).join('');
  return `<div class="quiz-papers" role="group" aria-label="Practice papers">
    <a class="quiz-paper ${!activePaper ? 'active' : ''}" href="#training?tab=quiz" ${!activePaper ? 'aria-current="true"' : ''}>
      <span class="small muted">Question bank</span><b>All questions</b>
      <span class="small muted">${QUIZ_QUESTIONS.length} questions across every topic</span>
    </a>${cards}</div>`;
}

function scoreHtml(questions) {
  const s = quizStats(questions, state.quiz.answered);
  const sessions = (state.quiz.sessions || []).slice(-3).reverse();
  const mistakes = currentMistakes();
  const pct = s.total ? Math.round((s.attempted / s.total) * 100) : 0;
  const revise = mistakes.openCount > 0
    ? `<div class="quiz-revise-row"><a class="quiz-revise-link" href="#training?tab=quiz&view=mistakes" data-revise-mistakes>Revise ${mistakes.openCount} mistake${mistakes.openCount === 1 ? '' : 's'} →</a></div>`
    : '';
  return `<div class="quiz-score-top">
      <div>
        <div class="score-big">${s.correct}<span> / ${s.total}</span></div>
        <div class="small muted">correct${s.attempted ? ` · ${s.attempted} answered · ${s.scorePct}% accuracy` : ' · not started yet'}</div>
      </div>
      <button type="button" class="btn xs ghost" data-reset-quiz>Reset progress</button>
    </div>
    <div class="meter" aria-hidden="true"><span style="width:${pct}%"></span></div>
    <div class="small muted" style="margin-top:6px">${s.total && s.remaining === 0
      ? `Set complete — all ${s.total} answered. ${s.correct === s.total ? 'Perfect score!' : `Review the explanations for the ${s.correct === 1 ? 'one' : s.wrong} you missed.`}`
      : `${s.remaining} question${s.remaining === 1 ? '' : 's'} left in this set`}</div>
    ${revise}
    ${sessions.length ? `<div class="quiz-sessions small muted">Recent completed sets: ${sessions.map((x) => `<span>${esc(x.name || x.cat)} — ${x.correct}/${x.total}</span>`).join(' · ')}</div>` : ''}`;
}

function practiceView(params) {
  ensureQuiz();
  const paperParam = params.get('paper');
  const paper = paperParam ? paperById(paperParam) : null;
  const paperId = paper ? paper.id : '';
  const cat = !paper && QUIZ_CATEGORIES.includes(params.get('cat')) ? params.get('cat') : 'All';
  const questions = paper ? questionsByPaper(paperId) : questionsByCategory(cat);
  const catHref = (c) => `#training?tab=quiz${c === 'All' ? '' : `&cat=${encodeURIComponent(c)}`}`;
  if (paper && !isPaperUnlocked(paper.id)) {
    const req = paperRequirement(paper.id);
    const lockedHtml = lockPanelHtml({
      title: 'Practice paper locked',
      message: `Finish all guides in ${paper.category} first (${req ? `${req.done}/${req.total}` : '0/0'} done). Then this paper opens.`,
      actionHref: `#training?tab=learn&cat=${encodeURIComponent(paper.category)}`,
      actionLabel: `Open ${paper.category} guides`,
      backHref: '#training?tab=quiz',
      backLabel: 'Back to Question Bank',
    });
    return { html: `${subTabs('practice')}${lockedHtml}`, mount() {} };
  }
  const shown = questions.slice(0, PAGE_SIZE);
  const cards = shown.map((q, i) => cardHtml(q, i + 1, state.quiz.answered[q.id])).join('');
  const emptyPaper = paperParam && !paper
    ? '<div class="empty"><p>That practice paper was not found.</p><a class="btn sm ghost" href="#training?tab=quiz">Clear paper filter</a></div>'
    : '';

  return {
    html: `${subTabs('practice')}
    <div class="quiz-hero">
      <div>
        <div class="eyebrow">Question Bank · ${QUIZ_QUESTIONS.length} questions · ${QUIZ_PAPERS.length} practice papers</div>
        <h2>Test your tax knowledge, one answer at a time.</h2>
        <p class="small muted" style="margin-bottom:0">Choose a practice paper or the full bank. Pick an option, or enter a number for the numerical questions, and get the explanation immediately. Every answer is saved on this browser; each explanation links to the guide that covers it.</p>
      </div>
      <div class="quiz-score" id="quiz-score" aria-live="polite">${scoreHtml(questions.filter(isQuestionUnlocked))}</div>
    </div>
    <h3 class="quiz-subhead">Practice papers</h3>
    ${papersHtml(paperId)}
    <div class="chip-row quiz-cats" role="group" aria-label="Filter questions by topic">
      ${['All', ...QUIZ_CATEGORIES].map((c) => `<a class="chip ${!paper && c === cat ? 'active' : ''}${paper ? ' is-dim' : ''}" href="${catHref(c)}">${esc(c)}</a>`).join('')}
    </div>
    <div class="card learn-tools quiz-tools">
      <form id="quiz-search-form" class="learn-search" role="search">
        <input id="quiz-search" type="search" placeholder="Search questions, options or explanations…" aria-label="Search quiz questions" autocomplete="off">
        <button class="btn sm" type="submit">Search</button>
      </form>
      ${paper ? `<div class="small muted" style="margin-top:8px">Practice paper: <b>${esc(paper.title)}</b> — ${esc(paper.description)} <a href="#training?tab=quiz">Clear paper</a></div>` : ''}
    </div>
    ${emptyPaper}
    <div class="quiz-list" id="quiz-list" data-paper="${esc(paperId)}" data-cat="${esc(cat)}">${cards}</div>
    <div class="quiz-more" id="quiz-more">${questions.length > shown.length ? `<button type="button" class="btn sm ghost" data-show-more>Show 20 more (${questions.length - shown.length} hidden)</button>` : ''}</div>`,
    mount(root) {
      const list = $('#quiz-list', root);
      const score = $('#quiz-score', root);
      const more = $('#quiz-more', root);
      const searchInput = $('#quiz-search', root);
      const searchForm = $('#quiz-search-form', root);
      if (!list || !score) return;
      let visible = shown.length;
      let filter = '';
      let activeQuestions = questions.slice();
      const paintScore = () => {
        score.innerHTML = scoreHtml(activeQuestions.filter(isQuestionUnlocked));
        const tabCount = $('[data-mistakes-count]', root);
        if (tabCount) tabCount.textContent = String(currentMistakes().openCount);
      };

      const paintList = () => {
        const q2 = String(filter || '').trim().toLowerCase();
        activeQuestions = questions.filter((q) => !q2 || [q.q, q.explain, ...(q.options || [])].join(' ').toLowerCase().includes(q2));
        const page = activeQuestions.slice(0, visible);
        list.innerHTML = page.length
          ? page.map((q, i) => cardHtml(q, i + 1, state.quiz.answered[q.id])).join('')
          : `<div class="empty"><p>No question matches “${esc(filter)}”.</p></div>`;
        if (more) more.innerHTML = activeQuestions.length > page.length
          ? `<button type="button" class="btn sm ghost" data-show-more>Show 20 more (${activeQuestions.length - page.length} hidden)</button>`
          : '';
        paintScore();
      };

      searchForm?.addEventListener('submit', (e) => { e.preventDefault(); filter = searchInput?.value || ''; visible = PAGE_SIZE; paintList(); });
      searchInput?.addEventListener('input', () => { filter = searchInput.value; visible = PAGE_SIZE; paintList(); });

      more?.addEventListener('click', (e) => {
        if (!e.target.closest('[data-show-more]')) return;
        visible += 20;
        paintList();
      });

      const answerQuestion = (q, card, value) => {
        const before = quizStats(activeQuestions, state.quiz.answered);
        const entry = recordAnswer(state.quiz.answered, q, value);
        if (!entry) return false;
        const after = quizStats(activeQuestions, state.quiz.answered);
        if (after.total > 0 && after.remaining === 0 && before.remaining > 0) {
          const label = paper ? paper.title : cat;
          state.quiz.sessions.push({ at: new Date().toISOString(), cat: paper ? paper.category : cat, name: label, paper: paperId || undefined, total: after.total, correct: after.correct, attempted: after.attempted });
          if (state.quiz.sessions.length > 20) state.quiz.sessions = state.quiz.sessions.slice(-20);
          toast(`Set complete — ${after.correct}/${after.total} correct${after.correct === after.total ? ' · perfect score!' : ''}`);
        }
        save();
        const number = activeQuestions.indexOf(q) + 1;
        card.outerHTML = cardHtml(q, number, entry);
        paintScore();
        return true;
      };

      list.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-opt]');
        if (btn) {
          const card = btn.closest('[data-qcard]');
          const q = card && questionById(card.dataset.qcard);
          if (!q) return;
          answerQuestion(q, card, Number(btn.dataset.opt));
          return;
        }
        const check = e.target.closest('[data-num-check]');
        if (check) {
          const card = check.closest('[data-qcard]');
          const q = card && questionById(card.dataset.qcard);
          const input = card && $('[data-num-input]', card);
          const fb = card && $('[data-num-feedback]', card);
          if (!q || !input) return;
          const raw = input.value.trim();
          const num = Number(raw);
          if (raw === '' || !Number.isFinite(num) || num < 0 || !isValidAnswer(q, num)) {
            if (fb) { fb.textContent = 'Enter a valid number (0 or more).'; fb.className = 'small lab-wrong'; }
            input.focus();
            return;
          }
          answerQuestion(q, card, num);
          return;
        }
      });

      score.addEventListener('click', async (e) => {
        if (!e.target.closest('[data-reset-quiz]')) return;
        if (!(await confirmDialog('Reset all quiz answers and completed-set history? Your Learning Hub progress is not affected.', { okText: 'Reset answers', title: 'Reset quiz progress' }))) return;
        state.quiz.answered = {};
        state.quiz.sessions = [];
        save();
        refresh();
        toast('Quiz progress reset');
      });
    },
  };
}

// ---------------------------------------------------------------------------
// Mistake review & revision
// ---------------------------------------------------------------------------
function revisionSourcesHtml(item) {
  const badges = [];
  if (item.quizWrong) badges.push('<span class="badge" data-rev-source="quiz">Question Bank</span>');
  if (item.mockWrong) {
    badges.push(`<span class="badge warn" data-rev-source="mock">Mock exam · ${item.mockStatus === 'unanswered' ? 'unanswered' : 'wrong'}</span>`);
  }
  return badges.join('');
}

function revisionSummaryInner(derived) {
  const note = derived.openCount
    ? `${derived.weakTopics.length} weak topic${derived.weakTopics.length === 1 ? '' : 's'} detected from open mistakes.`
    : derived.totalCount
      ? 'Every collected mistake is resolved in revision.'
      : 'No mistakes collected yet.';
  return `<div class="revision-stat-row">
      <div class="revision-stat"><span class="small muted">Open to revise</span><b data-rev-stat="open">${derived.openCount}</b></div>
      <div class="revision-stat"><span class="small muted">Resolved in revision</span><b data-rev-stat="resolved">${derived.resolvedCount}</b></div>
    </div>
    <div class="small muted revision-summary-note">${note}</div>`;
}

function revisionTopicsHtml(derived, topic) {
  if (!derived.weakTopics.length) return '';
  const allHref = '#training?tab=quiz&view=mistakes';
  const chips = [`<a class="chip ${topic ? '' : 'active'}" href="${allHref}" ${topic ? '' : 'aria-current="true"'}>All <span class="chip-n">${derived.openCount}</span></a>`];
  for (const t of derived.weakTopics) {
    const active = topic === t.cat;
    chips.push(`<a class="chip ${active ? 'active' : ''}" href="${allHref}&topic=${encodeURIComponent(t.cat)}" data-rev-topic="${esc(t.cat)}" ${active ? 'aria-current="true"' : ''}>${esc(t.cat)} <span class="chip-n">${t.count}</span></a>`);
  }
  return `<div class="chip-row revision-topics" role="group" aria-label="Filter mistakes by weak topic">${chips.join('')}</div>`;
}

function revisionResolvedHtml(derived) {
  if (!derived.resolvedCount) return '';
  const rows = derived.resolved.map((item) => {
    const tq = quizContent(item.q, lang());
    return `<div class="revision-resolved-row" data-rev-resolved-item="${esc(item.id)}">
      <div class="revision-resolved-main">
        <div class="quiz-qhead"><span class="badge ok">Resolved</span><span class="badge">${esc(item.cat)}</span>${revisionSourcesHtml(item)}</div>
        <b>${esc(tq.q)}</b>
        <div class="small muted">Correct answer: ${esc(correctAnswerLabel(tq))}</div>
      </div>
      <a class="btn xs ghost" href="${esc(item.guideHref)}">Read the guide →</a>
    </div>`;
  }).join('');
  return `<details class="card revision-resolved" data-rev-resolved>
    <summary>Resolved in revision <span class="badge ok">${derived.resolvedCount}</span></summary>
    <p class="small muted">These were corrected while revising. Your original quiz answers and mock history are unchanged; a new wrong answer or mock miss will reopen the question.</p>
    <div class="revision-resolved-list">${rows}</div>
  </details>`;
}

function revisionQueueLabel(derived, topic) {
  if (derived.totalCount === 0) return '';
  if (derived.openCount === 0) return '0 open';
  if (!topic) return `${derived.openCount} open`;
  const count = derived.open.filter((item) => item.cat === topic).length;
  if (!count) return `0 in ${topic} · ${derived.openCount} open total`;
  return `${count} in ${topic} · ${derived.openCount} open total`;
}

function revisionOptionsHtml(q, state) {
  if (!state) {
    return `<div class="quiz-opts" role="group" aria-label="Answer options">${q.options.map((opt, i) => `<button type="button" class="quiz-opt" data-rev-opt="${i}"><span class="opt-key">${'ABCD'[i]}</span><span>${esc(opt)}</span></button>`).join('')}</div>`;
  }
  return `<div class="quiz-opts" role="group" aria-label="Answer options">${q.options.map((opt, i) => {
    const isAnswer = i === q.answer;
    const isChosen = i === state.chosen;
    const cls = isAnswer ? 'is-correct' : isChosen ? 'is-wrong' : '';
    const mark = isAnswer ? '✓' : isChosen ? '✗' : '';
    return `<div class="quiz-opt ${cls}" aria-disabled="true"><span class="opt-key">${'ABCD'[i]}</span><span>${esc(opt)}</span>${mark ? `<span class="opt-mark" aria-hidden="true">${mark}</span>` : ''}</div>`;
  }).join('')}</div>`;
}

function revisionNumericHtml(q, state) {
  const unit = q.unit === '%' ? '%' : q.unit === '₹' ? '₹' : '';
  const disabled = state ? ' disabled' : '';
  const value = state ? esc(String(state.value ?? '')) : '';
  return `<div class="quiz-numeric">
    <label class="small muted" for="rev-num-${esc(q.id)}">Your answer${unit ? ` (${unit})` : ''}</label>
    <div class="quiz-num-row">
      ${unit === '₹' ? '<span class="quiz-unit" aria-hidden="true">₹</span>' : ''}
      <input id="rev-num-${esc(q.id)}" type="number" inputmode="decimal" step="any" min="0" data-rev-num-input value="${value}"${disabled} aria-label="Numeric answer">
      ${unit === '%' ? '<span class="quiz-unit" aria-hidden="true">%</span>' : ''}
      <button type="button" class="btn sm" data-rev-num-check${disabled}>Check</button>
    </div>
    <div class="small muted" data-rev-num-hint>Enter a rupee amount.${q.tolerance ? ` Tolerance ±₹${esc(String(q.tolerance))} for rounding.` : ''}</div>
  </div>`;
}

function revisionAnswerHtml(q, state) {
  q = quizContent(q, lang());
  return q.type === 'number' ? revisionNumericHtml(q, state) : revisionOptionsHtml(q, state);
}

function revisionFeedbackHtml(q, item, state) {
  if (!state) return '';
  q = quizContent(q, lang());
  if (state.correct) {
    return `<div class="quiz-explain ok" data-rev-feedback-kind="correct"><b>✓ Correct — marked as resolved in revision.</b> ${esc(q.explain)}
      <div class="revision-links"><span class="small">Your original quiz score and mock history stay unchanged.</span><a class="small" href="${esc(item.guideHref)}">Read the guide →</a></div>
    </div>`;
  }
  return `<div class="quiz-explain bad" data-rev-feedback-kind="wrong"><b>✗ Not quite.</b> Your answer: ${esc(answerLabel(q, state.chosen))}. Correct answer: <b>${esc(correctAnswerLabel(q))}</b>. ${esc(q.explain)}
    <div class="revision-links"><button type="button" class="btn xs ghost" data-rev-retry>Try again</button><a class="small" href="${esc(item.guideHref)}">Read the guide →</a></div>
  </div>`;
}

function revisionCardHtml(item) {
  const q = quizContent(item.q, lang());
  return `<article class="card revision-card" data-rev-card="${esc(item.id)}" data-rev-cat="${esc(item.cat)}" data-rev-type="${esc(q.type || 'mcq')}" data-rev-key="${esc(item.eventKey)}" data-rev-result="open">
    <div class="quiz-qhead">
      <span class="badge">${esc(item.cat)}</span>
      <span class="badge">${esc(item.difficulty)}</span>
      ${revisionSourcesHtml(item)}
    </div>
    <h3 class="quiz-q">${esc(q.q)}</h3>
    <div data-rev-answer>${revisionAnswerHtml(q, null)}</div>
    <div class="revision-feedback" data-rev-feedback aria-live="polite"></div>
  </article>`;
}

function revisionEmptyHtml(derived, topic, filteredOpen) {
  if (derived.totalCount === 0) {
    return `<div class="empty revision-empty" data-rev-empty="none">
      <div class="empty-icon" aria-hidden="true">✓</div>
      <h3>No mistakes to review yet</h3>
      <p>Answer some Question Bank questions or take a mock exam. Any wrong or unanswered question will collect here for revision.</p>
      <div class="toolbar revision-empty-actions"><a class="btn sm" href="#training?tab=quiz">Open Question Bank</a><a class="btn sm ghost" href="#mock-exam">Take a mock exam</a></div>
    </div>`;
  }
  if (derived.openCount === 0) {
    return `<div class="empty revision-empty" data-rev-empty="caught-up">
      <div class="empty-icon" aria-hidden="true">✓</div>
      <h3>All caught up</h3>
      <p>You have resolved all ${derived.resolvedCount} collected mistake${derived.resolvedCount === 1 ? '' : 's'} in revision. Your original quiz and mock records are unchanged — a new wrong answer or mock miss will bring the question back.</p>
      <div class="toolbar revision-empty-actions"><a class="btn sm" href="#training?tab=quiz">Practise more questions</a><a class="btn sm ghost" href="#mock-exam">Take a mock exam</a></div>
    </div>`;
  }
  if (topic && filteredOpen.length === 0) {
    return `<div class="empty revision-empty" data-rev-empty="filter">
      <div class="empty-icon" aria-hidden="true">∅</div>
      <h3>Nothing matching this topic filter</h3>
      <p>No open mistakes in ${esc(topic)} right now. ${derived.openCount} open mistake${derived.openCount === 1 ? '' : 's'} ${derived.openCount === 1 ? 'remains' : 'remain'} in other topics.</p>
      <div class="toolbar revision-empty-actions"><a class="btn sm ghost" href="#training?tab=quiz&view=mistakes">Show all mistakes</a></div>
    </div>`;
  }
  return '';
}

function revisionQueueHtml(derived, topic) {
  const filteredOpen = topic ? derived.open.filter((item) => item.cat === topic) : derived.open;
  if (derived.totalCount === 0 || derived.openCount === 0 || filteredOpen.length === 0) {
    return revisionEmptyHtml(derived, topic, filteredOpen);
  }
  return filteredOpen.map(revisionCardHtml).join('');
}

function revisionView(params) {
  const rawTopic = params.get('topic') || '';
  const topic = QUIZ_CATEGORIES.includes(rawTopic) ? rawTopic : '';
  const derived = currentMistakes();
  return {
    html: `${subTabs('mistakes')}
    <div class="quiz-hero revision-hero">
      <div>
        <div class="eyebrow">Mistake review &amp; revision</div>
        <h2>Retry wrong answers until they stick.</h2>
        <p class="small muted" style="margin-bottom:0">Wrong Question Bank answers and mock exam misses collect here automatically. Answer each card once correctly to mark it revised — your original quiz accuracy, XP and mock attempt history stay unchanged.</p>
      </div>
      <div class="quiz-score revision-score" id="rev-summary" aria-live="polite">${revisionSummaryInner(derived)}</div>
    </div>
    <div id="rev-chips">${revisionTopicsHtml(derived, topic)}</div>
    <div id="rev-resolved-wrap">${revisionResolvedHtml(derived)}</div>
    <div class="revision-queue-head">
      <h3>Revision queue <span class="small muted" data-rev-open-label>${esc(revisionQueueLabel(derived, topic))}</span></h3>
      <span class="small muted">The latest quiz answer and latest mock attempt containing a question decide what stays open.</span>
    </div>
    <div class="revision-list" id="rev-list">${revisionQueueHtml(derived, topic)}</div>`,
    mount(root) {
      const list = $('#rev-list', root);
      const summary = $('#rev-summary', root);
      const chips = $('#rev-chips', root);
      const resolvedWrap = $('#rev-resolved-wrap', root);
      const openLabel = $('[data-rev-open-label]', root);
      if (!list) return;

      const refreshMeta = () => {
        const next = currentMistakes();
        if (summary) summary.innerHTML = revisionSummaryInner(next);
        if (chips) chips.innerHTML = revisionTopicsHtml(next, topic);
        if (resolvedWrap) resolvedWrap.innerHTML = revisionResolvedHtml(next);
        if (openLabel) openLabel.textContent = revisionQueueLabel(next, topic);
        const tabCount = $('[data-mistakes-count]', root);
        if (tabCount) tabCount.textContent = String(next.openCount);
        return next;
      };

      const itemFor = (card) => currentMistakes().items.find((item) => item.id === card?.dataset.revCard) || null;

      const showState = (card, q, item, state) => {
        const answer = $('[data-rev-answer]', card);
        const feedback = $('[data-rev-feedback]', card);
        if (answer) answer.innerHTML = revisionAnswerHtml(q, state);
        if (feedback) feedback.innerHTML = revisionFeedbackHtml(q, item, state);
        card.dataset.revResult = state.correct ? 'correct' : 'wrong';
        if (state.correct) {
          card.classList.add('is-resolved');
          card.dataset.revResolved = 'true';
          const head = $('.quiz-qhead', card);
          if (head && !$('[data-rev-resolved-badge]', head)) {
            head.insertAdjacentHTML('beforeend', '<span class="badge ok" data-rev-resolved-badge>Resolved</span>');
          }
        }
      };

      const submitAnswer = (card, q, item, state) => {
        showState(card, q, item, state);
        if (!state.correct) {
          $('[data-rev-retry]', card)?.focus();
          return;
        }
        const revision = ensureRevision();
        revision.cleared[item.id] = item.eventKey;
        save();
        const next = refreshMeta();
        toast(next.openCount === 0
          ? 'Mistake resolved — all caught up in revision'
          : `Mistake resolved — ${next.openCount} still open`);
      };

      const checkNumeric = (card, q, item) => {
        const input = $('[data-rev-num-input]', card);
        const hint = $('[data-rev-num-hint]', card);
        if (!input) return;
        const raw = input.value.trim();
        const num = Number(raw);
        if (raw === '' || !Number.isFinite(num) || num < 0 || !isValidAnswer(q, num)) {
          if (hint) {
            hint.textContent = 'Enter a valid number (0 or more).';
            hint.className = 'small revision-hint-error';
          }
          input.focus();
          return;
        }
        submitAnswer(card, q, item, { chosen: num, value: raw, correct: isAnswerCorrect(q, num) });
      };

      list.addEventListener('click', (e) => {
        const retry = e.target.closest('[data-rev-retry]');
        if (retry) {
          const card = retry.closest('[data-rev-card]');
          const item = itemFor(card);
          if (!card || !item) return;
          const answer = $('[data-rev-answer]', card);
          const feedback = $('[data-rev-feedback]', card);
          if (answer) answer.innerHTML = revisionAnswerHtml(item.q, null);
          if (feedback) feedback.innerHTML = '';
          card.dataset.revResult = 'open';
          $('[data-rev-opt], [data-rev-num-input]', card)?.focus();
          return;
        }
        const opt = e.target.closest('[data-rev-opt]');
        if (opt) {
          const card = opt.closest('[data-rev-card]');
          const item = itemFor(card);
          if (!card || !item) return;
          const chosen = Number(opt.dataset.revOpt);
          submitAnswer(card, item.q, item, { chosen, correct: isAnswerCorrect(item.q, chosen) });
          return;
        }
        const check = e.target.closest('[data-rev-num-check]');
        if (check) {
          const card = check.closest('[data-rev-card]');
          const item = itemFor(card);
          if (!card || !item) return;
          checkNumeric(card, item.q, item);
        }
      });

      list.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        const input = e.target.closest('[data-rev-num-input]');
        if (!input) return;
        e.preventDefault();
        const card = input.closest('[data-rev-card]');
        const item = itemFor(card);
        if (card && item) checkNumeric(card, item.q, item);
      });
    },
  };
}

// ---------------------------------------------------------------------------
// FAQ
// ---------------------------------------------------------------------------
function faqHtml(items, query) {
  const tr = items.map((f) => faqContent(f, FAQ_ITEMS.indexOf(f), lang()));
  if (!tr.length) {
    return `<div class="empty"><div class="empty-icon">∅</div><p>No FAQ matches “${esc(query)}”.</p>
      <a class="btn sm ghost" href="#training?tab=quiz&view=faq">Clear search</a></div>`;
  }
  const searching = Boolean(String(query || '').trim());
  return tr.map((f) => `<details class="faq-item"${searching ? ' open' : ''}>
    <summary><span class="badge">${esc(f.topic)}</span><span class="faq-q">${esc(f.q)}</span></summary>
    <div class="faq-a"><p style="margin:0">${esc(f.a)}</p></div>
  </details>`).join('');
}

function faqView(params) {
  return {
    html: `${subTabs('faq')}
    <div class="card learn-tools">
      <div class="card-title-row" style="margin-bottom:8px"><h2 style="margin:0">Frequently asked questions</h2><span class="muted small" id="faq-count">${FAQ_ITEMS.length} answers</span></div>
      <form id="faq-form" class="learn-search" role="search">
        <span class="search-ico" aria-hidden="true">⌕</span>
        <input id="faq-search" type="search" placeholder="Search the FAQ — try &quot;TRN&quot;, &quot;PF ceiling&quot;, &quot;ITR-U&quot;, &quot;TAN&quot;…" aria-label="Search frequently asked questions" autocomplete="off">
        <button class="btn sm" type="submit">Search</button>
      </form>
    </div>
    <div class="faq-list" id="faq-list">${faqHtml(FAQ_ITEMS, '')}</div>
    <div class="card" style="margin-top:14px">
      <h3 style="margin-bottom:6px">Still have a question?</h3>
      <p class="small muted" style="margin:0 0 10px">Read the full guide in the Learning Hub, or raise a practice help request from the <a href="#support">Help &amp; Support</a> page.</p>
      <div class="toolbar"><a class="btn sm" href="#training?tab=learn">Open Learning Hub</a><a class="btn sm ghost" href="#training?tab=quiz">Try the quiz</a></div>
    </div>`,
    mount(root) {
      const input = $('#faq-search', root);
      const list = $('#faq-list', root);
      const count = $('#faq-count', root);
      const form = $('#faq-form', root);
      if (!input || !list) return;
      const paint = () => {
        const items = searchFaq(input.value);
        list.innerHTML = faqHtml(items, input.value);
        if (count) count.textContent = input.value.trim() ? `${items.length} of ${FAQ_ITEMS.length} answers match` : `${FAQ_ITEMS.length} answers`;
      };
      form?.addEventListener('submit', (e) => { e.preventDefault(); paint(); });
      input.addEventListener('input', paint);
    },
  };
}

export function quizPage(params) {
  const rawView = params.get('view');
  const view = rawView === 'faq' ? 'faq' : rawView === 'mistakes' ? 'mistakes' : 'practice';
  const inner = view === 'faq' ? faqView(params) : view === 'mistakes' ? revisionView(params) : practiceView(params);
  const body = inner.html;
  const baseMount = inner.mount;
  return {
    html: trainingShell(params, view === 'faq' ? 'Question Bank & FAQ' : 'Question Bank', body, { active: 'quiz' }),
    mount(root) { baseMount?.(root); },
  };
}
