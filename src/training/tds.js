import { state, save } from '../store.js';
import {
  round2, num, fmtINR, todayISO, niceDate, computeTds, tdsInfo, tdsQuarterDueDate,
  tdsLateFee, TDS_RATES,
} from '../calc.js';
import {
  esc, $, $$, badge, table, showModal, closeModal, confirmDialog, toast, formObject, printView,
} from '../ui.js';
import {
  refresh, go, stateOptions, stateCodeOf, dummyPAN, dummyTAN, dummyRef, digits, trainingShell,
  kvRows, ensureArrays, PAN_RE, todayLong,
} from './common.js';
import { APPROVAL_SECONDS, startWait, waitTimerHtml, timerChip, approvedStamp } from '../approvals.js';

ensureArrays();

const TAX_YEARS = ['2026-27', '2025-26'];
const QUARTERS = [['Q1', 'Q1 (Apr - Jun)', '2026-07-31'], ['Q2', 'Q2 (Jul - Sep)', '2026-10-31'], ['Q3', 'Q3 (Oct - Dec)', '2027-01-31'], ['Q4', 'Q4 (Jan - Mar)', '2027-05-31']];
const FORM_NAMES = {
  138: 'Form 138 — Salary (deductee-wise annexure to Form 24Q)',
  140: 'Form 140 — Payments to residents other than salary (Form 26Q)',
  144: 'Form 144 — Payments to non-residents (Form 27Q)',
  143: 'Form 143 — Tax collected at source (Form 27EQ)',
};

const TANS = () => state.training.tan;
const CHALLANS = () => state.training.tdsChallans;
const STATEMENTS = () => state.training.tdsStatements;

function tdsDrafts() {
  if (!state.training.tdsDrafts || typeof state.training.tdsDrafts !== 'object') state.training.tdsDrafts = {};
  return state.training.tdsDrafts;
}
function getStmtDraft(key) {
  const d = tdsDrafts();
  if (!d[key]) d[key] = { deductees: [], validated: false, fvu: '' };
  return d[key];
}
const codesForForm = (form) => TDS_RATES.filter((r) => r.form === String(form));
const codeOptions = (form) => codesForForm(form).map((r) => `<option value="${r.code}">${r.code} - ${esc(r.nature)}${r.rate == null ? '' : ` (${r.rate}%)`}</option>`).join('');
const activeTan = (params) => {
  const wanted = params.get('t');
  const allotted = TANS().filter((t) => t.tan && t.status === 'Allotted');
  return allotted.find((t) => t.tan === wanted) || allotted[0] || null;
};

