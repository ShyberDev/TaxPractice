// Gamification engine: XP ledger, levels, streaks, badges, missions, module
// mastery and soft unlock rules. Pure module — no store or DOM imports.
// XP values are product settings for practice motivation, not tax rules.

import { QUIZ_QUESTIONS, isValidAnswer } from './training/quiz-data.js';
import { labById } from './training/tutor/labs/catalog.js';

export const XP_RULES = {
  guide: 15,
  quizCorrect: 10,
  labCase: 20,
  labCalc: 15,
  labWork: 15,
  labTopic: 15,
  labComplete: 25,
  itrFiled: 30,
  gstReturn: 25,
  gstin: 20,
  tan: 15,
  tdsChallan: 10,
  tdsStatement: 20,
  establishment: 10,
  employee: 5,
  ecr: 20,
  esi: 20,
  fastds: 25,
  invoice: 5,
  purchase: 5,
  expense: 3,
  journal: 5,
};

export const LEVELS = [
  { level: 1, minXp: 0, title: 'Starter' },
  { level: 2, minXp: 100, title: 'Explorer' },
  { level: 3, minXp: 250, title: 'Practitioner' },
  { level: 4, minXp: 500, title: 'Specialist' },
  { level: 5, minXp: 850, title: 'Advisor' },
  { level: 6, minXp: 1300, title: 'Senior Advisor' },
  { level: 7, minXp: 1850, title: 'Team Lead' },
  { level: 8, minXp: 2500, title: 'Manager' },
  { level: 9, minXp: 3300, title: 'Director' },
  { level: 10, minXp: 4300, title: 'Master' },
];

export const TIERS = [
  { id: 'beginner', title: 'Beginner', minLevel: 1, note: 'Open to everyone' },
  { id: 'intermediate', title: 'Intermediate', minLevel: 3, note: 'Preview opens at Level 3' },
  { id: 'advanced', title: 'Advanced', minLevel: 5, note: 'Preview opens at Level 5' },
];

const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const list = (v) => (Array.isArray(v) ? v : []);
const str = (v) => (typeof v === 'string' ? v : '');
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const yes = (v) => Boolean(v);

export function emptyGamification() {
  return { xp: 0, awards: {}, badges: {}, activeDays: [] };
}

export function normalizeGamification(raw) {
  const src = plain(raw);
  const awards = {};
  for (const [id, value] of Object.entries(plain(src.awards))) {
    if (!id || !value || typeof value !== 'object' || Array.isArray(value)) continue;
    awards[id] = {
      xp: Math.max(0, Math.round(num(value.xp))),
      at: str(value.at),
      label: str(value.label),
      module: str(value.module),
      ...(value.seeded ? { seeded: true } : {}),
    };
  }
  const badges = {};
  for (const [id, at] of Object.entries(plain(src.badges))) {
    if (id && typeof at === 'string' && at) badges[id] = at;
  }
  const activeDays = [...new Set(list(src.activeDays).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(str(d))))].sort();
  const xp = Object.values(awards).reduce((sum, a) => sum + a.xp, 0);
  return { xp, awards, badges, activeDays };
}

export function levelInfo(xp) {
  const total = Math.max(0, Math.round(num(xp)));
  let index = 0;
  for (let i = 0; i < LEVELS.length; i += 1) {
    if (total >= LEVELS[i].minXp) index = i;
  }
  const current = LEVELS[index];
  const next = LEVELS[index + 1] || null;
  const span = next ? next.minXp - current.minXp : 1;
  const into = total - current.minXp;
  return {
    xp: total,
    level: current.level,
    title: current.title,
    nextLevel: next ? next.level : null,
    nextTitle: next ? next.title : '',
    nextAt: next ? next.minXp : null,
    xpIntoLevel: into,
    xpForNext: next ? Math.max(0, next.minXp - total) : 0,
    pct: next ? Math.min(100, Math.round((into / span) * 100)) : 100,
  };
}

