import { state, save } from '../store.js';
import {
  round2, num, fmtINR, fmtNum, todayISO, niceDate, computePfEsi, pfParams, esiEmployeeShareWaived,
  nextMonth15, monthLabel,
} from '../calc.js';
import {
  esc, $, $$, badge, table, emptyState, showModal, closeModal, confirmDialog, toast, formObject,
  numVal, printView,
} from '../ui.js';
import {
  refresh, go, stateOptions, stateCodeOf, dummyPAN, dummyRef, digits, trainingShell, kvRows,
  ensureArrays, PAN_RE, MONTHS_2026, todayLong,
} from './common.js';

ensureArrays();

const ESTS = () => state.training.establishments;
const EMPS = () => state.training.employees;
const ECRS = () => state.training.ecrReturns;
const ESIS = () => state.training.esiReturns;
const OWNERSHIP = ['Proprietorship', 'Partnership', 'Limited Liability Partnership', 'Private Limited Company', 'Public Limited Company', 'Society / Trust', 'Others'];
const NATURES = ['Trading / commercial establishment', 'Manufacturing (factory)', 'Hotel / restaurant', 'Educational institution', 'Hospital / medical institution', 'Construction', 'Transport', 'Security / manpower services', 'IT / software services', 'Other'];

const empOf = (estId) => EMPS().filter((e) => e.establishmentId === estId);
const estOf = (id) => ESTS().find((e) => e.id === id) || null;
const fullPay = (e) => num(e.basic) + num(e.da) + num(e.hra) + num(e.conveyance) + num(e.special);
const calcEmp = (e, month) => computePfEsi({
  basic: e.basic, da: e.da, hra: e.hra, conveyance: e.conveyance, special: e.special, overtime: 0,
  daysInMonth: e.daysInMonth || 30, daysNotPaid: e.daysNotPaid || 0, month,
  applyAdminMinimum: e.applyAdminMinimum !== false, disability: !!e.disability,
});

function activeEst(params) {
  const id = params.get('e');
  return ESTS().find((e) => e.id === id) || ESTS()[0] || null;
}
function activeMonth(params) {
  const m = params.get('month');
  return MONTHS_2026.some(([k]) => k === m) ? m : '2026-11';
}
function contribPeriod(month) {
  const [y, m] = String(month).split('-').map(Number);
  if (m >= 10) return `October ${y} - March ${y + 1}`;
  if (m >= 4) return `April ${y} - September ${y}`;
  return `October ${y - 1} - March ${y}`;
}

