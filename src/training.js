import { state, currentStudent } from './store.js';
import { esc, $, $$ } from './ui.js';
import { trainingShell, trainingTabOf, ensureArrays } from './training/common.js';
import { approvedGstins } from './training/gstreturns.js';
import { LEARN_TOPICS, FAQ_ITEMS } from './training/learn-data.js';
import { LABS } from './training/tutor/labs/catalog.js';
import { QUIZ_QUESTIONS } from './training/quiz-data.js';
import { computeProgress } from './progress.js';
import { pathCalloutHtml, trackProgressHtml } from './training/path.js';
import {
  isPracticeTabUnlocked, practiceTabGuide, lockPanelHtml, isTeacherUnlocked,
  openTeacherDialog, completedPathCount, PATHS,
} from './training/progression.js';
import { guideTitle } from './i18n.js';

export { trainingTabOf };

const TRACK_BY_TAB = {
  gstreg: 'gst', gstret: 'gst', gst2: 'gst',
  itax: 'income-tax',
  tds: 'tds', '26as': 'tds',
  fastds: 'fastds',
  pfesi: 'pf-esi',
};

function homePage(params) {
  const t = ensureArrays();
  const gstApps = t.gstApplications;
  const gstins = approvedGstins().length;
  const gstinCount = gstins;
  const gstFiled = t.gstReturns.gstr1.length + t.gstReturns.gstr3b.length + t.gstReturns.gstr9.length;
  const itrFiled = t.itrs.filter((r) => r.status === 'Filed').length;
  const tdsFiled = t.tdsStatements.length;
  const fdSubmitted = t.fastds.filter((d) => d.status !== 'Draft').length;
  const payrollPaid = t.ecrReturns.length + t.esiReturns.length;

  const courses = [
    ['gstreg', 'GST', 'Registration', `<b>${gstApps.length}</b> application${gstApps.length === 1 ? '' : 's'}, <b>${gstins}</b> GSTIN${gstins === 1 ? '' : 's'}`, 'GST Registration',
      'Apply in Form GST REG-01: Part A (TRN), Part B with its tabs for the form of 1 November 2026, approval, a dummy GSTIN, the registration certificate and cancellation in Form GST REG-16.'],
    ['gstret', 'GST', 'Returns: GSTR-1 and GSTR-3B', `<b>${gstFiled}</b> return${gstFiled === 1 ? '' : 's'} filed`, 'GST Returns',
      'The Returns Dashboard, the tables of GSTR-1 (B2B, B2C, exports, notes, HSN and documents) and of GSTR-3B (3.1 to 6.1), the set-off of input tax credit, the challan and filing, and the annual return GSTR-9.'],
    ['gst2', 'GST', 'GSTR-2A and GSTR-2B', 'Auto-drafted ITC statements', 'GSTR-2A / 2B',
      'What the suppliers reported: GSTR-2A as they file, GSTR-2B as drafted on the 14th, the credit that is available and the credit that is not, and table 4 of GSTR-3B filled from it.'],
    ['itax', 'Income Tax', 'ITR-1 to ITR-7, e-Pay Tax', `<b>${itrFiled}</b> return${itrFiled === 1 ? '' : 's'} filed, <b>${t.itrChallans.length}</b> challan${t.itrChallans.length === 1 ? '' : 's'}`, 'Income Tax',
      'Register on the e-filing portal with a PAN, choose the form, file ITR-1 to ITR-7 with the ITR Utility under the new or the old regime, pay the tax by challan 280, e-Verify and get the acknowledgement.'],
    ['tds', 'TDS / TCS', 'TAN, challan and quarterly returns', `<b>${t.tan.filter((x) => x.tan && x.status === 'Allotted').length}</b> TAN allotted, <b>${tdsFiled}</b> filed`, 'TDS / TCS',
      'Apply for a TAN (Form 135 or 134, auto-approved after a 30-second countdown), deposit the tax by challan ITNS 281 (payment 200), prepare Form 138, 140, 144 or 143 for the quarter, validate it, file it and issue the certificates.'],
    ['26as', 'Income Tax', 'Form 168 and Form 26AS', 'Annual statement of a PAN', 'Form 168 / 26AS',
      'The annual statement of a PAN, drawn from what was filed here: Form 168 from tax year 2026-27 (TDS and TCS, taxes paid, refunds, GST turnover) and Form 26AS with its Parts I to X for the years before.'],
    ['fastds', 'Income Tax', 'FAST-DS 2026: Foreign Assets Disclosure', `<b>${fdSubmitted}</b> declaration${fdSubmitted === 1 ? '' : 's'} submitted`, 'FAST-DS 2026',
      'The Foreign Assets of Small Taxpayers Disclosure Scheme, 2026: the declaration in Form 1 with its types, the amount payable (60% of undisclosed assets or income of Types 1 and 2, or the fee of ₹1,00,000 for Types 3 and 4), the order in Form 2, payment by Challan ITNS 289, Form 3 and the certificate in Form 4.'],
    ['pfesi', 'Payroll', 'PF and ESI', `<b>${t.establishments.length}</b> establishment${t.establishments.length === 1 ? '' : 's'}, <b>${payrollPaid}</b> paid`, 'PF / ESI',
      'Register the establishment, add the employees with their pay, file the PF return (ECR) and the ESI contribution of a wage month and pay their challans: the wages of the Code on Social Security and the PF wage ceiling of ₹25,000 from 17 September 2026.'],
  ];

  const learned = Object.keys(state.learn?.learned || {}).filter((id) => LEARN_TOPICS.some((t) => t.id === id)).length;
  const quizAnswered = QUIZ_QUESTIONS.filter((q) => state.quiz?.answered?.[q.id]).length;
  const progress = computeProgress(state);

  const courseCards = courses.map(([tab, group, title, count, label, desc]) => {
    const locked = !isPracticeTabUnlocked(tab);
    const req = locked ? practiceTabGuide(tab) : null;
    return `<div class="card ${locked ? 'is-locked' : ''}" data-module-card="${esc(tab)}" data-locked="${locked ? 'true' : 'false'}" style="display:flex;flex-direction:column;gap:8px">
      <div><div class="eyebrow">${esc(group)}</div><h3 style="margin:2px 0 4px">${locked ? '🔒 ' : ''}${esc(title)}</h3>
        <p class="small muted" style="margin:0">${esc(desc)}</p></div>
      <div class="small"><b>${count}</b></div>
      ${locked && req ? `<p class="small topic-lock-req">🔒 Locked · Complete first: <a href="#training?tab=learn&topic=${esc(req.id)}">${esc(guideTitle(req, state.lang))}</a></p>` : ''}
      ${trackProgressHtml(progress, TRACK_BY_TAB[tab])}
      <div class="toolbar"><a class="btn sm ${locked ? 'ghost' : ''}" href="#training?tab=${tab}">${locked ? '🔒 ' : ''}${esc(label)}</a>${tab === 'itax' ? '<a class="btn sm ghost" href="#it-portal">Income Tax portal</a><a class="btn sm ghost" href="#itr-utility">ITR Utility</a>' : ''}${tab === 'gstreg' ? '<a class="btn sm ghost" href="#gst-portal">GST portal</a>' : ''}</div>
    </div>`;
  }).join('');

  const me = currentStudent();
  const guidesDone = learned;
  const body = `
    <p class="muted small" style="margin:0 0 12px">This is a student login: the menu shows your accounts (Sales, Purchases, Records) and this Training group. Every book, return and guide tick here belongs to <b>${esc(me.name)}</b> (${esc(me.userId)}).</p>

    ${pathCalloutHtml(progress)}

    <div class="grid split" style="margin-top:14px">
      <div class="card">
        <div class="card-title-row"><h2>My practice account</h2><span class="badge ok">Signed in</span></div>
        <div class="table-wrap"><table class="table">
          <tbody>
            <tr><td>Student</td><td><b>${esc(me.name)}</b></td></tr>
            <tr><td>Login ID</td><td class="mono">${esc(me.userId)}</td></tr>
            <tr><td>Practice business</td><td>${esc(state.company.name || '—')}</td></tr>
            <tr><td>Practice GSTIN</td><td class="mono">${esc(state.company.gstin || 'Not issued yet')}</td></tr>
            <tr><td>Training modules</td><td>${courses.length} modules · ${gstinCount} GSTIN${gstinCount === 1 ? '' : 's'} · ${t.itrs.length} ITR registration${t.itrs.length === 1 ? '' : 's'}</td></tr>
            <tr><td>Learning Hub</td><td>${guidesDone} of ${LEARN_TOPICS.length} guides studied · ${quizAnswered} quiz answer${quizAnswered === 1 ? '' : 's'}</td></tr>
          </tbody>
        </table></div>
        <p class="small muted" style="margin:10px 0 0">Several students can use this browser. Use <b>Logout</b> in the top bar to switch to another student account — each account keeps its own books, returns and progress.</p>
      </div>
      <div class="card">
        <h3>What is entered here stays in this browser</h3>
        <p class="small muted" style="margin:6px 0 0">Every practice book, return and payroll record is stored in this browser's local storage. Nothing is sent to the GST portal, the Income Tax Department, the EPFO or ESIC. Backup, restore or reset your data from the <b>Data</b> button in the top bar.</p>
        <div class="section-sep"></div>
        <p class="small muted" style="margin:0">Use <b>Sales</b>, <b>Purchases</b>, <b>Expenses</b> and <b>Receipts &amp; Payments</b> to keep practice books, then file GST returns from them. The training screens pick up those books automatically.</p>
      </div>
    </div>

    <div class="section-title-row between" style="margin:18px 0 10px"><h2 style="margin:0">Learn &amp; test yourself</h2><span class="muted small">${LEARN_TOPICS.length} guides · ${QUIZ_QUESTIONS.length} questions · ${FAQ_ITEMS.length} FAQs</span></div>
    <div class="grid two">
      <div class="card cta-card">
        <div class="topic-top"><span class="topic-ico" aria-hidden="true">L</span><span class="badge">Study</span></div>
        <h3 style="margin:6px 0 4px">Learning Hub</h3>
        <p class="small muted" style="margin:0">Short guides on GST, Income Tax, TDS, PF &amp; ESI, registrations and accounting — documents checklist, key facts, due dates and penalties, each linked to the practice module. <b>${learned}</b> of ${LEARN_TOPICS.length} guides marked as studied.</p>
        <div class="toolbar"><a class="btn sm" href="#training?tab=learn">Open Learning Hub</a><a class="btn sm ghost" href="#training?tab=learn&cat=GST">GST guides</a><a class="btn sm ghost" href="#training?tab=learn&cat=Income%20Tax">Income Tax guides</a></div>
      </div>
      <div class="card cta-card">
        <div class="topic-top"><span class="topic-ico" aria-hidden="true">?</span><span class="badge">Practice</span></div>
        <h3 style="margin:6px 0 4px">Question Bank &amp; FAQ</h3>
        <p class="small muted" style="margin:0">Multiple-choice and numeric questions by topic with instant explanations, plus answers to common questions about GST, ITR forms, TAN, PF / ESI ceilings and how this simulator works. <b>${quizAnswered}</b> of ${QUIZ_QUESTIONS.length} questions answered so far.</p>
        <div class="toolbar"><a class="btn sm" href="#training?tab=quiz">Start the quiz</a><a class="btn sm ghost" href="#training?tab=quiz&view=faq">Read the FAQ</a></div>
      </div>
      <div class="card cta-card">
        <div class="topic-top"><span class="topic-ico" aria-hidden="true">P</span><span class="badge">Practice</span></div>
        <h3 style="margin:6px 0 4px">Practice Labs &amp; portals</h3>
        <p class="small muted" style="margin:0">${LABS.length} hands-on labs: ITR-1 and house property cases, deductions, capital gains, GST workbook and exam problems, TDS and compliance calculators, simulators, GST invoice accounting, depreciation and adjustments, Tally and bank vouchers and final accounts. Open the practice portals and the ITR Utility from here.</p>
        <div class="toolbar"><a class="btn sm" href="#training?tab=labs">Open Practice Labs</a><a class="btn sm ghost" href="#it-portal">Income Tax portal</a><a class="btn sm ghost" href="#itr-utility">ITR Utility</a><a class="btn sm ghost" href="#gst-portal">GST portal</a></div>
      </div>
    </div>

    <div class="section-title-row between" style="margin:18px 0 10px"><h2 style="margin:0">Training modules</h2><span class="muted small">8 practice modules</span></div>
    <div class="grid two">${courseCards}</div>

    <div class="card" style="margin-top:14px">
      <h3>How a class uses it</h3>
      <ol class="small" style="margin:10px 0 0 18px;line-height:1.95">
        <li><b>GST Registration:</b> New Registration, Part A (OTP and TRN), Part B tab by tab, Submit with EVC. A live countdown starts and the practice GST officer auto-approves after 30 seconds, issuing the dummy GSTIN and its certificate. That GSTIN becomes your practice book's GSTIN.</li>
        <li>Make practice invoices and purchases under <b>Sales</b> and <b>Purchases</b>, dated in the month whose returns will be filed.</li>
        <li><b>GST Returns:</b> choose the period; in GSTR-1 press <i>Fill from my books</i> (or add an invoice), then <i>File Statement</i>. In GSTR-3B check the outward supplies and the input tax credit from GSTR-2B, <i>Proceed to Payment</i>, <i>Create Challan</i>, then <i>File GSTR-3B</i>.</li>
        <li><b>Income Tax:</b> Register a taxpayer, File Income Tax Return, choose the form, fill the steps, Pay Now if tax is due, then e-Verify.</li>
        <li><b>TDS / TCS:</b> apply for a TAN (auto-approved in 30 seconds with a highlighted countdown), pay the tax deducted by challan ITNS 281 (payment 200), add the deductees of the quarter, validate (FVU) and file the statement; certificates can then be printed.</li>
        <li><b>Form 168 / 26AS:</b> view the tax credit statement of any PAN registered here. TDS and TCS from filed statements, tax paid by challan and refunds from filed returns appear automatically.</li>
        <li><b>FAST-DS 2026:</b> File Form 1 with the foreign assets or income, get the Form 2 order, pay by Challan ITNS 289, file Form 3 and receive the Form 4 certificate.</li>
        <li><b>PF / ESI:</b> register the establishment, add the employees, make the PF return (ECR) and the ESI contribution of a month, and submit and pay the challan.</li>
        <li><b>Learning Hub &amp; Question Bank:</b> read a guide, tick its document checklist, mark it studied, then answer the topic's questions and read the FAQ. Multiple students can each sign in with their own account on this browser.</li>
      </ol>
    </div>

    <div class="card teacher-card" data-teacher-panel>
      <div class="card-title-row"><h3 style="margin:0">Teacher unlock</h3><span class="badge ${isTeacherUnlocked() ? 'ok' : ''}" data-teacher-status>${isTeacherUnlocked() ? 'ON — all stages open' : 'Student mode'}${isTeacherUnlocked() ? '' : ` · ${completedPathCount()}/${PATHS.length} paths complete`}</span></div>
      <p class="small muted" style="margin:6px 0 10px">${isTeacherUnlocked()
        ? 'Every guide, quiz, lab, practice module, paper and mock is open for this student. Turn it off to return to stage locks.'
        : 'Students unlock one guide at a time in each path. Teachers can use the secret code to open every stage for a class.'}</p>
      <div class="toolbar"><button type="button" class="btn sm ghost" data-teacher-access>🔒 Teacher access</button></div>
    </div>`;

  return trainingShell(params, 'Training', body, { active: 'home' });
}