// ---------------------------------------------------------------------------
// Module curriculum, mastery and soft unlocks
// ---------------------------------------------------------------------------
const arr = list;
const any = (value, predicate) => arr(value).some((x) => x && typeof x === 'object' && predicate(x));
const learned = (state, ids) => {
  const map = plain(plain(state && state.learn).learned);
  return ids.some((id) => yes(map[id]));
};
const quizCorrect = (state, cat, need) => {
  const answered = plain(plain(state && state.quiz).answered);
  let count = 0;
  for (const q of QUIZ_QUESTIONS) {
    if (q.cat !== cat) continue;
    const entry = answered[q.id];
    if (entry && entry.correct === true && isValidAnswer(q, entry.chosen)) count += 1;
  }
  return count >= need;
};
const labCasesPassed = (state, ids) => arr(ids).some((id) => {
  const a = plain(plain(plain(state && state.labs).attempts)[id]);
  return Object.values(plain(a.cases)).some((c) => c && c.passed === true);
});
const labCompleted = (state, ids) => arr(ids).some((id) => {
  const a = plain(plain(plain(state && state.labs).attempts)[id]);
  return Boolean(str(a.completedAt)) || Object.values(plain(a.cases)).some((c) => c && c.passed === true);
});
const labHasResult = (state, id) => {
  const a = plain(plain(plain(state && state.labs).attempts)[id]);
  const lr = plain(plain(a.progress).lastResult);
  return Boolean(lr.result && typeof lr.result === 'object' && !lr.error);
};
const labWork = (state, ids) => arr(ids).some((id) => {
  const a = plain(plain(plain(state && state.labs).attempts)[id]);
  return num(plain(a.progress).correct) > 0 || Object.values(plain(plain(a.progress).topicChecked)).some(Boolean);
});
const training = (state) => plain(state && state.training);
const gstReturns = (state) => plain(training(state).gstReturns);
const hasApprovedGstin = (state) => any(training(state).gstApplications, (a) => a.status === 'Approved' && !a.cancelled && Boolean(str(a.gstin)));
const gstFiled = (state, which) => any(gstReturns(state)[which], (r) => r.status === 'Filed');
const hasFiledItr = (state) => any(training(state).itrs, (r) => /^Filed$/i.test(str(r.status)));
const hasTan = (state) => any(training(state).tan, (r) => r.status === 'Allotted' && Boolean(str(r.tan)));
const hasTdsChallan = (state) => any(training(state).tdsChallans, (r) => r.status === 'Paid');
const hasTdsStatement = (state) => any(training(state).tdsStatements, (r) => r.status === 'Filed');
const hasEstablishment = (state, codeField = '') => any(training(state).establishments, (e) => (codeField ? Boolean(str(e[codeField])) : true));
const hasEmployee = (state) => arr(training(state).employees).some((e) => e && typeof e === 'object');
const hasEcr = (state) => any(training(state).ecrReturns, (r) => r.status === 'Filed');
const hasEsi = (state) => any(training(state).esiReturns, (r) => r.status === 'Paid');
const hasInvoice = (state) => any(state.invoices, (r) => r.status === 'Saved');
const hasPurchaseOrExpense = (state) => arr(state.purchases).length > 0 || arr(state.expenses).length > 0;
const hasContact = (state) => any(state.contacts, () => true);
const hasItem = (state) => any(state.items, () => true);

