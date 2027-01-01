import test from 'node:test';
import assert from 'node:assert/strict';

const learn = await import('../src/training/learn-data.js');
const labs = await import('../src/training/tutor/labs/catalog.js');
const quiz = await import('../src/training/quiz-data.js');
const curriculum = await import('../src/training/curriculum.js');
const guideOrder = await import('../src/training/guide-order.js');
const graphData = await import('../src/training/knowledge-graph-data.js');
const force = await import('../src/training/force-layout.js');

function emptyState() {
  return {
    learn: { learned: {}, checks: {}, lastTopic: '' },
    quiz: { answered: {}, sessions: [] },
    labs: { attempts: {} },
    progression: { teacherUnlocked: false },
    invoices: [], purchases: [], expenses: [], journals: [], payments: [],
  };
}

test('ordered curriculum covers every real topic exactly once in the requested order', () => {
  const lessonIds = curriculum.LESSONS.map((l) => l.id);
  const topicIds = learn.LEARN_TOPICS.map((t) => t.id);
  assert.equal(lessonIds.length, learn.LEARN_TOPICS.length);
  assert.equal(new Set(lessonIds).size, lessonIds.length, 'lesson ids are unique');
  for (const id of topicIds) assert.ok(lessonIds.includes(id), `curriculum misses topic ${id}`);

  const titles = curriculum.COURSES.map((c) => c.category);
  assert.equal(titles[0], 'Accounting', 'Accounting comes first');
  assert.equal(titles[1], 'Income Tax', 'Income Tax comes second');
  assert.equal(titles[2], 'TDS & TCS', 'TDS comes third');
  assert.equal(titles[3], 'GST', 'GST comes fourth');
  assert.ok(titles.length >= learn.LEARN_CATEGORIES.length, 'every category has a course');

  // Every unit has real topics, a real course and practical labs mapped later.
  for (const unit of curriculum.UNITS) {
    assert.ok(unit.lessonIds.length > 0, `${unit.id} has lessons`);
    assert.ok(curriculum.COURSE_BY_ID.has(unit.courseId), `${unit.id} belongs to a course`);
  }
  // Progression guide order matches the curriculum order per category.
  for (const [category, ids] of Object.entries(guideOrder.GUIDE_ORDER)) {
    const fromCurriculum = curriculum.LESSONS.filter((l) => l.category === category).map((l) => l.id);
    assert.deepEqual(fromCurriculum, ids, `${category} guide order matches progression order`);
  }
});

test('curriculum prerequisites are real, earlier in the sequence and never loop', () => {
  const index = new Map(curriculum.LESSONS.map((l, i) => [l.id, i]));
  for (const [i, lesson] of curriculum.LESSONS.entries()) {
    for (const pre of lesson.prerequisites) {
      assert.ok(index.has(pre), `${lesson.id} prerequisite ${pre} exists`);
      assert.ok(index.get(pre) < i, `${lesson.id} prerequisite ${pre} comes earlier`);
    }
    if (i === 0) assert.deepEqual(lesson.prerequisites, [], 'first lesson has no prerequisite');
    else assert.ok(lesson.prerequisites.includes(curriculum.LESSONS[i - 1].id), `${lesson.id} follows the previous lesson`);
  }
  // Concept prerequisites cross chapters and subjects.
  assert.ok(curriculum.lessonById('itr-1').prerequisites.includes('salary-hra'));
  assert.ok(curriculum.lessonById('business-compliance').prerequisites.includes('gst-registration'));
  assert.ok(curriculum.lessonById('capital-gains-basics').prerequisites.includes('income-tax-act-2025'));
  assert.ok(curriculum.lessonById('gst-returns').prerequisites.includes('gst-registration'));
});

