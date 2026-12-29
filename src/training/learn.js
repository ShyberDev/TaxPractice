import { state, save } from '../store.js';
import { todayISO, niceDate } from '../calc.js';
import { esc, $, $$, toast, table } from '../ui.js';
import { refresh, trainingShell, ensureArrays } from './common.js';
import {
  LEARN_CATEGORIES, LEARN_TOPICS, topicById, searchTopics, learnProgress, checklistDone,
  GLOSSARY_TERMS, glossarySearch, glossaryGroups,
} from './learn-data.js';
import { QUIZ_PAPERS, paperById } from './quiz-data.js';
import { isGuideUnlocked, guideRequirement, lockPanelHtml, isTeacherUnlocked } from './progression.js';
import {
  guideTitle, glossaryTerm, uiText, normalizeLang, languageNative, isEnglish, langAttrs,
  guideContent, glossaryContent, hasContent,
} from '../i18n.js';

const lang = () => normalizeLang(state.lang);
const L = (key, vars) => uiText(key, lang(), vars);
const A = () => langAttrs(lang());

function ensureLearn() {
  ensureArrays();
  if (!state.learn || typeof state.learn !== 'object') state.learn = {};
  if (!state.learn.learned || typeof state.learn.learned !== 'object') state.learn.learned = {};
  if (!state.learn.checks || typeof state.learn.checks !== 'object') state.learn.checks = {};
}

function topicCard(t, learned) {
  const title = guideTitle(t, lang());
  const tg = guideContent(t, lang());
  const showEnglish = !isEnglish(lang()) && title !== t.title;
  const unlocked = isGuideUnlocked(t.id);
  const req = unlocked ? null : guideRequirement(t.id);
  const locked = !unlocked;
  return `<article class="topic-card ${locked ? 'is-locked' : ''}" data-topic-card="${esc(t.id)}" data-cat="${esc(t.category)}" data-locked="${locked ? 'true' : 'false'}">
    <div class="topic-top">
      <span class="topic-ico" aria-hidden="true">${locked ? '🔒' : esc(t.icon)}</span>
      <span class="badge">${esc(t.category)}</span>
      ${learned ? `<span class="badge ok">${esc(L('card.studied'))}</span>` : locked ? '<span class="badge warn topic-lock-badge">Locked</span>' : ''}
    </div>
    <h3><a href="#training?tab=learn&topic=${esc(t.id)}"${A()}>${esc(title)}</a></h3>
    ${showEnglish ? `<div class="small muted topic-en-title">${esc(t.title)}</div>` : ''}
    <p class="small muted topic-summary">${esc(tg.summary)}</p>
    ${locked && req ? `<p class="small topic-lock-req">🔒 Complete first: <a href="#training?tab=learn&topic=${esc(req.id)}">${esc(guideTitle(req, lang()))}</a></p>` : ''}
    <div class="topic-meta small muted">
      <span>${esc(t.level)}</span><span>·</span><span>${esc(L('card.readMins', { n: t.readMins }))}</span><span>·</span><span>${esc(L('card.documents', { n: t.documents.length }))}</span>
    </div>
    <div><a class="btn sm ${locked ? 'ghost' : 'soft'}" href="#training?tab=learn&topic=${esc(t.id)}">${locked ? '🔒 Locked' : esc(L('card.readGuide'))}</a></div>
  </article>`;
}

function gridHtml(topics) {
  if (!topics.length) {
    return `<div class="empty" style="grid-column:1/-1">
      <div class="empty-icon">∅</div>
      <p>${esc(L('hub.empty'))}</p>
      <button type="button" class="btn sm ghost" data-clear-learn>${esc(L('hub.clear'))}</button>
    </div>`;
  }
  return topics.map((t) => topicCard(t, Boolean(state.learn.learned[t.id]))).join('');
}

