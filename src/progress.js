// Learning Path progress: every step is derived from saved records and study
// history in state. Pure module — no store, DOM or persistence imports. Nothing
// here writes progress flags; computeProgress(state) is called on each render.

import { QUIZ_QUESTIONS, isValidAnswer } from './training/quiz-data.js';

export const CORE_STEPS_TOTAL = 29;

const arr = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const nonEmpty = (v) => (typeof v === 'string' ? v.trim().length > 0 : Boolean(v));

function anyRecord(value, predicate) {
  return arr(value).some((rec) => Boolean(rec) && typeof rec === 'object' && predicate(rec));
}

// Counts distinct questions with a valid chosen option (integer within range).
// Correctness is irrelevant for the quiz-completion steps.
function validQuizCounts(state) {
  const counts = {};
  const answered = obj(obj(state.quiz).answered);
  for (const q of QUIZ_QUESTIONS) {
    const entry = answered[q.id];
    if (!entry || typeof entry !== 'object') continue;
    if (!isValidAnswer(q, entry.chosen)) continue;
    counts[q.cat] = (counts[q.cat] || 0) + 1;
  }
  return counts;
}

function quizStep(category, need) {
  return (state, counts) => (counts[category] || 0) >= need;
}

const hasGuide = (topicId) => (state) => Boolean(obj(state.learn).learned && obj(state.learn).learned[topicId]);
const hasSavedInvoice = (state) => anyRecord(state.invoices, (r) => r.status === 'Saved');
const hasApprovedGstin = (state) => anyRecord(obj(state.training).gstApplications,
  (r) => r.status === 'Approved' && !r.cancelled && nonEmpty(r.gstin));
const gstReturnFiled = (which) => (state) =>
  anyRecord(obj(obj(state.training).gstReturns)[which], (r) => r.status === 'Filed');
const hasPaidItr = (state) => anyRecord(obj(state.training).itrs, (r) => r.status === 'Filed');
const nonDraftFastds = (r) => ['Submitted', 'Order issued', 'Paid', 'Form 3 filed', 'Certificate issued'].includes(r.status);
const fastdsHas = (predicate) => (state) => anyRecord(obj(state.training).fastds, predicate);

export function hasLabCompletion(rawState, ids, predicate) {
  const attempts = obj(obj(rawState).labs).attempts;
  if (!attempts || typeof attempts !== 'object' || Array.isArray(attempts)) return false;
  const list = Array.isArray(ids) ? ids : [ids];
  return list.some((id) => {
    if (typeof id !== 'string' || !id) return false;
    const attempt = attempts[id];
    if (!attempt || typeof attempt !== 'object' || Array.isArray(attempt)) return false;
    try {
      return Boolean(predicate(attempt, id));
    } catch {
      return false;
    }
  });
}

const anyLabCasePassed = (attempt) => {
  const cases = obj(attempt.cases);
  return Object.values(cases).some((rec) => Boolean(rec) && typeof rec === 'object' && rec.passed === true);
};
const labCalculatorSaved = (attempt) => {
  const lr = obj(obj(attempt.progress).lastResult);
  return Boolean(lr.result && typeof lr.result === 'object' && !lr.error);
};
const labCompleted = (attempt) => nonEmpty(attempt.completedAt);
const labVoucherCorrect = (attempt) => {
  const correct = Number(obj(attempt.progress).correct);
  return Number.isFinite(correct) && correct > 0;
};
const labTopicChecked = (attempt) => {
  const tc = obj(obj(attempt.progress).topicChecked);
  return Object.values(tc).some(Boolean);
};

const anyCaseLab = (labId) => (state) => hasLabCompletion(state, [labId], anyLabCasePassed);
const anyCaseOrCalcLab = (caseLabId, calcLabId) => (state) =>
  hasLabCompletion(state, [caseLabId], anyLabCasePassed) || hasLabCompletion(state, [calcLabId], labCalculatorSaved);
const labCompletedCheck = (labId) => (state) => hasLabCompletion(state, [labId], labCompleted);
const accountingLabDone = (state) =>
  hasLabCompletion(state, ['tally-vouchers', 'bank-vouchers'], labVoucherCorrect) ||
  hasLabCompletion(state, ['painting-final-accounts'], anyLabCasePassed);