test('curriculum lessons, practicals and resources map to real app URLs', () => {
  for (const lesson of curriculum.LESSONS) {
    assert.equal(lesson.href, `#training?tab=learn&topic=${encodeURIComponent(lesson.id)}`);
    assert.ok(lesson.title.length > 2 && lesson.description, `${lesson.id} has text`);
  }
  assert.equal(curriculum.PRACTICALS.length, labs.LABS.length);
  for (const lab of labs.LABS) {
    const practical = curriculum.PRACTICAL_BY_ID.get(lab.id);
    assert.ok(practical, `practical ${lab.id} exists`);
    assert.ok(practical.primaryLesson && curriculum.lessonById(practical.primaryLesson), `practical ${lab.id} maps to a real guide`);
    assert.equal(practical.href, `#training?tab=labs&lab=${encodeURIComponent(lab.id)}`);
  }
  assert.ok(curriculum.RESOURCES.length >= 10);
  const sales = curriculum.RESOURCE_BY_ID.get('sales');
  assert.equal(sales.href, '#sales');
  assert.ok(sales.lessonIds.includes('accounting-basics'));
  for (const paper of quiz.QUIZ_PAPERS) {
    const node = curriculum.RESOURCE_BY_ID.get(`paper-${paper.id}`);
    assert.ok(node, `paper resource ${paper.id} exists`);
    assert.equal(node.href, `#training?tab=quiz&paper=${encodeURIComponent(paper.id)}`);
  }
  assert.ok(curriculum.REWARDS.length >= 5);
  const rewards = curriculum.rewardStatus(250);
  assert.ok(rewards.some((r) => r.earned) && rewards.some((r) => !r.earned));
});

test('lesson, lab and resource status distinguish completed, available and locked', () => {
  const state = emptyState();
  assert.equal(curriculum.lessonStatus('accounting-basics', state), 'available');
  assert.equal(curriculum.lessonStatus('tally-vouchers', state), 'locked');
  assert.equal(curriculum.lessonStatus('gst-registration', state), 'locked');
  assert.equal(curriculum.labStatus('tally-vouchers', state), 'locked');
  assert.equal(curriculum.resourceStatus('sales', state), 'locked');
  assert.equal(curriculum.nextLesson(state)?.id, 'accounting-basics');
  assert.equal(curriculum.unitStatus('acc-recording', state), 'available');
  assert.equal(curriculum.courseStatus('accounting', state), 'available');
  assert.equal(curriculum.courseStatus('gst', state), 'locked');

  state.learn.learned['accounting-basics'] = '2027-01-01';
  assert.equal(curriculum.lessonStatus('accounting-basics', state), 'completed');
  assert.equal(curriculum.lessonStatus('tally-vouchers', state), 'available');
  assert.equal(curriculum.lessonStatus('bank-vouchers', state), 'locked');
  assert.equal(curriculum.labStatus('tally-vouchers', state), 'locked');
  assert.equal(curriculum.labStatus('accounting-terms', state), 'available');
  assert.equal(curriculum.resourceStatus('sales', state), 'available');
  assert.equal(curriculum.nextLesson(state)?.id, 'tally-vouchers');

  state.labs.attempts['tally-vouchers'] = { completedAt: '2027-01-01T10:00:00.000Z' };
  assert.equal(curriculum.labStatus('tally-vouchers', state), 'completed');
  state.invoices.push({ id: 'inv1', status: 'Saved' });
  assert.equal(curriculum.resourceStatus('sales', state), 'completed');
  assert.equal(curriculum.resourceStatus('tab-gstreg', state), 'locked');

  const progress = curriculum.curriculumProgress(state);
  assert.equal(progress.lessonsDone, 1);
  assert.equal(progress.lessonsTotal, curriculum.LESSONS.length);
  assert.ok(progress.pct > 0);
});

