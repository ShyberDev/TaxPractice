// Classroom assignments: instructor-shared JSON, local progress tracking,
// progress export and printable worksheet helpers. Pure data/helpers (no DOM
// or storage imports). Everything stays in this browser; there is no server.

import { LABS, labById } from './training/tutor/labs/catalog.js';
import { LEARN_TOPICS, topicById } from './training/learn-data.js';
import { QUIZ_CATEGORIES, QUIZ_QUESTIONS, questionById } from './training/quiz-data.js';
import { MOCK_SECTIONS, sectionById } from './training/mock-data.js';

export const ASSIGNMENT_SCHEMA = 'taxpractice-assignment-v1';
export const PROGRESS_SCHEMA = 'taxpractice-progress-v1';
export const ASSIGNMENT_LIMITS = {
  assignments: 30,
  tasks: 20,
  title: 120,
  instructions: 2000,
  note: 400,
  instructor: 80,
  className: 80,
};

export const ASSIGNMENT_TASK_TYPES = ['lab', 'topic', 'mock', 'quiz', 'manual'];

const clean = (value, max = 200) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanMultiline = (value, max = 2000) => String(value ?? '').replace(/\r\n?/g, '\n').trim().slice(0, max);
const slug = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));

function fallbackId(prefix) {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return `${prefix}-${Date.now().toString(36)}${buf[0].toString(36).slice(0, 4)}`;
}

export function quizAnsweredCount(category, state) {
  const answered = isObject(state?.quiz?.answered) ? state.quiz.answered : {};
  let count = 0;
  for (const [qid, entry] of Object.entries(answered)) {
    if (!entry) continue;
    const q = questionById(qid);
    if (q && q.cat === category) count += 1;
  }
  return count;
}

function taskTargetLabel(task) {
  if (task.type === 'lab') return labById(task.target)?.title || task.target;
  if (task.type === 'topic') return topicById(task.target)?.title || task.target;
  if (task.type === 'mock') return sectionById(task.target)?.title || task.target;
  if (task.type === 'quiz') return `${task.target} quiz`;
  return 'Classroom task';
}

function taskAllowed(task) {
  if (task.type === 'manual') return true;
  if (task.type === 'lab') return Boolean(labById(task.target));
  if (task.type === 'topic') return Boolean(topicById(task.target));
  if (task.type === 'mock') return Boolean(sectionById(task.target));
  if (task.type === 'quiz') return QUIZ_CATEGORIES.includes(task.target);
  return false;
}

function normalizeTask(raw, index) {
  if (!isObject(raw)) throw new Error(`Task ${index + 1} must be an object`);
  const type = clean(raw.type, 20).toLowerCase();
  if (!ASSIGNMENT_TASK_TYPES.includes(type)) {
    throw new Error(`Task ${index + 1} has an unknown type "${type || '—'}". Use lab, topic, mock, quiz or manual.`);
  }
  const target = type === 'manual' ? clean(raw.target, 120) : clean(raw.target, 160);
  if (type !== 'manual' && !target) throw new Error(`Task ${index + 1} (${type}) needs a target`);
  if (type !== 'manual' && !taskAllowed({ type, target })) {
    throw new Error(`Task ${index + 1} target "${target}" does not match a ${type === 'quiz' ? 'quiz category' : type} available in this app`);
  }
  const count = Number.isFinite(Number(raw.count)) ? Math.max(1, Math.min(200, Math.round(Number(raw.count)))) : (type === 'quiz' ? 5 : type === 'mock' ? 1 : 1);
  const id = slug(raw.id) || `task-${index + 1}`;
  const normalized = {
    id,
    title: clean(raw.title, 140) || (type === 'manual' ? target || `Classroom task ${index + 1}` : taskTargetLabel({ type, target })),
    type,
    target,
    count,
    note: clean(raw.note, ASSIGNMENT_LIMITS.note),
  };
  if (type !== 'quiz' && type !== 'mock') normalized.count = 1;
  return normalized;
}

export function normalizeAssignment(raw, { fallback = '' } = {}) {
  if (!isObject(raw)) return null;
  const title = clean(raw.title, ASSIGNMENT_LIMITS.title);
  if (!title) return null;
  const tasksRaw = Array.isArray(raw.tasks) ? raw.tasks : [];
  if (!tasksRaw.length) return null;
  let tasks;
  try {
    tasks = tasksRaw.slice(0, ASSIGNMENT_LIMITS.tasks).map(normalizeTask);
  } catch {
    return null;
  }
  const seen = new Set();
  for (const t of tasks) {
    if (seen.has(t.id)) t.id = `${t.id}-${seen.size + 1}`;
    seen.add(t.id);
  }
  const manual = {};
  if (isObject(raw.manual)) {
    for (const t of tasks) if (raw.manual[t.id] === true) manual[t.id] = true;
  }
  const dueDate = validDate(raw.dueDate) ? raw.dueDate : '';
  const id = slug(raw.id) || slug(fallback) || fallbackId('asg');
  return {
    schema: ASSIGNMENT_SCHEMA,
    id,
    title,
    instructor: clean(raw.instructor, ASSIGNMENT_LIMITS.instructor),
    className: clean(raw.className, ASSIGNMENT_LIMITS.className),
    dueDate,
    instructions: cleanMultiline(raw.instructions, ASSIGNMENT_LIMITS.instructions),
    createdAt: clean(raw.createdAt, 40),
    importedAt: clean(raw.importedAt, 40),
    tasks,
    manual,
  };
}

