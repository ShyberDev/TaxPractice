import {
  state, save, resetAll, resetBusinessData, skipStarter,
  loginUser, registerUser, logoutUser, currentStudent, DEMO_USER, DEMO_PASSWORD,
} from './store.js';
import { scenarioThemeOf } from './scenarios.js';
import { syncGamification, levelInfo } from './gamification.js';
import { learningPage } from './training/learning.js';
import { computeProfitLoss, itemStock } from './reports.js';
import { stateOptions, stateCodeOf, trainingTabOf } from './training/common.js';
import { pathPage, journeyCardHtml, onboardingBannerHtml } from './training/path.js';
import { computeProgress } from './progress.js';
import { LANGUAGES, normalizeLang, ensureLangPack, languageNative, languageName, uiText } from './i18n.js';
import { confirmDestructive, downloadBackupFile, restoreBackupWithPreview } from './backup.js';
import { initPwa, syncPwaIndicators, activateUpdateAndReload } from './pwa.js';
import {
  processDueApprovals, tickCountdowns, fmtCountdown,
} from './approvals.js';
import {
  fmtINR, todayISO, niceDate, sumBy, ageingBuckets, round2, num, fyFromDate, inFY,
} from './calc.js';
import {
  esc, $, $$, showModal, closeModal, confirmDialog, toast, formObject,
} from './ui.js';

const routes = {
  path: pathPage,
  learning: learningPage,
};

// Practice-book routes that live in accounting.js, loaded on demand.
const ACCOUNTING_ROUTES = new Set([
  'sales', 'invoice', 'challans', 'notes', 'contacts', 'catalog', 'salesReport', 'aging',
  'purchases', 'procurement', 'expenses', 'daybook', 'money', 'bankstmt', 'tds', 'journal',
  'ledger', 'pnl', 'balance', 'group', 'builder', 'objects', 'support',
]);

// Large pages load on demand so the first screen stays light. Each loader
// returns the page function; the result is cached after the first open.
const LAZY_ROUTES = {
  'course-path': () => import('./training/course-path.js').then((m) => m.coursePathPage),
  'knowledge-graph': () => import('./training/knowledge-graph.js').then((m) => m.knowledgeGraphPage),
  training: () => import('./training.js').then((m) => m.trainingRoutes.training),
  'it-portal': () => import('./training/itax.js').then((m) => m.itaxPage),
  'itr-utility': () => import('./training/itr-utility.js').then((m) => m.itrUtilityPage),
  'gst-portal': () => import('./training/gstportal.js').then((m) => m.gstPortalPage),
  welcome: () => import('./training/welcome.js').then((m) => m.welcomePage),
  'practice-data': () => import('./training/practice-data.js').then((m) => m.practiceDataPage),
  'sample-documents': () => import('./training/sample-documents.js').then((m) => m.sampleDocumentsPage),
  'right-to-know': () => import('./training/right-to-know.js').then((m) => m.rightToKnowPage),
  'mock-exam': () => import('./training/mock-exam.js').then((m) => m.mockExamPage),
  classroom: () => import('./classroom.js').then((m) => m.classroomPage),
};

const NAV = [
  {
    group: 'Learn',
    collapsible: false,
    items: [
      { route: 'learning', label: 'Overview', ico: 'OV' },
      { route: 'course-path', label: 'Course Path', ico: 'CP' },
      { route: 'knowledge-graph', label: 'Knowledge Graph', ico: 'KG' },
      { route: 'training', label: 'Learning Hub', ico: 'LH', params: { tab: 'learn' } },
      { route: 'training', label: 'Practice Labs', ico: 'LX', params: { tab: 'labs' } },
      { route: 'path', label: 'Learning Path', ico: 'LP' },
      { route: 'training', label: 'Question Bank', ico: 'QB', params: { tab: 'quiz' } },
      { route: 'mock-exam', label: 'Mock Exams', ico: 'ME' },
      { route: 'classroom', label: 'Classroom', ico: 'CL' },
      { route: 'training', label: 'Training Home', ico: 'TH', params: { tab: 'home' } },
      { route: 'practice-data', label: 'Practice Data', ico: 'PD' },
      { route: 'sample-documents', label: 'Sample Documents', ico: 'SD' },
      { route: 'right-to-know', label: 'Right to Know', ico: 'RK' },
    ],
  },
  {
    group: 'Portals',
    collapsible: true,
    items: [
      { route: 'it-portal', label: 'Income Tax Portal', ico: 'IT' },
      { route: 'gst-portal', label: 'GST Portal', ico: 'GS' },
      { route: 'training', label: 'Income Tax', ico: 'TX', params: { tab: 'itax' } },
      { route: 'training', label: 'GST Registration', ico: 'GR', params: { tab: 'gstreg' } },
      { route: 'training', label: 'GST Returns', ico: 'GT', params: { tab: 'gstret' } },
      { route: 'training', label: 'GSTR-2A / 2B', ico: '2B', params: { tab: 'gst2' } },
      { route: 'training', label: 'TDS / TCS', ico: 'TD', params: { tab: 'tds' } },
      { route: 'training', label: 'Form 168 / 26AS', ico: '26', params: { tab: '26as' } },
      { route: 'training', label: 'FAST-DS 2026', ico: 'FD', params: { tab: 'fastds' } },
      { route: 'training', label: 'PF / ESI', ico: 'PF', params: { tab: 'pfesi' } },
    ],
  },
  {
    group: 'Practice books',
    collapsible: true,
    items: [
      { route: 'dashboard', label: 'Dashboard', ico: 'DB' },
      { route: 'sales', label: 'Sales', ico: 'SL' },
      { route: 'invoice', label: 'New Invoice', ico: 'IN' },
      { route: 'purchases', label: 'Purchases', ico: 'PU' },
      { route: 'expenses', label: 'Expenses', ico: 'EX' },
      { route: 'money', label: 'Bank & Cash', ico: 'BC' },
      { route: 'pnl', label: 'Reports', ico: 'RP' },
      { route: 'balance', label: 'Accounting', ico: 'AC' },
      { route: 'daybook', label: 'Day Transactions', ico: 'DT' },
      { route: 'journal', label: 'Journal', ico: 'JR' },
      { route: 'ledger', label: 'Party Ledger', ico: 'PL' },
      { route: 'group', label: 'Group Statements', ico: 'GP' },
      { route: 'builder', label: 'Report Builder', ico: 'RB' },
      { route: 'bankstmt', label: 'Bank Statement', ico: 'BS' },
      { route: 'catalog', label: 'Items & Services', ico: 'IS' },
      { route: 'salesReport', label: 'Sales Report', ico: 'SR' },
      { route: 'aging', label: 'Outstanding & Ageing', ico: 'AG' },
      { route: 'procurement', label: 'Procurement', ico: 'PR' },
      { route: 'contacts', label: 'Customers', ico: 'CU', params: { type: 'Customer' } },
      { route: 'contacts', label: 'Suppliers', ico: 'SU', params: { type: 'Supplier' } },
      { route: 'objects', label: 'Custom Objects', ico: 'OB' },
      { route: 'tds', label: 'TDS Register', ico: 'TR' },
    ],
  },
  {
    group: 'Help',
    collapsible: false,
    items: [
      { route: 'support', label: 'Help & Support', ico: 'HS' },
    ],
  },
];