function trainingHome(params) {
  return {
    html: homePage(params),
    mount(root) {
      $('[data-teacher-access]', root)?.addEventListener('click', openTeacherDialog);
    },
  };
}

// Each training tab loads its module on demand; the page function is cached
// after the first open. Home stays in this file.
const handlers = {
  gstreg: () => import('./training/gstreg.js').then((m) => m.gstRegPage),
  gstret: () => import('./training/gstreturns.js').then((m) => m.gstRetPage),
  gst2: () => import('./training/gstreturns.js').then((m) => m.gstRetPage),
  itax: () => import('./training/itax.js').then((m) => m.itaxPage),
  tds: () => import('./training/tds.js').then((m) => m.tdsPage),
  '26as': () => import('./training/form26as.js').then((m) => m.form26asPage),
  fastds: () => import('./training/fastds.js').then((m) => m.fastdsPage),
  pfesi: () => import('./training/pfesi.js').then((m) => m.pfesiPage),
  learn: () => import('./training/learn.js').then((m) => m.learnPage),
  quiz: () => import('./training/quiz.js').then((m) => m.quizPage),
  labs: () => import('./training/labs.js').then((m) => m.labsPage),
};
const handlerCache = {};

async function trainingPage(params) {
  const tab = trainingTabOf(params);
  const load = handlers[tab];
  if (!load) return trainingHome(params);
  if (!isPracticeTabUnlocked(tab)) {
    const req = practiceTabGuide(tab);
    const tabLabel = (TAB_LABELS[tab] || 'Practice module');
    const body = lockPanelHtml({
      title: `${tabLabel} locked`,
      message: req ? `Complete “${guideTitle(req, state.lang)}” first. Then this practice module opens.` : 'Finish the first guide in this path to unlock this practice module.',
      actionHref: req ? `#training?tab=learn&topic=${encodeURIComponent(req.id)}` : '#training?tab=learn',
      actionLabel: req ? `Open: ${guideTitle(req, state.lang)}` : 'Open Learning Hub',
      backHref: '#training?tab=home',
      backLabel: 'Back to Training Home',
    });
    return { html: trainingShell(params, tabLabel, body, { active: tab }), mount() {} };
  }
  if (!handlerCache[tab]) handlerCache[tab] = await load();
  return handlerCache[tab](params);
}

const TAB_LABELS = {
  gstreg: 'GST Registration', gstret: 'GST Returns', gst2: 'GSTR-2A / 2B', itax: 'Income Tax',
  tds: 'TDS / TCS', '26as': 'Form 168 / 26AS', fastds: 'FAST-DS 2026', pfesi: 'PF / ESI',
};

export const trainingRoutes = {
  training: trainingPage,
};
