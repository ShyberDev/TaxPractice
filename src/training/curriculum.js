// Ordered course curriculum built from the real study library, labs and quiz
// data. Pure data + status helpers — no DOM, store or persistence imports.
//
// The order is the learning order:
//   Accounting & business records → Income Tax → TDS & TCS → GST →
//   Capital Gains → Payroll & Social Security → Registrations → Compliance.
// Each guide unlocks the next guide in that sequence. Practical labs and
// practice resources unlock after their guide is studied.

import { LEARN_TOPICS, topicById } from './learn-data.js';
import { LABS } from './tutor/labs/catalog.js';
import { QUIZ_PAPERS, QUIZ_QUESTIONS } from './quiz-data.js';
import { GUIDE_ORDER } from './guide-order.js';

export { GUIDE_ORDER };
export const GUIDE_XP = 15;
export const LAB_XP = 25;

// ---------------------------------------------------------------------------
// Course and unit definitions (chapters). Every topic id from LEARN_TOPICS is
// listed once. Topics added later fall into a generated "More …" unit, so the
// path and the graph update automatically.
// ---------------------------------------------------------------------------
const COURSE_DEFS = [
  {
    id: 'accounting',
    category: 'Accounting',
    title: 'Accounting & Business Records',
    goal: 'Record invoices, sales, purchases and books first. Every other subject uses these records.',
    units: [
      { id: 'acc-recording', title: 'Recording Transactions', description: 'Books of account, vouchers, bank entries and daily records.', topicIds: ['accounting-basics', 'tally-vouchers', 'bank-vouchers'] },
      { id: 'acc-final', title: 'Final Accounts & GST in Books', description: 'Trial balance, final accounts and GST recorded on invoices.', topicIds: ['final-accounts', 'gst-accounting'] },
    ],
  },
  {
    id: 'income-tax',
    category: 'Income Tax',
    title: 'Income Tax',
    goal: 'Learn the tax law, salary, house property, deductions, computation and ITR forms in that order.',
    units: [
      { id: 'it-framework', title: 'Income Tax Framework', description: 'The Act, salary and HRA, house property and deductions.', topicIds: ['income-tax-act-2025', 'salary-hra', 'house-property', 'deductions-old-new'] },
      { id: 'it-computation', title: 'Computation & Tax Credits', description: 'Slab computation, rebate, marginal relief and tax credit statements.', topicIds: ['slab-scenarios', 'ais-26as'] },
      { id: 'it-returns', title: 'Choosing and Filing ITR Forms', description: 'Pick the right ITR form, then read each form and the updated return.', topicIds: ['itr-choose', 'itr-forms-compare', 'itr-1', 'itr-1-provisions', 'itr-2', 'itr-3', 'itr-4', 'itr-5', 'itr-u'] },
    ],
  },
  {
    id: 'tds-tcs',
    category: 'TDS & TCS',
    title: 'TDS & TCS',
    goal: 'Get a TAN, understand deduction rules, deposit tax and file quarterly statements.',
    units: [
      { id: 'tds-basics', title: 'TDS & TCS Basics', description: 'TAN registration, deduction thresholds, deposit and returns.', topicIds: ['tan-registration', 'tds-payer'] },
    ],
  },
  {
    id: 'gst',
    category: 'GST',
    title: 'GST',
    goal: 'Register, issue GST invoices, file returns and understand place of supply and input tax credit.',
    units: [
      { id: 'gst-registration-returns', title: 'GST Registration & Returns', description: 'Register, issue invoices, file returns, composition and exports.', topicIds: ['gst-registration', 'gst-returns', 'gst-composition', 'gst-e-invoicing', 'gst-e-way-bill', 'gst-exports'] },
      { id: 'gst-concepts', title: 'GST Supply & Input Tax Credit', description: 'Place of supply, blocked credit, practice guide and registration drill.', topicIds: ['gst-supply-pos', 'gst-itc-blocked', 'gst-practice-guide', 'gst-registration-drill'] },
    ],
  },
  {
    id: 'capital-gains',
    category: 'Capital Gains',
    title: 'Capital Gains',
    goal: 'Classify capital assets, apply holding periods, exemptions, set-off and rates.',
    units: [
      { id: 'cg-core', title: 'Capital Gains', description: 'Basics, rates, exemptions and set-off of gains and losses.', topicIds: ['capital-gains-basics', 'capital-gains-rates', 'capital-gains-exemptions', 'capital-gains-setoff'] },
    ],
  },
  {
    id: 'payroll',
    category: 'Payroll & Social Security',
    title: 'Payroll & Social Security',
    goal: 'Run payroll registrations and contributions for PF, ESI and professional tax.',
    units: [
      { id: 'payroll-core', title: 'Payroll & Social Security', description: 'PF, ESI and professional tax.', topicIds: ['pf-registration', 'esi-registration', 'professional-tax'] },
    ],
  },
  {
    id: 'registrations',
    category: 'Registrations',
    title: 'Registrations',
    goal: 'Choose and complete business, trust and tax registrations.',
    units: [
      { id: 'reg-business', title: 'Starting a Business', description: 'Business forms, PAN, Udyam and Startup India.', topicIds: ['sole-proprietorship', 'partnership-firm', 'llp', 'pan-card', 'msme-udyam', 'startup-india'] },
      { id: 'reg-trust', title: 'Trusts & Tax Registrations', description: 'Trusts, societies, 12A / 80G and e-filing login.', topicIds: ['trust-registration', 'society-registration', '12a-80g', 'itr-registration-login'] },
    ],
  },
  {
    id: 'compliance',
    category: 'Compliance',
    title: 'Compliance',
    goal: 'Bring registrations, returns and due dates together for a business.',
    units: [
      { id: 'compliance-core', title: 'Business Compliance', description: 'Compliance triggers and due dates for a business.', topicIds: ['business-compliance'] },
    ],
  },
];