function parseHash() {
  const raw = location.hash.replace(/^#/, '');
  const [path, qs = ''] = raw.split('?');
  return { route: path || 'dashboard', params: new URLSearchParams(qs) };
}

function hashFor(item) {
  const params = new URLSearchParams(item.params || {});
  const qs = params.toString();
  return `#${item.route}${qs ? `?${qs}` : ''}`;
}

function isActive(item, route, params) {
  if (item.route !== route) return false;
  if (item.route === 'training') {
    const active = trainingTabOf(params);
    if (active !== item.params.tab) return false;
    const cat = params.get('cat');
    if (item.params.cat || cat) return (item.params.cat || '') === (cat || '');
    return true;
  }
  if (item.route === 'contacts') return (params.get('type') || 'Customer') === (item.params?.type || 'Customer');
  if (item.route === 'builder') return true;
  return true;
}

function sidebarHtml(route, params) {
  const linksHtml = (section) => section.items.map((item) => {
    const active = isActive(item, route, params);
    return `<a class="nav-link ${active ? 'active' : ''}" href="${hashFor(item)}" ${active ? 'aria-current="page"' : ''}>
      <span class="nav-ico" aria-hidden="true">${esc(item.ico)}</span>${esc(item.label)}</a>`;
  }).join('');
  return `<button type="button" class="side-peek" id="sidePeek" aria-label="Show navigation menu" aria-controls="sidebar" aria-expanded="false" title="Show menu">›</button>
  <aside class="sidebar" id="sidebar" aria-label="Primary navigation">
    <a class="side-brand" href="#learning"><span class="logo-dot">TP</span> TaxPractice<span class="brand-tag">SaaS</span></a>
    ${NAV.map((section) => {
      const open = section.items.some((item) => isActive(item, route, params));
      if (section.collapsible) {
        return `<details class="nav-fold" ${open ? 'open' : ''}>
          <summary class="nav-group">${esc(section.group)}<span class="nav-caret" aria-hidden="true">▾</span></summary>
          <div class="nav-fold-body">${linksHtml(section)}</div>
        </details>`;
      }
      return `<div class="nav-group">${esc(section.group)}</div>${linksHtml(section)}`;
    }).join('')}
    <div class="side-foot">© 2026 TaxPractice · All rights reserved. Offline practice build · nothing is filed on any government portal.</div>
  </aside>`;
}

// The first application still waiting for its 30-second auto-approval, if any.
// The top bar shows its live countdown from any page so the student can see
// the timer is still running while they work on something else.
function pendingApprovalLink() {
  const t = state.training || {};
  const app = (t.gstApplications || []).find((a) => a.status === 'Pending');
  if (app) return { href: `#training?tab=gstreg&id=${encodeURIComponent(app.id)}`, dueAt: Number(app.approvalDueAt) || 0, label: 'GST approval' };
  const tan = (t.tan || []).find((x) => x.status === 'Pending');
  if (tan) return { href: '#training?tab=tds&view=tan', dueAt: Number(tan.approvalDueAt) || 0, label: 'TAN approval' };
  return null;
}

function topbarHtml() {
  const gstin = state.company.gstin || '';
  const me = currentStudent();
  const initials = me.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || me.userId.slice(0, 2);
  const pend = pendingApprovalLink();
  const xp = levelInfo(state.gamification?.xp || 0);
  return `<header class="topbar">
    <button class="menu-btn" id="menuBtn" type="button" aria-label="Open menu" aria-controls="sidebar" aria-expanded="false">☰</button>
    <span class="book-chip">${gstin ? `GSTIN ${esc(gstin)}` : 'Practice books'}</span>
    <span class="muted small hide-sm">${esc(state.company.name || 'Practice book')}</span>
    <span class="top-spacer"></span>
    <a class="xp-chip" href="#learning" title="Open your learning command center"><span class="xp-chip-mono" aria-hidden="true">XP</span><b>${xp.xp.toLocaleString('en-IN')}</b><span class="xp-chip-lv">Lv ${xp.level}</span></a>
    ${pend ? `<a class="approval-chip" href="${pend.href}" title="Auto-approval in progress — click to view"><span class="timer-ico" aria-hidden="true">◷</span>${esc(pend.label)} <b data-countdown-to="${pend.dueAt}">${fmtCountdown(pend.dueAt - Date.now())}</b></a>` : ''}
    <button class="btn sm ghost" id="searchBtn" type="button" aria-label="Search all study content" title="Search guides, glossary, labs, questions, cases and terms">Search</button>
    <select class="lang-select" id="langSelect" data-lang="${esc(normalizeLang(state.lang))}" aria-label="${esc(uiText('app.langLabel', state.lang))}" title="${esc(uiText('app.langTitle', state.lang))}">${LANGUAGES.map((l) => `<option value="${l.code}"${l.code === normalizeLang(state.lang) ? ' selected' : ''}>${esc(l.native)}</option>`).join('')}</select>
    <button class="btn sm ghost" id="dataBtn" title="Backup, restore or reset your practice data">Data</button>
    <span class="user-chip"><span class="avatar">${esc(initials)}</span><span class="hide-sm"><b>${esc(me.name)}</b> · ${esc(me.userId)}</span></span>
    <button class="btn sm ghost" id="logoutBtn">Logout</button>
  </header>`;
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------
function loginPage() {
  return {
    html: `<div class="login-wrap">
      <section class="login-hero">
        <div>
          <div class="brand-mark"><span class="logo-dot">TP</span> TaxPractice</div>
          <h1>Learn tax by filing it yourself.</h1>
          <p>A complete offline practice studio for Income Tax, GST, TDS, PF &amp; ESI and accounting — with your own practice books, guided learning and a 30-second auto-approval simulation.</p>
          <div class="feature-list">
            <span>Sales, purchases, expenses, journal, P&amp;L and balance sheet</span>
            <span>GST registration (Part A / Part B) with auto-approval and dummy GSTIN</span>
            <span>GSTR-1, GSTR-3B, GSTR-2A / 2B and annual return GSTR-9</span>
            <span>ITR-1 to ITR-4, challan 280, e-Verify and FAST-DS 2026</span>
            <span>TDS / TCS TAN (auto-approved in 30 sec), challans, statements and Form 168 / 26AS</span>
            <span>PF &amp; ESI establishment, payroll, ECR and ESI contribution</span>
            <span>Learning Hub, Question Bank, saved Practice Vault and starter scenarios</span>
            <span>Learning Path: 29 core steps that tick off from your saved records</span>
          </div>
        </div>
        <p class="small" style="color:#bfe3da">Practice only · every TRN, ARN, GSTIN, TAN, PAN and acknowledgement number is a dummy · no data leaves this browser.</p>
      </section>
      <section class="login-card-pane">
        <div class="login-card">
          <div class="login-tabs" role="tablist" aria-label="Student account">
            <button type="button" class="login-tab active" id="signinTab" data-login-tab="signin" role="tab">Sign in</button>
            <button type="button" class="login-tab" id="registerTab" data-login-tab="register" role="tab">Create student account</button>
          </div>
          <form id="login-form" autocomplete="off">
            <div class="eyebrow">Student login</div>
            <h2 style="margin-bottom:4px">Welcome back</h2>
            <p class="muted">Log in to your own practice books and training modules.</p>
            <div class="demo-note"><b>Demo login</b> · ID <span class="mono">SHYAMSAI</span> · password <span class="mono">demo123</span>. Several students can use this browser — each account keeps separate books, returns and progress.</div>
            <div class="field">
              <label class="req" for="lId">Student login ID</label>
              <input id="lId" name="loginId" type="text" value="SHYAMSAI" autocomplete="username" required>
            </div>
            <div class="field">
              <label class="req" for="lPw">Password</label>
              <input id="lPw" name="password" type="password" value="demo123" autocomplete="current-password" required>
            </div>
            <div class="auth-links"><button type="button" class="link-btn" id="forgotBtn">Forgot password?</button><button type="button" class="link-btn" id="showRegister">New student? Register</button></div>
            <button class="btn" type="submit" style="width:100%;margin-top:16px">Student Login</button>
            <button class="btn soft" type="button" id="demoBtn" style="width:100%;margin-top:8px">Enter Demo Studio</button>
          </form>
          <form id="register-form" autocomplete="off" hidden>
            <div class="eyebrow">New student</div>
            <h2 style="margin-bottom:4px">Create your practice login</h2>
            <p class="muted">Your account, books and progress stay in this browser only.</p>
            <div class="field">
              <label class="req" for="regName">Full name</label>
              <input id="regName" name="name" type="text" placeholder="e.g. Ravi Kumar" autocomplete="name" required>
            </div>
            <div class="field">
              <label class="req" for="regId">Student login ID</label>
              <input id="regId" name="userId" type="text" placeholder="3–20 letters or numbers" maxlength="20" autocomplete="username" required>
              <span class="hint">Letters, numbers, dot, dash or underscore (3–20 characters).</span>
            </div>
            <div class="field">
              <label class="req" for="regPw">Password</label>
              <input id="regPw" name="password" type="password" minlength="8" autocomplete="new-password" required>
              <span class="hint">At least 8 characters. This is a local practice login saved in this browser.</span>
            </div>
            <div class="field">
              <label class="req" for="regPw2">Confirm password</label>
              <input id="regPw2" name="confirm" type="password" minlength="8" autocomplete="new-password" required>
            </div>
            <button class="btn" type="submit" style="width:100%;margin-top:12px">Create account &amp; sign in</button>
            <p class="muted small" style="margin:12px 0 0;text-align:center">Already registered on this browser? <button type="button" class="link-btn" id="showSignin">Sign in</button></p>
          </form>
          <p class="muted small" style="margin:14px 0 0;text-align:center">Independent offline practice platform · not the GST, Income Tax, TDS, EPFO or ESIC portal.</p>
        </div>
      </section>
    </div>`,
    mount(root) {
      const signin = $('#login-form', root);
      const reg = $('#register-form', root);
      const tabs = $$('[data-login-tab]', root);
      const show = (which) => {
        tabs.forEach((t) => t.classList.toggle('active', t.dataset.loginTab === which));
        signin.hidden = which !== 'signin';
        reg.hidden = which !== 'register';
        const first = which === 'register' ? $('#regName', root) : $('#lId', root);
        first?.focus();
      };
      tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.loginTab)));
      $('#showRegister', root)?.addEventListener('click', () => show('register'));
      $('#showSignin', root)?.addEventListener('click', () => show('signin'));

      const afterAuth = (message, targetHash = '') => {
        hideApprovalNotice();
        if (targetHash) {
          history.replaceState(null, '', `${location.pathname}${location.search}${targetHash}`);
        } else if (!location.hash || location.hash === '#login') {
          history.replaceState(null, '', `${location.pathname}${location.search}#dashboard`);
        }
        render();
        toast(message);
      };
      const doLogin = async (loginId, password, message) => {
        try {
          const who = await loginUser(loginId, password);
          afterAuth(message || `Welcome back, ${who.name}`);
        } catch (err) { toast(err.message || 'Could not sign in'); }
      };

      signin.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = formObject(signin);
        if (!String(d.loginId || '').trim()) { toast('Enter your student login ID'); return; }
        if (!String(d.password || '')) { toast('Enter your password'); return; }
        doLogin(d.loginId, d.password);
      });
      $('#demoBtn', root).addEventListener('click', () => doLogin(DEMO_USER, DEMO_PASSWORD, 'Signed in to the Demo Studio'));
      $('#forgotBtn', root).addEventListener('click', () => toast('Demo password is demo123. Accounts are stored only on this browser — create a new student account if you forget yours.'));

      reg.addEventListener('submit', async (e) => {
        e.preventDefault();
        const d = formObject(reg);
        if (d.password !== d.confirm) { toast('Passwords do not match'); return; }
        try {
          const who = await registerUser({ userId: d.userId, name: d.name, password: d.password });
          afterAuth(`Welcome, ${who.name} — choose a starter scenario or skip to your own books`, '#welcome');
        } catch (err) { toast(err.message || 'Could not create the account'); }
      });
    },
  };
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------
function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function dashboardPage() {
  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
  const monthInvoices = state.invoices.filter((i) => i.date >= monthStart && i.date <= monthEnd && i.status !== 'Draft');
  const salesThisMonth = sumBy(monthInvoices, (i) => i.total);
  const aging = ageingBuckets(state.invoices, todayISO());
  const payables = round2(
    sumBy(state.purchases.filter((p) => p.paidBy === 'Credit'), (p) => p.total) +
    sumBy(state.expenses.filter((e) => e.paidBy === 'Credit'), (e) => e.total),
  );
  const pl = computeProfitLoss();
  const gstApps = state.training.gstApplications || [];
  const approvals = gstApps.filter((g) => g.status === 'Approved' && g.gstin && !g.cancelled).length;
  const filedItrs = (state.training.itrs || []).filter((r) => /Filed/i.test(r.status)).length;
  const gstRet = state.training.gstReturns || {};
  const filedGst = (gstRet.gstr1 || []).length + (gstRet.gstr3b || []).length + (gstRet.gstr9 || []).length;
  const tans = (state.training.tan || []).filter((t) => t.status === 'Allotted').length;
  const establish = (state.training.establishments || []).length;
  const dateText = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const quick = [
    ['OV', 'Learning Overview', '#learning'], ['IN', 'New Invoice', '#invoice'], ['PU', 'Purchases', '#purchases'],
    ['SL', 'Sales', '#sales'], ['EX', 'Expense', '#expenses'], ['LX', 'Practice Labs', '#training?tab=labs'],
    ['JR', 'Journal', '#journal'], ['CU', 'Customer', '#contacts?type=Customer'], ['SU', 'Supplier', '#contacts?type=Supplier'],
    ['RP', 'Reports', '#pnl'], ['LH', 'Learning Hub', '#training?tab=learn'], ['IT', 'ITR Utility', '#itr-utility'],
  ];
  const progress = computeProgress(state);

  const me = currentStudent();
  const recentList = (items, render, empty) => {
    if (!items.length) return `<p class="muted small" style="margin:0">${esc(empty)}</p>`;
    return items.slice(0, 4).map(render).join('');
  };

  return {
    html: `<div class="page-head">
        <div><div class="eyebrow" style="text-transform:uppercase;letter-spacing:.1em;font-size:11px;font-weight:700;color:var(--brand)">${esc(dateText)}</div>
          <h1>${greeting()}, ${esc(me.name)}</h1>
          <p>Student <b>${esc(me.userId)}</b> · ${esc(state.company.name || 'Practice book')} — your practice books, returns and payroll at a glance.</p></div>
        <div class="toolbar"><a class="btn" href="#invoice">+ New Invoice</a><button class="btn ghost" data-open-reports>Reports</button></div>
      </div>
      ${state.company.gstin
        ? `<div class="inline-note ok-note" style="margin-bottom:14px">Practice book <b>${esc(state.company.name)}</b> · GSTIN <b class="mono">${esc(state.company.gstin)}</b> · <a href="#training?tab=gstret">file GST returns →</a></div>`
        : `<div class="inline-note warn-note" style="margin-bottom:14px">No GSTIN yet for <b>${esc(state.company.name || 'your practice book')}</b> — apply in <a href="#training?tab=gstreg">Training → GST Registration</a>. After Part B is submitted, the practice GST officer approves it automatically in 30 seconds (live countdown) and issues a dummy GSTIN.</div>`}
      ${approvalBanners()}
      <div class="card state-switch">
        <div>
          <div class="eyebrow">Practice state / UT</div>
          <h3 style="margin:2px 0 2px">${esc(state.company.state || 'Telangana')} <span class="muted small">(code ${esc(state.company.stateCode || stateCodeOf(state.company.state))})</span></h3>
          <p class="small muted" style="margin:0">All 28 states and 8 union territories are available. Changing the state updates your business profile, GST state code and new invoice terms. Existing records stay unchanged. <a href="#practice-data">Edit full profile →</a></p>
        </div>
        <div class="field" style="margin:0;min-width:220px">
          <label for="dashState">Change state / UT</label>
          <select id="dashState">${stateOptions(state.company.state || 'Telangana')}</select>
        </div>
      </div>
      ${!state.setup?.choice ? onboardingBannerHtml(progress) : ''}
      ${journeyCardHtml(progress)}
      <div class="card">
        <div class="card-title-row"><h2>What would you like to do?</h2><span class="muted small">Quick actions</span></div>
        <div class="quick-grid">${quick.map(([ico, label, href]) => `<a class="quick-tile" href="${href}"><span class="qi">${ico}</span>${esc(label)}</a>`).join('')}</div>
      </div>
      <div class="grid four" style="margin-top:14px">
        <div class="stat"><div class="label">Sales this month</div><div class="value" style="font-size:21px">${fmtINR(salesThisMonth)}</div><div class="sub">${monthInvoices.length} invoice${monthInvoices.length === 1 ? '' : 's'} · ${esc(now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }))}</div></div>
        <div class="stat"><div class="label">Invoices</div><div class="value">${state.invoices.length}</div><div class="sub">${state.invoices.filter((i) => i.status === 'Draft').length} draft · ${state.invoices.filter((i) => i.status === 'Saved').length} saved</div></div>
        <div class="stat"><div class="label">Credit outstanding</div><div class="value" style="font-size:21px">${fmtINR(aging.total)}</div><div class="sub">${aging.count} open credit invoice${aging.count === 1 ? '' : 's'}</div></div>
        <div class="stat"><div class="label">Payable to suppliers</div><div class="value" style="font-size:21px">${fmtINR(payables)}</div><div class="sub">Net profit ${fmtINR(pl.netProfit)}</div></div>
      </div>
      <div class="grid two" style="margin-top:14px">
        <div class="card">
          <div class="card-title-row"><h2>Training progress</h2><a class="small" href="#training?tab=home">Open Training →</a></div>
          <div class="grid two">
            <div class="stat" style="box-shadow:none"><div class="label">GSTINs approved</div><div class="value" style="font-size:20px">${approvals}</div><div class="sub">${gstApps.length} application${gstApps.length === 1 ? '' : 's'}</div></div>
            <div class="stat" style="box-shadow:none"><div class="label">Returns filed</div><div class="value" style="font-size:20px">${filedItrs + filedGst}</div><div class="sub">${filedItrs} ITR · ${filedGst} GST</div></div>
            <div class="stat" style="box-shadow:none"><div class="label">TAN allotted</div><div class="value" style="font-size:20px">${tans}</div><div class="sub">${(state.training.tdsStatements || []).length} statement${(state.training.tdsStatements || []).length === 1 ? '' : 's'}</div></div>
            <div class="stat" style="box-shadow:none"><div class="label">Establishments</div><div class="value" style="font-size:20px">${establish}</div><div class="sub">${(state.training.employees || []).length} employee${(state.training.employees || []).length === 1 ? '' : 's'} on payroll</div></div>
          </div>
        </div>
        <div class="card">
          <div class="card-title-row"><h2>Recent activity</h2><a class="small" href="#daybook">Day book →</a></div>
          <div class="grid two">
            <div><h3 class="small" style="text-transform:uppercase;letter-spacing:.06em;color:var(--muted)">Invoices</h3>
              ${recentList([...state.invoices].reverse(), (i) => `<div class="recent-item"><span>${esc(i.buyerName.split('\n')[0])}<br><span class="muted">${esc(i.no)} · ${niceDate(i.date)}</span></span><b>${fmtINR(i.total)}</b></div>`, 'No invoices yet.')}</div>
            <div><h3 class="small" style="text-transform:uppercase;letter-spacing:.06em;color:var(--muted)">Payments</h3>
              ${recentList([...state.payments].reverse(), (p) => `<div class="recent-item"><span>${esc(p.party)}<br><span class="muted">${esc(p.no)} · ${niceDate(p.date)}</span></span><b>${fmtINR(p.amount)}</b></div>`, 'No receipts or payments yet.')}</div>
            <div><h3 class="small" style="text-transform:uppercase;letter-spacing:.06em;color:var(--muted)">Products</h3>
              ${recentList([...state.items].reverse(), (it) => `<div class="recent-item"><span>${esc(it.name)}<br><span class="muted">Stock ${itemStock(it)}</span></span><b>${fmtINR(it.rate)}</b></div>`, 'No items yet.')}</div>
            <div><h3 class="small" style="text-transform:uppercase;letter-spacing:.06em;color:var(--muted)">Purchases</h3>
              ${recentList([...state.purchases].reverse(), (p) => `<div class="recent-item"><span>${esc(p.supplier)}<br><span class="muted">${esc(p.no)} · ${niceDate(p.date)}</span></span><b>${fmtINR(p.total)}</b></div>`, 'No purchases yet.')}</div>
          </div>
        </div>
      </div>`,
    mount(root) {
      $('[data-open-reports]', root).addEventListener('click', () => {
        const links = [
          ['Day Transactions', '#daybook'], ['Sales Report', '#salesReport'], ['Outstanding & Ageing', '#aging'],
          ['Party Ledger', '#ledger'], ['Bank Statement', '#bankstmt'], ['TDS Register', '#tds'],
          ['Profit & Loss', '#pnl'], ['Balance Sheet', '#balance'], ['Group Statements', '#group'],
          ['Report Builder', '#builder'],
        ];
        showModal({
          title: 'Reports',
          body: `<div class="quick-grid">${links.map(([label, href]) => `<a class="quick-tile" href="${href}"><span class="qi">▥</span>${esc(label)}</a>`).join('')}</div>`,
        });
      });
      $('#dashState', root)?.addEventListener('change', (e) => {
        const name = e.target.value;
        state.company.state = name;
        state.company.stateCode = stateCodeOf(name);
        save();
        toast(`State set to ${name} (${state.company.stateCode})`);
        render();
      });
      $$('[data-skip-starter]', root).forEach((btn) => btn.addEventListener('click', () => {
        skipStarter();
        toast('Starter skipped — your practice books are kept');
        render();
      }));
    },
  };
}