// ---------------------------------------------------------------------------
// Modals
// ---------------------------------------------------------------------------
function openEstablishmentModal(editId) {
  const e = editId ? estOf(editId) : null;
  showModal({
    title: e ? 'Edit establishment' : 'Registration of an establishment: EPF and ESI', wide: true,
    body: `<p class="small muted" style="margin-top:0">On the real portal an establishment registers for both at once (the Shram Suvidha Portal). Here nothing is uploaded or sent.</p>
      <form id="est-form"><div class="form-grid three">
        <div class="field"><label class="req">Name of the Establishment</label><input name="name" value="${esc(e?.name || '')}" required></div>
        <div class="field"><label class="req">Type of Ownership</label><select name="ownership">${OWNERSHIP.map((x) => `<option ${x === e?.ownership ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="field"><label class="req">PAN of the Establishment</label><input name="pan" maxlength="10" value="${esc(e?.pan || state.company.pan || '')}" style="text-transform:uppercase" required></div>
        <div class="field"><label class="req">Date of Setting Up</label><input name="setupDate" type="date" value="${esc(e?.setupDate || '2024-04-01')}" required></div>
        <div class="field"><label class="req">Nature of Business</label><select name="business">${NATURES.map((x) => `<option ${x === e?.business ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="field"><label class="req">Number of Employees</label><input name="employeeCount" type="number" min="1" value="${esc(e?.employeeCount || 25)}" required><span class="hint">With those engaged through a contractor.</span></div>
        <div class="field full"><label class="req">Door / Building</label><input name="address" value="${esc(e?.address || state.company.address || '')}" required></div>
        <div class="field"><label class="req">Town / City / District</label><input name="city" value="${esc(e?.city || 'Hyderabad')}" required></div>
        <div class="field"><label class="req">State / Union Territory</label><select name="state">${stateOptions(e?.state || state.company.state)}</select></div>
        <div class="field"><label class="req">PIN Code</label><input name="pincode" maxlength="6" value="${esc(e?.pincode || '500001')}" required></div>
        <div class="field"><label>Mobile</label><input name="mobile" maxlength="10" value="${esc(e?.mobile || state.company.phone || '')}"></div>
        <div class="field"><label>Email</label><input name="email" type="email" value="${esc(e?.email || state.company.email || '')}"></div>
      </div>
      <p class="muted small">An establishment with 20 or more employees is covered under the EPF; a smaller one may join by choice. This practice build registers a new establishment for both EPF and ESI.</p>
      <div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">${e ? 'Save changes' : 'Register establishment'}</button></div></form>`,
    onMount(m) {
      const f = $('#est-form', m);
      f.pan.insertAdjacentHTML('afterend', '<span class="hint">Fill a dummy PAN</span>');
      m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
      f.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const d = formObject(f);
        const pan = d.pan.trim().toUpperCase();
        if (!PAN_RE.test(pan)) { toast('PAN must be 10 characters like AAAPA1238A'); return; }
        if (!/^\d{6}$/.test(d.pincode)) { toast('PIN Code must be 6 digits'); return; }
        if (!(num(d.employeeCount) >= 1)) { toast('Enter the number of employees'); return; }
        const code = stateCodeOf(d.state);
        if (e) {
          Object.assign(e, {
            name: d.name.trim(), ownership: d.ownership, pan, setupDate: d.setupDate, business: d.business,
            employeeCount: num(d.employeeCount), address: d.address.trim(), city: d.city.trim(), state: d.state,
            stateCode: code, pincode: d.pincode, mobile: d.mobile, email: d.email,
          });
          save(); closeModal(); toast('Establishment updated'); refresh();
        } else {
          const rec = {
            id: dummyRef('est_', 8), name: d.name.trim(), ownership: d.ownership, pan, setupDate: d.setupDate,
            business: d.business, employeeCount: num(d.employeeCount), address: d.address.trim(), city: d.city.trim(),
            state: d.state, stateCode: code, pincode: d.pincode, mobile: d.mobile, email: d.email,
            pfCode: `APHYD${digits(10)}`, esiCode: `${code}${digits(15)}`, registeredOn: todayISO(),
          };
          ESTS().push(rec);
          save(); closeModal(); toast(`Establishment registered (practice) — PF ${rec.pfCode}`);
          go(`#training?tab=pfesi&e=${rec.id}`);
        }
      });
    },
  });
}

function openEmployeeModal(estId, empId) {
  const est = estOf(estId) || activeEst(new URLSearchParams());
  if (!est) { toast('Register the establishment first'); return; }
  const emp = empId ? EMPS().find((e) => e.id === empId) : null;
  const numField = (name, label) => `<div class="field"><label>${label}</label><input name="${name}" type="number" min="0" step="0.01" value="${esc(emp?.[name] ?? '')}" placeholder="0"></div>`;
  showModal({
    title: emp ? 'Edit employee' : 'Add employee', wide: true,
    body: `<p class="small muted" style="margin-top:0">${esc(est.name)} · PF ${esc(est.pfCode)} · ESI ${esc(est.esiCode)}</p>
      <form id="emp-form"><div class="form-grid three">
        <div class="field"><label class="req">Name of the employee</label><input name="name" value="${esc(emp?.name || '')}" required></div>
        <div class="field"><label>UAN (12 digits)</label><input name="uan" maxlength="12" value="${esc(emp?.uan || '')}" placeholder="Auto if blank"></div>
        <div class="field"><label>ESI Insurance No.</label><input name="esiNumber" maxlength="17" value="${esc(emp?.esiNumber || '')}" placeholder="Auto if blank"></div>
        <div class="field"><label class="req">Date of joining</label><input name="joinDate" type="date" value="${esc(emp?.joinDate || '2024-04-01')}" required></div>
        ${numField('basic', 'Basic (₹)')}${numField('da', 'Dearness Allowance (₹)')}${numField('hra', 'House Rent Allowance (₹)')}
        ${numField('conveyance', 'Conveyance (₹)')}${numField('special', 'Special / Other Allowances (₹)')}
        <div class="field"><label>Days in the wage month</label><input name="daysInMonth" type="number" min="28" max="31" value="${esc(emp?.daysInMonth || 30)}"></div>
        <div class="field"><label>Days not paid (NCP)</label><input name="daysNotPaid" type="number" min="0" max="31" value="${esc(emp?.daysNotPaid || 0)}"></div>
        <div class="field" style="justify-content:flex-end"><label class="check"><input type="checkbox" name="disability" ${emp?.disability ? 'checked' : ''}> Person with disability (ESI ceiling ₹25,000)</label></div>
        <div class="field"><label class="check"><input type="checkbox" name="applyAdminMinimum" ${emp?.applyAdminMinimum !== false ? 'checked' : ''}> Minimum administration charges ₹500 a month</label></div>
      </div>
      <p class="muted small">PF wages use the Code on Social Security: basic pay, dearness allowance and the special allowance are wages; HRA, conveyance and overtime are left out only up to half of the pay, so the wages are never less than 50% of the pay. The PF wage ceiling is ₹15,000 up to 16 September 2026 and ₹25,000 from 17 September 2026 (both shown for the whole month in this practice calculator; see Rates and Rules).</p>
      <div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">${emp ? 'Save employee' : 'Add employee'}</button></div></form>`,
    onMount(m) {
      const f = $('#emp-form', m);
      m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
      f.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const d = formObject(f);
        const basic = numVal(d.basic, 0);
        if (!d.name.trim()) { toast('Enter the employee name'); return; }
        if (!(basic > 0)) { toast('Enter the basic pay'); return; }
        if (d.uan && !/^\d{12}$/.test(d.uan)) { toast('UAN must be 12 digits'); return; }
        const rec = emp || { id: dummyRef('emp_', 8), establishmentId: est.id };
        Object.assign(rec, {
          name: d.name.trim(), uan: d.uan || rec.uan || `10${digits(10)}`, esiNumber: d.esiNumber || rec.esiNumber || digits(10),
          joinDate: d.joinDate, basic, da: numVal(d.da, 0), hra: numVal(d.hra, 0), conveyance: numVal(d.conveyance, 0),
          special: numVal(d.special, 0), daysInMonth: Math.max(28, Math.min(31, numVal(d.daysInMonth, 30) || 30)),
          daysNotPaid: Math.max(0, numVal(d.daysNotPaid, 0)), disability: d.disability === 'on',
          applyAdminMinimum: d.applyAdminMinimum === 'on',
        });
        if (!emp) EMPS().push(rec);
        save(); closeModal(); toast(emp ? 'Employee updated' : 'Employee added'); refresh();
      });
    },
  });
}