// ---------------------------------------------------------------------------
// Build ordered lessons, units and courses. Unknown/new topics are appended to
// a generated unit in their own category.
// ---------------------------------------------------------------------------
const mappedIds = new Set();
const courseDrafts = COURSE_DEFS.map((def) => ({
  id: def.id,
  category: def.category,
  title: def.title,
  goal: def.goal,
      units: def.units.map((u) => ({
    id: u.id,
    courseId: def.id,
    title: u.title,
    description: u.description,
    topicIds: [...u.topicIds]
      .sort((a, b) => {
        const order = GUIDE_ORDER[def.category] || [];
        return order.indexOf(a) - order.indexOf(b);
      })
      .filter((id) => {
        if (!topicById(id) || mappedIds.has(id)) return false;
        mappedIds.add(id);
        return true;
      }),
  })),
}));

for (const topic of LEARN_TOPICS) {
  if (mappedIds.has(topic.id)) continue;
  let course = courseDrafts.find((c) => c.category === topic.category);
  if (!course) {
    const slug = String(topic.category || 'other').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'other';
    course = { id: slug, category: topic.category || 'Other', title: topic.category || 'Other', goal: 'Topics in this subject.', units: [] };
    courseDrafts.push(course);
  }
  let unit = course.units.find((u) => u.id === `more-${course.id}`);
  if (!unit) {
    unit = { id: `more-${course.id}`, courseId: course.id, title: `More ${course.title} topics`, description: `Additional ${course.category} topics.`, topicIds: [] };
    course.units.push(unit);
  }
  unit.topicIds.push(topic.id);
  mappedIds.add(topic.id);
}

let lessonCounter = 0;
const draftLessons = [];
const units = [];
const courses = courseDrafts.map((course, ci) => {
  const builtUnits = course.units
    .filter((u) => u.topicIds.length > 0)
    .map((u, ui) => {
      const unit = {
        id: u.id, courseId: course.id, courseTitle: course.title, category: course.category,
        title: u.title, description: u.description, order: units.length,
        lessonIds: u.topicIds.slice(), labIds: [], resourceIds: [],
      };
      for (const topicId of u.topicIds) {
        const topic = topicById(topicId);
        if (!topic) continue;
        lessonCounter += 1;
        draftLessons.push({
          id: topic.id, topicId: topic.id, title: topic.title, description: topic.summary,
          icon: topic.icon, level: topic.level, category: topic.category,
          courseId: course.id, courseTitle: course.title, unitId: unit.id, unitTitle: unit.title,
          order: lessonCounter - 1, href: `#training?tab=learn&topic=${encodeURIComponent(topic.id)}`,
          xp: GUIDE_XP, prerequisites: [], related: [],
          practiceTab: topic.practice && !Array.isArray(topic.practice) ? topic.practice.tab : '',
        });
      }
      units.push(unit);
      return unit;
    });
  return {
    id: course.id, category: course.category, title: course.title, goal: course.goal,
    order: ci, units: builtUnits,
  };
});