// Live banners for applications waiting on the 30-second auto-approval.
function approvalBanners() {
  const t = state.training || {};
  const out = [];
  for (const a of t.gstApplications || []) {
    if (a.status === 'Pending') out.push(`<div class="inline-note warn-note" style="margin-bottom:10px">GST registration <b>${esc(a.tradeName || a.legalName)}</b> is with the GST officer for auto-approval. ${fmtCountdown((Number(a.approvalDueAt) || 0) - Date.now())} left · <a href="#training?tab=gstreg&id=${encodeURIComponent(a.id)}">view countdown →</a></div>`);
  }
  for (const x of t.tan || []) {
    if (x.status === 'Pending') out.push(`<div class="inline-note warn-note" style="margin-bottom:10px">TAN application for <b>${esc(x.name)}</b> is with the TAN officer for auto-approval. ${fmtCountdown((Number(x.approvalDueAt) || 0) - Date.now())} left · <a href="#training?tab=tds&view=tan">view countdown →</a></div>`);
  }
  return out.join('');
}

// ---------------------------------------------------------------------------
// Data backup / restore / reset
// ---------------------------------------------------------------------------
function openDataModal() {
  showModal({
    title: 'Practice data',
    body: `<p class="modal-msg small muted">Everything is stored in this browser only. Download a JSON backup, preview and restore one, reset your practice books or start fresh. <a href="#practice-data">Open Practice Data for the full vault →</a></p>
      <div class="toolbar" style="margin:14px 0">
        <button class="btn" type="button" data-download-backup>Download backup</button>
        <button class="btn ghost" type="button" data-reset-books>Reset practice books (keep study progress)</button>
        <button class="btn ghost" type="button" data-reset-all>Reset all data</button>
      </div>
      <div class="field"><label for="backupText">Restore from backup JSON</label>
        <textarea id="backupText" rows="6" placeholder="Paste the contents of a backup file here"></textarea>
        <label class="small muted" for="backupFile" style="display:block;margin-top:6px">Or choose a backup file</label>
        <input type="file" id="backupFile" accept=".json,application/json">
      </div>
      <div class="field"><label for="backupPass">Passphrase (only for encrypted backups)</label>
        <input id="backupPass" type="password" autocomplete="off" placeholder="Leave blank for a plain backup">
      </div>
      <div class="form-actions"><button class="btn ghost" type="button" data-close-modal>Close</button><button class="btn" type="button" data-import-backup>Preview &amp; restore backup</button></div>`,
    onMount(m) {
      $('[data-download-backup]', m).addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        try {
          const name = await downloadBackupFile();
          toast(`Backup downloaded (${name})`);
        } catch (err) {
          toast(err.message || 'Could not download backup');
        } finally {
          btn.disabled = false;
        }
      });
      $('#backupFile', m).addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (file) $('#backupText', m).value = await file.text();
      });
      $('[data-import-backup]', m).addEventListener('click', async () => {
        const text = $('#backupText', m).value;
        const passphrase = $('#backupPass', m).value;
        if (!String(text || '').trim()) { toast('Paste backup JSON or choose a backup file first'); return; }
        try {
          const restored = await restoreBackupWithPreview(text, { passphrase });
          if (!restored) return;
          closeModal(); toast('Backup restored'); render();
        } catch (err) { toast(err.message || 'Could not restore that backup'); }
      });
      $('[data-reset-books]', m).addEventListener('click', async () => {
        if (await confirmDestructive(
          'Clear your business profile, books and all training records (including drafts and pending approvals)? Learning Hub ticks, quiz answers and mock exam history stay. This cannot be undone.',
          { title: 'Reset practice books?', okText: 'Reset practice books' },
        )) {
          resetBusinessData(); closeModal(); toast('Practice books reset — study progress kept'); render();
        }
      });
      $('[data-reset-all]', m).addEventListener('click', async () => {
        if (await confirmDestructive('Reset every practice record, book, training entry, study progress, quiz answer, mock exam attempt and classroom assignment? This cannot be undone.', { okText: 'Reset everything', title: 'Reset everything?' })) {
          resetAll(); closeModal(); location.hash = '#dashboard'; render(); toast('Practice data reset');
        }
      });
    },
  });
}