function hubPage(params) {
  ensureLearn();
  const learned = state.learn.learned;
  const progress = learnProgress(learned);
  const initialCat = LEARN_CATEGORIES.includes(params.get('cat')) ? params.get('cat') : 'All';
  const initialQ = params.get('q') || '';
  const matches = searchTopics(initialQ, initialCat);
  const cats = ['All', ...LEARN_CATEGORIES];

  const body = `
    <div class="learn-hero">
      <div>
        <div class="eyebrow">${esc(L('hub.eyebrow', { n: LEARN_TOPICS.length }))}</div>
        <h2${A()}>${esc(L('hub.title'))}</h2>
        <p>${esc(L('hub.intro'))}</p>
      </div>
      <div class="learn-progress-card">
        <div class="small muted" style="text-transform:uppercase;letter-spacing:.08em;font-weight:700;font-size:10.5px">${esc(L('hub.progress'))}</div>
        <div class="learn-progress-num">${progress.done}<span> / ${esc(L('hub.studiedOf', { done: progress.total, total: progress.total }).replace(String(progress.total), '').trim())}</span></div>
        <div class="meter" aria-hidden="true"><span style="width:${progress.pct}%"></span></div>
        <div class="small muted">${progress.pct}% complete · ${progress.done === 0 ? 'mark a guide as studied to start' : progress.pct === 100 ? 'every guide studied — well done!' : 'keep going!'}</div>
      </div>
    </div>

    <div class="card learn-tools">
      <form id="learn-filter-form" class="learn-search" role="search">
        <span class="search-ico" aria-hidden="true">⌕</span>
        <input id="learn-search" type="search" placeholder="${esc(L('hub.searchPlaceholder'))}" value="${esc(initialQ)}" aria-label="Search learning guides" autocomplete="off">
        <button class="btn sm" type="submit">${esc(L('hub.search'))}</button>
      </form>
      <div class="chip-row" id="learn-cats" role="group" aria-label="Filter by topic">
        ${cats.map((c) => `<button type="button" class="chip ${c === initialCat ? 'active' : ''}" data-learn-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
      <div class="small muted" id="learn-count" aria-live="polite">${esc(L('hub.shown', { n: matches.length }))}${!isTeacherUnlocked() ? ' · 🔒 Finish a guide to unlock the next one in that path.' : ' · Teacher unlock is ON — every stage is open.'}</div>
    </div>

    <div class="grid three learn-grid" id="learn-grid">${gridHtml(matches)}</div>

    <div class="card" style="margin-top:14px">
      <h3 style="margin-bottom:6px">${esc(L('hub.howTitle'))}</h3>
      <ol class="small" style="margin:8px 0 0 18px;line-height:1.9">
        <li><b>Search or pick a category</b> to find a guide — every guide lists documents, key facts, due dates and common mistakes.</li>
        <li><b>Open a guide</b> and tick the documents in the checklist as you collect them. Your ticks are saved on this browser.</li>
        <li><b>Mark the guide as studied</b> to fill your progress bar, then jump to the linked practice module or answer questions in the <a href="#training?tab=quiz">Question Bank</a>.</li>
      </ol>
      <div class="toolbar" style="margin-top:10px"><a class="btn soft sm" href="#training?tab=learn&view=glossary">${esc(L('hub.glossaryBtn', { n: GLOSSARY_TERMS.length }))}</a><a class="btn ghost sm" href="#training?tab=quiz">Question Bank</a></div>
      <p class="muted small" style="margin:10px 0 0">Study notes compiled from publicly available tax-compliance guides; personal and firm details have been removed. Figures are learning notes only — always check the current Act, Rules and official notifications before real-world use.</p>
    </div>`;

  return trainingShell(params, 'Learning Hub', body, { active: 'learn' });
}

function mountHub(root) {
  const grid = $('#learn-grid', root);
  const input = $('#learn-search', root);
  const form = $('#learn-filter-form', root);
  const count = $('#learn-count', root);
  const chips = $$('[data-learn-cat]', root);
  if (!grid || !input) return;
  let cat = chips.find((c) => c.classList.contains('active'))?.dataset.learnCat || 'All';
  const paint = () => {
    const list = searchTopics(input.value, cat);
    grid.innerHTML = gridHtml(list);
    if (count) count.textContent = !isEnglish(lang())
      ? L('hub.shown', { n: list.length })
      : `${list.length} guide${list.length === 1 ? '' : 's'} shown${cat !== 'All' ? ` in ${cat}` : ''}${input.value.trim() ? ` for “${input.value.trim()}”` : ''}`;
  };
  form?.addEventListener('submit', (e) => { e.preventDefault(); paint(); });
  input.addEventListener('input', paint);
  chips.forEach((chip) => chip.addEventListener('click', () => {
    cat = chip.dataset.learnCat;
    chips.forEach((c) => c.classList.toggle('active', c === chip));
    paint();
  }));
  grid.addEventListener('click', (e) => {
    if (!e.target.closest('[data-clear-learn]')) return;
    input.value = '';
    cat = 'All';
    chips.forEach((c) => c.classList.toggle('active', c.dataset.learnCat === 'All'));
    paint();
    input.focus();
  });
  paint();
}

// ---------------------------------------------------------------------------
// Guide detail
// ---------------------------------------------------------------------------
function sectionBlockHtml(b, i) {
  if (!b || typeof b !== 'object') return '';
  const title = b.title ? `<h3 class="guide-block-title">${esc(b.title)}</h3>` : '';
  switch (b.t) {
    case 'p':
      return `<div class="guide-block">${title}<p>${esc(b.text || '')}</p></div>`;
    case 'ul':
      return `<div class="guide-block">${title}<ul>${(Array.isArray(b.items) ? b.items : []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
    case 'table': {
      const hs = Array.isArray(b.headers) ? b.headers : [];
      const rows = Array.isArray(b.rows) ? b.rows : [];
      return `<div class="guide-block">${title}<div class="guide-table-wrap table-wrap"><table class="itable"><thead><tr>${hs.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${(Array.isArray(r) ? r : [r]).map((c) => `<td>${esc(String(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
    }
    case 'note':
      return `<div class="guide-block"><div class="inline-note ok-note">${title}<div class="small">${esc(b.text || '')}</div></div></div>`;
    case 'example':
      return `<div class="guide-block guide-example">${title}<ol>${(Array.isArray(b.steps) ? b.steps : []).map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>`;
    case 'formula':
      return `<div class="guide-block guide-formula">${title}${(Array.isArray(b.lines) ? b.lines : []).map((l) => `<div class="guide-formula-line">${esc(l)}</div>`).join('')}</div>`;
    case 'compare': {
      const l = b.left || {}, r = b.right || {};
      return `<div class="guide-block">${title}<div class="guide-compare">
        <div class="guide-compare-col"><h4>${esc(l.title || '')}</h4><ul>${(l.items || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div class="guide-compare-col"><h4>${esc(r.title || '')}</h4><ul>${(r.items || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      </div></div>`;
    }
    default:
      return '';
  }
}

function sectionsHtml(t) {
  const sections = Array.isArray(t.sections) ? t.sections : [];
  if (!sections.length) return '';
  const toc = sections.length >= 3
    ? `<nav class="guide-toc" aria-label="Guide contents"><b class="small">${esc(L('detail.onThisPage'))}</b><ol>${sections.map((b, i) => `<li><a href="#sec-${i}">${esc(b.title || `Part ${i + 1}`)}</a></li>`).join('')}</ol></nav>`
    : '';
  const blocks = sections.map((b, i) => `<section class="guide-section" id="sec-${i}">${sectionBlockHtml(b, i)}</section>`).join('');
  return `<div class="card guide-sections"><div class="card-title-row"><h2>${esc(L('detail.guide'))}</h2><span class="muted small">${esc(L('detail.sections', { n: sections.length }))}</span></div>${toc}${blocks}</div>`;
}

function relatedLinksHtml(t) {
  const labs = Array.isArray(t.relatedLabs) ? t.relatedLabs : [];
  const papers = (Array.isArray(t.relatedPapers) ? t.relatedPapers : []).map((id) => paperById(id)).filter(Boolean);
  if (!labs.length && !papers.length) return '';
  return `<div class="card guide-related">
    <h3 style="margin-bottom:8px">Practise this guide</h3>
    ${labs.length ? `<div class="small muted" style="margin-bottom:4px">Practice Labs</div><div class="toolbar" style="margin-bottom:8px">${labs.map((id) => `<a class="btn soft sm" href="#training?tab=labs&lab=${encodeURIComponent(id)}">${esc(id.replace(/-/g, ' '))} →</a>`).join('')}</div>` : ''}
    ${papers.length ? `<div class="small muted" style="margin-bottom:4px">Question papers</div><div class="toolbar">${papers.map((p) => `<a class="btn ghost sm" href="#training?tab=quiz&paper=${encodeURIComponent(p.id)}">${esc(p.title)} →</a>`).join('')}</div>` : ''}
  </div>`;
}

function docChecklistHtml(t, checks) {
  if (!t.documents.length) return '<p class="muted small">No documents listed for this guide.</p>';
  return `<div class="check-list">${t.documents.map((d, i) => {
    const on = Boolean(checks[i]);
    return `<label class="check-item ${on ? 'done' : ''}">
      <input type="checkbox" data-check-doc="${i}" ${on ? 'checked' : ''}>
      <span class="check-box" aria-hidden="true">✓</span>
      <span><b>${esc(d.name)}</b>${d.note ? `<span class="check-note">${esc(d.note)}</span>` : ''}</span>
    </label>`;
  }).join('')}</div>`;
}

function detailPage(params, t) {
  ensureLearn();
  const title = guideTitle(t, lang());
  const tg = guideContent(t, lang());
  const learnedAt = state.learn.learned[t.id] || '';
  const checks = state.learn.checks[t.id] || {};
  const totalDocs = t.documents.length;
  const doneDocs = checklistDone(checks);
  if (state.learn.lastTopic !== t.id) { state.learn.lastTopic = t.id; save(); }
  const related = LEARN_TOPICS.filter((x) => x.category === t.category && x.id !== t.id).slice(0, 4);

  const factsHtml = tg.facts.length
    ? table(['Point', 'What to remember'], tg.facts.map(([k, v]) => [`<b>${esc(k)}</b>`, esc(v)]))
    : '';
  const dueHtml = tg.dueDates.length
    ? table(['Action / Return', 'When'], tg.dueDates.map((d) => [esc(d.what), esc(d.when)]))
    : '';
  const mistakesHtml = tg.mistakes.length
    ? `<div class="mistake-list">${tg.mistakes.map((m) => `<div class="mistake-row"><span class="mistake-x" aria-hidden="true">✗</span><div><b>${esc(m.mistake)}</b><div class="muted small">${esc(m.result)}</div></div></div>`).join('')}</div>`
    : '';

  const body = `
    <div class="page-head" style="margin-bottom:12px">
      <div>
        <div class="muted small">Learning Hub › ${esc(t.category)} › guide</div>
        ${!isEnglish(lang()) && title !== t.title ? `<div class="small muted" data-guide-en-title>${esc(L('detail.englishTitle', { title: t.title }))}</div>` : ''}
        <div class="topic-meta small muted" style="margin-top:6px">
          <span class="badge">${esc(t.category)}</span>
          <span class="badge">${esc(t.level)}</span>
          <span>${t.readMins} min read</span>
          ${learnedAt ? `<span class="badge ok">Studied ${esc(niceDate(learnedAt))}</span>` : ''}
        </div>
      </div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=learn">${esc(L('detail.allGuides'))}</a></div>
    </div>
    ${!isEnglish(lang()) && !hasContent(lang()) ? `<p class="inline-note small muted" data-lang-note>${esc(L('detail.langNote', { language: languageNative(lang()) }))}</p>` : ''}

    <div class="grid split">
      <div class="guide-main">
        <div class="card">
          <p style="margin:0;font-size:15px;color:var(--ink)">${esc(tg.summary)}</p>
          ${Array.isArray(t.tags) && t.tags.length ? `<div class="chip-row" style="margin-top:10px">${t.tags.map((tag) => `<span class="chip">${esc(tag)}</span>`).join('')}</div>` : ''}
        </div>

        ${sectionsHtml(tg)}

        ${(Array.isArray(tg.practice) && tg.practice.length) ? `<div class="card"><div class="card-title-row"><h2>${esc(L('detail.quickPractice'))}</h2><span class="muted small">${tg.practice.length} questions</span></div>${tg.practice.map((p) => `<details class="faq-item"><summary><span class="faq-q">${esc(p.q)}</span></summary><div class="faq-a"><p style="margin:0">${esc(p.a)}</p></div></details>`).join('')}</div>` : ''}

        <div class="card" id="guide-documents">
          <div class="card-title-row"><h2>${esc(L('detail.documentsTitle'))}</h2><span class="muted small" id="doc-progress">${esc(L('detail.collected', { done: doneDocs, total: totalDocs }))}</span></div>
          <p class="small muted" style="margin-top:0">Tick each item as you arrange it — ticks are saved to your student account on this browser.</p>
          ${docChecklistHtml(tg, checks)}
        </div>

        ${factsHtml ? `<div class="card"><div class="card-title-row"><h2>${esc(L('detail.keyFacts'))}</h2><span class="muted small">${tg.facts.length} points</span></div>${factsHtml}</div>` : ''}
        ${dueHtml ? `<div class="card"><div class="card-title-row"><h2>${esc(L('detail.dueDates'))}</h2><span class="muted small">${tg.dueDates.length} dates</span></div>${dueHtml}</div>` : ''}
        ${mistakesHtml ? `<div class="card"><div class="card-title-row"><h2>${esc(L('detail.mistakes'))}</h2><span class="muted small">Consequences</span></div>${mistakesHtml}</div>` : ''}
        ${tg.notes?.length ? `<div class="card"><h2>${esc(L('detail.goodToKnow'))}</h2><ul class="note-list">${tg.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
      </div>

      <div class="guide-side" style="display:grid;gap:14px">
        <div class="card">
          <h3 style="margin-bottom:8px">${esc(L('detail.progress'))}</h3>
          <div id="study-status">${learnedAt
            ? `<div class="inline-note ok-note" style="margin:0 0 10px">You marked this guide as studied on <b>${esc(niceDate(learnedAt))}</b>.</div>`
            : '<p class="small muted" style="margin-top:0">Mark this guide as studied when you have finished reading and ticking the checklist.</p>'}</div>
          <div class="toolbar">
            ${learnedAt
              ? `<button type="button" class="btn ghost sm" data-unmark-learned>${esc(L('detail.unmark'))}</button>`
              : `<button type="button" class="btn" data-mark-learned>${esc(L('detail.markStudied'))}</button>`}
          </div>
        </div>

        ${tg.practice && !Array.isArray(tg.practice) ? `<div class="card practice-card">
          <div class="eyebrow">Practise it</div>
          <h3 style="margin-bottom:6px">${esc(tg.practice.label)}</h3>
          <p class="small muted">${esc(tg.practice.hint)}</p>
          <a class="btn" href="#training?tab=${esc(tg.practice.tab)}">Open practice module →</a>
        </div>` : ''}

        ${relatedLinksHtml(t)}

        <div class="card">
          <div class="eyebrow">${esc(L('detail.testYourself'))}</div>
          <h3 style="margin-bottom:6px">Question Bank · ${esc(t.category)}</h3>
          <p class="small muted">Answer multiple-choice questions with instant explanations, or read the FAQ.</p>
          <div class="toolbar">
            <a class="btn soft sm" href="#training?tab=quiz&cat=${encodeURIComponent(t.category)}">${esc(t.category)} questions</a>
            <a class="btn ghost sm" href="#training?tab=quiz&view=faq">FAQ</a>
          </div>
        </div>

        ${related.length ? `<div class="card">
          <h3 style="margin-bottom:8px">${esc(L('detail.moreIn', { cat: t.category }))}</h3>
          <div class="related-list">${related.map((r) => `<a href="#training?tab=learn&topic=${esc(r.id)}"${A()}><span aria-hidden="true">${esc(r.icon)}</span>${esc(guideTitle(r, lang()))}</a>`).join('')}</div>
        </div>` : ''}
      </div>
    </div>

    <p class="muted small" style="margin-top:14px">Study note — verify all rates, limits and forms with the current law and official notifications. Training simulation only: never use real portal credentials here.</p>`;

  return trainingShell(params, title, body, { active: 'learn', titleAttrs: A() });
}

function mountDetail(root, t) {
  const checks = { ...(state.learn.checks[t.id] || {}) };
  root.addEventListener('change', (e) => {
    const box = e.target.closest('[data-check-doc]');
    if (!box) return;
    const i = Number(box.dataset.checkDoc);
    if (box.checked) checks[i] = true; else delete checks[i];
    state.learn.checks[t.id] = checks;
    save();
    box.closest('.check-item')?.classList.toggle('done', box.checked);
    const prog = $('#doc-progress', root);
    if (prog) prog.textContent = L('detail.collected', { done: checklistDone(checks), total: t.documents.length });
  });
  $('[data-mark-learned]', root)?.addEventListener('click', () => {
    state.learn.learned[t.id] = todayISO();
    save();
    toast(`“${guideTitle(t, lang())}” marked as studied`);
    refresh();
  });
  $('[data-unmark-learned]', root)?.addEventListener('click', () => {
    delete state.learn.learned[t.id];
    save();
    toast('Studied mark removed');
    refresh();
  });
}

function glossaryCardHtml(term) {
  const name = glossaryTerm(term, lang());
  const gc = glossaryContent(term, lang());
  const showEnglish = !isEnglish(lang()) && name !== term.term;
  return `<article class="glossary-card" data-term="${esc(term.id)}">
    <div class="glossary-head"><div><h3${A()}>${esc(name)}</h3>${showEnglish ? `<div class="small muted" data-term-en>${esc(term.term)}</div>` : ''}</div><span class="badge">${esc(term.group)}</span></div>
    <p>${esc(gc.definition)}</p>
    <div class="glossary-example"><b>${esc(L('glossary.example'))}</b> ${esc(gc.example)}</div>
    <div class="small muted"><b>${esc(L('glossary.doubleEntry'))}</b> ${esc(gc.doubleEntry)}</div>
  </article>`;
}

function glossaryView(params) {
  const groups = glossaryGroups();
  const body = `
    <div class="page-head" style="margin-bottom:12px">
      <div><div class="muted small">Learning Hub › Accounting glossary</div><h2${A()}>${esc(L('glossary.title'))}</h2>
      <p class="small muted">${esc(L('glossary.intro', { n: GLOSSARY_TERMS.length }))}</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=learn">${esc(L('detail.allGuides'))}</a></div>
    </div>
    ${!isEnglish(lang()) && !hasContent(lang()) ? `<p class="inline-note small muted" data-lang-note>${esc(L('glossary.langNote', { language: languageNative(lang()) }))}</p>` : ''}
    <div class="card learn-tools">
      <form id="glossary-form" class="learn-search" role="search">
        <input id="glossary-search" type="search" placeholder="${esc(L('glossary.searchPlaceholder'))}" aria-label="Search glossary terms" autocomplete="off">
        <button class="btn sm" type="submit">${esc(L('hub.search'))}</button>
      </form>
      <div class="chip-row glossary-letters" id="glossary-letters" role="group" aria-label="Filter by letter">
        <button type="button" class="chip active" data-letter="All">All</button>
        ${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((l) => `<button type="button" class="chip" data-letter="${l}">${l}</button>`).join('')}
      </div>
      <div class="chip-row glossary-groups" id="glossary-groups" role="group" aria-label="Filter by Tally group">
        <button type="button" class="chip active" data-group="All">${esc(L('glossary.allGroups'))}</button>
        ${groups.map((g) => `<button type="button" class="chip" data-group="${esc(g)}">${esc(g)}</button>`).join('')}
      </div>
      <div class="small muted" id="glossary-count" aria-live="polite">${esc(L('glossary.terms', { n: GLOSSARY_TERMS.length }))}</div>
    </div>
    <div class="glossary-grid" id="glossary-grid">${GLOSSARY_TERMS.map(glossaryCardHtml).join('')}</div>`;
  return {
    html: trainingShell(params, 'Accounting Glossary', body, { active: 'learn' }),
    mount(root) {
      const input = $('#glossary-search', root);
      const grid = $('#glossary-grid', root);
      const count = $('#glossary-count', root);
      const form = $('#glossary-form', root);
      if (!input || !grid) return;
      let letter = 'All', group = 'All';
      const paint = () => {
        const list = glossarySearch(input.value, letter, group);
        grid.innerHTML = list.length ? list.map(glossaryCardHtml).join('') : `<div class="empty"><p>${esc(L('glossary.empty'))}</p></div>`;
        if (count) count.textContent = L('glossary.shown', { n: list.length, total: GLOSSARY_TERMS.length });
      };
      form?.addEventListener('submit', (e) => { e.preventDefault(); paint(); });
      input.addEventListener('input', paint);
      $$('[data-letter]', root).forEach((btn) => btn.addEventListener('click', () => {
        letter = btn.dataset.letter;
        $$('[data-letter]', root).forEach((b) => b.classList.toggle('active', b === btn));
        paint();
      }));
      $$('[data-group]', root).forEach((btn) => btn.addEventListener('click', () => {
        group = btn.dataset.group;
        $$('[data-group]', root).forEach((b) => b.classList.toggle('active', b === btn));
        paint();
      }));
    },
  };
}

export function learnPage(params) {
  if (params.get('view') === 'glossary') return glossaryView(params);
  const id = params.get('topic');
  const t = id ? topicById(id) : null;
  if (!id) return { html: hubPage(params), mount: mountHub };
  if (!t) {
    return {
      html: trainingShell(params, 'Learning Hub', `<div class="card"><h2 style="margin-top:0">Guide not found</h2>
        <p class="modal-msg">There is no guide with that name. Pick a topic from the Learning Hub.</p>
        <div class="toolbar"><a class="btn" href="#training?tab=learn">← All guides</a></div></div>`, { active: 'learn' }),
      mount() {},
    };
  }
  if (!isGuideUnlocked(t.id)) {
    const req = guideRequirement(t.id);
    const title = guideTitle(t, lang());
    const actionHref = req ? `#training?tab=learn&topic=${encodeURIComponent(req.id)}` : '#training?tab=learn';
    const actionLabel = req ? `Open: ${guideTitle(req, lang())}` : 'Open Learning Hub';
    const body = `<div class="page-head" style="margin-bottom:12px"><div><div class="muted small">Learning Hub › ${esc(t.category)} › guide</div><h2${A()}>${esc(title)}</h2></div><div class="toolbar"><a class="btn ghost" href="#training?tab=learn">${esc(L('detail.allGuides'))}</a></div></div>
      ${lockPanelHtml({
        title: 'Guide locked',
        message: req ? `Complete “${guideTitle(req, lang())}” first. Then this guide opens. Each completed guide unlocks the next guide in the same path.` : 'Finish the earlier guide in this path to unlock this guide.',
        actionHref,
        actionLabel,
        backHref: '#training?tab=learn',
        backLabel: 'View learning paths',
      })}`;
    return { html: trainingShell(params, title, body, { active: 'learn', titleAttrs: A() }), mount() {} };
  }
  return { html: detailPage(params, t), mount: (root) => mountDetail(root, t) };
}