// ---------------------------------------------------------------------------
// Prerequisites (always earlier in the sequence, so the path never loops).
// The previous lesson is the default prerequisite; extra links add concept
// dependencies across chapters and subjects.
// ---------------------------------------------------------------------------
const EXTRA_PREREQS = {
  'final-accounts': ['accounting-basics', 'tally-vouchers'],
  'gst-accounting': ['accounting-basics', 'final-accounts'],
  'salary-hra': ['accounting-basics'],
  'house-property': ['accounting-basics'],
  'deductions-old-new': ['salary-hra', 'house-property'],
  'slab-scenarios': ['income-tax-act-2025', 'salary-hra', 'deductions-old-new'],
  'ais-26as': ['salary-hra', 'house-property'],
  'itr-choose': ['slab-scenarios', 'ais-26as'],
  'itr-forms-compare': ['itr-choose'],
  'itr-1': ['salary-hra', 'house-property', 'deductions-old-new'],
  'itr-2': ['itr-1'],
  'itr-3': ['itr-2'],
  'itr-4': ['itr-2'],
  'itr-5': ['itr-3'],
  'itr-u': ['itr-1'],
  'tds-payer': ['accounting-basics'],
  'gst-registration': ['final-accounts'],
  'gst-returns': ['gst-registration'],
  'gst-composition': ['gst-returns'],
  'gst-e-invoicing': ['gst-returns'],
  'gst-e-way-bill': ['gst-e-invoicing'],
  'gst-exports': ['gst-returns'],
  'gst-supply-pos': ['gst-returns'],
  'gst-itc-blocked': ['gst-returns', 'gst-supply-pos'],
  'gst-practice-guide': ['gst-supply-pos', 'gst-itc-blocked'],
  'gst-registration-drill': ['gst-registration'],
  'capital-gains-basics': ['income-tax-act-2025'],
  'capital-gains-rates': ['capital-gains-basics'],
  'capital-gains-exemptions': ['capital-gains-basics'],
  'capital-gains-setoff': ['capital-gains-rates', 'capital-gains-exemptions'],
  'pf-registration': ['accounting-basics'],
  'esi-registration': ['pf-registration'],
  'professional-tax': ['esi-registration'],
  'partnership-firm': ['sole-proprietorship'],
  'llp': ['partnership-firm'],
  'msme-udyam': ['sole-proprietorship'],
  'startup-india': ['llp', 'msme-udyam'],
  'society-registration': ['trust-registration'],
  '12a-80g': ['trust-registration'],
  'itr-registration-login': ['pan-card'],
  'business-compliance': ['gst-registration', 'gst-returns', 'tan-registration', 'pf-registration', 'esi-registration', 'professional-tax'],
};

// Related-topic links are bidirectional, including cross-chapter / cross-subject.
const RELATED_PAIRS = [
  ['income-tax-act-2025', 'slab-scenarios'],
  ['salary-hra', 'house-property'],
  ['deductions-old-new', 'slab-scenarios'],
  ['itr-1', 'itr-4'],
  ['itr-2', 'itr-3'],
  ['itr-5', 'partnership-firm'],
  ['itr-5', 'llp'],
  ['itr-u', 'itr-1'],
  ['ais-26as', 'tds-payer'],
  ['itr-2', 'capital-gains-basics'],
  ['itr-3', 'capital-gains-basics'],
  ['capital-gains-basics', 'house-property'],
  ['capital-gains-setoff', 'itr-3'],
  ['gst-registration', 'pan-card'],
  ['gst-returns', 'gst-accounting'],
  ['gst-e-invoicing', 'gst-e-way-bill'],
  ['gst-exports', 'gst-returns'],
  ['gst-itc-blocked', 'gst-accounting'],
  ['gst-supply-pos', 'gst-returns'],
  ['gst-practice-guide', 'gst-returns'],
  ['tan-registration', 'tds-payer'],
  ['tds-payer', 'business-compliance'],
  ['pf-registration', 'esi-registration'],
  ['professional-tax', 'pf-registration'],
  ['trust-registration', '12a-80g'],
  ['society-registration', 'trust-registration'],
  ['tally-vouchers', 'gst-accounting'],
  ['tally-vouchers', 'final-accounts'],
  ['bank-vouchers', 'tally-vouchers'],
  ['bank-vouchers', 'final-accounts'],
  ['accounting-basics', 'gst-accounting'],
  ['business-compliance', 'gst-returns'],
  ['sole-proprietorship', 'pan-card'],
];