export const MODULES = [
  {
    id: 'income-tax', title: 'Income Tax', mono: 'IT', tone: 'azure',
    description: 'Read the rule, work case labs, compute both regimes and file a practice ITR.',
    href: '#training?tab=itax', portal: '#it-portal', utility: '#itr-utility',
    stages: [
      { id: 'beginner', title: 'Beginner', steps: [
        { label: 'Read the ITR-1 or Which ITR guide', href: '#training?tab=learn&topic=itr-1', check: (s) => learned(s, ['itr-1', 'itr-choose']) },
        { label: 'Get 3 Income Tax quiz answers correct', href: '#training?tab=quiz&cat=Income%20Tax', check: (s) => quizCorrect(s, 'Income Tax', 3) },
        { label: 'Pass one Income Tax or Capital Gains case', href: '#training?tab=labs&lab=itr1-cases', check: (s) => labCasesPassed(s, ['itr1-cases', 'house-property', 'deductions', 'capital-gains']) },
      ] },
      { id: 'intermediate', title: 'Intermediate', steps: [
        { label: 'Complete a house property or deductions lab', href: '#training?tab=labs&lab=house-property', check: (s) => labCompleted(s, ['house-property', 'deductions']) },
        { label: 'File a practice ITR', href: '#it-portal', check: hasFiledItr },
        { label: 'Save a tax calculator result', href: '#training?tab=labs&lab=tax-calculator', check: (s) => labHasResult(s, 'tax-calculator') },
      ] },
      { id: 'advanced', title: 'Advanced', steps: [
        { label: 'Pass a Capital Gains case', href: '#training?tab=labs&lab=capital-gains', check: (s) => labCasesPassed(s, ['capital-gains']) },
        { label: 'Complete a house property schedule calculation', href: '#training?tab=labs&lab=house-property-calculator', check: (s) => labHasResult(s, 'house-property-calculator') },
        { label: 'Submit FAST-DS Form 1 or check AIS entries', href: '#training?tab=labs&lab=ais-lab', check: (s) => labCompleted(s, ['ais-lab']) || any(training(s).fastds, (f) => f.status && f.status !== 'Draft') },
      ] },
    ],
  },
  {
    id: 'gst', title: 'GST', mono: 'GS', tone: 'emerald',
    description: 'Register a practice GSTIN, file returns from your books and master place of supply and ITC.',
    href: '#gst-portal', portal: '#gst-portal', utility: '#training?tab=gstret',
    stages: [
      { id: 'beginner', title: 'Beginner', steps: [
        { label: 'Read the GST Registration guide', href: '#training?tab=learn&topic=gst-registration', check: (s) => learned(s, ['gst-registration']) },
        { label: 'Get 3 GST quiz answers correct', href: '#training?tab=quiz&cat=GST', check: (s) => quizCorrect(s, 'GST', 3) },
        { label: 'Get a practice GSTIN approved', href: '#gst-portal', check: hasApprovedGstin },
      ] },
      { id: 'intermediate', title: 'Intermediate', steps: [
        { label: 'File GSTR-1', href: '#training?tab=gstret', check: (s) => gstFiled(s, 'gstr1') },
        { label: 'File GSTR-3B', href: '#training?tab=gstret', check: (s) => gstFiled(s, 'gstr3b') },
        { label: 'Pass one GST exam problem', href: '#training?tab=labs&lab=gst-exam-problems', check: (s) => labCasesPassed(s, ['gst-exam-problems']) },
      ] },
      { id: 'advanced', title: 'Advanced', steps: [
        { label: 'File the annual return GSTR-9', href: '#training?tab=gstret', check: (s) => gstFiled(s, 'gstr9') },
        { label: 'Check a full topic in the GST workbook', href: '#training?tab=labs&lab=gst-practice-workbook', check: (s) => labWork(s, ['gst-practice-workbook']) },
      ] },
    ],
  },
  {
    id: 'tds', title: 'TDS', mono: 'TD', tone: 'indigo',
    description: 'Get a TAN, pay a challan, file quarterly statements and calculate TDS for common sections.',
    href: '#training?tab=tds', portal: '#training?tab=tds', utility: '#training?tab=26as',
    stages: [
      { id: 'beginner', title: 'Beginner', steps: [
        { label: 'Read the TAN Registration guide', href: '#training?tab=learn&topic=tan-registration', check: (s) => learned(s, ['tan-registration']) },
        { label: 'Get 2 TDS & TCS quiz answers correct', href: '#training?tab=quiz&cat=TDS%20%26%20TCS', check: (s) => quizCorrect(s, 'TDS & TCS', 2) },
        { label: 'Get a practice TAN allotted', href: '#training?tab=tds&view=tan', check: hasTan },
      ] },
      { id: 'intermediate', title: 'Intermediate', steps: [
        { label: 'Pay a TDS challan (ITNS 281)', href: '#training?tab=tds&view=pay', check: hasTdsChallan },
        { label: 'File a quarterly TDS statement', href: '#training?tab=tds&view=statement', check: hasTdsStatement },
      ] },
      { id: 'advanced', title: 'Advanced', steps: [
        { label: 'Save a TDS calculator result', href: '#training?tab=labs&lab=tds-calculator', check: (s) => labHasResult(s, 'tds-calculator') },
        { label: 'Read the TDS payer guide', href: '#training?tab=learn&topic=tds-payer', check: (s) => learned(s, ['tds-payer']) },
      ] },
    ],
  },
  {
    id: 'pf', title: 'PF', mono: 'PF', tone: 'teal',
    description: 'Register an establishment, add employees and file the PF return (ECR).',
    href: '#training?tab=pfesi', portal: '#training?tab=pfesi', utility: '#training?tab=pfesi&view=ecr',
    stages: [
      { id: 'beginner', title: 'Beginner', steps: [
        { label: 'Read the PF Registration guide', href: '#training?tab=learn&topic=pf-registration', check: (s) => learned(s, ['pf-registration']) },
        { label: 'Register an establishment with a PF code', href: '#training?tab=pfesi', check: (s) => hasEstablishment(s, 'pfCode') },
      ] },
      { id: 'intermediate', title: 'Intermediate', steps: [
        { label: 'Add an employee to the payroll', href: '#training?tab=pfesi', check: hasEmployee },
        { label: 'File a PF return (ECR)', href: '#training?tab=pfesi&view=ecr', check: hasEcr },
      ] },
      { id: 'advanced', title: 'Advanced', steps: [
        { label: 'Run the business compliance checker', href: '#training?tab=labs&lab=compliance-checker', check: (s) => labHasResult(s, 'compliance-checker') },
        { label: 'Get 2 Payroll quiz answers correct', href: '#training?tab=quiz&cat=Payroll%20%26%20Social%20Security', check: (s) => quizCorrect(s, 'Payroll & Social Security', 2) },
      ] },
    ],
  },
  {
    id: 'esi', title: 'ESI', mono: 'ES', tone: 'amber',
    description: 'Register the establishment for ESI, add employees and pay the monthly contribution.',
    href: '#training?tab=pfesi', portal: '#training?tab=pfesi', utility: '#training?tab=pfesi&view=esi',
    stages: [
      { id: 'beginner', title: 'Beginner', steps: [
        { label: 'Read the ESI Registration guide', href: '#training?tab=learn&topic=esi-registration', check: (s) => learned(s, ['esi-registration']) },
        { label: 'Register an establishment with an ESI code', href: '#training?tab=pfesi', check: (s) => hasEstablishment(s, 'esiCode') },
      ] },
      { id: 'intermediate', title: 'Intermediate', steps: [
        { label: 'Add an employee to the payroll', href: '#training?tab=pfesi', check: hasEmployee },
        { label: 'Pay an ESI contribution', href: '#training?tab=pfesi&view=esi', check: hasEsi },
      ] },
      { id: 'advanced', title: 'Advanced', steps: [
        { label: 'Read the business compliance guide', href: '#training?tab=learn&topic=business-compliance', check: (s) => learned(s, ['business-compliance']) },
        { label: 'Run the business compliance checker', href: '#training?tab=labs&lab=compliance-checker', check: (s) => labHasResult(s, 'compliance-checker') },
      ] },
    ],
  },
  {
    id: 'accounting', title: 'Accounting', mono: 'AC', tone: 'plum',
    description: 'Keep practice books, save invoices and prove entries with Tally and bank vouchers.',
    href: '#training?tab=labs&lab=tally-vouchers', portal: '#dashboard', utility: '#training?tab=labs&lab=bank-vouchers',
    stages: [
      { id: 'beginner', title: 'Beginner', steps: [
        { label: 'Read the accounting basics guide', href: '#training?tab=learn&topic=accounting-basics', check: (s) => learned(s, ['accounting-basics']) },
        { label: 'Save a customer or supplier and an item', href: '#contacts?type=Customer', check: (s) => hasContact(s) && hasItem(s) },
        { label: 'Save a sales invoice', href: '#invoice', check: hasInvoice },
      ] },
      { id: 'intermediate', title: 'Intermediate', steps: [
        { label: 'Record a purchase or expense', href: '#purchases', check: hasPurchaseOrExpense },
        { label: 'Enter a correct Tally or bank voucher', href: '#training?tab=labs&lab=tally-vouchers', check: (s) => labWork(s, ['tally-vouchers', 'bank-vouchers']) },
        { label: 'Answer 2 Accounting quiz questions correctly', href: '#training?tab=quiz&cat=Accounting', check: (s) => quizCorrect(s, 'Accounting', 2) },
      ] },
      { id: 'advanced', title: 'Advanced', steps: [
        { label: 'Read the final accounts guide', href: '#training?tab=learn&topic=final-accounts', check: (s) => learned(s, ['final-accounts']) },
        { label: 'Pass a final accounts question', href: '#training?tab=labs&lab=painting-final-accounts', check: (s) => labWork(s, ['painting-final-accounts']) },
      ] },
    ],
  },
];

