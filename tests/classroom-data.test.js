import test from 'node:test';
import assert from 'node:assert/strict';

const {
  ASSIGNMENT_SCHEMA, PROGRESS_SCHEMA, ASSIGNMENT_TEMPLATES, ASSIGNMENT_TASK_TYPES,
  parseAssignmentJson, normalizeAssignment, normalizeClassroom, assignmentFromTemplate,
  assignmentProgress, taskStatus, taskHref, classroomSummary, assignmentJsonText,
  progressJsonText, worksheetText, templateById, classroomCatalog,
} = await import('../src/classroom-data.js');
const { LABS } = await import('../src/training/tutor/labs/catalog.js');
const { LEARN_TOPICS } = await import('../src/training/learn-data.js');
const { MOCK_SECTIONS } = await import('../src/training/mock-data.js');
const { QUIZ_CATEGORIES, QUIZ_QUESTIONS } = await import('../src/training/quiz-data.js');

const NOW = '2026-12-27T09:00:00.000Z';

function emptyState() {
  return { labs: { attempts: {} }, learn: { learned: {} }, mockExams: { active: null, attempts: [] }, quiz: { answered: {} } };
}

test('built-in classroom templates use valid targets and cover all task types', () => {
  assert.ok(ASSIGNMENT_TEMPLATES.length >= 4);
  const ids = new Set(ASSIGNMENT_TEMPLATES.map((t) => t.id));
  assert.equal(ids.size, ASSIGNMENT_TEMPLATES.length);
  const typesSeen = new Set();
  for (const t of ASSIGNMENT_TEMPLATES) {
    const a = assignmentFromTemplate(t.id, { id: `asg-${t.id}`, nowISO: NOW });
    assert.equal(a.schema, ASSIGNMENT_SCHEMA);
    assert.equal(a.id, `asg-${t.id}`);
    assert.ok(a.tasks.length >= 4 && a.tasks.length <= 20);
    assert.equal(new Set(a.tasks.map((x) => x.id)).size, a.tasks.length);
    for (const task of a.tasks) {
      typesSeen.add(task.type);
      assert.ok(ASSIGNMENT_TASK_TYPES.includes(task.type));
      if (task.type === 'lab') assert.ok(LABS.some((l) => l.id === task.target), `missing lab ${task.target}`);
      if (task.type === 'topic') assert.ok(LEARN_TOPICS.some((x) => x.id === task.target), `missing topic ${task.target}`);
      if (task.type === 'mock') assert.ok(MOCK_SECTIONS.some((s) => s.id === task.target), `missing mock ${task.target}`);
      if (task.type === 'quiz') assert.ok(QUIZ_CATEGORIES.includes(task.target), `missing quiz category ${task.target}`);
    }
  }
  assert.deepEqual([...typesSeen].sort(), [...ASSIGNMENT_TASK_TYPES].sort());
  assert.equal(templateById('missing'), null);
  assert.throws(() => assignmentFromTemplate('missing'), /Unknown classroom template/);
  const catalog = classroomCatalog();
  assert.equal(catalog.labs.length, LABS.length);
  assert.equal(catalog.topics.length, LEARN_TOPICS.length);
  assert.equal(catalog.quizzes.length, QUIZ_CATEGORIES.length);
  assert.ok(catalog.quizzes.every((q) => q.questions === QUIZ_QUESTIONS.filter((x) => x.cat === q.id).length));
});

