// Practice Labs: catalogue and typed lab renderers.
// All lab progress lives in state.labs.attempts and never changes business data.

import { state, save } from '../store.js';
import { todayISO, fmtINR } from '../calc.js';
import { esc, $, $$, badge, toast, confirmDialog } from '../ui.js';
import { trainingShell, ensureLabs } from './common.js';
import { LABS, CATEGORIES, labById } from './tutor/labs/catalog.js';
import { labSummary, caseScore, answersMatch, isLabCompleted, labMarkCompleted } from './lab-progress.js';
import { GLOSSARY_TERMS, glossarySearch, glossaryGroups } from './learn-data.js';
import { XP_RULES } from '../gamification.js';
import { labContent, normalizeLang, guideTitle } from '../i18n.js';
import { isLabUnlocked, labRequirement, lockPanelHtml } from './progression.js';

const lang = () => normalizeLang(state.lang);

const LOADERS = {
  'itr1-cases': () => import('./tutor/labs/itr1-cases.js'),
  'house-property': () => import('./tutor/labs/house-property.js'),
  'deductions': () => import('./tutor/labs/deductions.js'),
  'capital-gains': () => import('./tutor/labs/capital-gains.js'),
  'capital-gains-calculator': () => import('./tutor/labs/capital-gains-calculator.js'),
  'tax-calculator': () => import('./tutor/labs/tax-calculator.js'),
  'house-property-calculator': () => import('./tutor/labs/house-property-calculator.js'),
  'gst-practice-workbook': () => import('./tutor/labs/gst-practice-workbook.js'),
  'gst-exam-problems': () => import('./tutor/labs/gst-exam-problems.js'),
  'gst-registration-drill': () => import('./tutor/labs/gst-registration-drill.js'),
  'itr-portal-registration': () => import('./tutor/labs/itr-portal-registration.js'),
  'ais-lab': () => import('./tutor/labs/ais-lab.js'),
  'tds-calculator': () => import('./tutor/labs/tds-calculator.js'),
  'compliance-checker': () => import('./tutor/labs/compliance-checker.js'),
  'tally-vouchers': () => import('./tutor/labs/tally-vouchers.js'),
  'bank-vouchers': () => import('./tutor/labs/bank-vouchers.js'),
  'painting-final-accounts': () => import('./tutor/labs/painting-final-accounts.js'),
  'gst-invoice-accounting': () => import('./tutor/labs/gst-invoice-accounting.js'),
  'depreciation-adjustments': () => import('./tutor/labs/depreciation-adjustments.js'),
};

export function ensureLabAttempt(labId) {
  const labs = ensureLabs();
  let a = labs.attempts[labId];
  if (!a || typeof a !== 'object' || Array.isArray(a)) {
    a = { openedAt: todayISO(), updatedAt: new Date().toISOString(), completedAt: '', inputs: {}, cases: {}, progress: {} };
    labs.attempts[labId] = a;
  }
  if (!a.inputs || typeof a.inputs !== 'object') a.inputs = {};
  if (!a.cases || typeof a.cases !== 'object') a.cases = {};
  if (!a.progress || typeof a.progress !== 'object') a.progress = {};
  if (!a.openedAt) a.openedAt = todayISO();
  return a;
}

export function markCompleted(attempt, when = new Date().toISOString()) {
  labMarkCompleted(attempt, when);
  attempt.updatedAt = when;
  save();
}

export function recordCaseCheck(attempt, caseId, answers, result) {
  attempt.cases[caseId] = {
    answers: { ...(answers || {}) },
    checkedAt: new Date().toISOString(),
    passed: Boolean(result && result.passed),
    score: { correct: (result && result.correct) || 0, total: (result && result.total) || 0 },
    results: (result && result.results) || {},
  };
  attempt.updatedAt = new Date().toISOString();
  if (result && result.passed) markCompleted(attempt);
  save();
}

export function resetLab(labId) {
  const labs = ensureLabs();
  delete labs.attempts[labId];
  save();
}

// ---------------------------------------------------------------------------
// Catalogue
// ---------------------------------------------------------------------------
const LAB_LEVEL = {
  'itr1-cases': 'Beginner', 'house-property': 'Intermediate', 'deductions': 'Intermediate',
  'capital-gains': 'Advanced', 'capital-gains-calculator': 'Intermediate', 'tax-calculator': 'Beginner',
  'house-property-calculator': 'Intermediate', 'gst-practice-workbook': 'Intermediate',
  'gst-exam-problems': 'Advanced', 'gst-registration-drill': 'Beginner',
  'itr-portal-registration': 'Beginner', 'ais-lab': 'Intermediate', 'tds-calculator': 'Beginner',
  'compliance-checker': 'Intermediate', 'tally-vouchers': 'Intermediate', 'bank-vouchers': 'Beginner',
  'painting-final-accounts': 'Advanced', 'gst-invoice-accounting': 'Intermediate',
  'depreciation-adjustments': 'Intermediate', 'accounting-terms': 'Beginner',
};
const LAB_MONO = {
  'Income Tax': 'IT', 'Capital Gains': 'CG', GST: 'GS', 'TDS & TCS': 'TD',
  Accounting: 'AC', Registrations: 'RG', Compliance: 'CO',
};
const LAB_TONE = {
  'Income Tax': 'azure', 'Capital Gains': 'plum', GST: 'emerald', 'TDS & TCS': 'indigo',
  Accounting: 'teal', Registrations: 'amber', Compliance: 'amber',
};
export function labLevel(labId) { return LAB_LEVEL[labId] || 'Beginner'; }
function labXpHint(l) {
  if (l.backend === 'case') return `+${XP_RULES.labCase} XP per passed case`;
  if (l.backend === 'calculator') return `+${XP_RULES.labCalc} XP per saved result`;
  if (l.backend === 'workbook') return `+${XP_RULES.labTopic} XP per checked topic`;
  if (l.backend === 'glossary') return 'Study reference';
  if (l.backend === 'simulator') return `+${XP_RULES.labComplete} XP on completion`;
  return `+${XP_RULES.labWork} XP for correct work`;
}
function labCardHtml(l) {
  const s = labSummary(l, state.labs.attempts[l.id]);
  const lc = labContent(l, lang());
  const unlocked = isLabUnlocked(l.id);
  const req = unlocked ? null : labRequirement(l.id);
  const level = labLevel(l.id);
  const pct = s.completed ? 100 : s.started ? 55 : 0;
  const attrs = `data-lab-card="${esc(l.id)}" data-cat="${esc(l.category)}" data-lab-level="${esc(level)}" data-locked="${unlocked ? 'false' : 'true'}"`;
  const inner = `<div class="lab-card-top">
      <span class="lab-mono" aria-hidden="true">${unlocked ? esc(LAB_MONO[l.category] || 'LB') : '🔒'}</span>
      <span class="lab-level-chip level-${esc(level.toLowerCase())}">${esc(level)}</span>
      ${unlocked ? `<span class="badge ${s.completed ? 'ok' : s.started ? 'warn' : ''}">${esc(s.label)}</span>` : '<span class="badge warn">Locked</span>'}
    </div>
    <div class="lab-card-cat small muted">${esc(l.category)} · ${esc(lc.type)}</div>
    <h3>${unlocked ? esc(lc.title) : `<a href="#training?tab=labs&lab=${encodeURIComponent(l.id)}">🔒 ${esc(lc.title)}</a>`}</h3>
    <p class="small muted">${esc(lc.description)}</p>
    ${!unlocked && req ? `<p class="small topic-lock-req">🔒 Complete first: <a href="#training?tab=learn&topic=${esc(req.id)}">${esc(guideTitle(req, lang()))}</a></p>` : ''}
    <div class="lab-card-meta small muted"><span>${esc(lc.sourceCount)}</span><span>·</span><span>${l.minutes} min</span></div>
    <div class="meter" aria-hidden="true"><span style="width:${pct}%"></span></div>
    <div class="lab-card-foot"><span class="lab-xp">${esc(labXpHint(l))}</span>${unlocked ? '<span class="lab-open">Open lab →</span>' : '<span class="lab-open">Locked</span>'}</div>`;
  if (unlocked) {
    return `<a class="lab-card tone-${esc(LAB_TONE[l.category] || 'azure')}" ${attrs} href="#training?tab=labs&lab=${encodeURIComponent(l.id)}">${inner}</a>`;
  }
  return `<article class="lab-card tone-${esc(LAB_TONE[l.category] || 'azure')} is-locked" ${attrs}>${inner}</article>`;
}