export function moduleProgress(state, moduleId, level = 1) {
  const mod = MODULES.find((m) => m.id === moduleId);
  if (!mod) return null;
  const stages = mod.stages.map((stage) => {
    const meta = TIERS.find((t) => t.id === stage.id) || TIERS[0];
    const steps = stage.steps.map((step) => {
      let done = false;
      try { done = Boolean(step.check(state)); } catch { done = false; }
      return { label: step.label, href: step.href, done };
    });
    const done = steps.filter((s) => s.done).length;
    return {
      id: stage.id, title: stage.title, steps, done, total: steps.length,
      complete: steps.length > 0 && done === steps.length,
      pct: steps.length ? Math.round((done / steps.length) * 100) : 0,
      minLevel: meta.minLevel, locked: level < meta.minLevel, note: meta.note,
    };
  });
  const all = stages.flatMap((s) => s.steps);
  const done = all.filter((s) => s.done).length;
  const pct = all.length ? Math.round((done / all.length) * 100) : 0;
  const next = all.find((s) => !s.done) || null;
  return {
    id: mod.id, title: mod.title, mono: mod.mono, tone: mod.tone, description: mod.description,
    href: mod.href, portal: mod.portal, utility: mod.utility,
    stages, done, total: all.length, pct, next,
    tier: pct >= 80 ? 'Advanced' : pct >= 40 ? 'Intermediate' : 'Beginner',
    mastered: all.length > 0 && done === all.length,
  };
}