test('parseAssignmentJson validates schema, fields, targets and size limits', () => {
  const raw = {
    schema: ASSIGNMENT_SCHEMA,
    id: 'class-1',
    title: 'Week 1 GST',
    instructor: 'Ms Practice',
    className: 'Batch A',
    dueDate: '2027-01-10',
    instructions: 'Finish the tasks.',
    tasks: [
      { id: 'lab1', title: 'Registration drill', type: 'lab', target: 'gst-registration-drill' },
      { id: 'topic1', title: 'Read returns', type: 'topic', target: 'gst-returns' },
      { id: 'mock1', title: 'GST mock', type: 'mock', target: 'gst', count: 2 },
      { id: 'quiz1', title: '5 GST questions', type: 'quiz', target: 'GST', count: 5 },
      { id: 'manual1', title: 'Bring invoice', type: 'manual' },
    ],
  };
  const parsed = parseAssignmentJson(JSON.stringify(raw));
  assert.equal(parsed.id, 'class-1');
  assert.equal(parsed.tasks.length, 5);
  assert.equal(parsed.tasks[2].count, 2);
  assert.equal(parsed.tasks[3].count, 5);
  assert.equal(parsed.tasks[0].count, 1);
  assert.equal(parsed.tasks[4].target, '');
  assert.deepEqual(parsed.manual, {});
  assert.deepEqual(parseAssignmentJson(raw), parsed);

  assert.throws(() => parseAssignmentJson(''), /Paste assignment JSON/);
  assert.throws(() => parseAssignmentJson('{not json'), /not valid JSON/);
  assert.throws(() => parseAssignmentJson('[]'), /must be an object/);
  assert.throws(() => parseAssignmentJson({ ...raw, schema: 'v0' }), /must use schema/);
  assert.throws(() => parseAssignmentJson({ ...raw, title: '' }), /needs a title/);
  assert.throws(() => parseAssignmentJson({ ...raw, tasks: [] }), /at least one task/);
  assert.throws(() => parseAssignmentJson({ ...raw, dueDate: '10-01-2027' }), /YYYY-MM-DD/);
  assert.throws(() => parseAssignmentJson({ ...raw, tasks: Array.from({ length: 21 }, (_, i) => ({ id: `t${i}`, type: 'manual' })) }), /at most 20/);
  assert.throws(() => parseAssignmentJson({ ...raw, tasks: [{ id: 'x', type: 'video', target: 'x' }] }), /unknown type/);
  assert.throws(() => parseAssignmentJson({ ...raw, tasks: [{ id: 'x', type: 'lab', target: 'missing-lab' }] }), /does not match a lab/);
  assert.throws(() => parseAssignmentJson({ ...raw, tasks: [{ id: 'x', type: 'topic' }] }), /needs a target/);
  assert.throws(() => parseAssignmentJson({ ...raw, tasks: [{ id: 'x', type: 'lab', target: 'itr1-cases' }, { id: 'x', type: 'manual' }] }), /Duplicate task id/);

  // Malformed manual values are dropped, manual ticks kept only for tasks.
  const withManual = normalizeAssignment({ ...raw, manual: { lab1: true, ghost: true, topic1: 'yes' } });
  assert.deepEqual(withManual.manual, { lab1: true });
  assert.equal(normalizeAssignment({ title: '', tasks: [] }), null);
  assert.equal(normalizeAssignment('bad'), null);
  assert.ok(normalizeAssignment({ title: 'No id', tasks: [{ type: 'manual' }] }).id.startsWith('asg-'));
});