const lessonIndex = new Map(draftLessons.map((l, i) => [l.id, i]));
for (let i = 0; i < draftLessons.length; i += 1) {
  const lesson = draftLessons[i];
  const prereqs = [];
  if (i > 0) prereqs.push(draftLessons[i - 1].id);
  for (const id of EXTRA_PREREQS[lesson.id] || []) {
    const idx = lessonIndex.get(id);
    if (idx !== undefined && idx < i && !prereqs.includes(id)) prereqs.push(id);
  }
  lesson.prerequisites = prereqs;
}
for (const [a, b] of RELATED_PAIRS) {
  if (a === b || !lessonIndex.has(a) || !lessonIndex.has(b)) continue;
  const la = draftLessons[lessonIndex.get(a)];
  const lb = draftLessons[lessonIndex.get(b)];
  if (!la.related.includes(b)) la.related.push(b);
  if (!lb.related.includes(a)) lb.related.push(a);
}

// ---------------------------------------------------------------------------
// Practical labs (from the real lab catalogue).
// ---------------------------------------------------------------------------
const LAB_PRIMARY = {
  'itr1-cases': 'itr-1',
  'house-property': 'house-property',
  deductions: 'deductions-old-new',
  'capital-gains': 'capital-gains-basics',
  'capital-gains-calculator': 'capital-gains-basics',
  'tax-calculator': 'slab-scenarios',
  'house-property-calculator': 'house-property',
  'gst-practice-workbook': 'gst-supply-pos',
  'gst-exam-problems': 'gst-practice-guide',
  'gst-registration-drill': 'gst-registration',
  'itr-portal-registration': 'itr-registration-login',
  'ais-lab': 'ais-26as',
  'tds-calculator': 'tds-payer',
  'compliance-checker': 'business-compliance',
  'tally-vouchers': 'tally-vouchers',
  'bank-vouchers': 'bank-vouchers',
  'painting-final-accounts': 'final-accounts',
  'gst-invoice-accounting': 'gst-accounting',
  'depreciation-adjustments': 'final-accounts',
  'accounting-terms': 'accounting-basics',
};

const lessonByIdMap = new Map(draftLessons.map((l) => [l.id, l]));
const unitByIdMap = new Map(units.map((u) => [u.id, u]));
const practicals = [];
for (const lab of LABS) {
  let primary = LAB_PRIMARY[lab.id] && lessonByIdMap.has(LAB_PRIMARY[lab.id]) ? LAB_PRIMARY[lab.id] : '';
  const linked = [];
  for (const lesson of draftLessons) {
    const topic = topicById(lesson.id);
    if (topic && Array.isArray(topic.relatedLabs) && topic.relatedLabs.includes(lab.id) && !linked.includes(lesson.id)) linked.push(lesson.id);
  }
  if (!primary) primary = linked[0] || draftLessons.find((l) => l.category === lab.category)?.id || draftLessons[0]?.id || '';
  if (primary && !linked.includes(primary)) linked.unshift(primary);
  const primaryLesson = lessonByIdMap.get(primary);
  const unit = primaryLesson ? unitByIdMap.get(primaryLesson.unitId) : null;
  const item = {
    id: lab.id, labId: lab.id, title: lab.title, description: lab.description, category: lab.category,
    courseId: primaryLesson?.courseId || '', courseTitle: primaryLesson?.courseTitle || lab.category,
    unitId: unit?.id || '', unitTitle: unit?.title || '',
    href: `#training?tab=labs&lab=${encodeURIComponent(lab.id)}`,
    xp: LAB_XP, minutes: lab.minutes || 0, type: lab.type || 'Practice',
    lessonIds: linked, primaryLesson: primary, requiredLessons: primary ? [primary] : [],
  };
  practicals.push(item);
  if (unit) {
    if (!unit.labIds.includes(lab.id)) unit.labIds.push(lab.id);
  }
}
for (const unit of units) {
  unit.labIds.sort((a, b) => practicals.findIndex((p) => p.id === a) - practicals.findIndex((p) => p.id === b));
}