export function allModuleProgress(state, level = 1) {
  return MODULES.map((m) => moduleProgress(state, m.id, level));
}

export function summaryForState(state, nowISO) {
  const g = normalizeGamification(state && state.gamification);
  const info = levelInfo(g.xp);
  const streak = streakInfo(g.activeDays, nowISO);
  const modules = allModuleProgress(state, info.level);
  const missions = missionStatus(state, g, nowISO);
  const totalQuiz = QUIZ_QUESTIONS.length;
  const answered = plain(plain(state && state.quiz).answered);
  const attempted = QUIZ_QUESTIONS.filter((q) => answered[q.id] && isValidAnswer(q, answered[q.id].chosen)).length;
  const correct = QUIZ_QUESTIONS.filter((q) => answered[q.id] && answered[q.id].correct === true && isValidAnswer(q, answered[q.id].chosen)).length;
  return {
    gamification: g, level: info, streak, modules, missions,
    badges: badgeStatus(g),
    personalBest: { quizAttempted: attempted, quizCorrect: correct, quizTotal: totalQuiz, accuracy: attempted ? Math.round((correct / attempted) * 100) : 0 },
  };
}

// ---------------------------------------------------------------------------
// Event derivation from saved records
// ---------------------------------------------------------------------------
const moduleForCategory = (category) => {
  if (category === 'GST') return 'gst';
  if (category === 'TDS & TCS') return 'tds';
  if (category === 'Accounting') return 'accounting';
  if (category === 'Payroll' || category === 'Compliance') return 'pf';
  return 'income-tax';
};
const moduleForLab = (labId) => {
  const category = labById(labId)?.category || '';
  if (category === 'Income Tax' || category === 'Capital Gains') return 'income-tax';
  if (category === 'GST') return 'gst';
  if (category === 'TDS & TCS') return 'tds';
  if (category === 'Accounting') return 'accounting';
  if (category === 'Registrations' || category === 'Compliance') return 'pf';
  return 'accounting';
};
const passed = (v) => v === true || Boolean(v && typeof v === 'object' && v.passed === true);