function openSalaryModal() {
  showModal({
    title: 'Work out a salary', wide: true,
    body: `<p class="small muted" style="margin-top:0">Type the pay of a month, head by head. The wages, PF, ESI, net pay and employer cost are worked out with the practice rules.</p>
      <form id="sal-form"><div class="form-grid three">
        <div class="field"><label>Wage Month</label><select name="month">${MONTHS_2026.map(([k, label]) => `<option value="${k}">${esc(label)}</option>`).join('')}</select></div>
        <div class="field" style="justify-content:flex-end"><label class="check"><input type="checkbox" name="disability"> Person with a disability</label></div>
        <div class="field"><label>Basic (₹)</label><input name="basic" type="number" min="0" step="0.01" value="20000"></div>
        <div class="field"><label>Dearness Allowance (₹)</label><input name="da" type="number" min="0" step="0.01" value="0"></div>
        <div class="field"><label>House Rent Allowance (₹)</label><input name="hra" type="number" min="0" step="0.01" value="0"></div>
        <div class="field"><label>Conveyance (₹)</label><input name="conveyance" type="number" min="0" step="0.01" value="0"></div>
        <div class="field"><label>Special / Other Allowances (₹)</label><input name="special" type="number" min="0" step="0.01" value="0"></div>
        <div class="field"><label>Days in the month</label><input name="daysInMonth" type="number" min="28" max="31" value="30"></div>
        <div class="field"><label>Days not paid</label><input name="daysNotPaid" type="number" min="0" max="31" value="0"></div>
      </div>
      <div class="section-sep"></div>
      <div id="sal-out" class="grid two"></div>
      <div class="form-actions"><button type="button" class="btn" data-close-modal>Close</button></div></form>`,
    onMount(m) {
      const f = $('#sal-form', m);
      const out = $('#sal-out', m);
      const calc = () => {
        const r = computePfEsi({
          basic: numVal(f.basic.value, 0), da: numVal(f.da.value, 0), hra: numVal(f.hra.value, 0),
          conveyance: numVal(f.conveyance.value, 0), special: numVal(f.special.value, 0), month: f.month.value,
          daysInMonth: numVal(f.daysInMonth.value, 30) || 30, daysNotPaid: numVal(f.daysNotPaid.value, 0),
          applyAdminMinimum: true, disability: f.disability.checked,
        });
        out.innerHTML = `<div class="card" style="box-shadow:none"><h3>Wages and PF</h3>
          ${kvRows([
    ['Full pay for the month', fmtINR(r.fullPay)], ['Pay for paid days', fmtINR(r.pay)], ['PF wages', `<b>${fmtINR(r.wages)}</b>`],
    ['PF wage ceiling', fmtINR(r.ceiling)], ['EPF wages (capped)', fmtINR(r.pfWages)],
    ['Employee EPF (12%)', fmtINR(r.employeeEpf)], ["Employer EPS (8.33%)", fmtINR(r.employerEps)], ['Employer EPF (balance)', fmtINR(r.employerEpf)],
    ['EDLI (0.5%)', fmtINR(r.edli)], ['Administration (0.5%, min ₹500)', fmtINR(r.admin)], ['Total PF challan', `<b>${fmtINR(r.pfTotal)}</b>`],
  ])}</div>
          <div class="card" style="box-shadow:none"><h3>ESI, net pay and cost</h3>
          ${kvRows([
    ['ESI wages', fmtINR(r.esiWages)], ['ESI ceiling', fmtINR(r.esiCeiling)], ['ESI covered', r.esiCovered ? 'Yes' : 'No'],
    ['Employee share (0.75%)', r.shareWaived ? 'Waived (daily wage ≤ ₹176)' : fmtINR(r.esiEmployee)],
    ['Employer share (3.25%)', fmtINR(r.esiEmployer)], ['Total ESI', fmtINR(r.esiTotal)],
    ['<b>Net pay</b>', `<b>${fmtINR(r.netPay)}</b>`], ['<b>Employer cost</b>', `<b>${fmtINR(r.employerCost)}</b>`], ['Challan due date', niceDate(r.dueDate)],
  ])}</div>`;
      };
      f.addEventListener('input', calc);
      f.addEventListener('change', calc);
      calc();
      m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
    },
  });
}