export function parseAssignmentJson(input, opts = {}) {
  let parsed = input;
  if (typeof input === 'string') {
    const text = input.trim();
    if (!text) throw new Error('Paste assignment JSON or choose a JSON file first');
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('That assignment is not valid JSON — paste the whole file and try again');
    }
  }
  if (!isObject(parsed)) throw new Error('Assignment JSON must be an object with title, dueDate and tasks');
  if (parsed.schema !== ASSIGNMENT_SCHEMA) {
    throw new Error(`Assignment JSON must use schema "${ASSIGNMENT_SCHEMA}"`);
  }
  if (!clean(parsed.title, ASSIGNMENT_LIMITS.title)) throw new Error('Assignment needs a title');
  if (!Array.isArray(parsed.tasks) || !parsed.tasks.length) throw new Error('Assignment needs at least one task');
  if (parsed.tasks.length > ASSIGNMENT_LIMITS.tasks) throw new Error(`An assignment can have at most ${ASSIGNMENT_LIMITS.tasks} tasks`);
  const normalizedTasks = parsed.tasks.map(normalizeTask);
  const seen = new Set();
  for (const t of normalizedTasks) {
    if (seen.has(t.id)) throw new Error(`Duplicate task id "${t.id}" in assignment`);
    seen.add(t.id);
  }
  if (parsed.dueDate && !validDate(parsed.dueDate)) throw new Error('dueDate must be YYYY-MM-DD (or left empty)');
  return normalizeAssignment({ ...parsed, tasks: normalizedTasks }, opts);
}

export function normalizeClassroom(raw) {
  const list = Array.isArray(raw?.assignments) ? raw.assignments : [];
  const byId = new Map();
  for (const item of list) {
    const cleanItem = normalizeAssignment(item);
    if (!cleanItem) continue;
    if (byId.has(cleanItem.id)) byId.delete(cleanItem.id);
    byId.set(cleanItem.id, cleanItem);
  }
  return { assignments: [...byId.values()].slice(-ASSIGNMENT_LIMITS.assignments) };
}