export const TRACKS = [
  {
    id: 'accounting',
    title: 'Accounting',
    description: 'Set up books, save invoices and record purchases or expenses.',
    optional: false,
    steps: [
      {
        id: 'acc-guide', title: 'Read the accounting basics guide',
        detail: 'Open the Accounting Basics guide in the Learning Hub and mark it studied.',
        href: '#training?tab=learn&topic=accounting-basics',
        check: (state) => hasGuide('accounting-basics')(state),
      },
      {
        id: 'acc-contact', title: 'Add a customer or supplier',
        detail: 'Save at least one customer or supplier contact.',
        href: '#contacts?type=Customer',
        check: (state) => anyRecord(state.contacts, (r) => r.type === 'Customer' || r.type === 'Supplier'),
      },
      {
        id: 'acc-item', title: 'Add an item or service',
        detail: 'Create at least one item or service in the catalog.',
        href: '#catalog',
        check: (state) => anyRecord(state.items, () => true),
      },
      {
        id: 'acc-invoice', title: 'Save a sales invoice',
        detail: 'Create a sales invoice and save it to your books.',
        href: '#invoice',
        check: hasSavedInvoice,
      },
      {
        id: 'acc-purchase', title: 'Record a purchase or expense',
        detail: 'Save at least one purchase bill or business expense.',
        href: '#purchases',
        check: (state) => anyRecord(state.purchases, () => true) || anyRecord(state.expenses, () => true),
      },
      {
        id: 'acc-quiz', title: 'Answer 2 Accounting quiz questions',
        detail: 'Answer two distinct Accounting questions in the Question Bank — right or wrong both count.',
        href: '#training?tab=quiz&cat=Accounting',
        check: quizStep('Accounting', 2),
      },
    ],
  },
  {
    id: 'gst',
    title: 'GST',
    description: 'Register a practice GSTIN, file returns from your books and revise with the quiz.',
    optional: false,
    steps: [
      {
        id: 'gst-guide', title: 'Read the GST Registration guide',
        detail: 'Open the GST Registration guide and mark it studied.',
        href: '#training?tab=learn&topic=gst-registration',
        check: hasGuide('gst-registration'),
      },
      {
        id: 'gst-gstin', title: 'Get a practice GSTIN',
        detail: 'Have an approved GST registration with a GSTIN that is not cancelled.',
        href: '#training?tab=gstreg',
        check: hasApprovedGstin,
      },
      {
        id: 'gst-invoice', title: 'Have a saved sales invoice',
        detail: 'A saved sales invoice is available to report in GST returns.',
        href: '#invoice',
        check: hasSavedInvoice,
      },
      {
        id: 'gst-gstr1', title: 'File GSTR-1',
        detail: 'File a GSTR-1 outward supplies return.',
        href: '#training?tab=gstret',
        check: gstReturnFiled('gstr1'),
      },
      {
        id: 'gst-gstr3b', title: 'File GSTR-3B',
        detail: 'File a GSTR-3B summary return and tax payment.',
        href: '#training?tab=gstret',
        check: gstReturnFiled('gstr3b'),
      },
      {
        id: 'gst-quiz', title: 'Answer 3 GST quiz questions',
        detail: 'Answer three distinct GST questions in the Question Bank.',
        href: '#training?tab=quiz&cat=GST',
        check: quizStep('GST', 3),
      },
    ],
  },
  {
    id: 'income-tax',
    title: 'Income Tax',
    description: 'Register a taxpayer, file an ITR and understand which form applies.',
    optional: false,
    steps: [
      {
        id: 'it-guide-form', title: 'Read “Which ITR form applies?”',
        detail: 'Open the guide on choosing between ITR-1 to ITR-7 and mark it studied.',
        href: '#training?tab=learn&topic=itr-choose',
        check: hasGuide('itr-choose'),
      },
      {
        id: 'it-guide-itr1', title: 'Read the ITR-1 guide',
        detail: 'Open the ITR-1 (SAHAJ) guide and mark it studied.',
        href: '#training?tab=learn&topic=itr-1',
        check: hasGuide('itr-1'),
      },
      {
        id: 'it-taxpayer', title: 'Register a taxpayer',
        detail: 'Add at least one taxpayer record in Income Tax practice.',
        href: '#training?tab=itax',
        check: (state) => anyRecord(obj(state.training).taxpayers, () => true),
      },
      {
        id: 'it-filed', title: 'File an income tax return',
        detail: 'Complete and file an ITR (status Filed).',
        href: '#training?tab=itax',
        check: hasPaidItr,
      },
      {
        id: 'it-quiz', title: 'Answer 3 Income Tax quiz questions',
        detail: 'Answer three distinct Income Tax questions in the Question Bank.',
        href: '#training?tab=quiz&cat=Income%20Tax',
        check: quizStep('Income Tax', 3),
      },
    ],
  },
  {
    id: 'tds',
    title: 'TDS / TCS',
    description: 'Get a TAN, pay a challan, file a quarterly statement and revise TDS rules.',
    optional: false,
    steps: [
      {
        id: 'tds-guide-tan', title: 'Read the TAN guide',
        detail: 'Open the TAN Registration guide and mark it studied.',
        href: '#training?tab=learn&topic=tan-registration',
        check: hasGuide('tan-registration'),
      },
      {
        id: 'tds-tan', title: 'Get a TAN allotted',
        detail: 'Have an allotted TAN record with its dummy TAN number.',
        href: '#training?tab=tds&view=tan',
        check: (state) => anyRecord(obj(state.training).tan, (r) => r.status === 'Allotted' && nonEmpty(r.tan)),
      },
      {
        id: 'tds-challan', title: 'Pay a TDS challan (ITNS 281)',
        detail: 'Make a practice TDS challan payment and have it marked Paid.',
        href: '#training?tab=tds&view=pay',
        check: (state) => anyRecord(obj(state.training).tdsChallans, (r) => r.status === 'Paid'),
      },
      {
        id: 'tds-statement', title: 'File a quarterly statement',
        detail: 'File a quarterly TDS statement (24Q / 26Q).',
        href: '#training?tab=tds&view=statement',
        check: (state) => anyRecord(obj(state.training).tdsStatements, (r) => r.status === 'Filed'),
      },
      {
        id: 'tds-quiz', title: 'Answer 2 TDS & TCS quiz questions',
        detail: 'Answer two distinct TDS & TCS questions in the Question Bank.',
        href: '#training?tab=quiz&cat=TDS%20%26%20TCS',
        check: quizStep('TDS & TCS', 2),
      },
    ],
  },
  {
    id: 'pf-esi',
    title: 'PF & ESI',
    description: 'Register an establishment, add employees, file the ECR and pay ESI.',
    optional: false,
    steps: [
      {
        id: 'pf-guide-pf', title: 'Read the PF guide',
        detail: 'Open the PF Registration guide and mark it studied.',
        href: '#training?tab=learn&topic=pf-registration',
        check: hasGuide('pf-registration'),
      },
      {
        id: 'pf-guide-esi', title: 'Read the ESI guide',
        detail: 'Open the ESI Registration guide and mark it studied.',
        href: '#training?tab=learn&topic=esi-registration',
        check: hasGuide('esi-registration'),
      },
      {
        id: 'pf-establishment', title: 'Register an establishment',
        detail: 'Add at least one establishment with a PF or ESI code.',
        href: '#training?tab=pfesi',
        check: (state) => anyRecord(obj(state.training).establishments, () => true),
      },
      {
        id: 'pf-employee', title: 'Add an employee',
        detail: 'Add at least one employee to an establishment.',
        href: '#training?tab=pfesi',
        check: (state) => anyRecord(obj(state.training).employees, () => true),
      },
      {
        id: 'pf-ecr', title: 'File a PF return (ECR)',
        detail: 'File an Electronic Challan cum Return for a wage month.',
        href: '#training?tab=pfesi&view=ecr',
        check: (state) => anyRecord(obj(state.training).ecrReturns, (r) => r.status === 'Filed'),
      },
      {
        id: 'pf-esi', title: 'Pay an ESI contribution',
        detail: 'File and pay a monthly ESI contribution.',
        href: '#training?tab=pfesi&view=esi',
        check: (state) => anyRecord(obj(state.training).esiReturns, (r) => r.status === 'Paid'),
      },
      {
        id: 'pf-quiz', title: 'Answer 3 Payroll quiz questions',
        detail: 'Answer three distinct Payroll & Social Security questions in the Question Bank.',
        href: '#training?tab=quiz&cat=Payroll%20%26%20Social%20Security',
        check: quizStep('Payroll & Social Security', 3),
      },
    ],
  },
  {
    id: 'fastds',
    title: 'FAST-DS 2026',
    description: 'Optional walkthrough of the foreign asset declaration scheme — separate from the core path.',
    optional: true,
    steps: [
      {
        id: 'fastds-submit', title: 'Submit the Form 1 declaration',
        detail: 'Submit a FAST-DS Form 1 declaration beyond Draft status.',
        href: '#training?tab=fastds',
        check: fastdsHas(nonDraftFastds),
      },
      {
        id: 'fastds-order', title: 'Receive the Form 2 order',
        detail: 'Have a declaration with a Form 2 order number and order date.',
        href: '#training?tab=fastds',
        check: fastdsHas((r) => nonEmpty(r.orderDate) && nonEmpty(r.orderNo)),
      },
      {
        id: 'fastds-pay', title: 'Pay challan ITNS 289',
        detail: 'Have a declaration with a challan number and payment date.',
        href: '#training?tab=fastds',
        check: fastdsHas((r) => nonEmpty(r.paidOn) && nonEmpty(r.challanNo)),
      },
      {
        id: 'fastds-form3', title: 'File Form 3',
        detail: 'Have a declaration with the Form 3 filing date and acknowledgement.',
        href: '#training?tab=fastds',
        check: fastdsHas((r) => nonEmpty(r.form3On) && nonEmpty(r.form3Ack)),
      },
      {
        id: 'fastds-certificate', title: 'Receive the Form 4 certificate',
        detail: 'Have a declaration with the Form 4 certificate number and date.',
        href: '#training?tab=fastds',
        check: fastdsHas((r) => nonEmpty(r.certDate) && nonEmpty(r.certNo)),
      },
    ],
  },
  {
    id: 'exercise-files',
    title: 'Exercise Files',
    description: 'Optional practice labs — cases, calculators, workbook, simulators and vouchers. Separate from the core path.',
    optional: true,
    steps: [
      {
        id: 'ex-itr-case', title: 'Complete an ITR-1 case',
        detail: 'Pass any ITR-1 practice case in the Practice Labs.',
        href: '#training?tab=labs&lab=itr1-cases',
        check: anyCaseLab('itr1-cases'),
      },
      {
        id: 'ex-hp-case', title: 'Work a House Property case',
        detail: 'Pass any house property case in the Practice Labs.',
        href: '#training?tab=labs&lab=house-property',
        check: anyCaseLab('house-property'),
      },
      {
        id: 'ex-deductions', title: 'Compare deductions old vs new',
        detail: 'Pass any deductions case in the Practice Labs.',
        href: '#training?tab=labs&lab=deductions',
        check: anyCaseLab('deductions'),
      },
      {
        id: 'ex-capital-gains', title: 'Work a Capital Gains case or calculation',
        detail: 'Pass any capital gains case or save a valid capital gains calculator result.',
        href: '#training?tab=labs&lab=capital-gains',
        check: anyCaseOrCalcLab('capital-gains', 'capital-gains-calculator'),
      },
      {
        id: 'ex-gst-workbook', title: 'Check a GST workbook answer set',
        detail: 'Check a full topic set in the GST practice workbook or pass a GST exam problem.',
        href: '#training?tab=labs&lab=gst-practice-workbook',
        check: (state) => hasLabCompletion(state, ['gst-practice-workbook'], labTopicChecked) ||
          hasLabCompletion(state, ['gst-exam-problems'], anyLabCasePassed),
      },
      {
        id: 'ex-tds-payer', title: 'Run a TDS payer calculation',
        detail: 'Save a valid result in the TDS calculator.',
        href: '#training?tab=labs&lab=tds-calculator',
        check: (state) => hasLabCompletion(state, ['tds-calculator'], labCalculatorSaved),
      },
      {
        id: 'ex-compliance', title: 'Check a business compliance profile',
        detail: 'Complete a check in the business compliance checker.',
        href: '#training?tab=labs&lab=compliance-checker',
        check: labCompletedCheck('compliance-checker'),
      },
      {
        id: 'ex-accounting', title: 'Complete a voucher or final-account exercise',
        detail: 'Enter a voucher correctly in Tally or bank vouchers, or pass a final accounts question.',
        href: '#training?tab=labs&lab=tally-vouchers',
        check: accountingLabDone,
      },
    ],
  },
];