export function deriveEvents(rawState) {
  const state = plain(rawState);
  const events = [];
  const add = (id, xp, label, module) => { if (id) events.push({ id, xp, label, module }); };

  for (const [topicId, at] of Object.entries(plain(plain(state.learn).learned))) {
    if (topicId && at) add(`guide:${topicId}`, XP_RULES.guide, 'Guide marked as studied', 'learning');
  }

  const answered = plain(plain(state.quiz).answered);
  for (const q of QUIZ_QUESTIONS) {
    const entry = answered[q.id];
    if (!entry || typeof entry !== 'object') continue;
    if (!isValidAnswer(q, entry.chosen)) continue;
    if (entry.correct === true) add(`quiz:${q.id}:correct`, XP_RULES.quizCorrect, 'Quiz answer correct', moduleForCategory(q.cat));
  }

  for (const [labId, attempt] of Object.entries(plain(plain(state.labs).attempts))) {
    if (!attempt || typeof attempt !== 'object' || Array.isArray(attempt)) continue;
    const mod = moduleForLab(labId);
    const cases = Object.entries(plain(attempt.cases));
    let labEvents = 0;
    for (const [caseId, rec] of cases) {
      if (rec && typeof rec === 'object' && passed(rec)) {
        add(`lab:${labId}:case:${caseId}`, XP_RULES.labCase, `Passed lab case: ${labId}`, mod);
        labEvents += 1;
      }
    }
    const progress = plain(attempt.progress);
    const lr = plain(progress.lastResult);
    if (lr.result && typeof lr.result === 'object' && !lr.error) {
      add(`lab:${labId}:calc`, XP_RULES.labCalc, `Saved calculator result: ${labId}`, mod);
      labEvents += 1;
    }
    if (num(progress.correct) > 0) {
      add(`lab:${labId}:correct`, XP_RULES.labWork, `Worked lab entries: ${labId}`, mod);
      labEvents += 1;
    }
    for (const [topicId, ok] of Object.entries(plain(progress.topicChecked))) {
      if (ok) {
        add(`lab:${labId}:topic:${topicId}`, XP_RULES.labTopic, `Checked workbook topic: ${topicId}`, mod);
        labEvents += 1;
      }
    }
    if (str(attempt.completedAt) && labEvents === 0) {
      add(`lab:${labId}:complete`, XP_RULES.labComplete, `Completed lab: ${labId}`, mod);
    }
  }

  const t = plain(state.training);
  for (const itr of arr(t.itrs)) {
    if (itr && /^Filed$/i.test(str(itr.status))) add(`itr:${itr.id}:filed`, XP_RULES.itrFiled, 'Practice ITR filed', 'income-tax');
  }
  for (const app of arr(t.gstApplications)) {
    if (app && app.status === 'Approved' && !app.cancelled && str(app.gstin)) add(`gstin:${app.id}`, XP_RULES.gstin, 'Practice GSTIN approved', 'gst');
  }
  const gstRet = plain(t.gstReturns);
  for (const which of ['gstr1', 'gstr3b', 'gstr9']) {
    for (const rec of arr(gstRet[which])) {
      if (rec && rec.status === 'Filed') add(`gst:${which}:${rec.id}`, XP_RULES.gstReturn, `Filed ${which.toUpperCase()}`, 'gst');
    }
  }
  for (const rec of arr(t.tan)) {
    if (rec && rec.status === 'Allotted' && str(rec.tan)) add(`tan:${rec.id}`, XP_RULES.tan, 'TAN allotted', 'tds');
  }
  for (const rec of arr(t.tdsChallans)) {
    if (rec && rec.status === 'Paid') add(`tdschallan:${rec.id}`, XP_RULES.tdsChallan, 'TDS challan paid', 'tds');
  }
  for (const rec of arr(t.tdsStatements)) {
    if (rec && rec.status === 'Filed') add(`tds:${rec.id}:filed`, XP_RULES.tdsStatement, 'TDS statement filed', 'tds');
  }
  for (const rec of arr(t.establishments)) {
    if (rec && rec.id) add(`est:${rec.id}`, XP_RULES.establishment, 'Establishment registered', rec.esiCode && !rec.pfCode ? 'esi' : 'pf');
  }
  for (const rec of arr(t.employees)) {
    if (rec && rec.id) add(`emp:${rec.id}`, XP_RULES.employee, 'Employee added to payroll', 'pf');
  }
  for (const rec of arr(t.ecrReturns)) {
    if (rec && rec.status === 'Filed') add(`ecr:${rec.id}`, XP_RULES.ecr, 'PF return filed', 'pf');
  }
  for (const rec of arr(t.esiReturns)) {
    if (rec && rec.status === 'Paid') add(`esi:${rec.id}`, XP_RULES.esi, 'ESI contribution paid', 'esi');
  }
  for (const rec of arr(t.fastds)) {
    if (rec && rec.status && rec.status !== 'Draft') add(`fastds:${rec.id}`, XP_RULES.fastds, 'FAST-DS declaration submitted', 'income-tax');
  }
  for (const rec of arr(state.invoices)) {
    if (rec && rec.status === 'Saved') add(`invoice:${rec.id}`, XP_RULES.invoice, 'Sales invoice saved', 'accounting');
  }
  for (const rec of arr(state.purchases)) {
    if (rec && rec.id) add(`purchase:${rec.id}`, XP_RULES.purchase, 'Purchase bill recorded', 'accounting');
  }
  for (const rec of arr(state.expenses)) {
    if (rec && rec.id) add(`expense:${rec.id}`, XP_RULES.expense, 'Expense recorded', 'accounting');
  }
  for (const rec of arr(state.journals)) {
    if (rec && rec.id) add(`journal:${rec.id}`, XP_RULES.journal, 'Journal entry recorded', 'accounting');
  }

  return events;
}

// ---------------------------------------------------------------------------
// Badges, missions and streaks
// ---------------------------------------------------------------------------
export const BADGES = [
  { id: 'first-step', title: 'First Step', mono: 'FS', description: 'Earn your first XP.', check: (c) => c.baseXp > 0 },
  { id: 'guide-reader', title: 'Guide Reader', mono: 'GR', description: 'Mark one guide as studied.', check: (c) => c.counts.guide >= 1 },
  { id: 'quiz-starter', title: 'Quiz Starter', mono: 'QS', description: 'Get 5 quiz answers correct.', check: (c) => c.counts.quiz >= 5 },
  { id: 'lab-explorer', title: 'Lab Explorer', mono: 'LX', description: 'Earn XP in a practice lab.', check: (c) => c.counts.lab >= 1 },
  { id: 'case-crusher', title: 'Case Crusher', mono: 'CC', description: 'Pass 5 lab cases.', check: (c) => c.counts.case >= 5 },
  { id: 'itr-filer', title: 'ITR Filer', mono: 'IT', description: 'File a practice income tax return.', check: (c) => c.counts.itr >= 1 },
  { id: 'gst-filer', title: 'GST Filer', mono: 'GS', description: 'File a practice GST return.', check: (c) => c.counts.gst >= 1 },
  { id: 'streak-3', title: 'On a Roll', mono: '03', description: 'Practise on 3 days in a row.', check: (c) => c.streak.best >= 3 },
  { id: 'streak-7', title: 'Week Strong', mono: '07', description: 'Practise on 7 days in a row.', check: (c) => c.streak.best >= 7 },
  { id: 'level-5', title: 'Advisor', mono: 'L5', description: 'Reach Level 5.', check: (c) => c.level.level >= 5 },
  { id: 'module-master', title: 'Module Master', mono: 'MM', description: 'Complete every step in one module.', check: (c) => c.modules.some((m) => m.mastered) },
];