// ---------------------------------------------------------------------------
// Practice resources: accounting books, practice modules and quiz papers.
// ---------------------------------------------------------------------------
const PRACTICE_TABS = {
  gstreg: { label: 'Practice GST Registration', description: 'Apply in Form GST REG-01 with a dummy GSTIN.' },
  gstret: { label: 'Practice GST Returns', description: 'File GSTR-1 and GSTR-3B from your practice books.' },
  itax: { label: 'Practice Income Tax', description: 'Register a taxpayer and file ITR-1 to ITR-7 in practice.' },
  tds: { label: 'Practice TDS / TCS', description: 'Apply for TAN, pay challan ITNS 281 and file quarterly statements.' },
  pfesi: { label: 'Practice PF / ESI', description: 'Register an establishment, add employees and pay PF / ESI.' },
  fastds: { label: 'Practice FAST-DS 2026', description: 'File the foreign asset declaration in practice.' },
  '26as': { label: 'Practice Form 168 / 26AS', description: 'View the annual tax credit statement of a PAN.' },
};
const REQUIRED_GUIDE_BY_TAB = {
  gstreg: 'gst-registration', gstret: 'gst-returns', itax: 'itr-1', tds: 'tan-registration',
  pfesi: 'pf-registration', fastds: 'itr-u', '26as': 'ais-26as',
};
const RECORD_RESOURCES = [
  { id: 'sales', label: 'Sales & Invoices', href: '#sales', description: 'Record sales and save invoices to the practice books.', required: ['accounting-basics'], topics: ['accounting-basics', 'tally-vouchers', 'gst-accounting'] },
  { id: 'invoice', label: 'New Invoice', href: '#invoice', description: 'Create a sales invoice with GST and save it.', required: ['accounting-basics'], topics: ['accounting-basics', 'gst-accounting'] },
  { id: 'purchases', label: 'Purchases & Expenses', href: '#purchases', description: 'Record purchase bills and business expenses.', required: ['accounting-basics'], topics: ['accounting-basics', 'tally-vouchers', 'gst-accounting'] },
  { id: 'journals', label: 'Journals & Ledgers', href: '#journal', description: 'Post sales, purchases, expenses and journals to ledgers.', required: ['accounting-basics'], topics: ['accounting-basics', 'tally-vouchers', 'bank-vouchers'] },
  { id: 'pnl', label: 'Profit & Loss', href: '#pnl', description: 'See the profit and loss statement from your books.', required: ['final-accounts'], topics: ['final-accounts', 'tally-vouchers'] },
  { id: 'balance', label: 'Balance Sheet', href: '#balance', description: 'See the balance sheet from your books.', required: ['final-accounts'], topics: ['final-accounts'] },
];
const resourceDrafts = RECORD_RESOURCES.map((r) => ({
  id: r.id, label: r.label, description: r.description, href: r.href, kind: 'record',
  requiredLessons: r.required.filter((id) => lessonByIdMap.has(id)),
  lessonIds: r.topics.filter((id) => lessonByIdMap.has(id)),
}));
for (const [tab, meta] of Object.entries(PRACTICE_TABS)) {
  const topicIds = draftLessons.filter((l) => l.practiceTab === tab).map((l) => l.id);
  if (!topicIds.length) continue;
  const required = REQUIRED_GUIDE_BY_TAB[tab] && lessonByIdMap.has(REQUIRED_GUIDE_BY_TAB[tab]) ? [REQUIRED_GUIDE_BY_TAB[tab]] : [];
  resourceDrafts.push({
    id: `tab-${tab}`, label: meta.label, description: meta.description, href: `#training?tab=${tab}`, kind: 'practice',
    requiredLessons: required, lessonIds: topicIds,
  });
}
const paperTitles = new Map(QUIZ_PAPERS.map((p) => [p.id, p]));
for (const paper of QUIZ_PAPERS) {
  const topics = [...new Set(QUIZ_QUESTIONS.filter((q) => q.paper === paper.id && q.topicId && lessonByIdMap.has(q.topicId)).map((q) => q.topicId))];
  const required = draftLessons.filter((l) => l.category === paper.category).map((l) => l.id);
  const info = paperTitles.get(paper.id);
  resourceDrafts.push({
    id: `paper-${paper.id}`, label: info?.title || paper.id, href: `#training?tab=quiz&paper=${encodeURIComponent(paper.id)}`, kind: 'paper',
    description: info?.description || `${info?.count || 'Practice'} questions in ${paper.category}.`,
    requiredLessons: required, lessonIds: topics, paperId: paper.id,
  });
}
const resources = resourceDrafts.map((r) => {
  const first = lessonByIdMap.get(r.requiredLessons[0]) || lessonByIdMap.get(r.lessonIds[0]);
  const unit = first ? unitByIdMap.get(first.unitId) : null;
  return {
    ...r,
    courseId: first?.courseId || '', courseTitle: first?.courseTitle || '',
    unitId: unit?.id || '', unitTitle: unit?.title || '',
  };
});
for (const resource of resources) {
  for (const lessonId of resource.lessonIds) {
    const lesson = lessonByIdMap.get(lessonId);
    const unit = lesson ? unitByIdMap.get(lesson.unitId) : null;
    if (unit && !unit.resourceIds.includes(resource.id)) unit.resourceIds.push(resource.id);
  }
}

