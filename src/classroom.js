// Classroom (#classroom): import instructor assignment JSON, track local
// progress against real practice records, export progress JSON and print a
// worksheet. Everything stays in this browser; there is no server.

import { state, save, currentStudent } from './store.js';
import { esc, $, $$, toast, confirmDialog, showModal, closeModal, printView } from './ui.js';
import { refresh } from './training/common.js';
import { downloadBlobFile } from './backup.js';
import { todayISO, niceDate } from './calc.js';
import { contentMetaHtml } from './content-meta.js';
import {
  ASSIGNMENT_TEMPLATES, ASSIGNMENT_LIMITS, parseAssignmentJson, normalizeClassroom,
  assignmentFromTemplate, assignmentProgress, classroomSummary, taskHref,
  assignmentJsonText, progressJsonText, worksheetText,
} from './classroom-data.js';

function ensureClassroom() {
  if (!state.classroom || typeof state.classroom !== 'object' || Array.isArray(state.classroom)) {
    state.classroom = { assignments: [] };
  }
  if (!Array.isArray(state.classroom.assignments)) state.classroom.assignments = [];
  return state.classroom;
}

const TYPE_LABEL = { lab: 'Practice Lab', topic: 'Guide', mock: 'Mock exam', quiz: 'Question Bank', manual: 'Class task' };

function trainingNote() {
  return `<div class="training-banner" role="note"><b>TRAINING ONLY.</b> Classroom assignments link to practice labs, guides, quizzes and mock exams. Progress stays on this browser only, is not sent to any instructor and is not an official assessment.</div>`;
}

function fmtDue(iso) {
  if (!iso) return 'No due date';
  return `Due ${niceDate(iso)}`;
}

function taskItemHtml(assignment, task, taskState) {
  const href = taskState.href;
  const linkHtml = href
    ? `<a class="btn xs ghost" href="${esc(href)}" data-class-open="${esc(task.id)}">Open ${esc(TYPE_LABEL[task.type] || 'task')} →</a>`
    : '';
  const toggleHtml = task.type === 'manual'
    ? `<button type="button" class="btn xs ${taskState.done ? 'ghost' : ''}" data-toggle-manual="${esc(assignment.id)}:${esc(task.id)}" aria-pressed="${taskState.done ? 'true' : 'false'}">${taskState.done ? 'Mark not done' : 'Mark done'}</button>`
    : '';
  return `<li class="classroom-task ${taskState.done ? 'is-done' : ''}" data-class-task="${esc(task.id)}" data-task-type="${esc(task.type)}">
      <span class="classroom-check" aria-hidden="true">${taskState.done ? '✓' : '○'}</span>
      <div class="classroom-task-main">
        <div class="classroom-task-top">
          <b>${esc(task.title)}</b>
          <span class="badge ${taskState.done ? 'ok' : ''}">${esc(taskState.done ? 'Done' : 'To do')}</span>
        </div>
        <div class="small muted">${esc(TYPE_LABEL[task.type] || task.type)} · ${esc(taskState.detail)}${task.type === 'manual' ? '' : ` · target ${esc(task.target)}${task.type === 'quiz' || task.type === 'mock' ? ` (need ${task.count})` : ''}`}</div>
        ${task.note ? `<div class="small muted">${esc(task.note)}</div>` : ''}
        <div class="toolbar classroom-task-actions">${linkHtml}${toggleHtml}</div>
      </div>
    </li>`;
}

function assignmentCardHtml(assignment, progress) {
  const dueSoon = assignment.dueDate && assignment.dueDate >= todayISO();
  const tasks = assignment.tasks.map((task) => {
    const stateForTask = progress.tasks.find((t) => t.id === task.id) || { done: false, detail: '', href: taskHref(task) };
    return taskItemHtml(assignment, task, stateForTask);
  }).join('');
  return `<article class="card classroom-card ${progress.complete ? 'is-complete' : ''}" data-class-assignment="${esc(assignment.id)}" data-class-complete="${progress.complete ? 'true' : 'false'}">
    <div class="classroom-card-head">
      <div>
        <div class="eyebrow">${esc(assignment.className || 'Classroom assignment')}${assignment.instructor ? ` · ${esc(assignment.instructor)}` : ''}</div>
        <h2>${esc(assignment.title)}</h2>
        <div class="small muted">${esc(fmtDue(assignment.dueDate))}${assignment.dueDate ? ` (${dueSoon ? 'upcoming' : 'past due'})` : ''} · ${progress.done} of ${progress.total} tasks complete</div>
      </div>
      <div class="classroom-progress-ring">
        <b data-class-pct>${progress.pct}%</b>
        <span class="small muted">${progress.done}/${progress.total}</span>
      </div>
    </div>
    <div class="meter" role="progressbar" aria-label="Assignment progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress.pct}"><span style="width:${progress.pct}%"></span></div>
    ${assignment.instructions ? `<p class="small classroom-instructions">${esc(assignment.instructions)}</p>` : ''}
    <ol class="classroom-task-list">${tasks}</ol>
    <div class="toolbar classroom-card-actions">
      <button type="button" class="btn sm" data-export-class-progress="${esc(assignment.id)}">Export progress JSON</button>
      <button type="button" class="btn sm ghost" data-print-worksheet="${esc(assignment.id)}">Print worksheet</button>
      <button type="button" class="btn sm ghost" data-export-assignment="${esc(assignment.id)}">Download assignment JSON</button>
      <button type="button" class="btn sm ghost danger-link" data-remove-assignment="${esc(assignment.id)}">Remove</button>
    </div>
  </article>`;
}