export function badgeStatus(gamification) {
  const g = normalizeGamification(gamification);
  const counts = { guide: 0, quiz: 0, lab: 0, case: 0, itr: 0, gst: 0 };
  let baseXp = 0;
  for (const [id, a] of Object.entries(g.awards)) {
    if (a.seeded) continue;
    baseXp += a.xp;
    if (id.startsWith('guide:')) counts.guide += 1;
    if (id.startsWith('quiz:')) counts.quiz += 1;
    if (id.startsWith('lab:')) counts.lab += 1;
    if (id.startsWith('lab:') && id.includes(':case:')) counts.case += 1;
    if (id.startsWith('itr:')) counts.itr += 1;
    if (id.startsWith('gst:')) counts.gst += 1;
  }
  return BADGES.map((b) => ({
    id: b.id, title: b.title, mono: b.mono, description: b.description,
    earned: Boolean(g.badges[b.id]), earnedAt: g.badges[b.id] || '',
  }));
}

export const MISSION_DEFS = {
  daily: [
    { id: 'daily-xp', title: 'Warm up', description: 'Earn 30 XP from learning and practice.', target: 30, xp: 15 },
    { id: 'daily-quiz', title: 'Sharp recall', description: 'Get 3 quiz answers correct.', target: 3, xp: 10 },
    { id: 'daily-practice', title: 'Hands-on', description: 'Pass one lab case or save one calculator result.', target: 1, xp: 15 },
  ],
  weekly: [
    { id: 'weekly-xp', title: 'Weekly momentum', description: 'Earn 150 XP this week.', target: 150, xp: 40 },
    { id: 'weekly-lab', title: 'Case marathon', description: 'Pass 2 lab cases or save 2 calculator results.', target: 2, xp: 30 },
    { id: 'weekly-file', title: 'File it', description: 'File one return, statement, ECR or ESI contribution.', target: 1, xp: 35 },
  ],
};

export function dateKey(input) {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}/.test(input)) return input.slice(0, 10);
  const d = input instanceof Date ? input : new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ISO timestamp with the learner's local calendar date as its prefix. Mission