export const COURSES = courses;
export const UNITS = units;
export const LESSONS = draftLessons;
export const PRACTICALS = practicals;
export const RESOURCES = resources;
export const LESSON_BY_ID = lessonByIdMap;
export const UNIT_BY_ID = unitByIdMap;
export const COURSE_BY_ID = new Map(courses.map((c) => [c.id, c]));
export const PRACTICAL_BY_ID = new Map(practicals.map((p) => [p.id, p]));
export const RESOURCE_BY_ID = new Map(resources.map((r) => [r.id, r]));

export const COURSE_ORDER = COURSES.map((c) => c.title);

export function lessonById(id) {
  return LESSON_BY_ID.get(id) || null;
}

export function courseById(id) {
  return COURSE_BY_ID.get(id) || null;
}

export function unitById(id) {
  return UNIT_BY_ID.get(id) || null;
}

// ---------------------------------------------------------------------------
// Status helpers. Every value is derived from saved state on each call.
// ---------------------------------------------------------------------------
const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const list = (v) => (Array.isArray(v) ? v : []);

export function isLessonDone(state, id) {
  return Boolean(id && state && plain(plain(state.learn).learned)[id]);
}

export function isTeacherOn(state) {
  return Boolean(state && plain(state.progression).teacherUnlocked);
}

export function isLabDone(state, labId) {
  const attempt = plain(plain(plain(state).labs).attempts)[labId];
  if (!attempt || typeof attempt !== 'object') return false;
  if (typeof attempt.completedAt === 'string' && attempt.completedAt) return true;
  const cases = plain(attempt.cases);
  if (Object.values(cases).some((c) => c && (c.passed === true || (c.score && c.score.total > 0 && c.score.correct === c.score.total)))) return true;
  const progress = plain(attempt.progress);
  if (Number(progress.correct) > 0) return true;
  const lastResult = plain(progress.lastResult);
  return Boolean(lastResult.result && typeof lastResult.result === 'object' && !lastResult.error);
}

export function lessonStatus(id, state) {
  const lesson = lessonById(id);
  if (!lesson) return 'locked';
  if (isLessonDone(state, id)) return 'completed';
  if (isTeacherOn(state)) return 'available';
  return lesson.prerequisites.every((pid) => isLessonDone(state, pid)) ? 'available' : 'locked';
}

export function labStatus(labId, state) {
  const lab = PRACTICAL_BY_ID.get(labId);
  if (!lab) return 'locked';
  if (isLabDone(state, labId)) return 'completed';
  if (isTeacherOn(state)) return 'available';
  return lab.requiredLessons.length > 0 && lab.requiredLessons.every((id) => isLessonDone(state, id)) ? 'available' : 'locked';
}

export function isResourceDone(state, resource) {
  if (!resource) return false;
  const s = plain(state);
  if (resource.id === 'sales' || resource.id === 'invoice') return list(s.invoices).some((r) => r && r.status === 'Saved');
  if (resource.id === 'purchases') return list(s.purchases).length > 0 || list(s.expenses).length > 0;
  if (resource.id === 'journals') return list(s.journals).length > 0;
  if (resource.paperId) return list(plain(s.quiz).sessions).some((session) => session && session.paper === resource.paperId);
  return false;
}

export function resourceStatus(resourceId, state) {
  const resource = RESOURCE_BY_ID.get(resourceId);
  if (!resource) return 'locked';
  if (isResourceDone(state, resource)) return 'completed';
  if (isTeacherOn(state)) return 'available';
  return resource.requiredLessons.length > 0 && resource.requiredLessons.every((id) => isLessonDone(state, id)) ? 'available' : 'locked';
}