export const ASSIGNMENT_TEMPLATES = [
  {
    id: 'gst-returns-week',
    title: 'GST returns and input tax credit week',
    instructor: 'Practice faculty (template)',
    className: 'GST foundation',
    dueDate: '',
    instructions: 'Read the two guides, complete the registration drill, answer five GST questions, then sit the sectional GST mock. Bring one fictional invoice to class and classify CGST/SGST or IGST.',
    tasks: [
      { id: 'read-registration', title: 'Read GST Registration guide', type: 'topic', target: 'gst-registration' },
      { id: 'read-returns', title: 'Read GST Returns guide', type: 'topic', target: 'gst-returns' },
      { id: 'drill-registration', title: 'Complete GST registration drill', type: 'lab', target: 'gst-registration-drill' },
      { id: 'quiz-gst', title: 'Answer 5 GST questions', type: 'quiz', target: 'GST', count: 5 },
      { id: 'mock-gst', title: 'Submit the GST sectional mock exam', type: 'mock', target: 'gst', count: 1 },
      { id: 'manual-invoice', title: 'Bring a fictional tax invoice and mark the tax heads', type: 'manual', target: 'Class worksheet' },
    ],
  },
  {
    id: 'itr-salary-case',
    title: 'ITR-1 salary case study',
    instructor: 'Practice faculty (template)',
    className: 'Income Tax foundation',
    dueDate: '',
    instructions: 'Study the ITR-1 and salary guides, work the five ITR-1 cases, answer five Income Tax questions and attempt the sectional mock. Write the working for one case in your notebook.',
    tasks: [
      { id: 'read-itr1', title: 'Read Which ITR form guide', type: 'topic', target: 'itr-1' },
      { id: 'read-salary', title: 'Read Salary and HRA guide', type: 'topic', target: 'salary-hra' },
      { id: 'lab-itr1', title: 'Pass the ITR-1 practice cases', type: 'lab', target: 'itr1-cases' },
      { id: 'quiz-income-tax', title: 'Answer 5 Income Tax questions', type: 'quiz', target: 'Income Tax', count: 5 },
      { id: 'mock-income-tax', title: 'Submit the Income Tax sectional mock exam', type: 'mock', target: 'income-tax', count: 1 },
      { id: 'manual-working', title: 'Write the tax computation working for one case', type: 'manual', target: 'Notebook worksheet' },
    ],
  },
  {
    id: 'accounting-cycle',
    title: 'Accounting cycle, vouchers and final accounts',
    instructor: 'Practice faculty (template)',
    className: 'Applied accounting',
    dueDate: '',
    instructions: 'Read the accounting basics and GST accounting guides, complete the voucher labs and final accounts statements, answer four Accounting questions, then write the closing journal entries by hand.',
    tasks: [
      { id: 'read-basics', title: 'Read Accounting Basics guide', type: 'topic', target: 'accounting-basics' },
      { id: 'read-gst-accounting', title: 'Read GST Accounting guide', type: 'topic', target: 'gst-accounting' },
      { id: 'lab-tally', title: 'Complete Tally voucher practice', type: 'lab', target: 'tally-vouchers' },
      { id: 'lab-bank', title: 'Complete Bank statement vouchers', type: 'lab', target: 'bank-vouchers' },
      { id: 'lab-final', title: 'Complete Final accounts analysis', type: 'lab', target: 'painting-final-accounts' },
      { id: 'quiz-accounting', title: 'Answer 4 Accounting questions', type: 'quiz', target: 'Accounting', count: 4 },
      { id: 'manual-closing', title: 'Prepare a fictional trial balance and closing entries', type: 'manual', target: 'Class worksheet' },
    ],
  },
  {
    id: 'payroll-month',
    title: 'Payroll, PF, ESI and TDS month',
    instructor: 'Practice faculty (template)',
    className: 'Payroll and compliance',
    dueDate: '',
    instructions: 'Read the PF, ESI and TDS payer guides, run the TDS calculator and compliance checker, answer five TDS/TCS questions and attempt the TDS and payroll sectional mock.',
    tasks: [
      { id: 'read-pf', title: 'Read PF registration guide', type: 'topic', target: 'pf-registration' },
      { id: 'read-esi', title: 'Read ESI registration guide', type: 'topic', target: 'esi-registration' },
      { id: 'read-tds', title: 'Read TDS payer guide', type: 'topic', target: 'tds-payer' },
      { id: 'lab-tds', title: 'Complete TDS calculator scenarios', type: 'lab', target: 'tds-calculator' },
      { id: 'lab-compliance', title: 'Complete the compliance checker', type: 'lab', target: 'compliance-checker' },
      { id: 'quiz-tds', title: 'Answer 5 TDS/TCS questions', type: 'quiz', target: 'TDS & TCS', count: 5 },
      { id: 'mock-payroll', title: 'Submit the TDS, Payroll and Registrations mock', type: 'mock', target: 'tds-payroll', count: 1 },
    ],
  },
];

export function templateById(id) {
  return ASSIGNMENT_TEMPLATES.find((t) => t.id === id) || null;
}

export function assignmentFromTemplate(templateId, { id = '', nowISO = new Date().toISOString() } = {}) {
  const template = templateById(templateId);
  if (!template) throw new Error('Unknown classroom template');
  return normalizeAssignment({
    ...template,
    id: id || `${template.id}-${Date.now().toString(36)}`,
    schema: ASSIGNMENT_SCHEMA,
    createdAt: nowISO,
    importedAt: nowISO,
    manual: {},
  });
}

export function taskHref(task) {
  if (!task) return '';
  if (task.type === 'lab') return `#training?tab=labs&lab=${encodeURIComponent(task.target)}`;
  if (task.type === 'topic') return `#training?tab=learn&topic=${encodeURIComponent(task.target)}`;
  if (task.type === 'mock') return '#mock-exam';
  if (task.type === 'quiz') return `#training?tab=quiz&cat=${encodeURIComponent(task.target)}`;
  return '';
}

export function taskStatus(assignment, task, state) {
  const id = String(task?.id || '');
  const need = Math.max(1, Number(task?.count) || 1);
  if (!task || !assignment) return { id, done: false, detail: '', href: taskHref(task) };
  const href = taskHref(task);
  if (task.type === 'lab') {
    const done = Boolean(state?.labs?.attempts?.[task.target]?.completedAt);
    return { id, done, detail: done ? 'Completed' : 'Not completed', href };
  }
  if (task.type === 'topic') {
    const done = Boolean(state?.learn?.learned?.[task.target]);
    return { id, done, detail: done ? 'Marked studied' : 'Not studied', href };
  }
  if (task.type === 'mock') {
    const attempts = Array.isArray(state?.mockExams?.attempts) ? state.mockExams.attempts : [];
    const count = attempts.filter((a) => a && a.sectionId === task.target).length;
    const done = count >= need;
    return { id, done, detail: `${Math.min(count, need)}/${need} submitted`, attempts: count, href };
  }
  if (task.type === 'quiz') {
    const count = quizAnsweredCount(task.target, state);
    const done = count >= need;
    return { id, done, detail: `${Math.min(count, need)}/${need} answered`, answered: count, href };
  }
  const done = assignment?.manual?.[id] === true;
  return { id, done, detail: done ? 'Marked done' : 'To do', href };
}