export function openRatesModal() {
  const section = (form, title) => `<h3 style="margin-top:14px">${title}</h3>
    ${table(['Code', 'Nature of payment', 'Rate', 'Limit', 'Section'], TDS_RATES.filter((r) => r.form === form).map((r) => [
    `<span class="mono">${r.code}</span>`, esc(r.nature), r.rate == null ? 'As applicable' : `${r.rate}%`, esc(r.limit), esc(r.section),
  ]))}`;
  showModal({
    title: 'Rates and Payment Codes (tax year 2026-27)', wide: true,
    body: `<p class="small muted" style="margin-top:0">Practice table. Rates are for a deductee who has furnished PAN; a higher rate applies where PAN is not furnished. Verify against the current Act before any real deduction.</p>
      ${section('138', 'Form 138: Salary')}${section('140', 'Form 140: Payments to residents other than salary')}${section('144', 'Form 144: Payments to non-residents')}${section('143', 'Form 143: TCS')}
      <div class="form-actions"><button class="btn" data-close-modal>Close</button></div>`,
    onMount(m) { m.querySelector('[data-close-modal]').addEventListener('click', closeModal); },
  });
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------
function dashboard(params) {
  const tans = TANS();
  const allotted = tans.filter((t) => t.tan && t.status === 'Allotted');
  const pending = tans.filter((t) => t.status === 'Pending');
  const paid = CHALLANS();
  const filed = STATEMENTS();
  const tanRows = tans.map((t) => [`<span class="mono"><b>${esc(t.tan || '—')}</b></span>`, esc(t.name), esc(t.category), `<span class="mono">${esc(t.pan || '—')}</span>`,
    t.status === 'Pending' ? `${badge('Pending approval')} ${timerChip(t.approvalDueAt)}` : badge(t.status), t.allottedOn ? niceDate(t.allottedOn) : '—']);
  const chRows = paid.slice().reverse().map((c) => [`<span class="mono">${esc(c.tan)}</span>`, esc(c.taxYear), esc(c.code), esc(c.codeInfo?.nature || ''), fmtINR(c.tax), fmtINR(c.total), `<span class="mono small">${esc(c.challanNo)}</span>`, niceDate(c.paidOn),
    `<button class="btn xs ghost" data-print-ch="${esc(c.id)}">Challan</button>`]);
  const stRows = filed.slice().reverse().map((s) => [`<span class="mono">${esc(s.tan)}</span>`, `Form ${esc(s.form)}`, esc(s.taxYear), esc(s.quarter), s.deductees.length, fmtINR(s.tax), fmtINR(s.lateFee), badge('Filed'), niceDate(s.filedOn),
    `<button class="btn xs ghost" data-certs="${esc(s.id)}">Certificates</button>`]);

  const body = `
    <div class="page-head" style="margin-bottom:12px">
      <div><div class="muted small">e-File › TDS / TCS</div><h2 style="margin-bottom:4px">TDS / TCS</h2>
        <p>Apply for a TAN, deposit tax by challan ITNS 281 (payment 200), prepare the quarterly statement — Form 138, 140, 144 or 143 — validate it, file it and issue the certificates.</p></div>
      <div class="toolbar"><button class="btn ghost" data-rates>Rates and Payment Codes</button><a class="btn ghost" href="#training?tab=tds&view=tan">Apply for TAN</a><a class="btn" href="#training?tab=tds&view=statement">Prepare Statement</a></div>
    </div>
    <div class="grid four" style="margin-bottom:14px">
      <div class="stat"><div class="label">TAN</div><div class="value">${allotted.length}</div><div class="sub">${tans.length} application${tans.length === 1 ? '' : 's'}${pending.length ? ` · ${pending.length} pending` : ''}</div></div>
      <div class="stat"><div class="label">Challans paid</div><div class="value">${paid.length}</div><div class="sub">${fmtINR(paid.reduce((s, c) => s + num(c.total), 0))}</div></div>
      <div class="stat"><div class="label">Statements filed</div><div class="value">${filed.length}</div><div class="sub">${filed.reduce((s, x) => s + x.deductees.length, 0)} deductee rows</div></div>
      <div class="stat"><div class="label">Tax year</div><div class="value" style="font-size:20px">2026-27</div><div class="sub">Income-tax Act, 2025 codes</div></div>
    </div>
    <div class="card">
      <div class="card-title-row"><h2>What would you like to do?</h2><span class="muted small">TDS / TCS</span></div>
      <div class="quick-grid">
        <a class="quick-tile" href="#training?tab=tds&view=tan"><span class="qi">◉</span>Apply for TAN</a>
        <a class="quick-tile" href="#training?tab=tds&view=pay"><span class="qi">₹</span>Pay TDS / TCS</a>
        <a class="quick-tile" href="#training?tab=tds&view=statement"><span class="qi">▤</span>Prepare Statement</a>
        <button class="quick-tile" data-rates><span class="qi">▦</span>Rates &amp; Codes</button>
      </div>
    </div>
    ${!allotted.length ? `<div class="card">${pending.length
    ? `<div class="inline-note warn-note">TAN application${pending.length === 1 ? '' : 's'} pending auto-approval: ${pending.map((x) => `${esc(x.name)} ${timerChip(x.approvalDueAt)}`).join(' · ')}. A TAN is allotted automatically when the countdown ends, then you can pay tax and file statements. <a href="#training?tab=tds&view=tan">View countdown →</a></div>`
    : `<div class="inline-note warn-note">A TAN is needed before tax can be deposited or a statement filed. Apply for a TAN (Form 135 for everyone other than a government office; Form 134 for a government office). It is auto-approved in ${APPROVAL_SECONDS} seconds and issues a dummy TAN.</div>
      <div class="toolbar" style="margin-top:10px"><a class="btn" href="#training?tab=tds&view=tan">Apply for TAN</a><button class="btn ghost" data-rates>Rates and Payment Codes</button></div>`}</div>` : ''}
    <div class="card">
      <div class="card-title-row"><h2>TAN applications</h2><span class="muted small">${tans.length} application${tans.length === 1 ? '' : 's'} · ${tans.filter((t) => t.status === 'Allotted').length} TAN allotted</span></div>
      ${table(['TAN', 'Name of deductor', 'Category', 'PAN', 'Status', 'Allotted on'], tanRows, 'No TAN yet. Apply in Form 135 / Form 134.')}
    </div>
    <div class="card">
      <div class="card-title-row"><h2>Challans — ITNS 281 (payment 200)</h2><a class="small" href="#training?tab=tds&view=pay">Pay TDS / TCS →</a></div>
      ${table(['TAN', 'Tax year', 'Code', 'Nature', 'Tax', 'Total paid', 'Challan No.', 'Paid on', ''], chRows, 'No TDS / TCS challan paid yet.')}
    </div>
    <div class="card">
      <div class="card-title-row"><h2>Quarterly statements</h2><a class="small" href="#training?tab=tds&view=statement">Prepare statement →</a></div>
      ${table(['TAN', 'Form', 'Tax year', 'Quarter', 'Deductees', 'Tax', 'Late fee', 'Status', 'Filed on', ''], stRows, 'No quarterly statement filed yet.')}
    </div>
    <div class="card">
      <h3>How a class uses TDS / TCS</h3>
      <ol class="small" style="margin:8px 0 0 18px;line-height:1.9">
        <li><b>Apply for a TAN</b> — choose the category of deductor and fill the name, PAN, address and contact details. A highlighted ${APPROVAL_SECONDS}-second countdown starts (it keeps running in the top bar if you change pages) and a dummy TAN is allotted automatically when it ends.</li>
        <li><b>Pay TDS / TCS</b> — challan ITNS 281, payment type 200: choose the deductee type (companies 0020, others 0021), residential status, payment code and the amount; tax is computed at the code's rate and a dummy challan is paid.</li>
        <li><b>Prepare the statement</b> — pick the form for the quarter (138 salary, 140 residents, 144 non-residents, 143 TCS), add the deductees, validate (FVU) and file before the quarter's due date.</li>
        <li><b>Certificates</b> — after filing, the practice screen issues a certificate for each deductee (Form 16 for salary, Form 16A otherwise).</li>
      </ol>
      <p class="muted small" style="margin-top:8px">Training only: the options are the tax year 2026-27 payment codes used in this practice build. Tax is rounded to the nearest rupee. Late fee under section 427 is Rs 200 a day capped at the tax of the statement; interest under section 427(1) at 1.5% a month is not charged automatically on statements in this practice build. Nothing is filed on the government portal.</p>
    </div>`;

  return trainingShell(params, 'TDS / TCS', body, { active: 'tds' });
}

function mountDashboard(root) {
  $$('[data-rates]', root).forEach((b) => b.addEventListener('click', openRatesModal));
  $$('[data-print-ch]', root).forEach((b) => b.addEventListener('click', () => printChallan(b.dataset.printCh)));
  $$('[data-certs]', root).forEach((b) => b.addEventListener('click', () => openCertificates(b.dataset.certs)));
}

function printChallan(id) {
  const c = CHALLANS().find((x) => x.id === id);
  if (!c) return;
  printView(`Challan ${c.challanNo}`, `<div class="box"><h1>TDS / TCS Challan — ITNS 281 (Payment 200)</h1>
    <p class="muted">Practice challan — not a government receipt</p>
    <table><tbody>
      <tr><th>TAN</th><td>${esc(c.tan)}</td><th>Tax year</th><td>${esc(c.taxYear)}</td></tr>
      <tr><th>Deductee type</th><td>${esc(c.deducteeType)}</td><th>Residential status</th><td>${esc(c.residential)}</td></tr>
      <tr><th>Payment code</th><td>${esc(c.code)}</td><th>Nature</th><td>${esc(c.codeInfo?.nature || '')}</td></tr>
      <tr><th>Amount paid / credited</th><td>${fmtINR(c.amount)}</td><th>Rate</th><td>${c.rate == null ? 'As applicable' : `${c.rate}%`}</td></tr>
      <tr><th>Tax</th><td>${fmtINR(c.tax)}</td><th>Surcharge</th><td>${fmtINR(c.surcharge)}</td></tr>
      <tr><th>Cess</th><td>${fmtINR(c.cess)}</td><th>Interest / fee</th><td>${fmtINR(c.interest)} / ${fmtINR(c.fee)}</td></tr>
      <tr><th>Total</th><td><b>${fmtINR(c.total)}</b></td><th>Paid on</th><td>${esc(niceDate(c.paidOn))}</td></tr>
      <tr><th>Challan No.</th><td>${esc(c.challanNo)}</td><th>BSR code</th><td>${esc(c.bsrCode)}</td></tr>
    </tbody></table></div>`);
}

function openCertificates(stmtId) {
  const s = STATEMENTS().find((x) => x.id === stmtId);
  if (!s) return;
  const isSalary = s.form === '138';
  const certNo = (i) => `${isSalary ? '16' : '16A'}-${s.fvu.slice(-4)}-${String(i + 1).padStart(3, '0')}`;
  showModal({
    title: `${isSalary ? 'Form 16' : 'Form 16A'} certificates`, wide: true,
    body: `<p class="small muted" style="margin-top:0">Certificate of tax deducted / collected at source — practice certificate, not a government document.</p>
      ${table(['Deductee', 'PAN', 'Section', 'Amount', 'Tax deducted', 'Certificate No.', ''], s.deductees.map((d, i) => [
    esc(d.name), `<span class="mono">${esc(d.pan || 'PAN not furnished')}</span>`, esc(tdsInfo(d.code)?.section || '—'), fmtINR(d.amount), fmtINR(d.tax), `<span class="mono small">${certNo(i)}</span>`,
    `<button class="btn xs ghost" data-print-cert="${i}">Print</button>`,
  ]))}
      <div class="form-actions"><button class="btn" data-close-modal>Close</button></div>`,
    onMount(m) {
      m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
      $$('[data-print-cert]', m).forEach((b) => b.addEventListener('click', () => {
        const i = Number(b.dataset.printCert);
        const d = s.deductees[i];
        printView(`${isSalary ? 'Form 16' : 'Form 16A'} — ${d.name}`, `<div class="box"><h1>${isSalary ? 'Form 16 — Certificate under section 392(1)' : 'Form 16A — Certificate of tax deducted at source'}</h1>
          <p class="muted">Practice certificate · ${esc(FORM_NAMES[s.form])}</p>
          <table><tbody>
            <tr><th>Deductor TAN</th><td>${esc(s.tan)}</td><th>Tax year</th><td>${esc(s.taxYear)}</td></tr>
            <tr><th>Deductee</th><td>${esc(d.name)}</td><th>PAN</th><td>${esc(d.pan || 'Not furnished')}</td></tr>
            <tr><th>Payment code</th><td>${esc(d.code)}</td><th>Section</th><td>${esc(tdsInfo(d.code)?.section || '—')}</td></tr>
            <tr><th>Amount paid / credited</th><td>${fmtINR(d.amount)}</td><th>Tax deducted</th><td>${fmtINR(d.tax)}</td></tr>
            <tr><th>Date of payment</th><td>${esc(niceDate(d.date))}</td><th>Quarter</th><td>${esc(s.quarter)}</td></tr>
            <tr><th>Certificate No.</th><td>${esc(certNo(i))}</td><th>Statement FVU</th><td>${esc(s.fvu)}</td></tr>
          </tbody></table></div>`);
      }));
    },
  });
}

// ---------------------------------------------------------------------------
// TAN application
// ---------------------------------------------------------------------------
const CATEGORIES = ['Company', 'Branch / Division of a Company', 'Individual / Sole Proprietor', 'Hindu Undivided Family', 'Firm', 'Limited Liability Partnership', 'Association of Persons / Body of Individuals', 'Trust', 'Statutory / Autonomous Body', 'Central Government', 'State Government', 'Local Authority'];

function tanPage(params) {
  const rows = TANS().map((t) => [`<span class="mono"><b>${esc(t.tan || '—')}</b></span>`, esc(t.name), esc(t.category), `<span class="mono">${esc(t.pan || '—')}</span>`, esc(t.form),
    t.status === 'Pending' ? `${badge('Pending approval')} ${timerChip(t.approvalDueAt)}` : badge(t.status), t.allottedOn ? niceDate(t.allottedOn) : '—']);
  return trainingShell(params, 'TDS / TCS', `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">TDS / TCS › TAN</div><h2 style="margin-bottom:4px">Apply for a TAN — Form 135 / Form 134</h2>
      <p>Form 135 is for every deductor or collector other than a government office; Form 134 is for the Central Government, a State Government or a local authority. On submission the application goes to the TAN officer: in this practice build a dummy TAN is allotted automatically after ${APPROVAL_SECONDS} seconds — no trainer action is needed.</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=tds">← TDS / TCS</a></div></div>
    ${TANS().filter((t) => t.status === 'Pending').map((t) => waitTimerHtml({
      dueAt: t.approvalDueAt, startedAt: t.approvalStartedAt, seconds: t.approvalSeconds || APPROVAL_SECONDS,
      title: 'TAN application submitted to the TAN officer',
      subtitle: `${t.name} · ${t.category} · Form ${t.form}`,
      refHtml: `Application No. <b class="mono">${esc(t.arn || '—')}</b> · submitted on ${esc(niceDate(t.submittedOn))}`,
      office: 'the TAN officer (Income Tax Department)',
      steps: ['<b>1</b> Application received', '<b>2</b> Officer verification (automatic)', '<b>3</b> Dummy TAN allotted'],
    })).join('')}
    ${TANS().filter((t) => t.status === 'Allotted' && t.allottedAtMs).slice(-1).map((t) => approvedStamp(t.allottedAtMs, `TAN <b class="mono">${esc(t.tan)}</b> allotted to ${esc(t.name)}`)).join('')}
    <form id="tan-form" class="card">
      <div class="card-title-row"><h2>Application for allotment of TAN</h2><span class="muted small">* mandatory fields</span></div>
      <div class="form-grid three">
        <div class="field"><label class="req">Category of Deductor / Collector</label><select name="category">${CATEGORIES.map((c) => `<option>${c}</option>`).join('')}</select></div>
        <div class="field"><label class="req">Name of the Deductor / Collector</label><input name="name" value="${esc(state.company.legalName || '')}" required></div>
        <div class="field"><label>PAN</label><input name="pan" maxlength="10" value="${esc(state.company.pan || '')}" style="text-transform:uppercase" placeholder="AAAPA1234A"><span class="hint">Mandatory, except for a government office.</span></div>
        <div class="field"><label>Date of Birth / Incorporation</label><input name="dob" type="date" value="2020-04-01"></div>
        <div class="field"><label>CIN / LLPIN</label><input name="cin" placeholder="Optional"></div>
        <div class="field"><label>Government office: AIN</label><input name="ain" placeholder="Optional"></div>
        <div class="field full"><label class="req">Flat / Door / Block No.</label><input name="address" value="${esc(state.company.address || '')}" required></div>
        <div class="field"><label class="req">Town / City / District</label><input name="city" value="Hyderabad" required></div>
        <div class="field"><label class="req">State / Union Territory</label><select name="state">${stateOptions(state.company.state)}</select></div>
        <div class="field"><label class="req">PIN Code</label><input name="pincode" maxlength="6" value="500001" required></div>
        <div class="field"><label class="req">Mobile Number</label><input name="mobile" maxlength="10" value="${esc(state.company.phone || '')}" required></div>
        <div class="field"><label class="req">Email ID</label><input name="email" type="email" value="${esc(state.company.email || 'practice@example.com')}" required></div>
      </div>
      <div class="form-actions"><a class="btn ghost" href="#training?tab=tds">Cancel</a><button class="btn" type="submit">Submit application</button></div>
      <p class="muted small" style="margin-top:8px">Form 135 is used here for every category as a practice simplification. Nothing is sent to the Income Tax Department; the application number and the TAN allotted are dummy numbers for training.</p>
    </form>
    <div class="card"><div class="card-title-row"><h2>TAN applications</h2><span class="muted small">${TANS().length}</span></div>
      ${table(['TAN', 'Name', 'Category', 'PAN', 'Form', 'Status', 'Allotted on'], rows, 'No TAN applied yet.')}</div>`, { active: 'tds' });
}

function mountTan(root) {
  const f = $('#tan-form', root);
  if (!f) return;
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = formObject(f);
    const isGov = /Government|Local Authority/i.test(d.category);
    const pan = (d.pan || '').trim().toUpperCase();
    if (!d.name.trim()) { toast('Enter the name of the deductor'); return; }
    if (!isGov && !PAN_RE.test(pan)) { toast('PAN is mandatory for this category (AAAPA1234A)'); return; }
    if (!/^\d{6}$/.test(d.pincode)) { toast('PIN Code must be 6 digits'); return; }
    if (!/^\d{10}$/.test(d.mobile)) { toast('Mobile number must be 10 digits'); return; }
    const rec = {
      id: dummyRef('tan_', 8), tan: '', category: d.category, name: d.name.trim(), pan, form: isGov ? '134' : '135',
      dob: d.dob || '', cin: d.cin || '', ain: d.ain || '', address: d.address.trim(), city: d.city.trim(),
      state: d.state, stateCode: stateCodeOf(d.state), pincode: d.pincode, mobile: d.mobile, email: d.email.trim(),
      arn: `TANAPP${digits(10)}`, submittedOn: todayISO(), status: 'Pending', allottedOn: '',
    };
    startWait(rec, APPROVAL_SECONDS);
    TANS().push(rec);
    save();
    toast(`TAN application submitted (practice) — ${rec.arn}. The TAN officer approves it automatically in ${APPROVAL_SECONDS} sec.`);
    refresh();
  });
}