test('teacher unlock opens locked guides without marking them complete', () => {
  const state = emptyState();
  state.progression.teacherUnlocked = true;
  assert.equal(curriculum.lessonStatus('gst-registration', state), 'available');
  assert.equal(curriculum.lessonStatus('accounting-basics', state), 'available');
  assert.equal(curriculum.labStatus('tally-vouchers', state), 'available');
  state.learn.learned['accounting-basics'] = '2027-01-01';
  assert.equal(curriculum.lessonStatus('accounting-basics', state), 'completed');
});

test('Legendary units need every unit guide and correct answers to unit questions', () => {
  const state = emptyState();
  assert.equal(curriculum.isUnitLegendary('acc-recording', state), false);
  for (const id of ['accounting-basics', 'tally-vouchers', 'bank-vouchers']) state.learn.learned[id] = '2027-01-01';
  assert.equal(curriculum.unitStatus('acc-recording', state), 'available', 'practicals still open');
  assert.equal(curriculum.isUnitLegendary('acc-recording', state), false, 'practicals still needed');
  for (const labId of ['tally-vouchers', 'bank-vouchers', 'accounting-terms']) {
    state.labs.attempts[labId] = { completedAt: '2027-01-01T10:00:00.000Z' };
  }
  assert.equal(curriculum.unitStatus('acc-recording', state), 'completed');
  assert.equal(curriculum.isUnitLegendary('acc-recording', state), false, 'quiz answers still needed');
  const questions = quiz.QUIZ_QUESTIONS.filter((q) => ['accounting-basics', 'tally-vouchers', 'bank-vouchers'].includes(q.topicId));
  for (const q of questions) state.quiz.answered[q.id] = { chosen: q.answer, correct: true };
  assert.equal(curriculum.isUnitLegendary('acc-recording', state), true);
  if (questions.length) {
    const first = questions[0];
    state.quiz.answered[first.id] = { chosen: first.answer, correct: false };
    assert.equal(curriculum.isUnitLegendary('acc-recording', state), false);
  }
});