const pctOf = (done, total) => (total > 0 ? Math.round((done / total) * 100) : 0);

export function computeProgress(rawState) {
  const state = obj(rawState);
  const quizCounts = validQuizCounts(state);

  const tracks = TRACKS.map((track) => {
    let nextFound = false;
    const steps = track.steps.map((step) => {
      const done = Boolean(step.check(state, quizCounts));
      let status = 'done';
      if (!done) {
        status = nextFound ? 'upcoming' : 'next';
        nextFound = true;
      }
      return {
        id: step.id,
        title: step.title,
        detail: step.detail,
        href: step.href,
        trackId: track.id,
        trackTitle: track.title,
        optional: track.optional,
        done,
        status,
      };
    });
    const total = steps.length;
    const done = steps.filter((s) => s.done).length;
    return {
      id: track.id,
      title: track.title,
      description: track.description,
      optional: track.optional,
      done,
      total,
      pct: pctOf(done, total),
      complete: total > 0 && done === total,
      steps,
    };
  });

  const coreTracks = tracks.filter((t) => !t.optional);
  const optionalTracks = tracks.filter((t) => t.optional);
  const overallDone = coreTracks.reduce((n, t) => n + t.done, 0);
  const overallTotal = coreTracks.reduce((n, t) => n + t.total, 0);
  const overall = { done: overallDone, total: overallTotal, pct: pctOf(overallDone, overallTotal) };

  const incompleteCore = coreTracks.flatMap((t) => t.steps.filter((s) => !s.done));
  const incompleteOptional = optionalTracks.flatMap((t) => t.steps.filter((s) => !s.done));
  const ordered = incompleteCore.length ? incompleteCore : incompleteOptional;
  const nextSteps = ordered.slice(0, 3);
  const nextStep = ordered[0] || null;

  return { overall, tracks, coreTracks, optionalTracks, nextStep, nextSteps };
}