test('assignment progress tracks labs, topics, quizzes, mocks and manual tasks', () => {
  const assignment = parseAssignmentJson({
    schema: ASSIGNMENT_SCHEMA, id: 'progress-test', title: 'Progress', dueDate: '2027-01-15',
    tasks: [
      { id: 'lab', title: 'Lab', type: 'lab', target: 'bank-vouchers' },
      { id: 'topic', title: 'Topic', type: 'topic', target: 'accounting-basics' },
      { id: 'quiz', title: 'Quiz', type: 'quiz', target: 'Accounting', count: 2 },
      { id: 'mock', title: 'Mock', type: 'mock', target: 'accounting', count: 2 },
      { id: 'manual', title: 'Manual', type: 'manual', target: 'Worksheet' },
    ],
  });
  const state = emptyState();
  let progress = assignmentProgress(assignment, state);
  assert.deepEqual({ total: progress.total, done: progress.done, pct: progress.pct, complete: progress.complete }, { total: 5, done: 0, pct: 0, complete: false });
  assert.equal(progress.tasks[0].detail, 'Not completed');
  assert.equal(progress.tasks[2].detail, '0/2 answered');
  assert.equal(progress.tasks[0].href, '#training?tab=labs&lab=bank-vouchers');
  assert.equal(progress.tasks[1].href, '#training?tab=learn&topic=accounting-basics');
  assert.equal(progress.tasks[2].href, '#training?tab=quiz&cat=Accounting');
  assert.equal(progress.tasks[3].href, '#mock-exam');
  assert.equal(progress.tasks[4].href, '');
  assert.equal(taskHref({ type: 'manual' }), '');
  assert.equal(taskHref(null), '');

  state.labs.attempts['bank-vouchers'] = { completedAt: '2026-12-26T10:00:00.000Z' };
  state.learn.learned['accounting-basics'] = true;
  const accQuestions = QUIZ_QUESTIONS.filter((q) => q.cat === 'Accounting').slice(0, 2);
  state.quiz.answered[accQuestions[0].id] = { chosen: 0, correct: true };
  state.quiz.answered[accQuestions[1].id] = { chosen: 1, correct: false };
  state.quiz.answered[QUIZ_QUESTIONS.find((q) => q.cat === 'GST').id] = { chosen: 0 };
  state.mockExams.attempts.push({ id: 'm1', sectionId: 'accounting' });
  progress = assignmentProgress(assignment, state);
  assert.equal(progress.done, 3);
  assert.equal(progress.tasks[2].done, true);
  assert.equal(progress.tasks[2].detail, '2/2 answered');
  assert.equal(progress.tasks[3].done, false);
  assert.equal(progress.tasks[3].detail, '1/2 submitted');
  assert.equal(progress.complete, false);

  state.mockExams.attempts.push({ id: 'm2', sectionId: 'accounting' });
  progress = assignmentProgress(assignment, state);
  assert.equal(progress.done, 4);
  assert.equal(progress.tasks[3].done, true);
  assert.equal(progress.complete, false);
  assignment.manual.manual = true;
  progress = assignmentProgress(assignment, state);
  assert.equal(progress.complete, true);
  assert.equal(progress.pct, 100);
  assert.equal(taskStatus(assignment, assignment.tasks[4], state).done, true);

  // Answered entries with unknown question IDs are ignored; missing state is safe.
  assert.equal(taskStatus(assignment, assignment.tasks[2], { quiz: { answered: { ghost: { chosen: 0 }, ...state.quiz.answered } } }).answered, 2);
  assert.equal(assignmentProgress(assignment, null).done, 1);
  assert.equal(assignmentProgress(null, state).total, 0);
});

test('classroom summary, JSON sharing and worksheet text stay local and sanitised', () => {
  const a = assignmentFromTemplate('accounting-cycle', { id: 'acc-1', nowISO: NOW });
  const b = assignmentFromTemplate('gst-returns-week', { id: 'gst-1', nowISO: NOW });
  const state = emptyState();
  const summary = classroomSummary([a, b], state);
  assert.equal(summary.total, 2);
  assert.equal(summary.complete, 0);
  assert.equal(summary.active, 2);
  assert.equal(summary.pct, 0);
  assert.equal(classroomSummary(null, null).total, 0);

  const json = assignmentJsonText({ ...a, manual: { manual: true }, importedAt: NOW });
  const parsed = JSON.parse(json);
  assert.equal(parsed.schema, ASSIGNMENT_SCHEMA);
  assert.equal(parsed.id, 'acc-1');
  assert.equal(parsed.manual, undefined, 'local manual ticks stay out of shared assignment JSON');
  assert.equal(parseAssignmentJson(json).id, 'acc-1');

  const progress = JSON.parse(progressJsonText([a, b], state, { student: 'Test Student', exportedAt: NOW }));
  assert.equal(progress.schema, PROGRESS_SCHEMA);
  assert.equal(progress.student, 'Test Student');
  assert.equal(progress.exportedAt, NOW);
  assert.match(progress.note, /TRAINING ONLY/);
  assert.equal(progress.summary.total, 2);
  assert.equal(progress.assignments.length, 2);
  assert.equal(progress.assignments[0].progress.total, a.tasks.length);
  assert.equal(progress.assignments[0].title, a.title);

  const sheet = worksheetText(a, state, { student: 'Test Student', printedOn: '2026-12-27' });
  assert.match(sheet, /TaxPractice classroom worksheet/);
  assert.match(sheet, /TRAINING ONLY/);
  assert.match(sheet, /Assignment: Accounting cycle/);
  assert.match(sheet, /Student: Test Student/);
  assert.match(sheet, /1\. \[ \] Read Accounting Basics guide/);
  assert.match(sheet, /Working:/);
  assert.match(sheet, /TRAINING \/ PRACTICE NOTE/);
  assert.equal(worksheetText(null, state), '');
  const badInput = worksheetText({ ...a, title: 'Check <script> tags stay plain text', instructions: '<img>' }, state);
  assert.match(badInput, /TRAINING \/ PRACTICE NOTE/);
});