// ---------------------------------------------------------------------------
// Auto-approval ticker (30-second simulated government approval)
// ---------------------------------------------------------------------------
// Runs on every page while a student is signed in. Countdown elements update
// in place every 500 ms; when a timer reaches zero the approval is completed
// and the page re-renders — unless the student is in the middle of typing in
// a form, in which case a notice offers to show the update without losing it.
let pageDirty = false;
let approvalTimer = null;

function hideApprovalNotice() {
  const el = $('#approval-notice');
  if (el) { el.hidden = true; el.innerHTML = ''; }
}

function showApprovalNotice(done) {
  const el = $('#approval-notice');
  if (!el) return;
  el.hidden = false;
  el.innerHTML = `<span class="tick-dot" aria-hidden="true">✓</span>
    <span class="approval-notice-text">${done.map((d) => esc(d.message)).join(' · ')} — you were typing, so your form was left untouched.</span>
    <button class="btn sm" type="button" data-refresh-now>Show update</button>`;
  $('[data-refresh-now]', el)?.addEventListener('click', () => render());
}

function approvalTick() {
  if (!state.session.loggedIn) return;
  tickCountdowns();
  const done = processDueApprovals();
  if (!done.length) return;
  done.forEach((d) => toast(d.message));
  if (pageDirty) showApprovalNotice(done);
  else render();
}

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t && t.closest && t.closest('form') && state.session.loggedIn) pageDirty = true;
}, true);

