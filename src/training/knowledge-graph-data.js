// Knowledge graph data derived only from the real study library, practical
// labs, resources and saved progress. Pure module — no DOM, store or canvas
// code lives here. The graph UI reads this model and never hard-codes nodes.
//
// Node types: subject, chapter, lesson, practical, resource.
// Link kinds: contains (parent-child), prerequisite, related (bidirectional,
// including cross-chapter / cross-subject), practice, resource.

import {
  COURSES, UNITS, LESSONS, PRACTICALS, RESOURCES,
  lessonById, courseStatus, unitStatus, lessonStatus, labStatus, resourceStatus,
  isLessonDone, isLabDone,
} from './curriculum.js';

export const GRAPH_NODE_TYPES = [
  { id: 'subject', label: 'Subjects', color: '#e05a66', lightColor: '#790B13', description: 'Courses in the learning order' },
  { id: 'chapter', label: 'Chapters', color: '#e8ae4a', lightColor: '#9a5a06', description: 'Units inside a course' },
  { id: 'lesson', label: 'Lessons', color: '#6f93ff', lightColor: '#173FAD', description: 'Study guides and topics' },
  { id: 'practical', label: 'Practical problems', color: '#58c9a5', lightColor: '#166534', description: 'Hands-on practice labs' },
  { id: 'resource', label: 'Resources', color: '#f6dfc4', lightColor: '#6b4a45', description: 'Books, practice modules and question papers' },
];

export const GRAPH_NODE_TYPE_BY_ID = new Map(GRAPH_NODE_TYPES.map((t) => [t.id, t]));

export const GRAPH_LINK_KINDS = [
  { id: 'contains', label: 'Parent-child', color: '#8b7f96' },
  { id: 'prerequisite', label: 'Prerequisite', color: '#6f93ff' },
  { id: 'related', label: 'Related (both ways)', color: '#f2a65a' },
  { id: 'practice', label: 'Lesson → practical', color: '#4fd1a5' },
  { id: 'resource', label: 'Lesson → resource', color: '#b58cff' },
];
export const GRAPH_LINK_KIND_BY_ID = new Map(GRAPH_LINK_KINDS.map((k) => [k.id, k]));

const UNIT_SUBJECT = new Map();
for (const unit of UNITS) UNIT_SUBJECT.set(unit.id, { subject: unit.courseTitle, unit: unit.title, courseId: unit.courseId });

export function graphNodeId(type, id) {
  return `${type}:${id}`;
}