export function unitStatus(unitId, state) {
  const unit = unitByIdMap.get(unitId);
  if (!unit) return 'locked';
  const lessonsDone = unit.lessonIds.length > 0 && unit.lessonIds.every((id) => isLessonDone(state, id));
  const labsDone = unit.labIds.every((id) => isLabDone(state, id));
  if (lessonsDone && labsDone) return 'completed';
  const anyProgress = unit.lessonIds.some((id) => lessonStatus(id, state) !== 'locked')
    || unit.labIds.some((id) => labStatus(id, state) !== 'locked')
    || unit.resourceIds.some((id) => resourceStatus(id, state) !== 'locked');
  return anyProgress ? 'available' : 'locked';
}

export function courseStatus(courseId, state) {
  const course = COURSE_BY_ID.get(courseId);
  if (!course) return 'locked';
  if (course.units.length > 0 && course.units.every((u) => unitStatus(u.id, state) === 'completed')) return 'completed';
  const anyProgress = course.units.some((u) => unitStatus(u.id, state) !== 'locked');
  return anyProgress ? 'available' : 'locked';
}

export function nextLesson(state) {
  return LESSONS.find((l) => lessonStatus(l.id, state) === 'available') || null;
}

export function curriculumProgress(state) {
  const doneLessons = LESSONS.filter((l) => isLessonDone(state, l.id)).length;
  const doneLabs = PRACTICALS.filter((p) => isLabDone(state, p.id)).length;
  const doneUnits = UNITS.filter((u) => unitStatus(u.id, state) === 'completed').length;
  const doneCourses = COURSES.filter((c) => courseStatus(c.id, state) === 'completed').length;
  return {
    lessonsDone: doneLessons, lessonsTotal: LESSONS.length,
    labsDone: doneLabs, labsTotal: PRACTICALS.length,
    unitsDone: doneUnits, unitsTotal: UNITS.length,
    coursesDone: doneCourses, coursesTotal: COURSES.length,
    pct: LESSONS.length ? Math.round((doneLessons / LESSONS.length) * 100) : 0,
  };
}

// A unit becomes Legendary when every guide in it is studied and every quiz
// question for those guides is answered correctly. Units without quiz
// questions need their practical labs completed instead.
export function isUnitLegendary(unitId, state) {
  const unit = unitByIdMap.get(unitId);
  if (!unit || !unit.lessonIds.length) return false;
  if (!unit.lessonIds.every((id) => isLessonDone(state, id))) return false;
  if (!unit.labIds.every((id) => isLabDone(state, id))) return false;
  const answered = plain(plain(plain(state).quiz).answered);
  const questions = QUIZ_QUESTIONS.filter((q) => unit.lessonIds.includes(q.topicId));
  if (questions.length) return questions.every((q) => answered[q.id] && answered[q.id].correct === true);
  return true;
}

export function legendaryUnits(state) {
  return UNITS.filter((u) => isUnitLegendary(u.id, state)).map((u) => u.id);
}

// XP reward milestones (practice motivation, not tax rules).
export const REWARDS = [
  { id: 'first-steps', xp: 50, title: 'First Steps', description: 'Start the path and finish your first guides.' },
  { id: 'bookkeeper', xp: 100, title: 'Bookkeeper', description: 'Record invoices, vouchers and the first journal entries.' },
  { id: 'tax-explorer', xp: 250, title: 'Tax Explorer', description: 'Finish the first Income Tax unit.' },
  { id: 'return-filer', xp: 500, title: 'Return Filer', description: 'File a practice return and clear a full unit.' },
  { id: 'gst-practitioner', xp: 850, title: 'GST Practitioner', description: 'Register, invoice and file GST returns in practice.' },
  { id: 'tax-advisor', xp: 1300, title: 'Tax Advisor', description: 'Complete several units across the path.' },
  { id: 'compliance-lead', xp: 1850, title: 'Compliance Lead', description: 'Keep guides, labs and returns moving together.' },
  { id: 'tax-manager', xp: 2500, title: 'Tax Manager', description: 'Reach the advanced part of the course path.' },
  { id: 'master', xp: 4300, title: 'Master', description: 'Complete the whole practice path.' },
];

export function rewardStatus(xp) {
  const value = Math.max(0, Math.round(Number(xp) || 0));
  return REWARDS.map((r) => ({ ...r, earned: value >= r.xp }));
}