// ---------------------------------------------------------------------------
// Shell + router
// ---------------------------------------------------------------------------
let activePageCleanup = null;

function runPageCleanup() {
  const cleanup = activePageCleanup;
  activePageCleanup = null;
  if (typeof cleanup === 'function') {
    try { cleanup(); } catch (err) { console.error(err); }
  }
}

const lazyPageCache = new Map();
let renderSeq = 0;

function errorPage(err) {
  return {
    html: `<div class="page-head"><div><h1>Something went wrong</h1><p>${esc(err?.message || 'Unexpected error')}</p></div></div>
      <div class="card"><p>Return to the dashboard and try again. Your saved data is safe.</p><a class="btn" href="#dashboard">Go to Dashboard</a></div>`,
    mount() {},
  };
}

function lazyLoaderFor(route) {
  if (Object.hasOwn(LAZY_ROUTES, route) && typeof LAZY_ROUTES[route] === 'function') return LAZY_ROUTES[route];
  if (ACCOUNTING_ROUTES.has(route)) {
    const name = route;
    return () => import('./accounting.js').then((m) => (Object.hasOwn(m.accountingRoutes, name) ? m.accountingRoutes[name] : null));
  }
  return null;
}

async function loadLazyPage(route, loader) {
  if (!lazyPageCache.has(route)) lazyPageCache.set(route, loader());
  return lazyPageCache.get(route);
}