// Builds the structural graph (nodes + links) without any saved progress.
export function buildGraphStructure() {
  const nodes = [];
  const links = [];
  const seenNodes = new Set();
  const seenLinks = new Set();

  const addNode = (node) => {
    if (seenNodes.has(node.id)) return;
    seenNodes.add(node.id);
    nodes.push(node);
  };
  const addLink = (source, target, kind, extra = {}) => {
    if (source === target || !seenNodes.has(source) || !seenNodes.has(target)) return;
    const pair = kind === 'related' ? [source, target].sort().join('|') : `${source}>${target}`;
    if (seenLinks.has(pair)) return;
    seenLinks.add(pair);
    links.push({ id: `${kind}:${pair}`, source, target, kind, ...extra });
  };

  // Subjects and chapters.
  for (const course of COURSES) {
    addNode({
      id: graphNodeId('subject', course.id), type: 'subject', refId: course.id,
      label: course.title, description: course.goal,
      subject: course.title, chapter: '', subjectId: course.id, unitId: '',
      href: '#course-path', xp: 0,
    });
    for (const unit of course.units) {
      addNode({
        id: graphNodeId('chapter', unit.id), type: 'chapter', refId: unit.id,
        label: unit.title, description: unit.description,
        subject: course.title, chapter: unit.title, subjectId: course.id, unitId: unit.id,
        href: '#course-path', xp: 0,
      });
    }
  }
  for (const unit of UNITS) addLink(graphNodeId('subject', unit.courseId), graphNodeId('chapter', unit.id), 'contains', { directed: true });

  // Lessons.
  for (const lesson of LESSONS) {
    addNode({
      id: graphNodeId('lesson', lesson.id), type: 'lesson', refId: lesson.id,
      label: lesson.title, description: lesson.description,
      subject: lesson.courseTitle, chapter: lesson.unitTitle,
      subjectId: lesson.courseId, unitId: lesson.unitId,
      href: lesson.href, xp: lesson.xp, level: lesson.level, icon: lesson.icon,
      order: lesson.order,
    });
  }
  for (const lesson of LESSONS) {
    addLink(graphNodeId('chapter', lesson.unitId), graphNodeId('lesson', lesson.id), 'contains', { directed: true });
  }

  // Practical labs and resources.
  for (const lab of PRACTICALS) {
    addNode({
      id: graphNodeId('practical', lab.id), type: 'practical', refId: lab.id,
      label: lab.title, description: lab.description,
      subject: lab.courseTitle, chapter: lab.unitTitle,
      subjectId: lab.courseId, unitId: lab.unitId,
      href: lab.href, xp: lab.xp, meta: `${lab.type}${lab.minutes ? ` · ${lab.minutes} min` : ''}`,
    });
  }
  for (const resource of RESOURCES) {
    addNode({
      id: graphNodeId('resource', resource.id), type: 'resource', refId: resource.id,
      label: resource.label, description: resource.description,
      subject: resource.courseTitle, chapter: resource.unitTitle,
      subjectId: resource.courseId, unitId: resource.unitId,
      href: resource.href, xp: 0, meta: resource.kind,
    });
  }

  // Prerequisite links (a prerequisite topic points to the topic that needs it).
  const lessonByIdFull = new Map(LESSONS.map((l) => [l.id, l]));
  for (const lesson of LESSONS) {
    for (const pre of lesson.prerequisites) {
      const from = lessonByIdFull.get(pre);
      if (!from) continue;
      const crossChapter = from.unitId !== lesson.unitId;
      addLink(graphNodeId('lesson', pre), graphNodeId('lesson', lesson.id), 'prerequisite', {
        directed: true, crossChapter, crossSubject: from.courseId !== lesson.courseId,
      });
    }
    // Related links (both ways), including cross-chapter and cross-subject.
    for (const rel of lesson.related) {
      const other = lessonByIdFull.get(rel);
      if (!other) continue;
      const a = graphNodeId('lesson', lesson.id);
      const b = graphNodeId('lesson', other.id);
      const [source, target] = a < b ? [a, b] : [b, a];
      addLink(source, target, 'related', {
        bidirectional: true,
        crossChapter: other.unitId !== lesson.unitId,
        crossSubject: other.courseId !== lesson.courseId,
      });
    }
  }

  // Lesson → practical and lesson → resource links.
  for (const lab of PRACTICALS) {
    for (const lessonId of lab.lessonIds) {
      addLink(graphNodeId('lesson', lessonId), graphNodeId('practical', lab.id), 'practice', { directed: true, related: true });
    }
  }
  for (const resource of RESOURCES) {
    for (const lessonId of resource.lessonIds) {
      addLink(graphNodeId('lesson', lessonId), graphNodeId('resource', resource.id), 'resource', { directed: true, related: true });
    }
  }

  // Degrees and importance weights.
  const degree = new Map();
  for (const link of links) {
    degree.set(link.source, (degree.get(link.source) || 0) + 1);
    degree.set(link.target, (degree.get(link.target) || 0) + 1);
  }
  for (const node of nodes) {
    node.degree = degree.get(node.id) || 0;
    node.weight = node.type === 'subject' ? 1.6 : node.type === 'chapter' ? 1.3 : node.type === 'lesson' ? 1 : node.type === 'practical' ? 0.95 : 0.85;
  }
  return { nodes, links };
}

const STATUS_ORDER = { completed: 2, available: 1, locked: 0 };