function catalogueHtml() {
  ensureLabs();
  const attempts = state.labs.attempts;
  const started = LABS.filter((l) => labSummary(l, attempts[l.id]).started).length;
  const completed = LABS.filter((l) => labSummary(l, attempts[l.id]).completed).length;
  const cards = LABS.map(labCardHtml).join('');
  const levels = ['Beginner', 'Intermediate', 'Advanced'];
  return {
    html: `<div class="labs-hero">
      <div><div class="eyebrow">Practice Labs · ${LABS.length} labs · premium studio</div><h2>Practise with fictional files, then check your answer.</h2>
      <p class="small muted">Work case files, calculators, workbooks and simulators. Each passed case, saved result or checked topic earns XP once. Your answers and completion stay in this browser and survive book resets.</p></div>
      <div class="card labs-hero-stats"><div class="labs-stat"><b>${started}</b><span>of ${LABS.length}<br>labs started</span></div><div class="labs-stat"><b>${completed}</b><span>of ${LABS.length}<br>labs completed</span></div></div>
    </div>
    <div class="card learn-tools labs-tools">
      <form id="labs-search-form" class="learn-search" role="search">
        <input id="labs-search" type="search" placeholder="Search labs by title, category or type…" aria-label="Search practice labs" autocomplete="off">
        <button class="btn sm" type="submit">Search</button>
      </form>
      <div class="chip-row" id="labs-cats" role="group" aria-label="Filter labs by category">
        <button type="button" class="chip active" data-lab-cat="All">All</button>
        ${CATEGORIES.map((c) => `<button type="button" class="chip" data-lab-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
      <div class="chip-row labs-level-row" role="group" aria-label="Filter labs by level">
        <button type="button" class="chip active" data-lab-level="All">All levels</button>
        ${levels.map((lv) => `<button type="button" class="chip" data-lab-level="${esc(lv)}">${esc(lv)}</button>`).join('')}
      </div>
      <div class="small muted" id="labs-count" aria-live="polite">${LABS.length} labs shown</div>
    </div>
    <div class="labs-grid" id="labs-grid">${cards}</div>`,
    mount(root) {
      const grid = $('#labs-grid', root);
      const input = $('#labs-search', root);
      const form = $('#labs-search-form', root);
      const count = $('#labs-count', root);
      if (!grid || !input) return;
      let cat = 'All';
      let level = 'All';
      const paint = () => {
        const q = input.value.trim().toLowerCase();
        const list = LABS.filter((l) => {
          if (cat !== 'All' && l.category !== cat) return false;
          if (level !== 'All' && labLevel(l.id) !== level) return false;
          if (!q) return true;
          const lc = labContent(l, lang());
          return [l.title, l.description, lc.title, lc.description, l.category, l.type, l.id].join(' ').toLowerCase().includes(q);
        });
        grid.innerHTML = list.length ? list.map(labCardHtml).join('')
          : `<div class="empty" style="grid-column:1/-1"><p>No lab matches your search.</p><button type="button" class="btn sm ghost" data-clear-lab-filter>Clear filters</button></div>`;
        if (count) count.textContent = `${list.length} of ${LABS.length} labs shown`;
      };
      form?.addEventListener('submit', (e) => { e.preventDefault(); paint(); });
      input.addEventListener('input', paint);
      grid.addEventListener('click', (e) => {
        if (!e.target.closest('[data-clear-lab-filter]')) return;
        cat = 'All'; level = 'All'; input.value = '';
        $$('[data-lab-cat]', root).forEach((b) => b.classList.toggle('active', b.dataset.labCat === 'All'));
        $$('[data-lab-level]', root).forEach((b) => b.classList.toggle('active', b.dataset.labLevel === 'All'));
        paint();
      });
      $$('[data-lab-cat]', root).forEach((btn) => btn.addEventListener('click', () => {
        cat = btn.dataset.labCat;
        $$('[data-lab-cat]', root).forEach((b) => b.classList.toggle('active', b === btn));
        paint();
      }));
      $$('[data-lab-level]', root).forEach((btn) => btn.addEventListener('click', () => {
        level = btn.dataset.labLevel;
        $$('[data-lab-level]', root).forEach((b) => b.classList.toggle('active', b === btn));
        paint();
      }));
    },
  };
}

// ---------------------------------------------------------------------------
// Generic field input helpers shared by lab renderers
// ---------------------------------------------------------------------------
function fieldHtml(f, value, attrs = '') {
  const id = esc(f.id);
  const val = value === undefined || value === null ? '' : String(value);
  const help = f.help ? `<div class="small muted lab-help">${esc(f.help)}</div>` : '';
  const type = f.type || 'text';
  if (type === 'select') {
    const opts = Array.isArray(f.options) ? f.options : [];
    return `<div class="lab-field"><label for="f-${id}">${esc(f.label || f.id)}</label>
      <select id="f-${id}" data-input="${id}" ${attrs}>${opts.map((o) => {
        const v = typeof o === 'object' ? o.value : o;
        const lab = typeof o === 'object' ? o.label : o;
        return `<option value="${esc(String(v))}" ${String(v) === val ? 'selected' : ''}>${esc(String(lab))}</option>`;
      }).join('')}</select>${help}</div>`;
  }
  if (type === 'checkbox') {
    return `<div class="lab-field lab-field-check"><label><input type="checkbox" id="f-${id}" data-input="${id}" ${String(val) === 'true' || val === true ? 'checked' : ''} ${attrs}> ${esc(f.label || f.id)}</label>${help}</div>`;
  }
  if (type === 'textarea') {
    return `<div class="lab-field"><label for="f-${id}">${esc(f.label || f.id)}</label><textarea id="f-${id}" rows="3" data-input="${id}" ${attrs}>${esc(val)}</textarea>${help}</div>`;
  }
  const unit = f.unit ? `<span class="lab-unit">${esc(f.unit)}</span>` : '';
  const inputType = type === 'money' || type === 'number' ? 'number' : 'text';
  const step = inputType === 'number' ? 'step="any" inputmode="decimal"' : '';
  return `<div class="lab-field"><label for="f-${id}">${esc(f.label || f.id)}${f.unit ? ` (${esc(f.unit)})` : ''}</label>
    <div class="lab-input-row">${unit}<input id="f-${id}" type="${inputType}" ${step} data-input="${id}" data-kind="${esc(type)}" value="${esc(val)}" ${attrs}>${unit ? '' : ''}</div>${help}</div>`;
}

function readInputs(root, scope) {
  const out = {};
  $$('[data-input]', scope || root).forEach((el) => {
    const k = el.dataset.input;
    if (!k) return;
    if (el.type === 'checkbox') out[k] = el.checked;
    else if (el.dataset.kind === 'number' || el.dataset.kind === 'money') out[k] = el.value === '' ? '' : Number(el.value);
    else out[k] = el.value;
  });
  void root;
  return out;
}

function fmtValue(v, unit) {
  if (typeof v === 'number' && Number.isFinite(v)) return unit === '₹' || unit === undefined ? `₹${Number(v).toLocaleString('en-IN')}` : `${v.toLocaleString('en-IN')}${unit === '%' ? '%' : ''}`;
  return String(v ?? '');
}

// ---------------------------------------------------------------------------
// Backend: glossary
// ---------------------------------------------------------------------------
function glossaryLabHtml(root) {
  const groups = glossaryGroups();
  root.innerHTML = `<div class="card learn-tools">
      <form id="gloss-form" class="learn-search" role="search"><input id="gloss-q" type="search" placeholder="Search accounting terms…" aria-label="Search accounting terms"><button class="btn sm" type="submit">Search</button></form>
      <div class="chip-row">${['All', ...groups].map((g, i) => `<button type="button" class="chip ${i === 0 ? 'active' : ''}" data-ggroup="${esc(g)}">${esc(g)}</button>`).join('')}</div>
      <div class="small muted" id="gloss-count">${GLOSSARY_TERMS.length} terms</div>
    </div>
    <div class="glossary-grid" id="gloss-grid"></div>`;
  const grid = $('#gloss-grid', root);
  const input = $('#gloss-q', root);
  const count = $('#gloss-count', root);
  let group = 'All';
  const paint = () => {
    const list = glossarySearch(input.value, 'All', group);
    grid.innerHTML = list.length ? list.map((t) => `<article class="glossary-card"><div class="glossary-head"><h3>${esc(t.term)}</h3><span class="badge">${esc(t.group)}</span></div><p>${esc(t.definition)}</p><div class="glossary-example"><b>Example:</b> ${esc(t.example)}</div><div class="small muted"><b>Double entry:</b> ${esc(t.doubleEntry)}</div></article>`).join('') : '<div class="empty"><p>No term matches your search.</p></div>';
    if (count) count.textContent = `${list.length} of ${GLOSSARY_TERMS.length} terms shown`;
  };
  $('#gloss-form', root)?.addEventListener('submit', (e) => { e.preventDefault(); paint(); });
  input?.addEventListener('input', paint);
  $$('[data-ggroup]', root).forEach((b) => b.addEventListener('click', () => {
    group = b.dataset.ggroup;
    $$('[data-ggroup]', root).forEach((x) => x.classList.toggle('active', x === b));
    paint();
  }));
  paint();
}

// ---------------------------------------------------------------------------
// Backend: case workbook
// ---------------------------------------------------------------------------
function docHtml(d) {
  const head = `<summary><b>${esc(d.title || 'Document')}</b>${d.ref ? ` <span class="muted small">${esc(d.ref)}</span>` : ''}</summary>`;
  let inner = '';
  if (d.body) inner += `<p class="small">${esc(d.body)}</p>`;
  if (Array.isArray(d.rows)) inner += `<div class="table-wrap"><table class="itable"><tbody>${d.rows.map((r) => `<tr><td>${esc(String(r[0]))}</td><td><b>${esc(String(r[1]))}</b></td></tr>`).join('')}</tbody></table></div>`;
  if (d.table && Array.isArray(d.table.rows)) inner += `<div class="table-wrap"><table class="itable"><thead><tr>${(d.table.headers || []).map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${d.table.rows.map((r) => `<tr>${(Array.isArray(r) ? r : [r]).map((c) => `<td>${esc(String(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  return `<details class="lab-doc">${head}<div class="lab-doc-body">${inner}</div></details>`;
}

function solutionHtml(solution) {
  const blocks = Array.isArray(solution) ? solution : [];
  return `<div class="lab-solution"><h4>Worked solution</h4>${blocks.map((b) => `<div class="lab-sol-step">${b.title ? `<b>${esc(b.title)}</b>` : ''}<div class="lab-sol-lines">${(b.lines || []).map((l) => `<div>${esc(String(l))}</div>`).join('')}</div></div>`).join('')}</div>`;
}

function hintLines(c) {
  if (Array.isArray(c.hints) && c.hints.length) return c.hints.map(String);
  if (typeof c.hint === 'string' && c.hint.trim()) return [c.hint];
  return (Array.isArray(c.solution) ? c.solution : [])
    .map((b) => [b.title, (b.lines || [])[0]].filter(Boolean).join(': '))
    .filter(Boolean);
}

function renderCase(body, lab, data, attempt) {
  const cases = Array.isArray(data.cases) ? data.cases : [];
  const ui = { ci: 0, reveal: {}, hints: {} };
  const draft = (caseId) => {
    if (!attempt.inputs[caseId] || typeof attempt.inputs[caseId] !== 'object') attempt.inputs[caseId] = {};
    return attempt.inputs[caseId];
  };
  const allFields = (c) => (c.sections || []).flatMap((s) => (s.fields || []).map((f) => ({ ...f, sectionId: s.id })));
  const paint = () => {
    if (!cases.length) { body.innerHTML = '<div class="empty"><p>No cases in this lab.</p></div>'; return; }
    const c = cases[ui.ci] || cases[0];
    const answers = draft(c.id);
    const checked = attempt.cases[c.id];
    const tabs = cases.map((x, i) => `<button type="button" class="chip ${i === ui.ci ? 'active' : ''}" data-case-tab="${i}">${esc(x.title || `Case ${i + 1}`)}</button>`).join('');
    const sections = (c.sections || []).map((s) => `<div class="lab-section"><h4>${esc(s.title || s.id)}</h4>
      <div class="lab-fields">${(s.fields || []).map((f) => {
        const ok = checked && checked.results ? checked.results[f.id] : undefined;
        const cls = ok === true ? 'lab-correct' : ok === false ? 'lab-wrong' : '';
        const fb = ok === false && f.explain ? `<div class="small lab-feedback">${esc(f.explain)}</div>` : (ok === true ? '<div class="small lab-feedback">Correct.</div>' : '');
        return `<div class="lab-field-wrap ${cls}">${fieldHtml(f, answers[f.id], `data-case-field="${esc(c.id)}:${esc(f.id)}"`)}${fb}</div>`;
      }).join('')}</div>${s.note ? `<div class="small muted">${esc(s.note)}</div>` : ''}</div>`).join('');
    const sol = ui.reveal[c.id] || checked ? `<details class="lab-solution-wrap" ${ui.reveal[c.id] ? 'open' : ''}><summary>Show worked solution</summary>${solutionHtml(c.solution)}${c.solutionSummary ? `<ul>${c.solutionSummary.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</details>` : `<button type="button" class="btn sm ghost" data-reveal="${esc(c.id)}">Show worked solution</button>`;
    const hints = hintLines(c);
    const shownHints = Math.min(ui.hints[c.id] || 0, hints.length);
    const hintHtml = hints.length ? `<div class="lab-hint-box">
      <div class="lab-hint-head"><b>Progressive hints</b><span class="small muted">${shownHints} of ${hints.length} shown</span></div>
      ${shownHints ? `<ol class="lab-hint-list">${hints.slice(0, shownHints).map((h) => `<li>${esc(h)}</li>`).join('')}</ol>` : '<p class="small muted">Try the case first. Ask for one hint at a time if you get stuck.</p>'}
      ${shownHints < hints.length && !checked ? `<button type="button" class="btn sm soft" data-hint="${esc(c.id)}">${shownHints ? 'Next hint' : 'Get a hint'}</button>` : ''}
    </div>` : '';
    const actions = (c.actions || []).map((a) => `<a class="btn sm soft" href="${esc(a.href)}">${esc(a.label)}</a>`).join('');
    const passNote = checked ? (checked.passed ? `<div class="inline-note ok-note">Case passed — ${checked.score.correct}/${checked.score.total} correct.</div>` : `<div class="inline-note warn-note">${checked.score.correct}/${checked.score.total} correct. Fix the marked fields and check again.</div>`) : '';
    body.innerHTML = `<div class="lab-tabs" role="group" aria-label="Cases">${tabs}</div>
      <div class="lab-case" data-case="${esc(c.id)}">
        <h3>${esc(c.title || '')}</h3>${c.subtitle ? `<p class="muted small">${esc(c.subtitle)}</p>` : ''}
        ${c.background ? `<p>${esc(c.background)}</p>` : ''}
        ${passNote}
        <div class="lab-docs">${(c.documents || []).map(docHtml).join('')}</div>
        ${hintHtml}
        ${sections}
        <div class="toolbar lab-toolbar"><button type="button" class="btn" data-check-case="${esc(c.id)}">Check answers</button>${sol}${actions}<a class="btn sm ghost" href="#training?tab=labs">← All labs</a></div>
        <div class="small muted" data-case-feedback aria-live="polite"></div>
      </div>`;
  };
  body.addEventListener('input', (e) => {
    const el = e.target.closest('[data-case-field]');
    if (!el) return;
    const [cid, fid] = el.dataset.caseField.split(':');
    const d = draft(cid);
    d[fid] = el.type === 'checkbox' ? el.checked : (el.dataset.kind === 'number' || el.dataset.kind === 'money') ? (el.value === '' ? '' : Number(el.value)) : el.value;
    attempt.updatedAt = new Date().toISOString();
    save();
  });
  body.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-case-tab]');
    if (tab) { ui.ci = Number(tab.dataset.caseTab) || 0; paint(); return; }
    const hint = e.target.closest('[data-hint]');
    if (hint) { const hid = hint.dataset.hint; ui.hints[hid] = (ui.hints[hid] || 0) + 1; paint(); return; }
    const reveal = e.target.closest('[data-reveal]');
    if (reveal) { ui.reveal[reveal.dataset.reveal] = true; paint(); return; }
    const chk = e.target.closest('[data-check-case]');
    if (!chk) return;
    const c = cases[ui.ci];
    const panel = chk.closest('[data-case]');
    const answers = { ...draft(c.id), ...readInputs(panel, panel) };
    attempt.inputs[c.id] = answers;
    const fields = allFields(c);
    const result = caseScore(fields, answers);
    recordCaseCheck(attempt, c.id, answers, result);
    paint();
    toast(result.passed ? `Case passed — ${result.correct}/${result.total} correct` : `${result.correct}/${result.total} correct — check the marked fields`);
  });
  paint();
}

// ---------------------------------------------------------------------------
// Backend: calculator
// ---------------------------------------------------------------------------
function linesHtml(result) {
  if (!result || typeof result !== 'object') return '';
  const lines = Array.isArray(result.lines) ? result.lines : [];
  const head = result.headline ? `<div class="lab-result-head">${esc(result.headline)}</div>` : '';
  const bodyLines = lines.map((l) => {
    if (typeof l === 'string') return `<div class="lab-result-line">${esc(l)}</div>`;
    return `<div class="lab-result-line"><span>${esc(l.label || '')}</span><b>${esc(typeof l.value === 'number' ? fmtValue(l.value, l.unit) : String(l.value ?? ''))}</b></div>`;
  }).join('');
  const notes = Array.isArray(result.notes) ? `<ul class="small">${result.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '';
  return `${head}${bodyLines}${notes}`;
}

function renderCalculator(body, lab, data, attempt, mod) {
  const inputs = Array.isArray(data.inputs) ? data.inputs : [];
  const examples = Array.isArray(data.examples) ? data.examples : [];
  const paint = () => {
    const last = attempt.progress.lastResult || null;
    body.innerHTML = `<div class="lab-calc">
      <div class="lab-case">
        ${data.note ? `<p class="small muted">${esc(data.note)}</p>` : ''}
        <div class="lab-fields">${inputs.map((f) => fieldHtml(f, attempt.inputs[f.id] !== undefined ? attempt.inputs[f.id] : f.default, `data-calc-input="${esc(f.id)}"`)).join('')}</div>
        <div class="toolbar lab-toolbar"><button type="button" class="btn" data-calc-run>Calculate</button>${examples.map((ex, i) => `<button type="button" class="btn sm ghost" data-example="${i}">Load example: ${esc(ex.label || `Example ${i + 1}`)}</button>`).join('')}<a class="btn sm ghost" href="#training?tab=labs">← All labs</a></div>
        <div class="lab-result" id="calc-result" aria-live="polite">${last ? (last.error ? `<div class="inline-note warn-note">${esc(last.error)}</div>` : linesHtml(last.result || last)) : '<p class="small muted">Enter values and press Calculate. Your inputs and last result are saved.</p>'}</div>
      </div>
      ${Array.isArray(data.notes) && data.notes.length ? `<div class="card"><h4>Rule notes</h4><ul class="small">${data.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
    </div>`;
  };
  const run = () => {
    const values = readInputs(body, body);
    attempt.inputs = values;
    let res;
    try { res = mod.computeLab ? mod.computeLab(values) : { ok: false, error: 'Calculator is not available.' }; } catch (err) { res = { ok: false, error: String(err && err.message ? err.message : err) }; }
    if (!res || res.ok === false) {
      attempt.progress.lastResult = { error: (res && (res.error || (res.errors || []).join(' '))) || 'Check the inputs.' };
      save(); paint(); return;
    }
    attempt.progress.lastResult = { result: res.result || res, inputs: values };
    attempt.updatedAt = new Date().toISOString();
    markCompleted(attempt);
    paint();
    toast('Calculation saved');
  };
  body.addEventListener('click', (e) => {
    if (e.target.closest('[data-calc-run]')) { run(); return; }
    const ex = e.target.closest('[data-example]');
    if (ex) {
      const example = examples[Number(ex.dataset.example) || 0];
      if (!example) return;
      attempt.inputs = { ...(example.inputs || attempt.inputs || {}) };
      attempt.progress.lastResult = null;
      save(); paint();
    }
  });
  body.addEventListener('input', (e) => {
    const el = e.target.closest('[data-input]');
    if (!el) return;
    attempt.inputs[el.dataset.input] = el.type === 'checkbox' ? el.checked : (el.dataset.kind === 'number' || el.dataset.kind === 'money') ? (el.value === '' ? '' : Number(el.value)) : el.value;
    attempt.updatedAt = new Date().toISOString();
  });
  body.addEventListener('change', () => save());
  paint();
}

// ---------------------------------------------------------------------------
// Backend: workbook
// ---------------------------------------------------------------------------
function renderWorkbook(body, lab, data, attempt) {
  const questions = Array.isArray(data.questions) ? data.questions : [];
  const topics = Array.isArray(data.topics) ? data.topics : [];
  const ui = { topic: 'all', limit: 20 };
  if (!attempt.progress.checked || typeof attempt.progress.checked !== 'object') attempt.progress.checked = {};
  if (!attempt.progress.byTopic || typeof attempt.progress.byTopic !== 'object') attempt.progress.byTopic = {};
  if (!attempt.progress.topicChecked || typeof attempt.progress.topicChecked !== 'object') attempt.progress.topicChecked = {};
  const topicOf = (q) => q.topic || 'general';
  const recompute = () => {
    const by = {};
    let correct = 0; let count = 0;
    for (const q of questions) {
      const t = topicOf(q);
      if (!by[t]) by[t] = { checked: 0, correct: 0, total: 0 };
      by[t].total += 1;
      const c = attempt.cases[q.id];
      if (c && attempt.progress.checked[q.id]) {
        count += 1; by[t].checked += 1;
        const qCorrect = Object.values(c.results || {}).filter(Boolean).length;
        by[t].correct += qCorrect; correct += qCorrect;
        if (by[t].checked >= by[t].total) attempt.progress.topicChecked[t] = true;
      }
    }
    attempt.progress.byTopic = by;
    attempt.progress.checkedCount = count;
    attempt.progress.correct = correct;
    attempt.progress.correctParts = correct;
    if (Object.values(attempt.progress.topicChecked).some(Boolean)) markCompleted(attempt);
  };
  const paint = () => {
    recompute();
    const list = questions.filter((q) => ui.topic === 'all' || topicOf(q) === ui.topic);
    const shown = list.slice(0, ui.limit);
    const tabs = [{ id: 'all', label: `All (${questions.length})` }, ...topics.map((t) => ({ id: t.id, label: `${t.label || t.id} (${questions.filter((q) => topicOf(q) === t.id).length})` }))];
    const activeTopic = topics.find((t) => t.id === ui.topic);
    const cards = shown.map((q) => {
      const c = attempt.cases[q.id];
      const checked = Boolean(attempt.progress.checked[q.id]);
      const answers = (attempt.inputs[q.id] && typeof attempt.inputs[q.id] === 'object') ? attempt.inputs[q.id] : {};
      const partsHtml = (q.parts || []).map((p) => {
        const fid = `${q.id}-${p.id}`;
        const ok = c && c.results ? c.results[p.id] : undefined;
        const pf = { id: fid, label: p.label || p.id, type: p.kind === 'select' ? 'select' : (p.kind === 'number' ? 'number' : 'text'), options: p.options, unit: p.unit, help: p.help };
        return `<div class="lab-field-wrap ${ok === true ? 'lab-correct' : ok === false ? 'lab-wrong' : ''}">${fieldHtml(pf, checked && c ? (c.answers[p.id] ?? '') : (answers[p.id] ?? ''), `data-wb-part="${esc(q.id)}|${esc(p.id)}"`)}${ok === false ? '<div class="small lab-feedback">Check the worked solution.</div>' : ok === true ? '<div class="small lab-feedback">Correct.</div>' : ''}</div>`;
      }).join('');
      const solHtml = checked ? `<div class="lab-solution"><h4>Worked solution</h4>${(q.solution || []).map((l, i) => `<div>${i + 1}. ${esc(String(l))}</div>`).join('')}${q.working ? `<div class="small muted" style="margin-top:6px">${esc(q.working)}</div>` : ''}</div>` : '';
      return `<article class="lab-case lab-wb-q" data-wb-q="${esc(q.id)}">
        <div class="small muted"><span class="badge">${esc(q.topicLabel || (topics.find((t) => t.id === topicOf(q)) || {}).label || topicOf(q))}</span>${q.ref ? ` <span class="mono">${esc(q.ref)}</span>` : ''}</div>
        <p><b>${esc(q.prompt || '')}</b></p>${q.requirement ? `<p class="small muted">${esc(q.requirement)}</p>` : ''}
        <div class="lab-fields">${partsHtml}</div>
        <div class="toolbar"><button type="button" class="btn sm" data-check-wb="${esc(q.id)}">Check answer</button></div>
        <div class="small lab-feedback" data-wb-feedback="${esc(q.id)}" aria-live="polite">${checked ? (Object.values(c.results || {}).every(Boolean) ? 'All parts correct.' : 'Some parts are wrong — read the worked solution.') : ''}</div>
        ${solHtml}
      </article>`;
    }).join('');
    const pct = questions.length ? Math.round(((attempt.progress.checkedCount || 0) / questions.length) * 100) : 0;
    body.innerHTML = `<div class="lab-toolbar"><a class="btn sm ghost" href="#training?tab=labs">← All labs</a><span class="small muted">${attempt.progress.checkedCount || 0} of ${questions.length} checked · ${attempt.progress.correct || 0} correct parts</span></div>
      <div class="lab-progress"><span class="meter"><span style="width:${pct}%"></span></span></div>
      <div class="lab-tabs" role="group" aria-label="Workbook topics">${tabs.map((t) => `<button type="button" class="chip ${ui.topic === t.id ? 'active' : ''}" data-wb-topic="${esc(t.id)}">${esc(t.label)}</button>`).join('')}</div>
      ${activeTopic && activeTopic.description ? `<p class="small muted">${esc(activeTopic.description)}</p>` : ''}
      <div class="lab-wb-list">${cards || '<div class="empty"><p>No questions found.</p></div>'}</div>
      <div class="quiz-more">${list.length > shown.length ? `<button type="button" class="btn sm ghost" data-wb-more>Show 20 more (${list.length - shown.length} hidden)</button>` : ''}</div>`;
  };
  body.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-wb-topic]');
    if (tab) { ui.topic = tab.dataset.wbTopic; ui.limit = 20; paint(); return; }
    if (e.target.closest('[data-wb-more]')) { ui.limit += 20; paint(); return; }
    const chk = e.target.closest('[data-check-wb]');
    if (!chk) return;
    const qid = chk.dataset.checkWb;
    const q = questions.find((x) => x.id === qid);
    const card = chk.closest('[data-wb-q]');
    if (!q || !card) return;
    const answers = {}; const results = {}; let correct = 0;
    for (const p of (q.parts || [])) {
      const el = card.querySelector(`[data-wb-part="${qid}|${p.id}"]`);
      const raw = el ? (el.type === 'checkbox' ? el.checked : el.value) : '';
      const value = p.kind === 'number' ? (raw === '' ? NaN : Number(raw)) : raw;
      answers[p.id] = value;
      const tol = p.tolerance !== undefined ? p.tolerance : (p.kind === 'number' ? 1 : 0);
      const ok = answersMatch(p.answer, value, tol);
      results[p.id] = ok;
      if (ok) correct += 1;
    }
    attempt.inputs[qid] = answers;
    attempt.cases[qid] = { answers, results, passed: correct === (q.parts || []).length, checkedAt: new Date().toISOString() };
    attempt.progress.checked[qid] = true;
    attempt.updatedAt = new Date().toISOString();
    save();
    paint();
  });
  paint();
}

// ---------------------------------------------------------------------------
// Backend: voucher practice
// ---------------------------------------------------------------------------
const VOUCHER_TYPES = ['Payment', 'Receipt', 'Sales', 'Purchase', 'Journal', 'Contra'];

function expectedLine(entry) {
  const lines = (entry.expected && entry.expected.lines) || [];
  const debit = lines.find((l) => Number(l.debit) > 0) || lines[0] || {};
  const credit = lines.find((l) => Number(l.credit) > 0) || lines[1] || {};
  return {
    voucherType: (entry.expected && entry.expected.voucherType) || entry.voucherType || '',
    debitLedger: debit.ledger || '',
    creditLedger: credit.ledger || '',
    amount: Number(debit.debit || credit.credit || entry.amount || 0),
    lines, explanation: (entry.expected && entry.expected.explanation) || entry.explanation || '',
  };
}

function renderVoucher(body, lab, data, attempt) {
  const entries = Array.isArray(data.entries) ? data.entries : [];
  const ledgerRaw = Array.isArray(data.ledgers) ? data.ledgers : [];
  const ledgers = ledgerRaw.map((l) => (typeof l === 'string' ? l : l.name || l.ledger || String(l))).filter(Boolean);
  const types = Array.isArray(data.voucherTypes) ? data.voucherTypes : VOUCHER_TYPES;
  const ui = { idx: 0 };
  if (!attempt.progress.completedIds || typeof attempt.progress.completedIds !== 'object') attempt.progress.completedIds = {};
  const recalc = () => {
    const vals = Object.values(attempt.cases || {});
    attempt.progress.attempted = vals.length;
    attempt.progress.correct = vals.filter((c) => c && c.passed).length;
    if (attempt.progress.correct > 0) markCompleted(attempt);
  };
  const paint = () => {
    if (!entries.length) { body.innerHTML = '<div class="empty"><p>No voucher entries in this lab.</p></div>'; return; }
    const entry = entries[ui.idx] || entries[0];
    const exp = expectedLine(entry);
    const checked = attempt.cases[entry.id];
    const solved = Boolean(entry.solved);
    const list = entries.map((e, i) => `<button type="button" class="chip ${i === ui.idx ? 'active' : ''}" data-v-entry="${i}">${esc(e.id)}${attempt.cases[e.id]?.passed ? ' ✓' : ''}</button>`).join('');
    const opts = (listArr, selected) => listArr.map((x) => `<option value="${esc(x)}" ${x === selected ? 'selected' : ''}>${esc(x)}</option>`).join('');
    const answerLines = exp.lines.map((l) => `<div class="lab-result-line"><span>${esc(l.ledger)}</span><b>Dr ${fmtINR(Number(l.debit) || 0)} · Cr ${fmtINR(Number(l.credit) || 0)}</b></div>`).join('');
    const steps = Array.isArray(entry.steps) ? `<ol class="small">${entry.steps.map((s) => `<li>${esc(String(s))}</li>`).join('')}</ol>` : '';
    const effect = entry.effect ? `<div class="small muted">Effect — Trading: ${esc(entry.effect.trading || '—')} · P&L: ${esc(entry.effect.pl || '—')} · Balance Sheet: ${esc(entry.effect.bs || '—')}</div>` : '';
    const practiceHtml = solved
      ? `<div class="inline-note ok-note">Solved walkthrough: read the steps, then study the entry.</div>${steps}<div class="lab-result">${answerLines}</div><p class="small">${esc(exp.explanation)}</p>${effect}${entry.runningBalance !== undefined ? `<div class="small">Running bank balance after this entry: <b>${fmtINR(entry.runningBalance)}</b></div>` : ''}`
      : `<div class="lab-fields">
          <div class="lab-field"><label for="v-type">Voucher type</label><select id="v-type" data-v-field="voucherType">${opts(types, checked ? checked.answers.voucherType : (attempt.inputs[entry.id]?.voucherType || ''))}</select></div>
          <div class="lab-field"><label for="v-dr">Debit ledger</label><select id="v-dr" data-v-field="debitLedger">${opts(ledgers, checked ? checked.answers.debitLedger : (attempt.inputs[entry.id]?.debitLedger || ''))}</select></div>
          <div class="lab-field"><label for="v-cr">Credit ledger</label><select id="v-cr" data-v-field="creditLedger">${opts(ledgers, checked ? checked.answers.creditLedger : (attempt.inputs[entry.id]?.creditLedger || ''))}</select></div>
          <div class="lab-field"><label for="v-amt">Amount (₹)</label><input id="v-amt" type="number" step="any" inputmode="decimal" data-v-field="amount" value="${esc(String(checked ? checked.answers.amount : (attempt.inputs[entry.id]?.amount ?? '')))}"></div>
        </div>
        <div class="toolbar"><button type="button" class="btn sm" data-check-voucher="${esc(entry.id)}">Check entry</button></div>
        <div class="small lab-feedback" aria-live="polite">${checked ? (checked.passed ? '<span class="lab-correct">Correct entry.</span>' : '<span class="lab-wrong">Not correct yet — compare the ledgers, type and amount.</span>') : ''}</div>
        ${checked ? `<div class="lab-solution"><h4>Correct entry</h4>${answerLines}<p class="small">${esc(exp.explanation)}</p>${effect}</div>` : ''}`;
    body.innerHTML = `<div class="lab-toolbar"><a class="btn sm ghost" href="#training?tab=labs">← All labs</a><span class="small muted">${attempt.progress.attempted || 0} attempted · ${attempt.progress.correct || 0} correct</span></div>
      <div class="lab-tabs">${list}</div>
      <div class="lab-case" data-voucher="${esc(entry.id)}">
        <div class="small muted">${esc(entry.date || '')} ${entry.type ? `· ${esc(entry.type)}` : ''}${entry.ref ? ` · ${esc(entry.ref)}` : ''}</div>
        <h3>${esc(entry.title || entry.id)}</h3>
        <p>${esc(entry.prompt || entry.narration || '')}</p>
        ${entry.narration && entry.prompt ? `<p class="small muted">Narration: ${esc(entry.narration)}</p>` : ''}
        ${entry.rows && Array.isArray(entry.rows) ? `<div class="table-wrap"><table class="itable"><tbody>${entry.rows.map((r) => `<tr><td>${esc(String(r[0]))}</td><td><b>${esc(String(r[1]))}</b></td></tr>`).join('')}</tbody></table></div>` : ''}
        ${practiceHtml}
      </div>`;
  };
  body.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-v-entry]');
    if (tab) { ui.idx = Number(tab.dataset.vEntry) || 0; paint(); return; }
    const chk = e.target.closest('[data-check-voucher]');
    if (!chk) return;
    const entry = entries[ui.idx];
    const panel = chk.closest('[data-voucher]');
    const answers = {};
    $$('[data-v-field]', panel).forEach((el) => { answers[el.dataset.vField] = el.dataset.vField === 'amount' ? (el.value === '' ? NaN : Number(el.value)) : el.value; });
    attempt.inputs[entry.id] = answers;
    const exp = expectedLine(entry);
    const results = {
      voucherType: String(answers.voucherType || '').toLowerCase() === String(exp.voucherType).toLowerCase(),
      debitLedger: answersMatch(exp.debitLedger, answers.debitLedger, 0),
      creditLedger: answersMatch(exp.creditLedger, answers.creditLedger, 0),
      amount: Number.isFinite(answers.amount) && Math.abs(answers.amount - exp.amount) <= 0.5,
    };
    const passed = Object.values(results).every(Boolean);
    attempt.cases[entry.id] = { answers, results, passed, checkedAt: new Date().toISOString() };
    if (passed) attempt.progress.completedIds[entry.id] = true;
    attempt.updatedAt = new Date().toISOString();
    save(); recalc(); paint();
  });
  paint();
}

// ---------------------------------------------------------------------------
// Backend: simulator
// ---------------------------------------------------------------------------
function renderSimulator(body, lab, data, attempt) {
  const steps = Array.isArray(data.steps) ? data.steps : [];
  const profiles = Array.isArray(data.profiles) ? data.profiles : [];
  const dummyOtp = data.dummyOtp || '123456';
  let stepIndex = Number(attempt.progress.step) || 0;
  const paint = () => {
    if (!steps.length) { body.innerHTML = '<div class="empty"><p>This simulator has no steps.</p></div>'; return; }
    if (isLabCompleted(attempt) && stepIndex >= steps.length) {
      const done = data.completion || {};
      const links = (done.links || (done.link ? [done.link] : [])).map((l) => `<a class="btn sm" href="${esc(l.href)}">${esc(l.label)}</a>`).join('');
      body.innerHTML = `<div class="card lab-sim-done"><h3>${esc(done.title || 'Practice drill complete')}</h3><p>${esc(done.text || 'You completed this practice drill. Nothing was sent to any portal.')}</p><div class="toolbar">${links}<a class="btn sm ghost" href="#training?tab=labs">← All labs</a></div></div>`;
      return;
    }
    const i = Math.min(stepIndex, steps.length - 1);
    const step = steps[i];
    const values = attempt.inputs || {};
    const fields = (step.fields || []).map((f) => fieldHtml(f, values[f.id], `data-sim-input="${esc(f.id)}"`)).join('');
    body.innerHTML = `<div class="lab-sim">
      <div class="lab-progress"><span class="meter"><span style="width:${Math.round(((i) / steps.length) * 100)}%"></span></span></div>
      <div class="small muted">Step ${i + 1} of ${steps.length} · Practice only — never use real credentials</div>
      <div class="inline-note ok-note"><b>Practice OTP:</b> <span class="mono">${esc(dummyOtp)}</span> (dummy code for this simulator)</div>
      ${profiles.length ? `<div class="toolbar"><span class="small muted">Load sample profile:</span>${profiles.map((p, idx) => `<button type="button" class="btn sm ghost" data-sim-profile="${idx}">${esc(p.name || `Profile ${idx + 1}`)}</button>`).join('')}</div>` : ''}
      <div class="card lab-sim-step"><h3>${esc(step.title || `Step ${i + 1}`)}</h3>${step.intro ? `<p class="small muted">${esc(step.intro)}</p>` : ''}
        <div class="lab-fields">${fields}</div>
        ${step.note ? `<div class="small muted">${esc(step.note)}</div>` : ''}
        <div class="small lab-wrong" data-sim-error aria-live="polite"></div>
        <div class="toolbar"><button type="button" class="btn sm ghost" data-sim-back ${i === 0 ? 'disabled' : ''}>← Back</button><button type="button" class="btn" data-sim-next>${i === steps.length - 1 ? 'Submit practice drill' : 'Next →'}</button></div>
      </div>
      <div class="small muted">No data is saved to business records, taxpayers or GST applications.</div>
    </div>`;
    if (step.fields && step.fields.some((f) => f.type === 'checkbox')) {
      // checkbox state already rendered from saved inputs
    }
  };
  const collect = () => {
    const values = { ...(attempt.inputs || {}) };
    $$('[data-sim-input]', body).forEach((el) => {
      values[el.dataset.input] = el.type === 'checkbox' ? el.checked : (el.dataset.kind === 'number' || el.dataset.kind === 'money') ? (el.value === '' ? '' : Number(el.value)) : el.value;
    });
    attempt.inputs = values;
    return values;
  };
  const validate = (step, values) => {
    const errors = [];
    for (const f of (step.fields || [])) {
      const v = values[f.id];
      const str = v === undefined || v === null ? '' : String(v).trim();
      if (f.required && !str) { errors.push(`${f.label || f.id} is required.`); continue; }
      if (f.required && f.type === 'checkbox' && v !== true) errors.push(`${f.label || f.id} must be ticked.`);
      if (str && f.pattern) {
        try { if (!new RegExp(`^(?:${f.pattern})$`).test(str)) errors.push(`${f.label || f.id} is not valid.`); } catch (err) { void err; }
      }
      if (str && f.expected !== undefined && String(f.expected).trim().toLowerCase() !== str.toLowerCase()) errors.push(`${f.label || f.id} does not match the expected answer. Read the note and try again.`);
    }
    return errors;
  };
  body.addEventListener('click', (e) => {
    const prof = e.target.closest('[data-sim-profile]');
    if (prof) {
      const p = profiles[Number(prof.dataset.simProfile) || 0];
      if (p) { attempt.inputs = { ...(attempt.inputs || {}), ...(p.values || {}) }; save(); paint(); }
      return;
    }
    if (e.target.closest('[data-sim-back]')) { stepIndex = Math.max(0, stepIndex - 1); attempt.progress.step = stepIndex; save(); paint(); return; }
    if (!e.target.closest('[data-sim-next]')) return;
    const step = steps[Math.min(stepIndex, steps.length - 1)];
    const values = collect();
    const errors = validate(step, values);
    const errEl = $('[data-sim-error]', body);
    if (errors.length) { if (errEl) errEl.textContent = errors[0]; return; }
    stepIndex += 1;
    attempt.progress.step = stepIndex;
    attempt.updatedAt = new Date().toISOString();
    if (stepIndex >= steps.length) markCompleted(attempt);
    save(); paint();
  });
  paint();
}

// ---------------------------------------------------------------------------
// Backend: statement analysis
// ---------------------------------------------------------------------------
function renderStatement(body, lab, data, attempt) {
  const statements = Array.isArray(data.statements) ? data.statements : [];
  const questions = Array.isArray(data.questions) ? data.questions : [];
  const recalc = () => {
    let checked = 0; let correct = 0;
    for (const q of questions) {
      const c = attempt.cases[q.id];
      if (c) { checked += 1; if (c.passed) correct += 1; }
    }
    attempt.progress.checkedCount = checked;
    attempt.progress.correct = correct;
    attempt.progress.checked = checked > 0;
    if (checked > 0) markCompleted(attempt);
  };
  const paint = () => {
    recalc();
    const tables = statements.map((s) => `<div class="card lab-statement"><div class="card-title-row"><h4>${esc(s.title || '')}</h4>${s.note ? `<span class="small muted">${esc(s.note)}</span>` : ''}</div>
      <div class="table-wrap"><table class="itable"><thead><tr>${(s.columns || ['Particulars', 'Amount']).map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>
      ${(s.rows || []).map((r) => `<tr>${(Array.isArray(r) ? r : [r]).map((cell, ci) => `<td${ci > 0 ? ' class="num"' : ''}>${esc(typeof cell === 'number' ? fmtINR(cell) : String(cell))}</td>`).join('')}</tr>`).join('')}
      ${s.totals ? `<tr class="total">${(Array.isArray(s.totals) ? s.totals : [s.totals]).map((cell) => `<td><b>${esc(typeof cell === 'number' ? fmtINR(cell) : String(cell))}</b></td>`).join('')}</tr>` : ''}
      </tbody></table></div></div>`).join('');
    const qs = questions.map((q) => {
      const c = attempt.cases[q.id];
      const val = c ? c.answers.value : (attempt.inputs[q.id]?.value ?? '');
      const input = q.type === 'mcq'
        ? `<select data-st-q="${esc(q.id)}">${(q.options || []).map((o, i) => `<option value="${i}" ${String(val) === String(i) ? 'selected' : ''}>${esc(String(o))}</option>`).join('')}</select>`
        : `<input type="number" step="any" inputmode="decimal" data-st-q="${esc(q.id)}" value="${esc(String(val === undefined ? '' : val))}">${q.unit ? `<span class="lab-unit">${esc(q.unit)}</span>` : ''}`;
      return `<div class="lab-case lab-st-q" data-st-q-wrap="${esc(q.id)}"><p><b>${esc(q.prompt)}</b></p><div class="lab-input-row">${input}<button type="button" class="btn sm" data-check-st="${esc(q.id)}">Check</button></div>
        ${c ? `<div class="lab-solution">${c.passed ? '<div class="lab-correct"><b>Correct.</b></div>' : `<div class="lab-wrong"><b>Not correct.</b> Expected answer is shown in the working below.</div>`}<div class="small">${esc(q.solution || '')}</div></div>` : ''}</div>`;
    }).join('');
    body.innerHTML = `<div class="lab-toolbar"><a class="btn sm ghost" href="#training?tab=labs">← All labs</a><span class="small muted">${attempt.progress.checkedCount || 0} of ${questions.length} checked · ${attempt.progress.correct || 0} correct</span></div>
      ${data.note ? `<p class="small muted">${esc(data.note)}</p>` : ''}
      <div class="lab-statements">${tables}</div>
      <h3>Check your understanding</h3>${qs}`;
  };
  body.addEventListener('click', (e) => {
    const chk = e.target.closest('[data-check-st]');
    if (!chk) return;
    const qid = chk.dataset.checkSt;
    const q = questions.find((x) => x.id === qid);
    const wrap = chk.closest('[data-st-q-wrap]');
    const el = $('[data-st-q]', wrap);
    if (!q || !el) return;
    const raw = el.value;
    let ok = false; let value = raw;
    if (q.type === 'mcq') { value = Number(raw); ok = Number(raw) === Number(q.answer); }
    else { value = raw === '' ? NaN : Number(raw); const tol = q.tolerance !== undefined ? q.tolerance : 1; ok = Number.isFinite(value) && Math.abs(value - Number(q.answer)) <= tol; }
    attempt.inputs[qid] = { value };
    attempt.cases[qid] = { answers: { value }, passed: ok, score: { correct: ok ? 1 : 0, total: 1 }, checkedAt: new Date().toISOString() };
    attempt.updatedAt = new Date().toISOString();
    save(); paint();
  });
  body.addEventListener('input', (e) => {
    const el = e.target.closest('[data-st-q]');
    if (!el) return;
    const qid = el.dataset.stQ || el.dataset.stQ;
    const key = el.dataset.stQ;
    if (!key) return;
    attempt.inputs[key] = { value: el.value };
    void qid;
  });
  body.addEventListener('change', () => save());
  paint();
}

// ---------------------------------------------------------------------------
// Detail page and routing
// ---------------------------------------------------------------------------
function labShell(params, lab, attempt) {
  const s = labSummary(lab, attempt);
  const lc = labContent(lab, lang());
  return `<div class="page-head" style="margin-bottom:12px">
      <div><div class="muted small">Practice Labs › ${esc(lab.category)}</div><h2>${esc(lc.title)}</h2>
        <div class="topic-meta small muted"><span class="badge">${esc(lab.category)}</span><span class="lab-level-chip level-${esc(labLevel(lab.id).toLowerCase())}">${esc(labLevel(lab.id))}</span><span class="badge">${esc(lc.type)}</span><span>${lab.minutes} min</span><span class="badge ${s.completed ? 'ok' : ''}">${esc(s.label)}</span></div></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=labs">← All labs</a><button type="button" class="btn sm ghost" data-reset-lab>Reset lab</button></div>
    </div>
    <div class="card"><p style="margin:0 0 4px">${esc(lc.description)}</p><div class="small muted">${esc(lab.sourceNote || '')}</div></div>
    <div id="lab-body" class="lab-shell"><div class="card"><p class="small muted">Loading lab…</p></div></div>`;
}

function renderLab(body, lab, attempt) {
  if (lab.backend === 'glossary') { glossaryLabHtml(body); return; }
  const loader = LOADERS[lab.id];
  if (!loader) { body.innerHTML = `<div class="card"><p>This lab is not available.</p><a class="btn sm" href="#training?tab=labs">← All labs</a></div>`; return; }
  body.innerHTML = `<div class="lab-skeleton" aria-busy="true"><div class="card"><span class="skeleton-line w40"></span><span class="skeleton-line w80"></span><span class="skeleton-line w60"></span><p class="small muted">Loading lab…</p></div><div class="card"><span class="skeleton-line w30"></span><span class="skeleton-line w70"></span><span class="skeleton-line w50"></span></div></div>`;
  loader().then((mod) => {
    const data = mod.default || mod.lab || mod;
    if (lab.backend === 'case') renderCase(body, lab, data, attempt);
    else if (lab.backend === 'calculator') renderCalculator(body, lab, data, attempt, mod);
    else if (lab.backend === 'workbook') renderWorkbook(body, lab, data, attempt);
    else if (lab.backend === 'voucher') renderVoucher(body, lab, data, attempt);
    else if (lab.backend === 'simulator') renderSimulator(body, lab, data, attempt);
    else if (lab.backend === 'statement') renderStatement(body, lab, data, attempt);
    else body.innerHTML = `<div class="card"><p>Unsupported lab type.</p><a class="btn sm" href="#training?tab=labs">← All labs</a></div>`;
  }).catch((err) => {
    body.innerHTML = `<div class="card"><h3>Could not load this lab</h3><p class="small muted">${esc(String(err && err.message ? err.message : err))}</p><div class="toolbar"><a class="btn sm" href="#training?tab=labs&lab=${encodeURIComponent(lab.id)}">Try again</a><a class="btn sm ghost" href="#training?tab=labs">← All labs</a></div></div>`;
  });
}

export function labsPage(params) {
  ensureLabs();
  const id = params.get('lab');
  if (!id) {
    const cat = catalogueHtml();
    return { html: trainingShell(params, 'Practice Labs', cat.html, { active: 'labs' }), mount: cat.mount };
  }
  const lab = labById(id);
  if (!lab) {
    return {
      html: trainingShell(params, 'Practice Labs', `<div class="card"><h2 style="margin-top:0">Lab not found</h2><p class="small muted">There is no practice lab with that name.</p><div class="toolbar"><a class="btn" href="#training?tab=labs">← All labs</a></div></div>`, { active: 'labs' }),
      mount() {},
    };
  }
  if (!isLabUnlocked(lab.id)) {
    const req = labRequirement(lab.id);
    const lc = labContent(lab, lang());
    const body = `<div class="page-head" style="margin-bottom:12px"><div><div class="muted small">Practice Labs › ${esc(lab.category)}</div><h2>🔒 ${esc(lc.title)}</h2></div><div class="toolbar"><a class="btn ghost" href="#training?tab=labs">← All labs</a></div></div>
      ${lockPanelHtml({
        title: 'Lab locked',
        message: req ? `Complete “${guideTitle(req, lang())}” first. Then this practice lab opens.` : 'Finish the first guide in this path to unlock this lab.',
        actionHref: req ? `#training?tab=learn&topic=${encodeURIComponent(req.id)}` : '#training?tab=learn',
        actionLabel: req ? `Open: ${guideTitle(req, lang())}` : 'Open Learning Hub',
        backHref: '#training?tab=labs',
        backLabel: 'View all labs',
      })}`;
    return { html: trainingShell(params, lc.title, body, { active: 'labs' }), mount() {} };
  }
  const attempt = ensureLabAttempt(lab.id);
  return {
    html: trainingShell(params, labContent(lab, lang()).title, labShell(params, lab, attempt), { active: 'labs' }),
    mount(root) {
      const body = $('#lab-body', root);
      $('[data-reset-lab]', root)?.addEventListener('click', async () => {
        if (!(await confirmDialog('Reset this lab attempt? Your other labs and business data are not affected.', { okText: 'Reset lab', title: 'Reset lab progress' }))) return;
        resetLab(lab.id);
        toast('Lab reset');
        const fresh = ensureLabAttempt(lab.id);
        if (body) renderLab(body, lab, fresh);
      });
      if (body) renderLab(body, lab, attempt);
    },
  };
}