// Shown on the pay / statement pages when no TAN has been allotted yet.
function tanNeededHtml(title) {
  const pending = TANS().filter((t) => t.status === 'Pending');
  if (pending.length) {
    return `<div class="card"><h2 style="margin-top:0">${esc(title)}</h2>
      <p class="modal-msg">Your TAN application is still with the TAN officer for auto-approval. As soon as the countdown ends the dummy TAN is allotted and this page unlocks.</p>
      ${pending.map((t) => `<p class="small">${esc(t.name)} · Application <span class="mono">${esc(t.arn || '—')}</span> ${timerChip(t.approvalDueAt)}</p>`).join('')}
      <div class="toolbar"><a class="btn" href="#training?tab=tds&view=tan">View countdown →</a><a class="btn ghost" href="#training?tab=tds">← TDS / TCS</a></div></div>`;
  }
  return `<div class="card"><h2 style="margin-top:0">${esc(title)}</h2>
      <p class="modal-msg">TAN needed. Apply for a TAN first: the tax is deposited and the statement is filed under it. It is auto-approved in ${APPROVAL_SECONDS} seconds.</p>
      <div class="toolbar"><a class="btn" href="#training?tab=tds&view=tan">Apply for TAN</a><a class="btn ghost" href="#training?tab=tds">← TDS / TCS</a></div></div>`;
}