function templatesHtml() {
  return ASSIGNMENT_TEMPLATES.map((t) => `<article class="card classroom-template" data-class-template="${esc(t.id)}">
      <div class="eyebrow">${esc(t.className)}</div>
      <h3>${esc(t.title)}</h3>
      <p class="small muted">${esc(t.instructions)}</p>
      <div class="small muted">${t.tasks.length} tasks · ${t.tasks.map((x) => TYPE_LABEL[x.type]).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}</div>
      <button type="button" class="btn sm subtle" data-use-template="${esc(t.id)}">Add template</button>
    </article>`).join('');
}

function worksheetHtml(assignment, progress, student) {
  const rows = progress.tasks.map((t, i) => `<tr>
      <td>${i + 1}</td>
      <td><b>${esc(t.title)}</b><div class="small muted">${esc(TYPE_LABEL[t.type] || t.type)}${t.target ? ` · ${esc(t.target)}` : ''}${t.note ? ` · ${esc(t.note)}` : ''}</div></td>
      <td>${t.done ? '✓ Done' : '☐ To do'}</td>
      <td style="height:58px"></td>
    </tr>`).join('');
  return `<h1>TaxPractice classroom worksheet</h1>
    <p class="muted"><b>TRAINING ONLY.</b> Practice worksheet — not an official assessment or certificate. Answers and figures are fictional practice data.</p>
    <div class="box">
      <p><b>Assignment:</b> ${esc(assignment.title)}<br>
      <b>Class:</b> ${esc(assignment.className || '—')} &nbsp; <b>Instructor:</b> ${esc(assignment.instructor || '—')}<br>
      <b>Due date:</b> ${esc(assignment.dueDate || '—')} &nbsp; <b>Student:</b> ${esc(student)} &nbsp; <b>Printed:</b> ${esc(todayISO())}</p>
      ${assignment.instructions ? `<p><b>Instructions:</b> ${esc(assignment.instructions)}</p>` : ''}
    </div>
    <p><b>Progress:</b> ${progress.done} of ${progress.total} tasks complete (${progress.pct}%)</p>
    <table><thead><tr><th>#</th><th>Task</th><th>Status</th><th>Your working / answer</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="muted">TRAINING / PRACTICE NOTE: this worksheet is for self-study and classroom practice only. Verify current Act, Rules and official notifications before acting on a real matter.</p>`;
}

function copyText(text, label) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => toast(label)).catch(() => toast('Could not copy — select the text instead'));
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); toast(label); } catch { toast('Could not copy — select the text instead'); }
  ta.remove();
}

function progressForAllJson() {
  return progressJsonText(ensureClassroom().assignments, state, { student: currentStudent().name, exportedAt: new Date().toISOString() });
}

function upsertAssignment(assignment) {
  const meta = ensureClassroom();
  const next = normalizeClassroom({ assignments: [...meta.assignments.filter((a) => a.id !== assignment.id), assignment] });
  state.classroom = next;
  save();
}

