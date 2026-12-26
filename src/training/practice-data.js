// Practice Data (#practice-data): the saved Practice Vault. Shows account and
// record counts computed from state, edits the reusable business profile,
// switches starter scenarios and provides backup / restore / reset actions.

import {
  state, save, currentStudent, exportBackup, importBackup, resetAll, resetBusinessData,
} from '../store.js';
import { scenarioById } from '../scenarios.js';
import {
  esc, $, $$, toast, confirmDialog, formObject,
} from '../ui.js';
import {
  STATES, stateOptions, stateCodeOf, PAN_RE, TRAINING_BANNER, go, refresh,
} from './common.js';
import { LEARN_TOPICS, learnProgress } from './learn-data.js';
import { QUIZ_QUESTIONS, isValidAnswer } from './quiz-data.js';
import { todayISO } from '../calc.js';
import { scenarioCardsHtml, confirmAndStartScenario } from './welcome.js';

const arr = (v) => (Array.isArray(v) ? v : []);
const countWhere = (list, predicate) => arr(list).filter((x) => Boolean(x) && typeof x === 'object' && predicate(x)).length;

function quizAnsweredCount() {
  const answered = state.quiz && typeof state.quiz.answered === 'object' && !Array.isArray(state.quiz.answered)
    ? state.quiz.answered : {};
  return QUIZ_QUESTIONS.filter((q) => {
    const entry = answered[q.id];
    return Boolean(entry) && typeof entry === 'object' && isValidAnswer(q, entry.chosen);
  }).length;
}

function starterSummary() {
  const setup = state.setup || {};
  if (setup.choice === 'scenario') {
    const meta = scenarioById(setup.scenarioId);
    if (meta) {
      return {
        text: `Starter: ${meta.title}`,
        detail: setup.loadedAt ? `loaded ${setup.loadedAt}` : '',
        currentId: meta.id,
      };
    }
  }
  if (setup.choice === 'skip') {
    return {
      text: 'Starting with my own books',
      detail: setup.decidedAt ? `decided ${setup.decidedAt}` : '',
      currentId: '',
    };
  }
  return { text: 'Not chosen yet', detail: '', currentId: '' };
}