// ---------------------------------------------------------------------------
// Challan 281 payment
// ---------------------------------------------------------------------------
function payPage(params) {
  const tan = activeTan(params);
  if (!tan) {
    return trainingShell(params, 'TDS / TCS', tanNeededHtml('e-Pay Tax'), { active: 'tds' });
  }
  const ty = params.get('ty') || '2026-27';
  const codeOpts = TDS_RATES.map((r) => `<option value="${r.code}">${r.code} - ${esc(r.nature)}${r.rate == null ? '' : ` (${r.rate}%)`}</option>`).join('');
  return trainingShell(params, 'TDS / TCS', `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">TDS / TCS › e-Pay Tax</div><h2 style="margin-bottom:4px">New Payment: TDS / TCS Payable by Taxpayer (200)</h2>
      <p>Challan ITNS 281 · tax deducted or collected is deposited under the TAN.</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=tds">← TDS / TCS</a></div></div>
    <form id="tds-pay" class="grid split">
      <div class="card">
        <div class="form-grid three">
          <div class="field"><label class="req">TAN</label><select name="tan">${TANS().map((t) => `<option value="${esc(t.tan)}" ${t.tan === tan.tan ? 'selected' : ''}>${esc(t.tan)} ${esc(t.name)}</option>`).join('')}</select></div>
          <div class="field"><label class="req">Tax Year (Income-tax Act, 2025)</label><select name="taxYear">${TAX_YEARS.map((y) => `<option ${y === ty ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
          <div class="field"><label class="req">Deductee Type (Major Head)</label><select name="deducteeType"><option>Other than companies (0021)</option><option>Companies (0020)</option></select><span class="hint">Companies and other deductees are paid by separate challans.</span></div>
          <div class="field"><label class="req">Residential Status</label><select name="residential"><option>Resident</option><option>Non-Resident</option></select></div>
        </div>
        <div class="section-sep"></div>
        <h3>Section-wise payment details</h3>
        <div class="form-grid three">
          <div class="field"><label class="req">Payment code</label><select name="code">${codeOpts}</select></div>
          <div class="field"><label>Amount paid or credited (₹)</label><input name="amount" type="number" step="0.01" min="0" placeholder="0"></div>
          <div class="field"><label>Date of payment / credit</label><input name="date" type="date" value="${todayISO()}"></div>
          <div class="field"><label>Tax deducted / collected (₹)</label><input name="tax" type="number" step="0.01" min="0" placeholder="Auto from rate"></div>
          <div class="field"><label>Surcharge (₹)</label><input name="surcharge" type="number" step="0.01" min="0" value="0"></div>
          <div class="field"><label>Health &amp; Education Cess (₹)</label><input name="cess" type="number" step="0.01" min="0" value="0"></div>
          <div class="field"><label>Interest (₹)</label><input name="interest" type="number" step="0.01" min="0" value="0"></div>
          <div class="field"><label>Fee / others (₹)</label><input name="fee" type="number" step="0.01" min="0" value="0"></div>
          <div class="field"><label class="check" style="margin-top:24px"><input type="checkbox" name="noPan"> Deductee has not furnished PAN (higher rate)</label></div>
        </div>
        <div class="form-actions"><a class="btn ghost" href="#training?tab=tds">Cancel</a><button class="btn" type="submit">Pay challan</button></div>
      </div>
      <div class="card calc-box">
        <h3>Payment summary</h3>
        ${kvRows([
    ['TAN', `<span class="mono">${esc(tan.tan)}</span>`], ['Rate applied', '<span id="pp-rate">—</span>'],
    ['Tax', '<span id="pp-tax">₹ 0.00</span>'], ['Surcharge', '<span id="pp-sur">₹ 0.00</span>'], ['Cess', '<span id="pp-cess">₹ 0.00</span>'],
    ['Interest', '<span id="pp-int">₹ 0.00</span>'], ['Fee', '<span id="pp-fee">₹ 0.00</span>'], ['<b>Total</b>', '<b id="pp-total">₹ 0.00</b>'],
  ])}
        <p class="hint" style="margin-top:10px">The tax is computed from the payment code's rate on the amount paid or credited. For salary codes (rate “as applicable”) enter the tax yourself. Modify the tax if you wish after the rate is applied.</p>
      </div>
    </form>`, { active: 'tds' });
}

function mountPay(root, params) {
  const f = $('#tds-pay', root);
  if (!f) return;
  let manualTax = false;
  const recalc = (applyRate = false) => {
    const info = tdsInfo(f.code.value);
    const amount = num(f.amount.value);
    if (applyRate) {
      if (!info) return;
      if (info.rate == null) { manualTax = true; }
      else { manualTax = false; f.tax.value = computeTds(amount, f.code.value, { noPan: f.noPan.checked }).tax; }
    }
    const rate = info ? (f.noPan.checked && info.rate != null ? (f.code.value === '1031' ? 5 : 20) : info.rate) : null;
    $('[data-rate]', root);
    if (info && info.rate == null) $('#pp-rate', root).textContent = 'As applicable';
    else if (info) {
      const shown = f.noPan.checked ? (f.code.value === '1031' ? 5 : 20) : info.rate;
      $('#pp-rate', root).textContent = `${shown}%`;
    } else $('#pp-rate', root).textContent = '—';
    const tax = num(f.tax.value), sur = num(f.surcharge.value), cess = num(f.cess.value), interest = num(f.interest.value), fee = num(f.fee.value);
    $('#pp-tax', root).textContent = fmtINR(tax); $('#pp-sur', root).textContent = fmtINR(sur);
    $('#pp-cess', root).textContent = fmtINR(cess); $('#pp-int', root).textContent = fmtINR(interest);
    $('#pp-fee', root).textContent = fmtINR(fee); $('#pp-total', root).textContent = fmtINR(round2(tax + sur + cess + interest + fee));
  };
  f.code.addEventListener('change', () => recalc(true));
  f.amount.addEventListener('input', () => { if (!manualTax) recalc(true); else recalc(false); });
  f.tax.addEventListener('input', () => { manualTax = true; recalc(false); });
  ['surcharge', 'cess', 'interest', 'fee'].forEach((k) => f[k].addEventListener('input', () => recalc(false)));
  f.noPan.addEventListener('change', () => recalc(true));
  recalc(true);

  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = formObject(f);
    const info = tdsInfo(d.code);
    const amount = num(d.amount);
    let tax = num(d.tax);
    if (info?.rate != null && !tax) tax = computeTds(amount, d.code, { noPan: !!d.noPan }).tax;
    if (!(tax > 0)) { toast('Enter the amount and tax to deposit'); return; }
    const surcharge = num(d.surcharge), cess = num(d.cess), interest = num(d.interest), fee = num(d.fee);
    const total = round2(tax + surcharge + cess + interest + fee);
    const rec = {
      id: dummyRef('tdsc_', 9), tan: d.tan, taxYear: d.taxYear, deducteeType: d.deducteeType, residential: d.residential,
      code: d.code, codeInfo: info, amount, rate: info?.rate ?? null, noPan: !!d.noPan, date: d.date,
      tax: round2(tax), surcharge, cess, interest, fee, total,
      challanNo: `281${digits(12)}`, bsrCode: digits(7), paidOn: todayISO(), status: 'Paid', fvu: '',
    };
    CHALLANS().push(rec);
    save(); toast(`TDS challan ${rec.challanNo} paid (practice) — ${fmtINR(total)}`);
    go('#training?tab=tds');
  });
}

// ---------------------------------------------------------------------------
// Quarterly statement
// ---------------------------------------------------------------------------
function statementPage(params) {
  const tan = activeTan(params);
  if (!tan) {
    return trainingShell(params, 'TDS / TCS', tanNeededHtml('Prepare quarterly statement'), { active: 'tds' });
  }
  const ty = params.get('ty') || '2026-27';
  const q = QUARTERS.some((x) => x[0] === params.get('q')) ? params.get('q') : 'Q3';
  const form = ['138', '140', '144', '143'].includes(params.get('form')) ? params.get('form') : '140';
  const due = tdsQuarterDueDate(ty, q);
  const key = `${tan.tan}|${ty}|${q}|${form}`;
  const draft = getStmtDraft(key);
  const isSalary = form === '138';
  const totalTax = round2(draft.deductees.reduce((s, x) => s + num(x.tax), 0));
  const totalAmt = round2(draft.deductees.reduce((s, x) => s + num(x.amount), 0));
  const late = tdsLateFee(totalTax, due, todayISO());
  const paid = round2(CHALLANS().filter((c) => c.tan === tan.tan && c.taxYear === ty).reduce((s, c) => s + num(c.total), 0));
  const shortfall = round2(Math.max(0, totalTax - paid));
  const filed = STATEMENTS().find((s) => s.tan === tan.tan && s.taxYear === ty && s.quarter === q && s.form === form);

  const selector = `<form id="stmt-pick" class="card"><div class="form-grid four">
      <div class="field"><label>TAN</label><select name="t">${TANS().map((t) => `<option value="${esc(t.tan)}" ${t.tan === tan.tan ? 'selected' : ''}>${esc(t.tan)} ${esc(t.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Tax year</label><select name="ty">${TAX_YEARS.map((y) => `<option ${y === ty ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
      <div class="field"><label>Form</label><select name="form">${Object.entries(FORM_NAMES).map(([code, label]) => `<option value="${code}" ${code === form ? 'selected' : ''}>Form ${esc(code)} — ${esc(label.split(' — ')[1])}</option>`).join('')}</select></div>
      <div class="field"><label>Quarter</label><select name="q">${QUARTERS.map(([code, label]) => `<option value="${code}" ${code === q ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></div>
      <div class="field full"><div class="toolbar"><button class="btn sm" type="submit">Open statement</button>
        <span class="muted small">Due date ${esc(niceDate(due))}${late.days > 0 ? ` · ${late.days} day${late.days === 1 ? '' : 's'} late today` : ''}</span></div></div>
    </div></form>`;

  if (filed) {
    return trainingShell(params, 'TDS / TCS', `
      <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">TDS / TCS › Quarterly statement</div>
        <h2 style="margin-bottom:4px">Form ${esc(filed.form)} · ${esc(filed.quarter)} · ${esc(filed.taxYear)}</h2><p>${esc(FORM_NAMES[filed.form])}</p></div>
        <div class="toolbar"><a class="btn ghost" href="#training?tab=tds">← TDS / TCS</a><button class="btn ghost" data-certs="${esc(filed.id)}">Certificates</button></div></div>
      ${selector}
      <div class="inline-note ok-note" style="margin-bottom:12px">Statement filed on ${esc(niceDate(filed.filedOn))} · FVU ${esc(filed.fvu)} · Token <span class="mono">${esc(filed.token)}</span> · Tax ${fmtINR(filed.tax)} · Late fee ${fmtINR(filed.lateFee)}</div>
      <div class="card"><div class="card-title-row"><h2>Deductee-wise annexure</h2><span class="muted small">${filed.deductees.length} row${filed.deductees.length === 1 ? '' : 's'}</span></div>
        ${table(['Deductee', 'PAN', 'Payment code', 'Section', 'Date', 'Amount paid / credited', 'Tax deducted'], filed.deductees.map((d) => [
    esc(d.name), `<span class="mono">${esc(d.pan || 'Not furnished')}</span>`, esc(d.code), esc(tdsInfo(d.code)?.section || '—'), niceDate(d.date), fmtINR(d.amount), fmtINR(d.tax),
  ]))}</div>`, { active: 'tds' });
  }

  const rows = draft.deductees.map((d, i) => [
    esc(d.name), `<span class="mono">${esc(d.pan || 'Not furnished')}</span>`, esc(d.code), esc(tdsInfo(d.code)?.nature || ''), niceDate(d.date),
    fmtINR(d.amount), fmtINR(d.tax), `<button class="btn xs ghost" data-del-ded="${i}">×</button>`,
  ]);

  const body = `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">TDS / TCS › Quarterly statement</div>
      <h2 style="margin-bottom:4px">Form ${esc(form)} · ${esc(q)} · ${esc(ty)}</h2><p>${esc(FORM_NAMES[form])} · due ${esc(niceDate(due))}</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=tds">← TDS / TCS</a><a class="btn ghost" href="#training?tab=tds&view=pay&t=${esc(tan.tan)}&ty=${ty}">Pay challan</a></div></div>
    ${selector}
    <div class="grid split">
      <div>
        <div class="card">
          <div class="card-title-row"><h2>Deductees</h2><span class="muted small">${draft.deductees.length} row${draft.deductees.length === 1 ? '' : 's'}</span></div>
          ${table(['Deductee', 'PAN', 'Code', 'Nature', 'Date', 'Amount', 'Tax', ''], rows, 'No deductee added yet. Add each deductee of the quarter below.')}
        </div>
        <form id="ded-form" class="card">
          <div class="card-title-row"><h2>Add deductee</h2><span class="muted small">Form ${esc(form)}</span></div>
          <div class="form-grid three">
            <div class="field"><label class="req">Name of deductee</label><input name="name" required></div>
            <div class="field"><label>PAN of deductee</label><input name="pan" maxlength="10" style="text-transform:uppercase" placeholder="AAAPA1234A"></div>
            <div class="field"><label class="req">Payment code</label><select name="code">${codeOptions(form)}</select></div>
            <div class="field"><label class="req">Date of payment / credit</label><input name="date" type="date" value="${todayISO()}" required></div>
            <div class="field"><label class="req">Amount paid / credited</label><input name="amount" type="number" step="0.01" min="0" required></div>
            <div class="field"><label>Tax deducted</label><input name="tax" type="number" step="0.01" min="0" placeholder="${isSalary ? 'Enter tax (salary)' : 'Auto from rate'}"><span class="hint">${isSalary ? 'Salary TDS is at the slab rate — enter the tax.' : 'Leave blank to compute at the code’s rate.'}</span></div>
            <div class="field"><label class="check"><input type="checkbox" name="noPan"> PAN not furnished (higher rate)</label></div>
          </div>
          <div class="form-actions"><button class="btn" type="submit">+ Add deductee</button></div>
        </form>
      </div>
      <div class="card calc-box">
        <h3>Statement summary</h3>
        ${kvRows([
    ['Deductees', String(draft.deductees.length)], ['Amount paid / credited', fmtINR(totalAmt)], ['Tax deducted', `<b>${fmtINR(totalTax)}</b>`],
    ['TDS deposited by challan', fmtINR(paid)], ['Shortfall to pay', shortfall > 0 ? `<span style="color:#b3261e">${fmtINR(shortfall)}</span>` : fmtINR(0)],
    [`Late fee — ${late.days} day${late.days === 1 ? '' : 's'} @ Rs 200`, fmtINR(late.fee)], ['FVU', draft.validated ? `<span class="mono">${esc(draft.fvu)}</span>` : 'Not validated'],
  ])}
        ${shortfall > 0 ? `<div class="inline-note warn-note" style="margin-top:10px">Pay at least ${fmtINR(shortfall)} by challan ITNS 281 for ${esc(ty)} before filing. <a href="#training?tab=tds&view=pay&t=${esc(tan.tan)}&ty=${ty}">Pay challan →</a></div>` : ''}
        <div class="toolbar" style="margin-top:12px;flex-wrap:wrap">
          <button class="btn ghost" data-validate>Validate (FVU)</button>
          <button class="btn" data-file-stmt>File statement</button>
        </div>
        <p class="hint" style="margin-top:8px">Validate checks each deductee's PAN and recomputes the tax at the code's rate; filing records the statement and issues practice certificates (Form ${isSalary ? '16' : '16A'}).</p>
      </div>
    </div>`;
  return trainingShell(params, 'TDS / TCS', body, { active: 'tds' });
}

function mountStatement(root, params) {
  const pick = $('#stmt-pick', root);
  if (pick) {
    pick.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = formObject(pick);
      go(`#training?tab=tds&view=statement&t=${encodeURIComponent(d.t)}&ty=${d.ty}&q=${d.q}&form=${d.form}`);
    });
    pick.querySelector('[name=t]').addEventListener('change', () => pick.requestSubmit());
    pick.querySelector('[name=ty]').addEventListener('change', () => pick.requestSubmit());
    pick.querySelector('[name=form]').addEventListener('change', () => pick.requestSubmit());
    pick.querySelector('[name=q]').addEventListener('change', () => pick.requestSubmit());
  }
  const stmtId = root.querySelector('[data-certs]')?.dataset.certs;
  if (stmtId) {
    root.querySelector('[data-certs]').addEventListener('click', () => openCertificates(stmtId));
    return;
  }
  const tan = activeTan(params);
  if (!tan) return;
  const ty = params.get('ty') || '2026-27';
  const q = params.get('q') || 'Q3';
  const form = params.get('form') || '140';
  const due = tdsQuarterDueDate(ty, q);
  const key = `${tan.tan}|${ty}|${q}|${form}`;
  const draft = getStmtDraft(key);
  const isSalary = form === '138';

  const dedForm = $('#ded-form', root);
  if (dedForm) {
    dedForm.code.addEventListener('change', () => {
      const info = tdsInfo(dedForm.code.value);
      dedForm.tax.placeholder = info?.rate == null ? 'Enter tax' : 'Auto from rate';
    });
    dedForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = formObject(dedForm);
      const amount = num(d.amount);
      if (!(amount > 0)) { toast('Enter the amount paid or credited'); return; }
      const pan = (d.pan || '').trim().toUpperCase();
      if (pan && !PAN_RE.test(pan)) { toast('Deductee PAN must be like AAAPA1234A (or leave it blank)'); return; }
      const info = tdsInfo(d.code);
      let tax = num(d.tax);
      if (!tax) {
        if (info?.rate == null) { toast('Salary TDS is at the slab rate — enter the tax deducted'); return; }
        tax = computeTds(amount, d.code, { noPan: !pan || d.noPan === 'on' }).tax;
      }
      draft.deductees.push({
        name: d.name.trim(), pan, code: d.code, amount: round2(amount), date: d.date, tax: round2(tax),
        noPan: !pan || d.noPan === 'on',
      });
      draft.validated = false; draft.fvu = '';
      save(); toast('Deductee added'); refresh();
    });
  }
  $$('[data-del-ded]', root).forEach((b) => b.addEventListener('click', () => {
    draft.deductees.splice(Number(b.dataset.delDed), 1);
    draft.validated = false; draft.fvu = '';
    save(); refresh();
  }));
  root.querySelector('[data-validate]')?.addEventListener('click', () => {
    if (!draft.deductees.length) { toast('Add at least one deductee'); return; }
    const bad = draft.deductees.findIndex((d) => !d.pan || !PAN_RE.test(d.pan));
    draft.validated = true;
    draft.fvu = `FVU${digits(9)}`;
    save();
    toast(bad >= 0 ? `Validated with ${draft.deductees.length} rows — row ${bad + 1} has no valid PAN (tax at the higher rate applies). FVU ${draft.fvu}` : `Validated — FVU ${draft.fvu}`);
    refresh();
  });
  root.querySelector('[data-file-stmt]')?.addEventListener('click', () => {
    if (!draft.deductees.length) { toast('Add at least one deductee before filing'); return; }
    const totalTax = round2(draft.deductees.reduce((s, x) => s + num(x.tax), 0));
    const paid = round2(CHALLANS().filter((c) => c.tan === tan.tan && c.taxYear === ty).reduce((s, c) => s + num(c.total), 0));
    if (paid + 0.004 < totalTax) { toast(`Deposit ${fmtINR(totalTax - paid)} more by challan 281 before filing the statement`); return; }
    if (!draft.validated) draft.fvu = `FVU${digits(9)}`;
    const late = tdsLateFee(totalTax, due, todayISO());
    const rec = {
      id: dummyRef('st_', 8), tan: tan.tan, taxYear: ty, quarter: q, form, status: 'Filed', filedOn: todayISO(),
      fvu: draft.fvu || `FVU${digits(9)}`, token: `TDS${digits(12)}`, deductees: draft.deductees.map((d) => ({ ...d })),
      tax: totalTax, lateFee: late.fee, lateDays: late.days, amount: round2(draft.deductees.reduce((s, x) => s + num(x.amount), 0)),
    };
    STATEMENTS().push(rec);
    delete tdsDrafts()[key];
    save(); toast(`Form ${form} statement filed (practice) — token ${rec.token}`);
    go(`#training?tab=tds&view=statement&t=${encodeURIComponent(tan.tan)}&ty=${ty}&q=${q}&form=${form}`);
  });
}

export function tdsPage(params) {
  ensureArrays();
  const view = params.get('view') || '';
  if (view === 'tan') return { html: tanPage(params), mount: mountTan };
  if (view === 'pay') return { html: payPage(params), mount: (root) => mountPay(root, params) };
  if (view === 'statement') return { html: statementPage(params), mount: (root) => mountStatement(root, params) };
  return { html: dashboard(params), mount: mountDashboard };
}