export function openRatesModal() {
  showModal({
    title: 'PF and ESI: rates and rules', wide: true,
    body: `<h3>Wages</h3>
      <p class="small">Code on Social Security, section 2(88): basic pay, dearness allowance and the special allowance are wages. House rent allowance, conveyance and overtime are left out, but only up to half of the pay: what they are above half is added back. So the wages are never less than 50% of the pay.</p>
      <h3>Provident fund</h3>
      ${table(['', 'Up to 16 September 2026', 'From 17 September 2026'], [
    ['Wage ceiling', '₹15,000.00', '₹25,000.00'], ['Employee, EPF 12%: at most', '₹1,800.00', '₹3,000.00'],
    ['Employer, EPS 8.33%: at most', '₹1,250.00', '₹2,083.00'], ['Employer, EPF (the rest of 12%): at most', '₹550.00', '₹917.00'],
    ['Employer, EDLI 0.5%: at most', '₹75.00', '₹125.00'],
  ])}
      <ul class="small" style="margin:8px 0 0 18px;line-height:1.9">
        <li>An establishment with 20 or more employees is covered; a smaller one may join by choice.</li>
        <li>An employee whose wages are within the ceiling is a member. From 17 September 2026 that takes in those between ₹15,001 and ₹25,000. Above the ceiling one joins on a joint request, and a member stays a member.</li>
        <li>September 2026 is one return: the wages of 1 to 16 September go by ₹15,000 and those of 17 to 30 September by ₹25,000, each in proportion to its days.</li>
        <li>Administration charges are 0.5% of the wages, at least ₹500 a month. Nobody of 58 or more is in the pension scheme.</li>
        <li>The ECR is filed and the challan paid by the 15th of the next month.</li>
      </ul>
      <h3>Employees' State Insurance</h3>
      <ul class="small" style="margin:8px 0 0 18px;line-height:1.9">
        <li>Employee 0.75% and employer 3.25% of the ESI wages, each rounded up to the next rupee.</li>
        <li>Coverage: wages up to ₹21,000 a month (₹25,000 for a person with disability). An employee whose daily average wage is up to ₹176 is not required to pay the employee's share.</li>
        <li>Contribution is for wage months; the contribution period October - March corresponds to the benefit period April - September, and April - September to October - March.</li>
        <li>Practice simplification: the full month is charged at one ceiling (the September 2026 split of the PF ceiling by days is not automated).</li>
      </ul>
      <div class="form-actions"><button class="btn" data-close-modal>Close</button></div>`,
    onMount(m) { m.querySelector('[data-close-modal]').addEventListener('click', closeModal); },
  });
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------
function dashboard(params) {
  const ests = ESTS();
  const emps = EMPS();
  const ecrs = ECRS();
  const esis = ESIS();
  const month = '2026-11';

  const estRows = ests.map((e) => {
    const list = empOf(e.id);
    return [`<b>${esc(e.name)}</b><br><span class="muted small mono">${esc(e.pan)}</span>`, String(list.length), `<span class="mono small">${esc(e.pfCode)}</span>`, `<span class="mono small">${esc(e.esiCode)}</span>`, niceDate(e.registeredOn),
      `<a class="btn xs ghost" href="#training?tab=pfesi&e=${esc(e.id)}">Open</a><button class="btn xs ghost" data-edit-est="${esc(e.id)}">Edit</button><button class="btn xs ghost" data-cert-est="${esc(e.id)}">Certificate</button><button class="btn xs ghost" data-del-est="${esc(e.id)}">Delete</button>`];
  });
  const empRows = emps.map((e) => {
    const r = calcEmp(e, month);
    const est = estOf(e.establishmentId);
    return [`<b>${esc(e.name)}</b><br><span class="muted small">${esc(est?.name || '—')}</span>`, `<span class="mono small">${esc(e.uan)}</span>`, `<span class="mono small">${esc(e.esiNumber || '—')}</span>`, niceDate(e.joinDate),
      fmtINR(fullPay(e)), fmtINR(r.wages), `<span class="badge ${r.wages <= r.ceiling ? 'ok' : ''}">${r.wages <= r.ceiling ? 'Member' : 'Above ceiling'}</span>`,
      `<span class="badge ${r.esiCovered ? 'ok' : ''}">${r.esiCovered ? 'Covered' : 'Not covered'}</span>`,
      `<button class="btn xs ghost" data-edit-emp="${esc(e.id)}">Edit</button><button class="btn xs ghost" data-del-emp="${esc(e.id)}">Delete</button>`];
  });
  const ecrRows = ecrs.slice().reverse().map((r) => [esc(estOf(r.establishmentId)?.name || '—'), esc(monthLabel(r.month)), r.employeeCount, fmtINR(r.wages), fmtINR(r.employeeEpf + r.employerEpf + r.employerEps + r.edli + r.admin), `<span class="mono small">${esc(r.challanNo)}</span>`, badge(r.status), niceDate(r.filedOn),
    `<a class="btn xs ghost" href="#training?tab=pfesi&view=ecr&e=${esc(r.establishmentId)}&month=${esc(r.month)}">View</a>`]);
  const esiRows = esis.slice().reverse().map((r) => [esc(estOf(r.establishmentId)?.name || '—'), esc(monthLabel(r.month)), r.employeeCount, fmtINR(r.wages), fmtINR(r.employee), fmtINR(r.employer), fmtINR(r.total), `<span class="mono small">${esc(r.challanNo)}</span>`, badge(r.status), niceDate(r.filedOn),
    `<a class="btn xs ghost" href="#training?tab=pfesi&view=esi&e=${esc(r.establishmentId)}&month=${esc(r.month)}">View</a>`]);
  const hasEst = ests.length > 0;

  const body = `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">Payroll › PF and ESI</div><h2 style="margin-bottom:4px">Provident Fund and Employees' State Insurance</h2>
      <p>Practise what an employer does every month: register the establishment, add the employees with their pay, then file the PF return (ECR) and the ESI contribution of a wage month and pay their challans. The PF wage ceiling is ₹25,000.00 from 17 September 2026 (₹15,000.00 before it), and the wages are those of the Code on Social Security.</p></div></div>
    <div class="card">
      <div class="card-title-row"><h2>Actions</h2><span class="muted small">Payroll</span></div>
      <div class="quick-grid">
        <button class="quick-tile" data-add-est><span class="qi">＋</span>Register Establishment</button>
        <button class="quick-tile" data-add-emp ${hasEst ? '' : 'disabled'}><span class="qi">＋</span>Add Employee</button>
        <a class="quick-tile ${hasEst ? '' : 'muted'}" href="#training?tab=pfesi&view=ecr${hasEst ? `&e=${esc(ests[0].id)}&month=2026-11` : ''}"><span class="qi">▤</span>New PF Return (ECR)</a>
        <a class="quick-tile ${hasEst ? '' : 'muted'}" href="#training?tab=pfesi&view=esi${hasEst ? `&e=${esc(ests[0].id)}&month=2026-11` : ''}"><span class="qi">▥</span>New ESI Contribution</a>
        <button class="quick-tile" data-salary><span class="qi">₹</span>Work out a Salary</button>
        <button class="quick-tile" data-rates><span class="qi">▦</span>Rates and Rules</button>
      </div>
    </div>
    <div class="grid four" style="margin:14px 0">
      <div class="stat"><div class="label">Establishments</div><div class="value">${ests.length}</div><div class="sub">${ests.length ? 'EPF and ESI registered' : 'None registered'}</div></div>
      <div class="stat"><div class="label">Employees</div><div class="value">${emps.length}</div><div class="sub">On the payroll</div></div>
      <div class="stat"><div class="label">PF returns (ECR)</div><div class="value">${ecrs.length}</div><div class="sub">${ecrs.filter((r) => r.status === 'Filed').length} filed</div></div>
      <div class="stat"><div class="label">ESI contributions</div><div class="value">${esis.length}</div><div class="sub">${esis.filter((r) => r.status === 'Paid').length} paid</div></div>
    </div>
    ${!hasEst ? `<div class="inline-note warn-note" style="margin-bottom:14px">Register the establishment first: employees, the PF return (ECR) and the ESI contribution are kept under it.</div>` : ''}
    <div class="card">
      <div class="card-title-row"><h2>Establishments</h2><span class="muted small">${ests.length}</span></div>
      ${table(['Establishment', 'Employees', 'PF code', 'ESI employer code', 'Registered on', ''], estRows, 'No establishment registered yet.')}
    </div>
    <div class="card">
      <div class="card-title-row"><h2>Employees</h2><span class="muted small">Pay and wages shown for November 2026</span></div>
      ${table(['Employee', 'UAN', 'ESI insurance no.', 'Joined', 'Pay (₹)', 'Wages (₹)', 'PF', 'ESI', ''], empRows, 'No employees yet. Register an establishment, then add the employees with their pay.')}
    </div>
    <div class="card">
      <div class="card-title-row"><h2>PF returns (ECR)</h2><span class="muted small">${ecrs.length}</span></div>
      ${table(['Establishment', 'Wage month', 'Members', 'Wages', 'Challan total', 'Challan No.', 'Status', 'Filed on', ''], ecrRows, 'No PF return filed yet.')}
    </div>
    <div class="card">
      <div class="card-title-row"><h2>ESI contributions</h2><span class="muted small">${esis.length}</span></div>
      ${table(['Establishment', 'Wage month', 'Insured persons', 'ESI wages', 'Employee 0.75%', 'Employer 3.25%', 'Total', 'Challan No.', 'Status', 'Filed on', ''], esiRows, 'No ESI contribution filed yet.')}
    </div>
    <div class="card"><h3>How a class uses the PF / ESI module</h3>
      <ol class="small" style="margin:8px 0 0 18px;line-height:1.9">
        <li><b>Register Establishment</b> — name, ownership, PAN, date of setting up, nature of business, number of employees and address; practice PF code and ESI code are generated.</li>
        <li><b>Add Employee</b> — name, UAN, date of joining and each pay head: basic, dearness allowance, HRA, conveyance and special allowance, with days not paid and disability.</li>
        <li><b>New PF Return (ECR)</b> — pick the wage month, check member-wise EPF and EPS wages, NCP days and the challan (A/c 1, 10, 21, 2 and 22), then file and pay by the 15th of the next month.</li>
        <li><b>New ESI Contribution</b> — pick the wage month, check days paid, wages and the 0.75% / 3.25% shares, then submit and pay the challan.</li>
        <li><b>Work out a Salary</b> — type the pay of a month head by head to see the wages, PF, ESI, net pay and employer cost.</li>
      </ol>
      <p class="muted small" style="margin-top:8px">Training only: these are practice screens, not the EPFO or ESIC portals. Nothing is uploaded or filed. Rules follow practice notes for the Code on Social Security; verify against the current Rules and the portals before any real filing.</p>
    </div>`;

  return trainingShell(params, 'PF / ESI', body, { active: 'pfesi' });
}

function mountDashboard(root) {
  $$('[data-add-est]', root).forEach((b) => b.addEventListener('click', () => openEstablishmentModal()));
  $$('[data-add-emp]', root).forEach((b) => b.addEventListener('click', () => openEmployeeModal(ESTS()[0]?.id)));
  $$('[data-salary]', root).forEach((b) => b.addEventListener('click', openSalaryModal));
  $$('[data-rates]', root).forEach((b) => b.addEventListener('click', openRatesModal));
  $$('[data-edit-est]', root).forEach((b) => b.addEventListener('click', () => openEstablishmentModal(b.dataset.editEst)));
  $$('[data-edit-emp]', root).forEach((b) => b.addEventListener('click', () => {
    const emp = EMPS().find((e) => e.id === b.dataset.editEmp);
    if (emp) openEmployeeModal(emp.establishmentId, emp.id);
  }));
  $$('[data-cert-est]', root).forEach((b) => b.addEventListener('click', () => {
    const e = estOf(b.dataset.certEst);
    if (!e) return;
    printView(`EPF / ESI registration — ${e.name}`, `<div class="box"><h1>Registration of Establishment — EPF and ESI</h1>
      <p class="muted">Practice certificate — not a government document</p>
      <table><tbody>
        <tr><th>Establishment</th><td>${esc(e.name)}</td><th>PAN</th><td>${esc(e.pan)}</td></tr>
        <tr><th>Ownership</th><td>${esc(e.ownership)}</td><th>Date of setting up</th><td>${esc(niceDate(e.setupDate))}</td></tr>
        <tr><th>PF code</th><td>${esc(e.pfCode)}</td><th>ESI employer code</th><td>${esc(e.esiCode)}</td></tr>
        <tr><th>Employees</th><td>${esc(e.employeeCount)}</td><th>Registered on</th><td>${esc(niceDate(e.registeredOn))}</td></tr>
        <tr><th>Address</th><td colspan="3">${esc([e.address, e.city, e.state, e.pincode].filter(Boolean).join(', '))}</td></tr>
      </tbody></table></div>`);
  }));
  $$('[data-del-est]', root).forEach((b) => b.addEventListener('click', async () => {
    const e = estOf(b.dataset.delEst);
    if (!e) return;
    const count = empOf(e.id).length;
    if (await confirmDialog(`Delete ${e.name}${count ? ` and its ${count} employee(s)` : ''}? Returns already filed stay in the list.`, { okText: 'Delete' })) {
      state.training.establishments = ESTS().filter((x) => x.id !== e.id);
      state.training.employees = EMPS().filter((x) => x.establishmentId !== e.id);
      save(); refresh();
    }
  }));
  $$('[data-del-emp]', root).forEach((b) => b.addEventListener('click', async () => {
    if (await confirmDialog('Delete this employee from the payroll?', { okText: 'Delete' })) {
      state.training.employees = EMPS().filter((x) => x.id !== b.dataset.delEmp);
      save(); refresh();
    }
  }));
}

// ---------------------------------------------------------------------------
// PF return (ECR)
// ---------------------------------------------------------------------------
function ecrPage(params, est, month) {
  const existing = ECRS().find((r) => r.establishmentId === est.id && r.month === month);
  const list = empOf(est.id);
  const opts = pfParams(month);
  const due = nextMonth15(month);
  const rows = (existing ? existing.lines : list.map((e) => {
    const r = calcEmp(e, month);
    return { empId: e.id, name: e.name, uan: e.uan, daysNotPaid: e.daysNotPaid || 0, ...r };
  }));
  const tot = {
    pay: round2(rows.reduce((s, r) => s + r.pay, 0)), pfWages: round2(rows.reduce((s, r) => s + r.pfWages, 0)),
    employeeEpf: round2(rows.reduce((s, r) => s + r.employeeEpf, 0)), employerEps: round2(rows.reduce((s, r) => s + r.employerEps, 0)),
    employerEpf: round2(rows.reduce((s, r) => s + r.employerEpf, 0)), edli: round2(rows.reduce((s, r) => s + r.edli, 0)),
    admin: round2(rows.reduce((s, r) => s + r.admin, 0)),
  };
  tot.total = round2(tot.employeeEpf + tot.employerEpf + tot.employerEps + tot.edli + tot.admin);
  const filed = Boolean(existing);
  const selector = `<form id="ecr-pick" class="card"><div class="form-grid three">
      <div class="field"><label>Establishment</label><select name="e" ${filed ? '' : ''}>${ESTS().map((x) => `<option value="${esc(x.id)}" ${x.id === est.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Wage Month</label><select name="month">${MONTHS_2026.map(([k, label]) => `<option value="${k}" ${k === month ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></div>
      <div class="field" style="justify-content:flex-end"><button class="btn ghost" type="submit">Open month</button></div>
    </div>
    <p class="muted small" style="margin:8px 0 0">NCP days are the days of the month for which no wages were paid. Type them and the line is worked out again.</p></form>`;

  const tableRows = rows.map((r, i) => {
    const e = EMPS().find((x) => x.id === r.empId);
    return [`<span class="mono small">${esc(r.uan)}</span><br><b>${esc(r.name)}</b>`, fmtNum(r.pay), fmtNum(r.pfWages), fmtNum(r.pfWages), fmtNum(r.pfWages),
      fmtNum(r.employeeEpf), fmtNum(r.employerEps), fmtNum(r.employerEpf),
      filed ? String(r.daysNotPaid || 0) : `<input type="number" min="0" max="31" value="${esc(r.daysNotPaid || 0)}" data-ncp="${esc(r.empId)}" style="width:64px" aria-label="NCP days">`];
  });
  if (rows.length) {
    tableRows.push([`<b>Total</b>`, `<b>${fmtNum(tot.pay)}</b>`, `<b>${fmtNum(tot.pfWages)}</b>`, `<b>${fmtNum(tot.pfWages)}</b>`, `<b>${fmtNum(tot.pfWages)}</b>`,
      `<b>${fmtNum(tot.employeeEpf)}</b>`, `<b>${fmtNum(tot.employerEps)}</b>`, `<b>${fmtNum(tot.employerEpf)}</b>`, '']);
  }

  const body = `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">PF / ESI › ECR › ${esc(monthLabel(month))}</div>
      <h2 style="margin-bottom:4px">PF Return (ECR) · ${esc(monthLabel(month))}</h2><p>Electronic Challan cum Return — member-wise EPF and EPS contributions and the challan.</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=pfesi">← PF / ESI</a></div></div>
    ${selector}
    <div class="card">
      <div class="card-title-row"><h2>${esc(est.name)}</h2>${badge(filed ? 'Filed' : 'Draft')}</div>
      ${kvRows([
    ['Establishment', esc(est.name)], ['PF Code', `<span class="mono">${esc(est.pfCode)}</span>`], ['Wage Month', esc(monthLabel(month))],
    ['PF wage ceiling of the month', fmtINR(opts.ceiling)], ['Due Date', esc(niceDate(due))], ['Status', filed ? `Filed on ${esc(niceDate(existing.filedOn))} · Challan ${esc(existing.challanNo)}` : 'Draft'],
  ])}
      ${opts.splitSep ? `<div class="inline-note warn-note" style="margin-top:10px">September 2026 is one return with two ceilings: wages of 1–16 September go by ₹15,000 and of 17–30 September by ₹25,000, each in proportion to its days. This practice build applies the ₹25,000 ceiling to the whole month of September; the split calculation is not automated.</div>` : ''}
    </div>
    <div class="card">
      <div class="card-title-row"><h2>Member details</h2><span class="muted small">${rows.length} member${rows.length === 1 ? '' : 's'}</span></div>
      ${rows.length ? table(['UAN / Member', 'Gross wages', 'EPF wages', 'EPS wages', 'EDLI wages', 'EPF (employee)', 'EPS (employer)', 'EPF (employer)', 'NCP days'], tableRows)
    : emptyState('No employees in this establishment yet. Add the employees with their pay from the PF / ESI home.', `<a class="btn" href="#training?tab=pfesi">← PF / ESI</a>`)}
    </div>
    <div class="grid split">
      <div class="card">
        <div class="card-title-row"><h2>Challan</h2><span class="muted small">EPFO</span></div>
        ${table(['Account', 'Amount (₹)'], [
    ['A/c 1: EPF, employee\'s share', fmtINR(tot.employeeEpf)], ['A/c 1: EPF, employer\'s share', fmtINR(tot.employerEpf)],
    ['A/c 10: Employees\' Pension Scheme', fmtINR(tot.employerEps)], ['A/c 21: EDLI', fmtINR(tot.edli)],
    ['A/c 2: administration charges', fmtINR(tot.admin)], ['A/c 22: EDLI administration charges', fmtINR(0)],
    ['<b>Total</b>', `<b>${fmtINR(tot.total)}</b>`],
  ])}
      </div>
      <div class="card calc-box">
        <h3>${filed ? 'Return filed' : 'File and pay'}</h3>
        ${filed ? `<div class="inline-note ok-note">ECR filed on ${esc(niceDate(existing.filedOn))} · Challan <b class="mono">${esc(existing.challanNo)}</b> · ${fmtINR(existing.total)}</div>
          <div class="toolbar" style="margin-top:10px"><button class="btn ghost" data-print-ecr>Print summary</button></div>`
    : `<p class="small muted">The ECR is filed and the challan paid together here. The due date is the 15th of the next month; this practice build does not charge late interest on a late ECR.</p>
          <div class="toolbar"><button class="btn" data-file-ecr ${rows.length ? '' : 'disabled'}>Submit &amp; Pay Challan</button></div>`}
      </div>
    </div>`;
  return { html: trainingShell(params, 'PF Return (ECR)', body, { active: 'pfesi' }), totals: tot, rows, filed };
}

function mountEcr(root, params) {
  const pick = $('#ecr-pick', root);
  if (pick) {
    pick.querySelector('[name=e]').addEventListener('change', () => pick.requestSubmit());
    pick.querySelector('[name=month]').addEventListener('change', () => pick.requestSubmit());
    pick.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = formObject(pick);
      go(`#training?tab=pfesi&view=ecr&e=${encodeURIComponent(d.e)}&month=${encodeURIComponent(d.month)}`);
    });
  }
  const est = activeEst(params);
  const month = activeMonth(params);
  if (!est) return;
  $$('[data-ncp]', root).forEach((inp) => inp.addEventListener('change', () => {
    const emp = EMPS().find((x) => x.id === inp.dataset.ncp);
    if (!emp) return;
    emp.daysNotPaid = Math.max(0, Math.min(emp.daysInMonth || 30, Math.round(numVal(inp.value, 0))));
    save(); refresh();
  }));
  root.querySelector('[data-file-ecr]')?.addEventListener('click', () => {
    const list = empOf(est.id);
    if (!list.length) { toast('Add employees first'); return; }
    if (ECRS().some((r) => r.establishmentId === est.id && r.month === month)) { refresh(); return; }
    const { totals, rows } = ecrPage(params, est, month);
    const rec = {
      id: dummyRef('ecr_', 8), establishmentId: est.id, month, status: 'Filed', filedOn: todayISO(),
      employeeCount: rows.length, wages: totals.pay, pfWages: totals.pfWages,
      employeeEpf: totals.employeeEpf, employerEpf: totals.employerEpf, employerEps: totals.employerEps,
      edli: totals.edli, admin: totals.admin, total: totals.total, challanNo: `ECR${digits(10)}`,
      lines: rows.map((r) => ({ empId: r.empId, name: r.name, uan: r.uan, daysNotPaid: r.daysNotPaid, pay: r.pay, pfWages: r.pfWages, employeeEpf: r.employeeEpf, employerEps: r.employerEps, employerEpf: r.employerEpf, edli: r.edli, admin: r.admin })),
    };
    ECRS().push(rec);
    save(); toast(`ECR filed and challan ${rec.challanNo} paid (practice) — ${fmtINR(rec.total)}`);
    refresh();
  });
  root.querySelector('[data-print-ecr]')?.addEventListener('click', () => {
    const rec = ECRS().find((r) => r.establishmentId === est.id && r.month === month);
    if (!rec) return;
    printView(`ECR ${monthLabel(month)} — ${est.name}`, `<div class="box"><h1>Electronic Challan cum Return (ECR)</h1><p class="muted">Practice summary — not an EPFO filing</p>
      <table><tbody><tr><th>Establishment</th><td>${esc(est.name)}</td><th>PF Code</th><td>${esc(est.pfCode)}</td></tr>
      <tr><th>Wage month</th><td>${esc(monthLabel(month))}</td><th>Challan</th><td>${esc(rec.challanNo)}</td></tr></tbody></table>
      <table><thead><tr><th>Member</th><th>UAN</th><th>EPF wages</th><th>EPF employee</th><th>EPS</th><th>EPF employer</th></tr></thead><tbody>
      ${rec.lines.map((l) => `<tr><td>${esc(l.name)}</td><td>${esc(l.uan)}</td><td>${fmtINR(l.pfWages)}</td><td>${fmtINR(l.employeeEpf)}</td><td>${fmtINR(l.employerEps)}</td><td>${fmtINR(l.employerEpf)}</td></tr>`).join('')}
      <tr><th colspan="2">Total challan</th><th colspan="4">${fmtINR(rec.total)}</th></tr></tbody></table></div>`);
  });
}

// ---------------------------------------------------------------------------
// ESI contribution
// ---------------------------------------------------------------------------
function esiPage(params, est, month) {
  const existing = ESIS().find((r) => r.establishmentId === est.id && r.month === month);
  const list = empOf(est.id);
  const due = nextMonth15(month);
  const rows = (existing ? existing.lines : list.map((e) => {
    const r = calcEmp(e, month);
    return { empId: e.id, name: e.name, esiNumber: e.esiNumber, daysPaid: r.paidDays, daysNotPaid: r.daysNotPaid, ...r };
  }));
  const covered = rows.filter((r) => r.esiCovered);
  const excluded = rows.filter((r) => !r.esiCovered);
  const tot = {
    wages: round2(covered.reduce((s, r) => s + r.esiWages, 0)),
    employee: round2(covered.reduce((s, r) => s + r.esiEmployee, 0)),
    employer: round2(covered.reduce((s, r) => s + r.esiEmployer, 0)),
  };
  tot.total = round2(tot.employee + tot.employer);
  const filed = Boolean(existing);
  const selector = `<form id="esi-pick" class="card"><div class="form-grid three">
      <div class="field"><label>Establishment</label><select name="e">${ESTS().map((x) => `<option value="${esc(x.id)}" ${x.id === est.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Wage Month</label><select name="month">${MONTHS_2026.map(([k, label]) => `<option value="${k}" ${k === month ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></div>
      <div class="field" style="justify-content:flex-end"><button class="btn ghost" type="submit">Open month</button></div>
    </div>
    <p class="muted small" style="margin:8px 0 0">Type the days for which no wages were paid; the days paid and the wages follow.</p></form>`;

  const tableRows = rows.map((r) => {
    const coveredRow = r.esiCovered;
    return [`<span class="mono small">${esc(r.esiNumber || '—')}</span><br><b>${esc(r.name)}</b>`, String(r.daysPaid), fmtINR(r.esiWages),
      coveredRow ? (r.shareWaived ? '<span class="badge">Waived</span>' : fmtNum(r.esiEmployee)) : '—', coveredRow ? fmtNum(r.esiEmployer) : '—',
      filed ? String(r.daysNotPaid || 0) : `<input type="number" min="0" max="31" value="${esc(r.daysNotPaid || 0)}" data-ncp="${esc(r.empId)}" style="width:64px" aria-label="Days not paid">`,
      coveredRow ? badge('Covered') : badge('Not covered')];
  });
  if (rows.length) {
    tableRows.push([`<b>Total (covered)</b>`, '', `<b>${fmtINR(tot.wages)}</b>`, `<b>${fmtNum(tot.employee)}</b>`, `<b>${fmtNum(tot.employer)}</b>`, '', '']);
  }

  const body = `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">PF / ESI › ESI › ${esc(monthLabel(month))}</div>
      <h2 style="margin-bottom:4px">ESI Contribution · ${esc(monthLabel(month))}</h2><p>Monthly contribution of the insured persons employed in the establishment.</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=pfesi">← PF / ESI</a></div></div>
    ${selector}
    <div class="card">
      <div class="card-title-row"><h2>${esc(est.name)}</h2>${badge(filed ? 'Paid' : 'Draft')}</div>
      ${kvRows([
    ['Establishment', esc(est.name)], ['ESI Employer Code', `<span class="mono">${esc(est.esiCode)}</span>`], ['Wage Month', esc(monthLabel(month))],
    ['Contribution Period', esc(contribPeriod(month))], ['Due Date', esc(niceDate(due))], ['Status', filed ? `Paid on ${esc(niceDate(existing.filedOn))} · Challan ${esc(existing.challanNo)}` : 'Draft'],
  ])}
    </div>
    <div class="card">
      <div class="card-title-row"><h2>Monthly contribution</h2><span class="muted small">${covered.length} insured person${covered.length === 1 ? '' : 's'} covered${excluded.length ? ` · ${excluded.length} not covered` : ''}</span></div>
      ${rows.length ? table(['Insurance No. / Insured person', 'Days paid', 'Wages (₹)', 'Employee 0.75% (₹)', 'Employer 3.25% (₹)', 'Days not paid', ''], tableRows)
    : emptyState('No employees in this establishment yet. Add the employees with their pay from the PF / ESI home.', `<a class="btn" href="#training?tab=pfesi">← PF / ESI</a>`)}
      <p class="muted small" style="margin-top:8px">Coverage is wages up to ₹21,000 a month (₹25,000 for a person with disability). The employee's share is waived where the daily average wage is up to ₹176. Shares are rounded up to the next rupee.</p>
    </div>
    <div class="card calc-box">
      <h3>${filed ? 'Contribution paid' : 'Challan'}</h3>
      ${kvRows([['ESI wages (covered)', fmtINR(tot.wages)], ['Employee share 0.75%', fmtINR(tot.employee)], ['Employer share 3.25%', fmtINR(tot.employer)], ['<b>Total challan</b>', `<b>${fmtINR(tot.total)}</b>`]])}
      ${filed ? `<div class="inline-note ok-note" style="margin-top:10px">Contribution submitted on ${esc(niceDate(existing.filedOn))} · Challan <b class="mono">${esc(existing.challanNo)}</b></div>
        <div class="toolbar" style="margin-top:10px"><button class="btn ghost" data-print-esi>Print summary</button></div>`
    : `<div class="toolbar" style="margin-top:12px"><button class="btn" data-file-esi ${rows.length ? '' : 'disabled'}>Submit Contribution</button></div>
        <p class="hint" style="margin-top:8px">A dummy ESIC challan is generated and marked paid.</p>`}
    </div>`;
  return { html: trainingShell(params, 'ESI Contribution', body, { active: 'pfesi' }), totals: tot, rows, covered, filed };
}

function mountEsi(root, params) {
  const pick = $('#esi-pick', root);
  if (pick) {
    pick.querySelector('[name=e]').addEventListener('change', () => pick.requestSubmit());
    pick.querySelector('[name=month]').addEventListener('change', () => pick.requestSubmit());
    pick.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = formObject(pick);
      go(`#training?tab=pfesi&view=esi&e=${encodeURIComponent(d.e)}&month=${encodeURIComponent(d.month)}`);
    });
  }
  const est = activeEst(params);
  const month = activeMonth(params);
  if (!est) return;
  $$('[data-ncp]', root).forEach((inp) => inp.addEventListener('change', () => {
    const emp = EMPS().find((x) => x.id === inp.dataset.ncp);
    if (!emp) return;
    emp.daysNotPaid = Math.max(0, Math.min(emp.daysInMonth || 30, Math.round(numVal(inp.value, 0))));
    save(); refresh();
  }));
  root.querySelector('[data-file-esi]')?.addEventListener('click', () => {
    const list = empOf(est.id);
    if (!list.length) { toast('Add employees first'); return; }
    if (ESIS().some((r) => r.establishmentId === est.id && r.month === month)) { refresh(); return; }
    const { totals, rows } = esiPage(params, est, month);
    const covered = rows.filter((r) => r.esiCovered);
    if (!covered.length) { toast('No employee is covered under ESI for this month — nothing to pay'); return; }
    const rec = {
      id: dummyRef('esi_', 8), establishmentId: est.id, month, status: 'Paid', filedOn: todayISO(),
      employeeCount: covered.length, wages: totals.wages, employee: totals.employee, employer: totals.employer,
      total: totals.total, challanNo: `ESI${digits(10)}`,
      lines: rows.map((r) => ({ empId: r.empId, name: r.name, esiNumber: r.esiNumber, daysPaid: r.daysPaid, daysNotPaid: r.daysNotPaid, wages: r.esiWages, esiEmployee: r.esiEmployee, esiEmployer: r.esiEmployer, esiCovered: r.esiCovered, shareWaived: r.shareWaived })),
    };
    ESIS().push(rec);
    save(); toast(`ESI contribution paid (practice) — challan ${rec.challanNo}, ${fmtINR(rec.total)}`);
    refresh();
  });
  root.querySelector('[data-print-esi]')?.addEventListener('click', () => {
    const rec = ESIS().find((r) => r.establishmentId === est.id && r.month === month);
    if (!rec) return;
    printView(`ESI ${monthLabel(month)} — ${est.name}`, `<div class="box"><h1>ESI Contribution — ${esc(monthLabel(month))}</h1><p class="muted">Practice summary — not an ESIC filing</p>
      <table><tbody><tr><th>Establishment</th><td>${esc(est.name)}</td><th>ESI code</th><td>${esc(est.esiCode)}</td></tr>
      <tr><th>Wage month</th><td>${esc(monthLabel(month))}</td><th>Challan</th><td>${esc(rec.challanNo)}</td></tr></tbody></table>
      <table><thead><tr><th>Insured person</th><th>Insurance No.</th><th>Days paid</th><th>Wages</th><th>Employee</th><th>Employer</th></tr></thead><tbody>
      ${rec.lines.filter((l) => l.esiCovered).map((l) => `<tr><td>${esc(l.name)}</td><td>${esc(l.esiNumber || '')}</td><td>${l.daysPaid}</td><td>${fmtINR(l.wages)}</td><td>${fmtINR(l.esiEmployee)}</td><td>${fmtINR(l.esiEmployer)}</td></tr>`).join('')}
      <tr><th colspan="3">Total</th><th>${fmtINR(rec.wages)}</th><th>${fmtINR(rec.employee)}</th><th>${fmtINR(rec.employer)}</th></tr></tbody></table></div>`);
  });
}

export function pfesiPage(params) {
  ensureArrays();
  const view = params.get('view');
  if (view === 'ecr') {
    const est = activeEst(params);
    if (!est) return { html: trainingShell(params, 'PF Return (ECR)', `<div class="card">${emptyState('No establishment registered yet. Register the establishment first: the PF return is kept under it.', '<a class="btn" href="#training?tab=pfesi">← PF / ESI</a>')}</div>`, { active: 'pfesi' }) };
    const page = ecrPage(params, est, activeMonth(params));
    return { html: page.html, mount: (root) => mountEcr(root, params) };
  }
  if (view === 'esi') {
    const est = activeEst(params);
    if (!est) return { html: trainingShell(params, 'ESI Contribution', `<div class="card">${emptyState('No establishment registered yet. Register the establishment first: the ESI contribution is kept under it.', '<a class="btn" href="#training?tab=pfesi">← PF / ESI</a>')}</div>`, { active: 'pfesi' }) };
    const page = esiPage(params, est, activeMonth(params));
    return { html: page.html, mount: (root) => mountEsi(root, params) };
  }
  return { html: dashboard(params), mount: mountDashboard };
}