// days and streak days use local dates, so award stamps must line up with them
// even when the local date differs from the UTC date (for example after
// midnight IST).
function localISOString(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const offset = -d.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  return `${dateKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

function addDays(key, delta) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function weekKey(key, offset = 0) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() - (day - 1) + offset * 7);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function streakInfo(activeDays, nowISO) {
  const today = dateKey(nowISO);
  const days = [...new Set(list(activeDays).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(str(d))))].sort();
  const set = new Set(days);
  let current = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  while (set.has(cursor)) { current += 1; cursor = addDays(cursor, -1); }
  let best = 0; let run = 0; let prev = '';
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current, best: Math.max(best, current), today, active: set.has(today) };
}

const isBaseAward = (id) => !id.startsWith('mission:') && !id.startsWith('badge:');
const labPracticeAward = (id) => id.startsWith('lab:') && (id.includes(':case:') || id.endsWith(':calc'));
const fileAward = (id) => id.startsWith('itr:') || id.startsWith('gst:') || id.startsWith('tds:') ||
  id.startsWith('ecr:') || id.startsWith('esi:') || id.startsWith('fastds:') || id.startsWith('gstin:');

function metricFor(awardIds, metric) {
  const ids = Object.entries(awardIds).filter(([, a]) => !a.seeded).map(([id]) => id);
  if (metric === 'daily-xp' || metric === 'weekly-xp') {
    return Object.entries(awardIds)
      .filter(([id, a]) => !a.seeded && isBaseAward(id))
      .reduce((sum, [, a]) => sum + a.xp, 0);
  }
  if (metric === 'daily-quiz') return ids.filter((id) => id.startsWith('quiz:')).length;
  if (metric === 'daily-practice' || metric === 'weekly-lab') return ids.filter(labPracticeAward).length;
  if (metric === 'weekly-file') return ids.filter(fileAward).length;
  return 0;
}

function awardIdsSince(g, since, until) {
  const out = {};
  for (const [id, a] of Object.entries(g.awards)) {
    const raw = str(a && a.at);
    if (!/^\d{4}-\d{2}-\d{2}/.test(raw)) continue;
    const at = raw.slice(0, 10);
    if (at >= since && at <= until) out[id] = a;
  }
  return out;
}

export function missionStatus(state, rawGamification, nowISO) {
  const g = normalizeGamification(rawGamification);
  const today = dateKey(nowISO);
  const monday = weekKey(today);
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const build = (scope, periodKey, since, defs) => defs.map((def) => {
    const scoped = awardIdsSince(g, since, today);
    const value = Math.min(def.target, metricFor(scoped, def.id));
    const rewardId = `mission:${scope}:${periodKey}:${def.id}`;
    const claimed = Boolean(g.awards[rewardId]);
    return {
      id: def.id, scope, title: def.title, description: def.description,
      value, target: def.target, pct: Math.round((value / def.target) * 100),
      xp: def.xp, complete: value >= def.target, claimed, claimedAt: claimed ? g.awards[rewardId].at : '',
    };
  });
  const mondayDate = new Date(`${monday}T00:00:00Z`);
  return {
    today, monday,
    days: days.map((label, i) => {
      const key = addDays(monday, i);
      return { label, date: key, active: g.activeDays.includes(key), isToday: key === today };
    }),
    daily: build('daily', today, today, MISSION_DEFS.daily),
    weekly: build('weekly', monday, monday, MISSION_DEFS.weekly),
    mondayDate,
  };
}

function eventCounts(g) {
  const c = { guide: 0, quiz: 0, lab: 0, case: 0, itr: 0, gst: 0 };
  let baseXp = 0;
  for (const [id, a] of Object.entries(g.awards)) {
    if (a.seeded || !isBaseAward(id)) continue;
    baseXp += a.xp;
    if (id.startsWith('guide:')) c.guide += 1;
    if (id.startsWith('quiz:')) c.quiz += 1;
    if (id.startsWith('lab:')) c.lab += 1;
    if (id.startsWith('lab:') && id.includes(':case:')) c.case += 1;
    if (id.startsWith('itr:')) c.itr += 1;
    if (id.startsWith('gst:')) c.gst += 1;
  }
  return { counts: c, baseXp };
}

// ---------------------------------------------------------------------------
// Main sync: add new awards once, then evaluate missions and badges
// ---------------------------------------------------------------------------
export function syncGamification(rawState, { nowISO, mode = 'award' } = {}) {
  const state = plain(rawState);
  const g = normalizeGamification(state.gamification);
  const provided = nowISO != null && String(nowISO).trim() !== '' ? String(nowISO).trim() : '';
  const stamp = provided
    ? (provided.includes('T') ? provided : `${provided.slice(0, 10)}T12:00:00.000Z`)
    : localISOString();
  const today = provided ? dateKey(provided) : dateKey(new Date(stamp));
  let changed = false;
  const newAwards = [];

  for (const ev of deriveEvents(state)) {
    if (g.awards[ev.id]) continue;
    const seeded = mode === 'baseline';
    g.awards[ev.id] = {
      xp: seeded ? 0 : ev.xp, at: stamp, label: ev.label, module: ev.module,
      ...(seeded ? { seeded: true } : {}),
    };
    if (!seeded) newAwards.push({ ...ev, at: stamp });
    if (!seeded && !g.activeDays.includes(today)) g.activeDays.push(today);
    changed = true;
  }

  if (mode !== 'baseline') {
    let addMore = true;
    let guard = 0;
    while (addMore && guard < 4) {
      addMore = false; guard += 1;
      const missions = missionStatus(state, g, nowISO);
      for (const m of [...missions.daily, ...missions.weekly]) {
        if (!m.complete) continue;
        const period = m.scope === 'daily' ? missions.today : missions.monday;
        const rid = `mission:${m.scope}:${period}:${m.id}`;
        if (g.awards[rid]) continue;
        g.awards[rid] = {
          xp: m.xp, at: stamp, module: 'missions',
          label: `${m.scope === 'daily' ? 'Daily' : 'Weekly'} mission: ${m.title}`,
        };
        newAwards.push({ id: rid, xp: m.xp, module: 'missions', label: g.awards[rid].label, at: stamp });
        if (!g.activeDays.includes(today)) g.activeDays.push(today);
        changed = true; addMore = true;
      }
    }
  }

  g.activeDays = [...new Set(g.activeDays)].sort();
  const xp = Object.values(g.awards).reduce((sum, a) => sum + a.xp, 0);
  g.xp = xp;
  const info = levelInfo(xp);
  const streak = streakInfo(g.activeDays, nowISO);
  const modules = allModuleProgress(state, info.level);
  const counts = eventCounts(g);
  const context = { ...counts, streak, level: info, modules };
  for (const badge of BADGES) {
    if (g.badges[badge.id]) continue;
    if (badge.check(context)) { g.badges[badge.id] = stamp; changed = true; }
  }
  return { gamification: g, changed, newAwards };
}