test('normalizeClassroom dedupes, caps and preserves valid assignments', () => {
  const valid = [
    assignmentFromTemplate('gst-returns-week', { id: 'g1', nowISO: NOW }),
    assignmentFromTemplate('itr-salary-case', { id: 'i1', nowISO: NOW }),
  ];
  let norm = normalizeClassroom({ assignments: valid });
  assert.deepEqual(norm.assignments.map((a) => a.id), ['g1', 'i1']);
  norm = normalizeClassroom({ assignments: [valid[0], { title: '', tasks: [] }, null, { ...valid[0], title: 'Updated GST' }, valid[1]] });
  assert.deepEqual(norm.assignments.map((a) => a.id), ['g1', 'i1']);
  assert.equal(norm.assignments[0].title, 'Updated GST');
  assert.deepEqual(normalizeClassroom(null), { assignments: [] });
  assert.deepEqual(normalizeClassroom({ assignments: 'bad' }), { assignments: [] });
  const many = Array.from({ length: 40 }, (_, i) => ({ ...valid[0], id: `a${i}` }));
  assert.equal(normalizeClassroom({ assignments: many }).assignments.length, 30);
  assert.equal(normalizeClassroom({ assignments: many }).assignments.at(-1).id, 'a39');
});


test('store persists classroom assignments through resets and backups without disturbing XP', async () => {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); },
    clear: () => mem.clear(),
  };
  const store = await import('../src/store.js');
  store.resetAll();
  assert.deepEqual(store.state.classroom, { assignments: [] });
  const a = assignmentFromTemplate('gst-returns-week', { id: 'store-gst', nowISO: NOW });
  const b = assignmentFromTemplate('accounting-cycle', { id: 'store-acc', nowISO: NOW });
  a.manual['manual-invoice'] = true;
  store.state.classroom.assignments = [a, b];
  store.state.gamification = {
    xp: 45,
    awards: { classroomTest: { xp: 45, at: NOW, label: 'Classroom test award', module: 'test' } },
    badges: {},
    activeDays: [],
  };
  store.save();

  store.resetBusinessData();
  assert.deepEqual(store.state.classroom.assignments.map((x) => x.id), ['store-gst', 'store-acc']);
  assert.equal(store.state.classroom.assignments[0].manual['manual-invoice'], true);
  assert.equal(store.state.gamification.xp, 45);

  store.startScenario('gst-goods-trader');
  assert.deepEqual(store.state.classroom.assignments.map((x) => x.id), ['store-gst', 'store-acc']);
  assert.equal(store.state.gamification.xp, 45);

  const exported = JSON.parse(store.exportBackup());
  assert.equal(exported.schemaVersion, 2);
  assert.equal(exported.classroom.assignments.length, 2);
  assert.equal(store.inspectBackup(JSON.stringify(exported)).counts.classroomAssignments, 2);

  store.resetAll();
  assert.deepEqual(store.state.classroom, { assignments: [] });
  assert.equal(store.state.gamification.xp, 0);

  store.importBackup(JSON.stringify(exported));
  assert.deepEqual(store.state.classroom.assignments.map((x) => x.id), ['store-gst', 'store-acc']);
  assert.equal(store.state.classroom.assignments[0].manual['manual-invoice'], true);
  assert.equal(store.state.gamification.xp, 45);
});