export function classroomPage() {
  const meta = ensureClassroom();
  const summary = classroomSummary(meta.assignments, state);
  const student = currentStudent();
  const assignmentsHtml = summary.rows.length
    ? summary.rows.map(({ assignment, progress }) => assignmentCardHtml(assignment, progress)).join('')
    : `<div class="empty" data-class-empty><div class="empty-icon">CL</div><p>No classroom assignments yet. Add a built-in template or import an assignment JSON file shared by your instructor.</p><button type="button" class="btn sm" data-import-assignment>Import assignment JSON</button></div>`;

  return {
    html: `<div class="classroom-page">
      ${trainingNote()}
      <div class="page-head">
        <div>
          <div class="eyebrow">Classroom · instructor assignments</div>
          <h1>Classroom assignments</h1>
          <p style="margin-bottom:0">Import an instructor's assignment JSON, work through real practice labs, guides, quizzes and mock exams, then export your progress JSON or print a worksheet. Everything stays local to this browser.</p>
        </div>
        <div class="toolbar">
          <button type="button" class="btn sm" data-import-assignment>Import assignment JSON</button>
          <button type="button" class="btn sm ghost" data-dl-class-progress>Download all progress JSON</button>
        </div>
      </div>
      <p class="content-meta small muted" data-content-meta>${contentMetaHtml()}</p>

      <section class="card classroom-summary" data-class-summary>
        <div class="card-title-row">
          <div><div class="eyebrow">Local classroom record</div><h2>Your assignment progress</h2></div>
          <span class="badge ${summary.total && summary.complete === summary.total ? 'ok' : ''}">${summary.total} assignment${summary.total === 1 ? '' : 's'}</span>
        </div>
        <div class="mock-stat-grid">
          <div class="mock-stat"><span class="small muted">Student</span><b>${esc(student.name)}</b></div>
          <div class="mock-stat"><span class="small muted">Active</span><b data-class-active>${summary.active}</b></div>
          <div class="mock-stat"><span class="small muted">Complete</span><b data-class-complete>${summary.complete}</b></div>
          <div class="mock-stat"><span class="small muted">Average progress</span><b data-class-avg>${summary.pct}%</b></div>
        </div>
        <p class="small muted" style="margin:0">Progress is calculated from your saved lab completions, studied guides, quiz answers, mock exam attempts and any class tasks you tick. Nothing is uploaded. Export the JSON to share your status with your instructor.</p>
      </section>

      <div class="section-title-row between">
        <div><div class="eyebrow">Your assignments</div><h2>Assignments to complete</h2></div>
        <span class="muted small">${summary.rows.length} shown</span>
      </div>
      <div class="classroom-list" data-class-list>${assignmentsHtml}</div>

      <div class="section-title-row between">
        <div><div class="eyebrow">Starter templates</div><h2>Ready-made classroom plans</h2></div>
        <span class="muted small">Shared as assignment JSON · schema taxpractice-assignment-v1</span>
      </div>
      <div class="classroom-template-grid" data-class-templates>${templatesHtml()}</div>
    </div>`,
    mount(root) {
      const openImport = () => showModal({
        title: 'Import classroom assignment JSON',
        wide: true,
        body: `<form id="class-import-form">
          <div class="inline-note"><b>Assignment JSON</b> uses schema <span class="mono">taxpractice-assignment-v1</span> with a title, optional class, instructor, dueDate (YYYY-MM-DD), instructions and up to ${ASSIGNMENT_LIMITS.tasks} tasks. Task types: lab, topic, mock, quiz and manual.</div>
          <div class="field"><label for="class-import-text">Paste assignment JSON</label><textarea id="class-import-text" name="json" rows="10" placeholder='{"schema":"taxpractice-assignment-v1","title":"…","dueDate":"2027-01-15","tasks":[{"id":"t1","title":"…","type":"lab","target":"gst-registration-drill"}]}'></textarea></div>
          <div class="field"><label for="class-import-file">Or choose a .json assignment file</label><input type="file" id="class-import-file" accept=".json,application/json"></div>
          <div class="small bad" data-import-error role="alert" aria-live="assertive"></div>
          <div class="form-actions">
            <button type="button" class="btn ghost" data-close-modal>Cancel</button>
            <button type="submit" class="btn">Import assignment</button>
          </div>
        </form>`,
        onMount(m) {
          const form = $('#class-import-form', m);
          const area = $('#class-import-text', m);
          const file = $('#class-import-file', m);
          const err = $('[data-import-error]', m);
          file?.addEventListener('change', () => {
            const f = file.files && file.files[0];
            if (!f) return;
            if (f.size > 200000) { err.textContent = 'That file is too large for a classroom assignment.'; return; }
            f.text().then((text) => { area.value = text; err.textContent = ''; }).catch(() => { err.textContent = 'Could not read that file.'; });
          });
          form.addEventListener('submit', (e) => {
            e.preventDefault();
            try {
              const assignment = parseAssignmentJson(area.value);
              if (assignment.id && meta.assignments.some((a) => a.id === assignment.id)) {
                // Keep the existing local manual ticks when re-importing the same assignment id.
                const existing = meta.assignments.find((a) => a.id === assignment.id);
                assignment.manual = { ...(existing?.manual || {}) };
              }
              upsertAssignment(assignment);
              closeModal();
              toast(`Assignment imported: ${assignment.title}`);
              refresh();
            } catch (error) {
              err.textContent = error.message || 'Could not import that assignment';
              area.focus();
            }
          });
          $$('[data-close-modal]', m).forEach((b) => b.addEventListener('click', closeModal));
        },
      });

      $$('[data-import-assignment]', root).forEach((b) => b.addEventListener('click', openImport));

      $$('[data-use-template]', root).forEach((b) => b.addEventListener('click', () => {
        const templateId = b.getAttribute('data-use-template');
        try {
          const a = assignmentFromTemplate(templateId, { nowISO: new Date().toISOString() });
          upsertAssignment(a);
          toast(`Template added: ${a.title}`);
          refresh();
        } catch (error) {
          toast(error.message || 'Could not add that template');
        }
      }));

      const getAssignment = (id) => ensureClassroom().assignments.find((a) => a.id === id) || null;

      $$('[data-toggle-manual]', root).forEach((b) => b.addEventListener('click', () => {
        const [aid, tid] = String(b.getAttribute('data-toggle-manual') || '').split(':');
        const assignment = getAssignment(aid);
        if (!assignment) return;
        const task = assignment.tasks.find((t) => t.id === tid);
        if (!task || task.type !== 'manual') return;
        if (!assignment.manual || typeof assignment.manual !== 'object') assignment.manual = {};
        if (assignment.manual[tid]) delete assignment.manual[tid]; else assignment.manual[tid] = true;
        save();
        refresh();
      }));

      $$('[data-remove-assignment]', root).forEach((b) => b.addEventListener('click', async () => {
        const id = b.getAttribute('data-remove-assignment');
        const assignment = getAssignment(id);
        if (!assignment) return;
        const ok = await confirmDialog(`Remove “${assignment.title}” from this browser? Exported files are not affected.`, { title: 'Remove assignment?', okText: 'Remove assignment' });
        if (!ok) return;
        const m2 = ensureClassroom();
        m2.assignments = m2.assignments.filter((a) => a.id !== id);
        save();
        toast('Assignment removed');
        refresh();
      }));

      $$('[data-export-class-progress]', root).forEach((b) => b.addEventListener('click', () => {
        const assignment = getAssignment(b.getAttribute('data-export-class-progress'));
        if (!assignment) return;
        const name = `taxpractice-class-progress-${assignment.id}-${todayISO()}.json`;
        downloadBlobFile(name, progressJsonText([assignment], state, { student: currentStudent().name, exportedAt: new Date().toISOString() }), 'application/json;charset=utf-8');
        toast(`Progress JSON exported (${name})`);
      }));

      $('[data-dl-class-progress]', root)?.addEventListener('click', () => {
        const name = `taxpractice-class-progress-all-${todayISO()}.json`;
        downloadBlobFile(name, progressForAllJson(), 'application/json;charset=utf-8');
        toast(`All classroom progress exported (${name})`);
      });

      $$('[data-export-assignment]', root).forEach((b) => b.addEventListener('click', () => {
        const assignment = getAssignment(b.getAttribute('data-export-assignment'));
        if (!assignment) return;
        const name = `taxpractice-assignment-${assignment.id}.json`;
        downloadBlobFile(name, `${assignmentJsonText(assignment)}\n`, 'application/json;charset=utf-8');
        toast(`Assignment JSON downloaded (${name})`);
      }));

      $$('[data-print-worksheet]', root).forEach((b) => b.addEventListener('click', () => {
        const assignment = getAssignment(b.getAttribute('data-print-worksheet'));
        if (!assignment) return;
        const progress = assignmentProgress(assignment, state);
        printView(`TaxPractice classroom worksheet — ${assignment.title}`, worksheetHtml(assignment, progress, currentStudent().name));
        toast('Worksheet opened for printing');
      }));

      // Allow copying a task's worksheet text without printing (keyboard/screen-reader friendly).
      $$('[data-class-task]', root).forEach((row) => {
        row.addEventListener('keydown', (e) => {
          if (e.key === 'c' && e.altKey) {
            const assignment = getAssignment(row.closest('[data-class-assignment]')?.getAttribute('data-class-assignment'));
            if (assignment) copyText(worksheetText(assignment, state, { student: currentStudent().name }), 'Worksheet text copied');
          }
        });
      });
    },
  };
}

export { trainingNote, progressForAllJson };