// Decorates the structural graph with saved progress from `state`.
export function buildKnowledgeGraph(state = {}) {
  const graph = buildGraphStructure();
  const nodes = graph.nodes.map((node) => {
    const decorated = { ...node, status: 'locked', progress: 0, progressText: '' };
    if (node.type === 'subject') {
      const course = COURSES.find((c) => c.id === node.refId);
      const courseLessons = course ? course.units.flatMap((u) => u.lessonIds) : [];
      const done = courseLessons.filter((id) => isLessonDone(state, id)).length;
      decorated.status = courseStatus(node.refId, state);
      decorated.progress = courseLessons.length ? Math.round((done / courseLessons.length) * 100) : 0;
      decorated.progressText = `${done} of ${courseLessons.length} guides studied`;
      decorated.meta = `${courseLessons.length} guides`;
    } else if (node.type === 'chapter') {
      const unit = UNITS.find((u) => u.id === node.refId);
      const ids = unit ? unit.lessonIds : [];
      const done = ids.filter((id) => isLessonDone(state, id)).length;
      decorated.status = unitStatus(node.refId, state);
      decorated.progress = ids.length ? Math.round((done / ids.length) * 100) : 0;
      decorated.progressText = `${done} of ${ids.length} guides studied`;
      decorated.meta = `${ids.length} guides · ${unit?.labIds.length || 0} practicals`;
    } else if (node.type === 'lesson') {
      const lesson = lessonById(node.refId);
      decorated.status = lessonStatus(node.refId, state);
      decorated.progress = decorated.status === 'completed' ? 100 : 0;
      decorated.progressText = decorated.status === 'completed' ? 'Guide studied' : decorated.status === 'available' ? 'Ready to study' : 'Locked until prerequisites are done';
      if (lesson) decorated.meta = `${lesson.level} · ${lesson.xp} XP`;
    } else if (node.type === 'practical') {
      decorated.status = labStatus(node.refId, state);
      decorated.progress = decorated.status === 'completed' ? 100 : 0;
      decorated.progressText = decorated.status === 'completed' ? 'Practical completed' : decorated.status === 'available' ? 'Ready to practise' : 'Locked until its guide is studied';
    } else if (node.type === 'resource') {
      decorated.status = resourceStatus(node.refId, state);
      decorated.progress = decorated.status === 'completed' ? 100 : 0;
      decorated.progressText = decorated.status === 'completed' ? 'Record saved' : decorated.status === 'available' ? 'Ready to open' : 'Locked until its guides are studied';
    }
    return decorated;
  });

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const adjacency = new Map(nodes.map((n) => [n.id, []]));
  for (const link of graph.links) {
    adjacency.get(link.source)?.push({ id: link.target, link });
    adjacency.get(link.target)?.push({ id: link.source, link });
  }
  for (const node of nodes) {
    const neighbors = adjacency.get(node.id) || [];
    node.connections = neighbors.length;
    node.prerequisites = neighbors
      .filter((n) => n.link.kind === 'prerequisite' && n.link.target === node.id)
      .map((n) => n.id);
    node.dependents = neighbors
      .filter((n) => n.link.kind === 'prerequisite' && n.link.source === node.id)
      .map((n) => n.id);
    node.related = neighbors
      .filter((n) => ['related', 'practice', 'resource'].includes(n.link.kind))
      .map((n) => n.id);
  }

  const summary = {
    nodes: nodes.length,
    links: graph.links.length,
    byType: Object.fromEntries(GRAPH_NODE_TYPES.map((t) => [t.id, nodes.filter((n) => n.type === t.id).length])),
    byStatus: Object.fromEntries(Object.keys(STATUS_ORDER).map((s) => [s, nodes.filter((n) => n.status === s).length])),
  };
  return { nodes, links: graph.links, byId, adjacency, summary };
}

// Local graph: the selected node and everything within `depth` hops.
export function localSubgraph(graph, rootId, depth = 1) {
  if (!graph?.byId?.has(rootId)) return { nodes: [], links: [] };
  const keep = new Set([rootId]);
  let frontier = [rootId];
  for (let d = 0; d < depth; d += 1) {
    const next = [];
    for (const id of frontier) {
      for (const neighbor of graph.adjacency.get(id) || []) {
        if (keep.has(neighbor.id)) continue;
        keep.add(neighbor.id);
        next.push(neighbor.id);
      }
    }
    frontier = next;
  }
  const nodes = graph.nodes.filter((n) => keep.has(n.id));
  const links = graph.links.filter((l) => keep.has(l.source) && keep.has(l.target));
  return { nodes, links };
}

export function sortByStatus(nodes) {
  return nodes.slice().sort((a, b) => (STATUS_ORDER[b.status] - STATUS_ORDER[a.status]) || (a.order || 0) - (b.order || 0));
}
