import { state, save } from '../store.js';
import { esc, $, $$, toast, confirmDialog } from '../ui.js';
import { refresh, trainingShell } from './common.js';
import {
  QUIZ_CATEGORIES, QUIZ_QUESTIONS, QUIZ_PAPERS, questionsByCategory, questionsByPaper,
  quizStats, recordAnswer, questionById, paperById, paperProgress, isValidAnswer,
} from './quiz-data.js';
import { FAQ_ITEMS, searchFaq } from './learn-data.js';

function ensureQuiz() {
  if (!state.quiz || typeof state.quiz !== 'object') state.quiz = {};
  if (!state.quiz.answered || typeof state.quiz.answered !== 'object') state.quiz.answered = {};
  if (!Array.isArray(state.quiz.sessions)) state.quiz.sessions = [];
}

const subTabs = (view) => `<div class="sub-tabs" role="navigation" aria-label="Question bank sections">
  <a class="sub-tab ${view === 'practice' ? 'active' : ''}" href="#training?tab=quiz">Multiple-choice quiz <span class="count">${QUIZ_QUESTIONS.length}</span></a>
  <a class="sub-tab ${view === 'faq' ? 'active' : ''}" href="#training?tab=quiz&view=faq">FAQ <span class="count">${FAQ_ITEMS.length}</span></a>
</div>`;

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
  const pct = s.total ? Math.round((s.attempted / s.total) * 100) : 0;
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
      <div class="quiz-score" id="quiz-score" aria-live="polite">${scoreHtml(questions)}</div>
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
      const paintScore = () => { score.innerHTML = scoreHtml(activeQuestions); };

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
// FAQ
// ---------------------------------------------------------------------------
function faqHtml(items, query) {
  if (!items.length) {
    return `<div class="empty"><div class="empty-icon">∅</div><p>No FAQ matches “${esc(query)}”.</p>
      <a class="btn sm ghost" href="#training?tab=quiz&view=faq">Clear search</a></div>`;
  }
  const searching = Boolean(String(query || '').trim());
  return items.map((f) => `<details class="faq-item"${searching ? ' open' : ''}>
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
  const view = params.get('view') === 'faq' ? 'faq' : 'practice';
  const inner = view === 'faq' ? faqView(params) : practiceView(params);
  const body = inner.html;
  const baseMount = inner.mount;
  return {
    html: trainingShell(params, view === 'faq' ? 'Question Bank & FAQ' : 'Question Bank', body, { active: 'quiz' }),
    mount(root) { baseMount?.(root); },
  };
}