test('knowledge graph is built from real data with all node types and link kinds', () => {
  const graph = graphData.buildKnowledgeGraph(emptyState());
  assert.equal(graph.summary.byType.subject, curriculum.COURSES.length);
  assert.equal(graph.summary.byType.chapter, curriculum.UNITS.length);
  assert.equal(graph.summary.byType.lesson, learn.LEARN_TOPICS.length);
  assert.equal(graph.summary.byType.practical, labs.LABS.length);
  assert.equal(graph.summary.byType.resource, curriculum.RESOURCES.length);
  assert.equal(graph.nodes.length, graph.summary.nodes);
  assert.equal(graph.links.length, graph.summary.links);

  // Every lesson, lab and resource is a node with a real href.
  for (const topic of learn.LEARN_TOPICS) {
    const node = graph.byId.get(`lesson:${topic.id}`);
    assert.ok(node, `graph has lesson ${topic.id}`);
    assert.match(node.href, /^#/);
    assert.ok(node.description && node.subject && node.chapter);
  }
  for (const lab of labs.LABS) assert.ok(graph.byId.has(`practical:${lab.id}`));

  const kinds = new Set(graph.links.map((l) => l.kind));
  for (const kind of ['contains', 'prerequisite', 'related', 'practice', 'resource']) assert.ok(kinds.has(kind), `link kind ${kind} exists`);
  assert.ok(graph.links.some((l) => l.kind === 'related' && l.bidirectional), 'related links are bidirectional');
  assert.ok(graph.links.some((l) => l.kind === 'related' && l.crossChapter), 'cross-chapter related links exist');
  assert.ok(graph.links.some((l) => l.kind === 'prerequisite' && l.crossSubject), 'cross-subject prerequisite links exist');
  // Prerequisite edges always point forward in the course path.
  const order = new Map(curriculum.LESSONS.map((l) => [`lesson:${l.id}`, l.order]));
  for (const link of graph.links.filter((l) => l.kind === 'prerequisite')) {
    assert.ok(order.get(link.source) < order.get(link.target), 'prerequisite edge points to the later lesson');
  }
  // Graph statuses use the saved state.
  assert.equal(graph.byId.get('lesson:accounting-basics').status, 'available');
  assert.equal(graph.byId.get('lesson:gst-registration').status, 'locked');
  assert.equal(graph.byId.get('subject:accounting').status, 'available');
  assert.equal(graph.byId.get('subject:gst').status, 'locked');
  assert.equal(graph.byId.get('chapter:acc-recording').status, 'available');
  assert.equal(graph.summary.byStatus.completed, 0);

  const state = emptyState();
  state.learn.learned['accounting-basics'] = '2027-01-01';
  const graph2 = graphData.buildKnowledgeGraph(state);
  assert.equal(graph2.byId.get('lesson:accounting-basics').status, 'completed');
  assert.equal(graph2.byId.get('lesson:accounting-basics').progress, 100);
  assert.equal(graph2.byId.get('lesson:tally-vouchers').status, 'available');
  assert.ok(graph2.summary.byStatus.completed >= 1);
});

test('local graph returns the selected node and its direct connections', () => {
  const graph = graphData.buildKnowledgeGraph(emptyState());
  const root = 'lesson:salary-hra';
  const local = graphData.localSubgraph(graph, root, 1);
  const ids = new Set(local.nodes.map((n) => n.id));
  assert.ok(ids.has(root));
  for (const neighbor of graph.adjacency.get(root)) assert.ok(ids.has(neighbor.id), `local graph keeps neighbor ${neighbor.id}`);
  for (const link of local.links) {
    assert.ok(ids.has(link.source) && ids.has(link.target));
  }
  assert.ok(local.nodes.length < graph.nodes.length, 'local graph is smaller than global graph');
  assert.deepEqual(graphData.localSubgraph(graph, 'missing:id').nodes, []);
});

test('force layout is deterministic, settles and handles drag and reset', () => {
  const graph = graphData.buildKnowledgeGraph(emptyState());
  const a = force.createForceLayout(graph.nodes, graph.links);
  const b = force.createForceLayout(graph.nodes, graph.links);
  for (let i = 0; i < a.nodes.length; i += 1) {
    assert.equal(a.nodes[i].x, b.nodes[i].x);
    assert.equal(a.nodes[i].y, b.nodes[i].y);
  }
  const ticks = a.run(260);
  assert.ok(ticks > 0);
  assert.ok(a.alpha <= 0.02);
  for (const node of a.nodes) {
    assert.ok(Number.isFinite(node.x) && Number.isFinite(node.y), `${node.id} has finite coordinates`);
  }
  const bounds = a.bounds();
  assert.ok(bounds.maxX > bounds.minX && bounds.maxY > bounds.minY);

  a.reheat(0.8);
  assert.ok(a.alpha >= 0.8);
  a.startDrag('lesson:accounting-basics');
  a.dragTo('lesson:accounting-basics', 12, -34);
  assert.equal(a.nodeById('lesson:accounting-basics').x, 12);
  assert.equal(a.nodeById('lesson:accounting-basics').fixed, true);
  a.endDrag();
  assert.equal(a.nodeById('lesson:accounting-basics').fixed, false);
  a.resetPositions();
  assert.equal(a.ticks, 0);

  // Larger synthetic graph exercises the spatial-grid path and stays fast.
  const bigNodes = Array.from({ length: 420 }, (_, i) => ({ id: `n${i}`, type: i % 5 === 0 ? 'subject' : 'lesson', degree: 2, connections: 2 }));
  const bigLinks = Array.from({ length: 500 }, (_, i) => ({ source: `n${i % 420}`, target: `n${(i * 7 + 3) % 420}`, kind: 'related' }));
  const big = force.createForceLayout(bigNodes, bigLinks);
  const started = Date.now();
  big.run(12);
  assert.ok(Date.now() - started < 2000, 'large graph should simulate without hanging');
  assert.ok(big.nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y)));
});