export function practiceDataPage() {
  const me = currentStudent();
  const t = state.training || {};
  const gstReturns = t.gstReturns || {};
  const starter = starterSummary();
  const company = state.company || {};
  const guideProgress = learnProgress(state.learn?.learned && typeof state.learn.learned === 'object' ? state.learn.learned : {});

  const counts = [
    ['Contacts', arr(state.contacts).length, 'contacts'],
    ['Items & services', arr(state.items).length, 'items'],
    ['Saved invoices', countWhere(state.invoices, (i) => i.status === 'Saved'), 'savedInvoices'],
    ['Purchases', arr(state.purchases).length, 'purchases'],
    ['Expenses', arr(state.expenses).length, 'expenses'],
    ['Approved GSTINs', countWhere(t.gstApplications, (a) => a.status === 'Approved' && !a.cancelled && Boolean(a.gstin)), 'approvedGstins'],
    ['Filed GST returns', ['gstr1', 'gstr3b', 'gstr9'].reduce((n, k) => n + countWhere(gstReturns[k], (r) => r.status === 'Filed'), 0), 'filedGstReturns'],
    ['Taxpayers', arr(t.taxpayers).length, 'taxpayers'],
    ['Filed ITRs', countWhere(t.itrs, (r) => r.status === 'Filed'), 'filedItrs'],
    ['TANs allotted', countWhere(t.tan, (r) => r.status === 'Allotted' && Boolean(r.tan)), 'tans'],
    ['TDS statements filed', countWhere(t.tdsStatements, (r) => r.status === 'Filed'), 'tdsStatements'],
    ['Establishments', arr(t.establishments).length, 'establishments'],
    ['Employees', arr(t.employees).length, 'employees'],
    ['ECR returns filed', countWhere(t.ecrReturns, (r) => r.status === 'Filed'), 'ecrReturns'],
    ['ESI returns paid', countWhere(t.esiReturns, (r) => r.status === 'Paid'), 'esiReturns'],
    ['FAST-DS declarations submitted', countWhere(t.fastds, (r) => r.status !== 'Draft'), 'fastdsSubmitted'],
  ];

  const summaryHtml = `<section class="card vault-summary" id="vault-summary" data-vault-summary>
    <div class="card-title-row"><h2>Account summary</h2><span class="small muted">Computed live from your saved records</span></div>
    <div class="vault-identity">
      <div><div class="small muted">Student</div><b data-vault-student>${esc(me.name)}</b> <span class="mono" data-vault-login>${esc(me.userId)}</span></div>
      <div><div class="small muted">Starter choice</div><b data-vault-starter>${esc(starter.text)}</b>${starter.detail ? ` <span class="small muted" data-vault-loaded>${esc(starter.detail)}</span>` : ''}</div>
      <div><div class="small muted">Practice GSTIN</div><b class="mono" data-vault-gstin>${esc(company.gstin || 'Not issued yet')}</b></div>
    </div>
    <h3 class="vault-subhead">Saved records</h3>
    <div class="vault-stats">${counts.map(([label, value, key]) => `<div class="vault-stat" data-vault-count="${key}"><span class="vault-stat-label">${esc(label)}</span><b>${value}</b></div>`).join('')}</div>
    <h3 class="vault-subhead">Study totals</h3>
    <div class="vault-stats vault-study">
      <div class="vault-stat" data-vault-study="guides"><span class="vault-stat-label">Guides studied</span><b>${guideProgress.done} / ${guideProgress.total}</b></div>
      <div class="vault-stat" data-vault-study="quiz"><span class="vault-stat-label">Quiz questions answered</span><b>${quizAnsweredCount()} / ${QUIZ_QUESTIONS.length}</b></div>
    </div>
  </section>`;

  const profileHtml = `<section class="card" id="profile-card">
    <div class="card-title-row">
      <div><h2>Business profile</h2><span class="small muted">Reused in invoices, GST registrations and returns</span></div>
    </div>
    <p class="small muted">Edit your reusable practice business details once here instead of re-entering them in every module. Changing PAN or state does not alter invoices, registrations, returns or challans already created.${company.gstin ? ` The practice GSTIN <b class="mono">${esc(company.gstin)}</b> is managed from GST Registration and is shown read-only here.` : ''}</p>
    <form id="profile-form" class="form-grid" novalidate autocomplete="off">
      <div class="field"><label class="req" for="pfName">Trade name</label><input id="pfName" name="name" type="text" value="${esc(company.name || '')}" required></div>
      <div class="field"><label class="req" for="pfLegal">Legal name</label><input id="pfLegal" name="legalName" type="text" value="${esc(company.legalName || '')}" required></div>
      <div class="field"><label class="req" for="pfPan">PAN</label><input id="pfPan" name="pan" type="text" maxlength="10" value="${esc(company.pan || '')}" placeholder="AAAPA1234A" required><span class="hint">10 characters, uppercase letters and digits (dummy practice PAN).</span></div>
      <div class="field"><label class="req" for="pfState">State</label><select id="pfState" name="state" required>${stateOptions(company.state || '')}</select><span class="hint">State code is updated from this selection.</span></div>
      <div class="field full"><label for="pfAddress">Address</label><input id="pfAddress" name="address" type="text" value="${esc(company.address || '')}"></div>
      <div class="field"><label for="pfEmail">Email</label><input id="pfEmail" name="email" type="email" value="${esc(company.email || '')}" placeholder="practice@example.com"><span class="hint">Optional · if entered, must look like an email address.</span></div>
      <div class="field"><label for="pfPhone">Phone</label><input id="pfPhone" name="phone" type="tel" inputmode="numeric" maxlength="10" value="${esc(company.phone || '')}" placeholder="9000000000"><span class="hint">Optional · 10 digits.</span></div>
      <div class="field"><label for="pfBank">Bank name</label><input id="pfBank" name="bank" type="text" value="${esc(company.bank || '')}"></div>
      <div class="field"><label for="pfBranch">Branch</label><input id="pfBranch" name="branch" type="text" value="${esc(company.branch || '')}"></div>
      <div class="field"><label for="pfIfsc">IFSC</label><input id="pfIfsc" name="ifsc" type="text" maxlength="11" value="${esc(company.ifsc || '')}" placeholder="PRAC0000001"></div>
      <div class="field"><label for="pfAccountNo">Account number</label><input id="pfAccountNo" name="accountNo" type="text" value="${esc(company.accountNo || '')}"></div>
      <div class="form-actions full"><button class="btn" type="submit">Save profile</button></div>
    </form>
  </section>`;

  const scenariosHtml = `<section class="card" id="vault-scenarios">
    <div class="card-title-row">
      <div><h2>Starter scenarios</h2><span class="small muted">4 ready-made practice businesses</span></div>
    </div>
    <p class="small muted">Loading a starter replaces your business profile, books and training records (including drafts and pending approvals) with fictional scenario data, while keeping your Learning Hub ticks and quiz answers. Scenarios never approve a registration, file a return or mark steps complete on their own — steps tick only from the records that actually exist. <b>${esc(starter.text)}</b></p>
    <div class="scenario-grid">${scenarioCardsHtml({ currentId: starter.currentId, mode: 'vault' })}</div>
  </section>`;

  const safetyHtml = `<section class="card" id="vault-safety">
    <div class="card-title-row">
      <div><h2>Data safety</h2><span class="small muted">Backup, restore or reset this browser's practice data</span></div>
    </div>
    <div class="inline-note warn-note" style="margin-bottom:14px">Everything lives in this browser's local storage only — nothing is uploaded or filed. Clearing browser storage removes your accounts and books, so download a backup first if you want to keep them.</div>
    <div class="grid two vault-safety">
      <div class="card vault-safety-block">
        <h3>Download backup</h3>
        <p class="small muted">Save a JSON file with your business profile, books, training records, study progress and starter choice.</p>
        <button class="btn" type="button" data-vault-download-backup id="vault-download-backup">Download backup</button>
      </div>
      <div class="card vault-safety-block">
        <h3>Restore backup</h3>
        <p class="small muted">Paste backup JSON or choose a backup file. An invalid file shows an error and leaves your current data untouched.</p>
        <div class="field"><label for="vault-backup-text">Backup JSON</label><textarea id="vault-backup-text" rows="4" placeholder="Paste the contents of a backup file here"></textarea></div>
        <div class="field"><label for="vault-backup-file">Or choose a backup file</label><input type="file" id="vault-backup-file" accept=".json,application/json"></div>
        <div class="toolbar"><button class="btn" type="button" data-vault-import-backup id="vault-import-backup">Restore backup</button></div>
      </div>
      <div class="card vault-safety-block">
        <h3>Reset practice books (keep study progress)</h3>
        <p class="small muted">Clears your business profile, books and all training records (including drafts and pending approvals) and sets your choice to using your own data. Learning Hub ticks, quiz answers and the rest of your study progress stay.</p>
        <button class="btn ghost" type="button" data-vault-reset-books id="vault-reset-books">Reset practice books (keep study progress)</button>
      </div>
      <div class="card vault-safety-block">
        <h3>Reset everything</h3>
        <p class="small muted">Clears books, training records, study progress, quiz answers and your starter choice, returning this student account to a completely fresh state. You will be asked how to start again.</p>
        <button class="btn danger" type="button" data-vault-reset-all id="vault-reset-all">Reset everything</button>
      </div>
    </div>
  </section>`;

  const html = `<div class="vault-page">
    <div class="page-head">
      <div>
        <div class="eyebrow">Practice Vault</div>
        <h1>Practice Data</h1>
        <p>One place for the business details, books and training records you reuse — plus backup, restore and reset controls. Data is stored only in this browser.</p>
      </div>
      <div class="toolbar">
        <a class="btn sm ghost" href="#sample-documents">Sample Documents</a>
        <a class="btn sm ghost" href="#right-to-know">Right to Know</a>
        <a class="btn sm ghost" href="#path">Learning Path</a>
        <a class="btn sm ghost" href="#welcome">Starter onboarding</a>
        <a class="btn sm ghost" href="#dashboard">← Dashboard</a>
      </div>
    </div>
    <div class="training-banner"><b>TRAINING ONLY.</b> ${esc(TRAINING_BANNER.replace('TRAINING ONLY. ', ''))}</div>
    ${summaryHtml}
    ${profileHtml}
    ${scenariosHtml}
    ${safetyHtml}
  </div>`;

  return {
    html,
    mount(root) {
      // --- Editable business profile -------------------------------------
      $('#profile-form', root)?.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = formObject(e.currentTarget);
        const name = String(fd.name || '').trim();
        const legalName = String(fd.legalName || '').trim();
        const pan = String(fd.pan || '').trim().toUpperCase();
        const stateName = String(fd.state || '').trim();
        const address = String(fd.address || '').trim();
        const email = String(fd.email || '').trim();
        const phone = String(fd.phone || '').trim();
        const bank = String(fd.bank || '').trim();
        const branch = String(fd.branch || '').trim();
        const ifsc = String(fd.ifsc || '').trim().toUpperCase();
        const accountNo = String(fd.accountNo || '').trim();
        if (!name) { toast('Enter the trade name'); return; }
        if (!legalName) { toast('Enter the legal name'); return; }
        if (!PAN_RE.test(pan)) { toast('Enter a valid PAN (5 letters, 4 digits, 1 letter — e.g. AAAPA1234A)'); return; }
        if (!STATES.some(([n]) => n === stateName)) { toast('Choose a valid state'); return; }
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('Enter a valid email address'); return; }
        if (phone && !/^\d{10}$/.test(phone)) { toast('Enter a 10-digit phone number'); return; }
        const c = state.company;
        c.name = name;
        c.legalName = legalName;
        c.pan = pan;
        c.state = stateName;
        c.stateCode = stateCodeOf(stateName);
        c.address = address;
        c.email = email;
        c.phone = phone;
        c.bank = bank;
        c.branch = branch;
        c.ifsc = ifsc;
        c.accountNo = accountNo;
        save();
        toast('Business profile saved');
        refresh();
      });

      // --- Starter scenarios ---------------------------------------------
      $$('[data-load-scenario]', root).forEach((btn) => btn.addEventListener('click', async () => {
        const meta = await confirmAndStartScenario(btn.dataset.loadScenario);
        if (meta) refresh();
      }));

      // --- Data safety ----------------------------------------------------
      $('[data-vault-download-backup]', root)?.addEventListener('click', () => {
        const blob = new Blob([exportBackup()], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `taxpractice-backup-${todayISO()}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
        toast('Backup downloaded');
      });

      $('#vault-backup-file', root)?.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (file) $('#vault-backup-text', root).value = await file.text();
      });

      $('[data-vault-import-backup]', root)?.addEventListener('click', () => {
        const text = $('#vault-backup-text', root).value;
        if (!String(text || '').trim()) { toast('Paste backup JSON or choose a backup file first'); return; }
        try {
          importBackup(text);
          toast('Backup restored');
          refresh();
        } catch (err) {
          toast(err.message || 'Could not restore that backup');
        }
      });

      $('[data-vault-reset-books]', root)?.addEventListener('click', async () => {
        const ok = await confirmDialog(
          'Clear your business profile, books and all training records (including drafts and pending approvals)? Learning Hub ticks and quiz answers stay. This cannot be undone.',
          { title: 'Reset practice books?', okText: 'Reset practice books' },
        );
        if (!ok) return;
        resetBusinessData();
        toast('Practice books reset — study progress kept');
        refresh();
      });

      $('[data-vault-reset-all]', root)?.addEventListener('click', async () => {
        const ok = await confirmDialog(
          'Reset every practice record, book, training entry, study tick and quiz answer? This cannot be undone.',
          { title: 'Reset everything?', okText: 'Reset everything' },
        );
        if (!ok) return;
        resetAll();
        toast('Practice data reset');
        go('#dashboard');
      });
    },
  };
}