export function assignmentProgress(assignment, state) {
  const tasks = Array.isArray(assignment?.tasks) ? assignment.tasks : [];
  const rows = tasks.map((task) => {
    const status = taskStatus(assignment, task, state);
    return {
      id: task.id, title: task.title, type: task.type, target: task.target,
      count: task.count || 1, note: task.note || '', href: status.href, done: status.done, detail: status.detail,
    };
  });
  const done = rows.filter((r) => r.done).length;
  const total = rows.length;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0, complete: total > 0 && done === total, tasks: rows };
}

export function classroomSummary(assignments, state) {
  const list = Array.isArray(assignments) ? assignments : [];
  const rows = list.map((assignment) => ({ assignment, progress: assignmentProgress(assignment, state) }));
  const complete = rows.filter((r) => r.progress.complete).length;
  return {
    total: rows.length,
    complete,
    active: rows.length - complete,
    pct: rows.length ? Math.round(rows.reduce((n, r) => n + r.progress.pct, 0) / rows.length) : 0,
    rows,
  };
}

export function assignmentJsonText(assignment) {
  const cleanItem = normalizeAssignment(assignment);
  if (!cleanItem) throw new Error('Assignment is not valid');
  const { manual, importedAt, createdAt, ...shareable } = cleanItem;
  void manual; void importedAt; void createdAt;
  return JSON.stringify({ ...shareable, schema: ASSIGNMENT_SCHEMA }, null, 2);
}

export function progressJsonText(assignments, state, { student = '', exportedAt = new Date().toISOString() } = {}) {
  const summary = classroomSummary(assignments, state);
  const payload = {
    schema: PROGRESS_SCHEMA,
    exportedAt,
    student: clean(student, 80),
    note: 'TRAINING ONLY — local practice progress, not an official result or certificate.',
    summary: { total: summary.total, complete: summary.complete, active: summary.active, pct: summary.pct },
    assignments: summary.rows.map(({ assignment, progress }) => ({
      id: assignment.id,
      title: assignment.title,
      className: assignment.className,
      dueDate: assignment.dueDate,
      progress,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function worksheetText(assignment, state, { student = '', printedOn = '' } = {}) {
  const item = normalizeAssignment(assignment);
  if (!item) return '';
  const progress = assignmentProgress(item, state);
  const lines = [
    'TaxPractice classroom worksheet',
    'TRAINING ONLY — practice worksheet, not an official assessment or certificate.',
    '',
    `Assignment: ${item.title}`,
    `Class: ${item.className || '—'}`,
    `Instructor: ${item.instructor || '—'}`,
    `Due date: ${item.dueDate || '—'}`,
    `Student: ${student || '—'}`,
    `Printed: ${printedOn || new Date().toISOString().slice(0, 10)}`,
    '',
    'Instructions',
    item.instructions || 'Complete each task below and note your working.',
    '',
    'Tasks',
  ];
  progress.tasks.forEach((t, i) => {
    lines.push(`${i + 1}. [${t.done ? 'x' : ' '}] ${t.title} (${t.type}${t.target ? `: ${t.target}` : ''}) — ${t.detail}`);
    if (t.note) lines.push(`   Note: ${t.note}`);
    if (t.href) lines.push(`   Open in app: ${t.href}`);
    lines.push('   Working:');
    lines.push('   ____________________________________________________________________');
  });
  lines.push('', `Progress: ${progress.done} of ${progress.total} tasks complete (${progress.pct}%)`, '', 'TRAINING / PRACTICE NOTE: figures and answers are for classroom practice only.');
  return lines.join('\n');
}

export function classroomCatalog() {
  return {
    labs: LABS.map((l) => ({ id: l.id, title: l.title })),
    topics: LEARN_TOPICS.map((t) => ({ id: t.id, title: t.title })),
    mocks: MOCK_SECTIONS.map((s) => ({ id: s.id, title: s.title })),
    quizzes: QUIZ_CATEGORIES.map((c) => ({ id: c, title: c, questions: QUIZ_QUESTIONS.filter((q) => q.cat === c).length })),
  };
}