async function render() {
  const seq = ++renderSeq;
  pageDirty = false;
  runPageCleanup();
  hideApprovalNotice();
  if (!approvalTimer) approvalTimer = setInterval(approvalTick, 500);
  const app = $('#app');
  if (!state.session.loggedIn) {
    const page = loginPage();
    app.innerHTML = page.html;
    const mounted = page.mount?.(app);
    activePageCleanup = typeof mounted === 'function' ? mounted : null;
    return;
  }
  // Load the saved language pack before the page text is built.
  await ensureLangPack(state.lang);
  if (seq !== renderSeq) return;
  // Bring the XP ledger, streaks, missions and badges up to date before pages
  // read them. Existing scenario saves are baselined once so seeded records do
  // not flood XP.
  const currentG = state.gamification || {};
  const mode = state.setup?.choice === 'scenario' && Object.keys(currentG.awards || {}).length === 0 ? 'baseline' : 'award';
  const synced = syncGamification(state, { mode });
  if (synced.changed) { state.gamification = synced.gamification; save(); }
  const theme = scenarioThemeOf(state.setup);
  let { route, params } = parseHash();
  if (route === 'welcome' && state.setup?.choice) {
    // The starter/skip decision was already made: #welcome returns to the dashboard.
    history.replaceState(null, '', `${location.pathname}${location.search}#dashboard`);
    route = 'dashboard';
    params = new URLSearchParams();
  }
  let pageFn = Object.hasOwn(routes, route) ? routes[route] : null;
  const lazyLoader = !pageFn ? lazyLoaderFor(route) : null;
  if (!pageFn && lazyLoader) {
    try {
      if (!lazyPageCache.has(route)) app.innerHTML = '<div class="card loading-card" style="margin:24px"><div class="newton-loader" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><p class="muted" style="margin:0">Loading…</p></div>';
      pageFn = await loadLazyPage(route, lazyLoader);
      if (seq !== renderSeq) return;
    } catch (err) {
      console.error(err);
      if (seq !== renderSeq) return;
      pageFn = () => errorPage(err);
    }
  }
  if (typeof pageFn !== 'function') pageFn = dashboardPage;
  let page;
  try {
    page = await pageFn(params);
  } catch (err) {
    console.error(err);
    page = errorPage(err);
  }
  if (seq !== renderSeq) return;
  app.innerHTML = `<div class="shell" data-scenario-theme="${esc(theme.id)}">
    ${sidebarHtml(route, params)}
    <div class="main">
      ${topbarHtml()}
      <div id="pwaUpdateBanner" class="pwa-banner update-banner" role="status" hidden><span><b>Update ready.</b> A new version of TaxPractice is saved and waiting.</span><button class="btn xs" type="button" data-pwa-reload>Reload to update</button></div>
      <div id="offlineBanner" class="pwa-banner offline-banner" role="status" hidden><b>Offline.</b> Your practice book keeps working and saves in this browser.</div>
      <main class="content">${page.html}</main>
    </div>
  </div>
  <div id="approval-notice" class="approval-notice" role="status" hidden></div>`;
  const sidebar = $('#sidebar');
  const menuBtn = $('#menuBtn');
  const sidePeek = $('#sidePeek');
  const setSidebarOpen = (open, { focusFirst = false } = {}) => {
    sidebar?.classList.toggle('open', open);
    [menuBtn, sidePeek].forEach((b) => b?.setAttribute('aria-expanded', open ? 'true' : 'false'));
    if (open && focusFirst) sidebar?.querySelector('.nav-link')?.focus({ preventScroll: true });
  };
  menuBtn?.addEventListener('click', () => setSidebarOpen(!sidebar?.classList.contains('open'), { focusFirst: true }));
  sidePeek?.addEventListener('click', () => setSidebarOpen(true, { focusFirst: true }));
  $('#logoutBtn')?.addEventListener('click', () => {
    logoutUser();
    history.replaceState(null, '', location.pathname + location.search);
    render(); toast('Logged out — your work is saved to your student account');
  });
  $('#searchBtn')?.addEventListener('click', () => import('./global-search.js').then((m) => m.openGlobalSearch()));
  $('#langSelect')?.addEventListener('change', async (e) => {
    const next = normalizeLang(e.target.value);
    await ensureLangPack(next);
    state.lang = next;
    save();
    toast(next === 'en'
      ? 'Guide headings and glossary terms are now in English'
      : `Guide headings and glossary terms are now in ${languageName(next)} (${languageNative(next)})`);
    render();
  });
  $('#dataBtn')?.addEventListener('click', openDataModal);
  $('[data-pwa-reload]', app)?.addEventListener('click', activateUpdateAndReload);
  $$('.nav-link', app).forEach((a) => a.addEventListener('click', () => setSidebarOpen(false)));
  const mounted = page.mount?.(app);
  activePageCleanup = typeof mounted === 'function' ? mounted : (typeof page.cleanup === 'function' ? page.cleanup : null);
  syncPwaIndicators();
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', () => { closeModal(); render(); });
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if ($('#modal-root')?.innerHTML) { closeModal(); return; }
  const sidebar = $('#sidebar');
  if (sidebar?.classList.contains('open')) {
    sidebar.classList.remove('open');
    $('#menuBtn')?.setAttribute('aria-expanded', 'false');
    $('#sidePeek')?.setAttribute('aria-expanded', 'false');
    $('#menuBtn')?.focus({ preventScroll: true });
  }
});

// Applications whose timer already ran out while the page was closed are
// settled on start-up; everything else is handled by approvalTick().
const bootDone = state.session.loggedIn ? processDueApprovals() : [];
initPwa();
render();
if (bootDone.length) toast(bootDone.map((d) => d.message).join(' · '));
