import { state, save } from '../store.js';
import {
  computeItr, round2, num, fmtINR, fmtNum, todayISO, niceDate, ceilRupee,
} from '../calc.js';
import {
  esc, $, $$, badge, table, showModal, closeModal, confirmDialog, toast, formObject, printView,
} from '../ui.js';
import {
  refresh, go, stateOptions, stateCodeOf, stateCapital, dummyPAN, dummyRef, digits, trainingShell, kvRows,
  ensureArrays, PAN_RE, todayLong, addMonthsISO,
} from './common.js';
import { portalShell } from './portal.js';
import { ITR_FORM_CODES, formSchema, validateItrData, suggestItrForm } from './itr-schema.js';
import {
  ensureItrData, computeItrReturn, syncItrRecord, linkableChallans, applyLinkedChallan,
  canFileItr, makeAcknowledgement,
} from './itr-calc.js';

trainTabInit();
function trainTabInit() { ensureArrays(); }

const ITR_FORMS = ITR_FORM_CODES;
const AYS = ['2026-27', '2025-26'];
const TAXPAYER_TYPES = ['Individual', 'HUF', 'Firm', 'LLP', 'Company', 'Trust/AOP/Other'];

// ---------------------------------------------------------------------------
// Pure taxpayer helpers (also unit-tested)
// ---------------------------------------------------------------------------
export function taxpayerName(tp = {}) {
  const t = tp && typeof tp === 'object' ? tp : {};
  if (t.entityName && String(t.entityName).trim()) return String(t.entityName).trim();
  const full = `${t.firstName || ''} ${t.lastName || ''}`.trim();
  if (full) return full;
  if (t.name && String(t.name).trim()) return String(t.name).trim();
  return '';
}

export function taxpayerInitials(tp = {}) {
  const name = taxpayerName(tp);
  if (!name) return 'TP';
  const words = name.split(/\s+/).filter(Boolean);
  return (words.length === 1 ? words[0].slice(0, 2) : `${words[0][0]}${words[1][0]}`).toUpperCase();
}

export function taxpayerKindLabel(tp = {}) {
  const t = tp && typeof tp === 'object' ? tp : {};
  return TAXPAYER_TYPES.includes(t.taxpayerType) ? t.taxpayerType : 'Individual';
}

function taxpayerIsIndividual(tp = {}) {
  const type = taxpayerKindLabel(tp);
  return type === 'Individual' || type === 'HUF';
}

export function registerTaxpayerFromForm(d = {}, existing = []) {
  const data = d && typeof d === 'object' ? d : {};
  const list = Array.isArray(existing) ? existing : [];
  const errors = [];
  const taxpayerType = TAXPAYER_TYPES.includes(data.taxpayerType) ? data.taxpayerType : 'Individual';
  const individual = taxpayerType === 'Individual';
  const pan = String(data.pan || '').trim().toUpperCase();
  if (!PAN_RE.test(pan)) errors.push('PAN must be 10 characters like AAAPA9999A');
  if (list.some((t) => String(t?.pan || '').toUpperCase() === pan && pan)) errors.push('A taxpayer with this PAN is already registered');
  const mobile = String(data.mobile || '').trim();
  if (!/^[6-9]\d{9}$/.test(mobile)) errors.push('Mobile number must be a 10-digit number starting with 6-9');
  const email = String(data.email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Enter a valid email address');
  const pincode = String(data.pincode || '').trim();
  if (!/^\d{6}$/.test(pincode)) errors.push('PIN Code must be 6 digits');
  const entityName = String(data.entityName || '').trim();
  const firstName = String(data.firstName || '').trim();
  const lastName = String(data.lastName || '').trim();
  const dob = String(data.dob || '').trim();
  if (individual) {
    if (!firstName && !lastName) errors.push('Enter the name');
    if (!dob) errors.push('Date of birth is required');
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number.isNaN(new Date(`${dob}T00:00:00`).getTime())) errors.push('Date of birth must be a valid date');
  } else {
    if (!entityName) errors.push('Entity name is required');
  }
  const taxpayer = {
    id: data.id || dummyRef('tp_', 8), pan, taxpayerType,
    firstName: individual ? firstName : '', lastName: individual ? lastName : '',
    entityName: individual ? '' : entityName,
    dob: individual ? dob : '',
    incorporationDate: individual ? '' : String(data.incorporationDate || '').trim(),
    gender: individual ? (data.gender || 'Male') : '',
    residentialStatus: data.residentialStatus || 'Resident',
    mobile, email,
    address: String(data.address || '').trim(), city: String(data.city || '').trim(),
    state: data.state || 'Telangana', pincode,
    createdOn: data.createdOn || todayISO(),
  };
  return { ok: errors.length === 0, errors, taxpayer: errors.length ? null : taxpayer };
}

// Returns '' when the form is allowed for the taxpayer and facts; otherwise a
// clear reason to show in the File Return modal.
export function formEligibilityError(tp = {}, form = 'ITR-1', flags = {}) {
  const type = taxpayerKindLabel(tp);
  const f = flags && typeof flags === 'object' ? flags : {};
  const individual = type === 'Individual' || type === 'HUF';
  if (!ITR_FORM_CODES.includes(form)) return 'Choose a valid ITR form (ITR-1 to ITR-7).';
  if (!individual) {
    if (type === 'Firm' || type === 'LLP') {
      return form === 'ITR-5' ? '' : `${type} taxpayers file ITR-5, not ${form}.`;
    }
    if (type === 'Company') {
      return form === 'ITR-6' ? '' : `A company files ITR-6, not ${form}.`;
    }
    // Trust/AOP/Other
    return form === 'ITR-7' ? '' : `${type} taxpayers file ITR-7, not ${form}.`;
  }
  if (form === 'ITR-5' || form === 'ITR-6' || form === 'ITR-7') {
    return `Individuals and HUFs do not file ${form}.`;
  }
  if (form === 'ITR-1') {
    if (f.business || f.presumptive) return 'ITR-1 does not allow business or profession income. Choose ITR-3 or ITR-4.';
    if (f.nonResident) return 'A non-resident cannot use ITR-1; choose ITR-2 or ITR-3.';
    if (f.otherCapitalGains) return 'Capital gains other than section 112A LTCG up to ₹1.25 lakh need ITR-2.';
    if (f.moreThanOneHouse) return 'More than one house property needs ITR-2.';
    if (f.foreignAssets || f.director || f.unlistedShares) return 'Foreign assets, directorship or unlisted shares need ITR-2.';
  }
  if (form === 'ITR-4') {
    if (f.nonResident) return 'A non-resident cannot file ITR-4; choose ITR-3.';
    if (f.business && !f.presumptive) return 'ITR-4 is only for presumptive business or profession (44AD, 44ADA, 44AE). Regular books need ITR-3.';
    if (!f.presumptive && f.profession && !f.business) return 'ITR-4 business fields expect presumptive income under 44AD / 44ADA / 44AE.';
  }
  if ((form === 'ITR-2' || form === 'ITR-4') && f.business && !f.presumptive) {
    return `${form} does not allow regular business income; choose ITR-3.`;
  }
  return '';
}

function taxpayerOptionLabel(tp) {
  return `${tp.pan} — ${taxpayerName(tp)}`;
}
const TAXPAYERS = () => state.training.taxpayers;
const ITRS = () => state.training.itrs;
const CHALLANS = () => state.training.itrChallans;

export function panNameOf(pan) {
  const tp = TAXPAYERS().find((t) => t.pan === pan);
  return tp ? taxpayerName(tp) : '';
}

function ageFromDob(dob) {
  if (!dob) return 36;
  const d = new Date(dob + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return 36;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age -= 1;
  return Math.max(0, age);
}

export function defaultIncome(tp = {}, form = 'ITR-1') {
  return {
    grossSalary: 0, exemptAllowances: 0, profTax: 0, housePropertyIncome: 0, businessIncome: 0,
    capitalGains: 0, savingsInterest: 0, depositInterest: 0, otherIncome: 0, chapterVia: 0,
    npsEmployer: 0, age: ageFromDob(tp.dob), tdsSalary: 0, tdsOther: 0, advanceTax: 0, selfAssessment: 0,
  };
}

// ---------------------------------------------------------------------------
// Register a taxpayer (individual)
// ---------------------------------------------------------------------------
export function openRegisterModal(onDone) {
  showModal({
    title: 'Register: Taxpayer', wide: true,
    body: `<p class="small muted" style="margin-top:0">The PAN is the user ID on the e-filing portal. Everything here is a practice record kept in this browser.</p>
      <form id="tp-form" autocomplete="off">
        <div class="form-grid three">
          <div class="field"><label class="req" for="tp-type">Taxpayer type</label>
            <select name="taxpayerType" id="tp-type">${TAXPAYER_TYPES.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}</select></div>
          <div class="field"><label class="req" for="tp-pan">PAN</label><input id="tp-pan" name="pan" maxlength="10" placeholder="AAAPA9999A" style="text-transform:uppercase" required></div>
          <div class="field" data-kind="individual"><label class="req" for="tp-last">Last Name / Surname</label><input id="tp-last" name="lastName"></div>
          <div class="field" data-kind="individual"><label for="tp-first">First Name</label><input id="tp-first" name="firstName"></div>
          <div class="field" data-kind="individual"><label for="tp-dob">Date of Birth</label><input id="tp-dob" name="dob" type="date"></div>
          <div class="field" data-kind="individual"><label for="tp-gender">Gender</label><select id="tp-gender" name="gender"><option>Male</option><option>Female</option><option>Transgender</option></select></div>
          <div class="field full" data-kind="entity" hidden><label class="req" for="tp-entity">Entity / firm / company / trust name</label><input id="tp-entity" name="entityName"></div>
          <div class="field" data-kind="entity" hidden><label for="tp-inc">Date of incorporation / formation (optional)</label><input id="tp-inc" name="incorporationDate" type="date"></div>
          <div class="field"><label class="req" for="tp-mobile">Primary Mobile Number</label><input id="tp-mobile" name="mobile" maxlength="10" inputmode="numeric" required></div>
          <div class="field"><label class="req" for="tp-email">Primary Email ID</label><input id="tp-email" name="email" type="email" required></div>
          <div class="field"><label for="tp-status">Residential Status</label><select id="tp-status" name="residentialStatus"><option>Resident</option><option>Non-Resident</option></select></div>
          <div class="field"><label for="tp-state">State</label><select id="tp-state" name="state">${stateOptions(state.company.state)}</select></div>
          <div class="field full"><label for="tp-address">Flat / Door / Building</label><input id="tp-address" name="address"></div>
          <div class="field"><label for="tp-city">Town / City / District</label><input id="tp-city" name="city" value="${esc(stateCapital(state.company.state))}"></div>
          <div class="field"><label class="req" for="tp-pin">PIN Code</label><input id="tp-pin" name="pincode" maxlength="6" value="500001" required></div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn ghost" data-gen-pan>Generate a dummy PAN</button>
          <button type="button" class="btn ghost" data-close-modal>Cancel</button>
          <button class="btn">Register</button>
        </div>
      </form>`,
    onMount(m) {
      const f = $('#tp-form', m);
      const typeSel = f.taxpayerType;
      const syncKind = () => {
        const nonIndividual = typeSel.value !== 'Individual';
        $$('[data-kind=individual]', m).forEach((el) => { el.hidden = nonIndividual; });
        $$('[data-kind=entity]', m).forEach((el) => { el.hidden = !nonIndividual; });
      };
      typeSel.addEventListener('change', syncKind);
      syncKind();
      m.querySelector('[data-gen-pan]').addEventListener('click', () => { f.pan.value = dummyPAN(TAXPAYERS()); });
      m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = formObject(f);
        const res = registerTaxpayerFromForm(d, TAXPAYERS());
        if (!res.ok) { toast(res.errors[0] || 'Check the details'); return; }
        TAXPAYERS().push(res.taxpayer);
        save(); closeModal(); toast(`Taxpayer registered — ${res.taxpayer.pan}`);
        onDone ? onDone(res.taxpayer) : refresh();
      });
    },
  });
}

// ---------------------------------------------------------------------------
// e-Pay Tax — challan 280
// ---------------------------------------------------------------------------
export function openEpayModal({ taxpayer, ay = '2026-27', presetAmount = 0, presetTax = null, presetInterest = 0, kind = 'Self-Assessment Tax (300)', onPaid, title = 'e-Pay Tax — Income Tax' } = {}) {
  const tp = taxpayer || TAXPAYERS()[0];
  if (!tp) { openRegisterModal(); return; }
  const taxPreset = presetTax != null ? round2(presetTax) : (presetAmount ? ceilRupee(presetAmount) : 0);
  const interestPreset = round2(presetInterest || 0);
  const totalPreset = round2(taxPreset + interestPreset);
  showModal({
    title, wide: true,
    body: `<p class="small muted" style="margin-top:0">Challan ITNS 280 · dummy challan in this browser only.</p>
      <form id="epay-form">
        <div class="form-grid three">
          <div class="field"><label class="req">PAN</label><select name="pan">${TAXPAYERS().map((t) => `<option value="${esc(t.pan)}" ${t.pan === tp.pan ? 'selected' : ''}>${esc(taxpayerOptionLabel(t))}</option>`).join('')}</select></div>
          <div class="field"><label>Name</label><input name="name" value="${esc(taxpayerName(tp))}" readonly></div>
          <div class="field"><label class="req">Assessment Year</label><select name="ay">${AYS.map((y) => `<option ${y === ay ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
          <div class="field full"><label>Nature of Payment</label><select name="kind">${['Advance Tax (100)', 'Self-Assessment Tax (300)', 'Tax on Regular Assessment (400)', 'Interest / Fee (400)'].map((k) => `<option ${k === kind ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
          <div class="field"><label>Tax</label><input name="tax" type="number" step="0.01" min="0" value="${taxPreset || ''}"></div>
          <div class="field"><label>Surcharge</label><input name="surcharge" type="number" step="0.01" min="0" value="0"></div>
          <div class="field"><label>Health &amp; Education Cess</label><input name="cess" type="number" step="0.01" min="0" value="0"></div>
          <div class="field"><label>Interest</label><input name="interest" type="number" step="0.01" min="0" value="${interestPreset || 0}"></div>
          <div class="field"><label>Fee / Others</label><input name="fee" type="number" step="0.01" min="0" value="0"></div>
          <div class="field"><label>Total</label><input name="total" readonly value="${totalPreset.toFixed(2)}"></div>
        </div>
        <p class="small muted" id="words" style="margin:8px 0 0"></p>
        <div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Pay</button></div>
      </form>`,
    onMount(m) {
      const f = $('#epay-form', m);
      const recalc = () => {
        const total = ['tax', 'surcharge', 'cess', 'interest', 'fee'].reduce((s, k) => s + num(f[k].value), 0);
        f.total.value = round2(total).toFixed(2);
        return total;
      };
      f.addEventListener('input', recalc);
      $('[data-close-modal]', m).addEventListener('click', closeModal);
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = formObject(f);
        const total = recalc();
        if (!(total > 0)) { toast('Enter an amount to pay'); return; }
        const pan = d.pan;
        const paid = CHALLANS().filter((c) => c.pan === pan && c.ay === d.ay && c.status === 'Paid');
        const ch = {
          id: dummyRef('itc_', 9), pan, name: d.name || panNameOf(pan), ay: d.ay, kind: d.kind,
          tax: round2(num(d.tax)), surcharge: round2(num(d.surcharge)), cess: round2(num(d.cess)),
          interest: round2(num(d.interest)), fee: round2(num(d.fee)), total: round2(total),
          challanNo: `280${digits(12)}`, bsrCode: `${digits(7)}`, challanDate: todayISO(), serialNo: digits(5),
          paidOn: todayISO(), status: 'Paid', ref: `ITNS280${digits(12)}`, used: false,
        };
        CHALLANS().push(ch);
        save(); closeModal();
        toast(`Challan ${ch.challanNo} paid (practice) — ${fmtINR(ch.total)}`);
        if (onPaid) onPaid(ch); else refresh();
      });
    },
  });
}

export function openEpayPage(params) {
  ensureArrays();
  const tps = TAXPAYERS();
  const actions = `<button class="btn" data-new-challan>+ New Payment</button>`;
  if (!tps.length) {
    return portalShell({
      portal: 'it', params, title: 'e-Pay Tax', eyebrow: 'e-File › e-Pay Tax', active: 'pay', actions,
      body: `<div class="portal-card">
        <h2 style="margin-top:0">e-Pay Tax</h2>
        <p>Tax is paid under a PAN. Register a taxpayer first.</p>
        <div class="toolbar"><button class="btn" data-reg-tp>Register</button><a class="btn ghost" href="#it-portal">← Income Tax Portal</a></div>
      </div>`,
    });
  }
  const rows = CHALLANS().map((c) => [esc(c.pan), esc(c.name), esc(c.ay), esc((c.kind || '').replace(/ \(.*/, '')), fmtINR(c.total), esc(c.challanNo), niceDate(c.paidOn), badge(c.status),
    `<button class="btn xs ghost" data-print-ch="${esc(c.id)}">Challan</button>`]);
  return portalShell({
    portal: 'it', params, title: 'e-Pay Tax', eyebrow: 'e-File › e-Pay Tax', active: 'pay', actions,
    body: `<div class="portal-card">
      <div class="card-title-row"><h2>Challans paid</h2><span class="muted small">${CHALLANS().length} challan${CHALLANS().length === 1 ? '' : 's'}</span></div>
      ${table(['PAN', 'Name', 'A.Y.', 'Nature', 'Amount', 'Challan No.', 'Paid on', 'Status', ''], rows, 'No tax paid yet. Press “New Payment” to pay by challan ITNS 280.')}
    </div>
    <div class="portal-card"><h3>How the practice e-Pay Tax works</h3>
      <p class="small muted" style="margin:6px 0 0">Enter the PAN, assessment year and the head-wise amount. BSR code, challan serial number and date are generated as dummy values. The challan can be fetched into the “Tax Paid” step of an ITR for the same PAN and assessment year.</p></div>`,
  });
}

export function mountEpay(root, params) {
  $$('[data-reg-tp]', root).forEach((reg) => reg.addEventListener('click', () => openRegisterModal()));
  $('[data-new-challan]', root)?.addEventListener('click', () => openEpayModal({ ay: '2026-27' }));
  $$('[data-print-ch]', root).forEach((b) => b.addEventListener('click', () => {
    const c = CHALLANS().find((x) => x.id === b.dataset.printCh);
    if (!c) return;
    printView(`Challan ${c.challanNo}`, `<div class="box"><h1>Income Tax Payment Challan — ITNS 280</h1>
      <p class="muted">Practice challan — not a government receipt</p>
      <table><tbody>
        <tr><th>PAN</th><td>${esc(c.pan)}</td><th>Name</th><td>${esc(c.name)}</td></tr>
        <tr><th>Assessment Year</th><td>${esc(c.ay)}</td><th>Nature</th><td>${esc(c.kind)}</td></tr>
        <tr><th>Tax</th><td>${fmtINR(c.tax)}</td><th>Surcharge</th><td>${fmtINR(c.surcharge)}</td></tr>
        <tr><th>Cess</th><td>${fmtINR(c.cess)}</td><th>Interest</th><td>${fmtINR(c.interest)}</td></tr>
        <tr><th>Fee</th><td>${fmtINR(c.fee)}</td><th>Total</th><td><b>${fmtINR(c.total)}</b></td></tr>
        <tr><th>Challan No.</th><td>${esc(c.challanNo)}</td><th>Paid on</th><td>${esc(niceDate(c.paidOn))}</td></tr>
        <tr><th>BSR code</th><td>${esc(c.bsrCode)}</td><th>Challan date</th><td>${esc(niceDate(c.challanDate))}</td></tr>
        <tr><th>Serial No.</th><td>${esc(c.serialNo)}</td><th>Reference</th><td>${esc(c.ref)}</td></tr>
      </tbody></table></div>`);
  }));
}

// ---------------------------------------------------------------------------
// Which ITR form helper
// ---------------------------------------------------------------------------
export function openWhichItrModal() {
  showModal({
    title: 'Which ITR form do I file?', wide: true,
    body: `<p class="small" style="margin-top:0">Guided helper for assessment year 2026-27 (practice). Choose the taxpayer type and tick what applies:</p>
      <div class="form-grid three">
        <div class="field"><label for="which-type">Taxpayer type</label>
          <select id="which-type" name="entityType"><option>Individual</option><option>HUF</option><option>Firm</option><option>LLP</option><option>Company</option><option>Trust/AOP/Other</option></select></div>
      </div>
      <div class="checklist" style="margin-top:8px">
        <label class="check"><input type="checkbox" name="nonResident"> Non-resident or resident but not ordinarily resident</label>
        <label class="check"><input type="checkbox" name="businessIncome"> Business or profession income under regular books (or partner remuneration)</label>
        <label class="check"><input type="checkbox" name="presumptive44AD"> Presumptive business under section 44AD</label>
        <label class="check"><input type="checkbox" name="presumptive44ADA"> Presumptive profession under section 44ADA</label>
        <label class="check"><input type="checkbox" name="presumptive44AE"> Presumptive goods vehicles under section 44AE</label>
        <label class="check"><input type="checkbox" name="foreignAssets"> Foreign assets or foreign income</label>
        <label class="check"><input type="checkbox" name="director"> Director of a company or holds unlisted equity shares</label>
        <label class="check"><input type="checkbox" name="moreThanOneHouse"> More than one house property</label>
        <label class="check"><input type="checkbox" name="otherCapitalGains"> Capital gains other than section 112A LTCG up to ₹1.25 lakh</label>
        <label class="check"><input type="checkbox" name="bigIncome"> Total income above ₹50 lakh</label>
        <label class="check"><input type="checkbox" name="agricultural"> Agricultural income above ₹5,000</label>
      </div>
      <div class="calc-box" style="position:static;margin-top:14px" id="which-out" aria-live="polite"></div>
      <div class="form-actions"><a class="btn ghost" href="#it-portal?view=list" data-close-modal>File via portal</a><button class="btn" data-close-modal>Close</button></div>`,
    onMount(m) {
      const out = $('#which-out', m);
      const typeSel = $('#which-type', m);
      const calc = () => {
        const v = { entityType: typeSel.value };
        $$('input[type=checkbox]', m).forEach((c) => { v[c.name] = c.checked; });
        const isIndividual = typeSel.value === 'Individual' || typeSel.value === 'HUF';
        const answers = isIndividual ? {
          residential: v.nonResident ? 'Non-Resident' : 'Resident',
          businessIncome: v.businessIncome ? 1 : 0,
          presumptive44AD: v.presumptive44AD,
          presumptive44ADA: v.presumptive44ADA,
          presumptive44AE: v.presumptive44AE,
          houseProperties: v.moreThanOneHouse ? 2 : 0,
          otherCapitalGains: v.otherCapitalGains ? 1 : 0,
          foreignAssets: v.foreignAssets,
          director: v.director,
          unlistedShares: v.director,
          agriculturalIncome: v.agricultural ? 10000 : 0,
          income: v.bigIncome ? 6000000 : 0,
          turnover44AD: v.presumptive44AD ? 10000000 : 0,
          receipts44ADA: v.presumptive44ADA ? 6000000 : 0,
          goodsVehicles: v.presumptive44AE ? 2 : 0,
        } : { entityType: typeSel.value };
        const res = suggestItrForm(answers);
        const schema = formSchema(res.form);
        out.innerHTML = `<div class="eyebrow">Suggested form</div>
          <div class="value" style="font-size:24px;font-weight:700">${esc(res.form)}</div>
          <p class="small" style="margin:6px 0 0"><b>${esc(schema?.title || res.form)}</b> — ${esc(schema?.eligibilitySummary || '')}</p>
          <ul class="small" style="margin:8px 0 0 18px">${res.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
          ${res.warnings.length ? `<p class="small muted" style="margin:6px 0 0">${res.warnings.map((w) => esc(w)).join(' ')}</p>` : ''}
          <div class="toolbar" style="margin-top:10px"><a class="btn sm" href="#itr-utility?form=${encodeURIComponent(res.form)}&new=1">Open ${esc(res.form)} in ITR Utility</a></div>`;
      };
      m.addEventListener('change', calc);
      calc();
      $$('[data-close-modal]', m).forEach((b) => b.addEventListener('click', (e) => { if (b.tagName === 'BUTTON') { e.preventDefault(); closeModal(); } }));
    },
  });
}

// ---------------------------------------------------------------------------
// ITR wizard
// ---------------------------------------------------------------------------
function getItr(id) { return ITRS().find((r) => r.id === id) || null; }

function stepNumber(params, itr) {
  const s = Number(params.get('step') || itr.step || 1);
  return Math.min(5, Math.max(1, Number.isFinite(s) ? s : 1));
}

function visibleFields(itr) {
  const form = itr.form;
  return {
    business: form === 'ITR-3' || form === 'ITR-4',
    capitalGains: form === 'ITR-2' || form === 'ITR-3',
    houseProperty: form !== 'ITR-1' ? true : true,
  };
}

function updateItrFromForm(itr, form, step) {
  const d = formObject(form);
  const inc = itr.income;
  const numeric = ['grossSalary', 'exemptAllowances', 'profTax', 'housePropertyIncome', 'businessIncome', 'capitalGains',
    'savingsInterest', 'depositInterest', 'otherIncome', 'chapterVia', 'npsEmployer', 'tdsSalary', 'tdsOther',
    'advanceTax', 'selfAssessment'];
  if (step === 1) {
    itr.personal = {
      ...(itr.personal || {}), name: (d.name || '').trim(), pan: (d.pan || '').trim().toUpperCase(),
      dob: d.dob || '', mobile: d.mobile || '', email: d.email || '', address: d.address || '',
      employment: d.employment || 'Others', section: d.section || '139(1) - On or before due date',
    };
    if (itr.personal.dob) inc.age = ageFromDob(itr.personal.dob);
    const tp = TAXPAYERS().find((t) => t.pan === itr.taxpayerId);
    if (tp) {
      tp.firstName = itr.personal.name.split(' ')[0] || tp.firstName;
      tp.lastName = itr.personal.name.split(' ').slice(1).join(' ') || tp.lastName;
      tp.mobile = itr.personal.mobile || tp.mobile;
      tp.email = itr.personal.email || tp.email;
    }
  } else {
    for (const k of numeric) if (d[k] !== undefined) inc[k] = Math.max(0, num(d[k]));
    if (step === 3) inc.age = num(d.age ?? inc.age);
  }
  itr.step = step;
  itr.status = 'Draft';
}

function regimeName(r) { return r === 'old' ? 'Old tax regime' : 'New tax regime (section 115BAC)'; }

function itrResult(itr) { return computeItr({ ...itr.income, age: itr.income.age ?? 36 }); }

function computeReview(itr, extra = {}) {
  ensureItrData(itr);
  return computeItrReturn(itr.form || 'ITR-1', itr.data, {
    challans: CHALLANS(), __itr: itr, asOfDate: '2026-12-31', ...extra,
  });
}

function challanTaxPart(ch) { return round2(num(ch.tax) + num(ch.surcharge) + num(ch.cess)); }

function payNowOptions(itr) {
  const comp = computeReview(itr);
  const r = (comp.regimeComparison && comp.regimeComparison[itr.regime === 'old' ? 'old' : 'new']) || {};
  const taxDue = round2(Math.max(0, (comp.tax?.totalTax || 0) - (comp.taxesPaid?.total || 0)));
  const interest = (comp.tax?.interest234B || 0);
  return {
    taxpayer: TAXPAYERS().find((t) => t.pan === itr.pan), ay: itr.ay,
    presetAmount: comp.payable || 0,
    presetTax: round2(Math.min(taxDue, comp.payable || 0)),
    presetInterest: round2(Math.min(interest, comp.payable || 0)),
  };
}

function linkChallanToItr(itr, ch) {
  if (!ch) return;
  if (ch.itrId && ch.itrId !== itr.id) { toast('That challan is already linked to another return'); return; }
  applyLinkedChallan(itr, ch);
  syncItrRecord(itr, computeReview(itr));
  itr.updatedAt = new Date().toISOString();
  save(); closeModal();
  toast(`Challan ${ch.challanNo} linked — ${fmtINR(challanTaxPart(ch))} tax credit (practice)`);
  refresh();
}

function creditChallan(itr, ch) {
  itr.income.selfAssessment = round2(num(itr.income.selfAssessment) + challanTaxPart(ch));
  itr.challanId = ch.id;
  save(); toast(`Challan ${ch.challanNo} added — tax ${fmtINR(challanTaxPart(ch))}${num(ch.interest) ? ` and interest ${fmtINR(ch.interest)}` : ''} paid (practice)`); refresh();
}

function summaryList(itr) {
  const res = itrResult(itr);
  const r = itr.regime === 'old' ? res.old : res.new;
  const paid = r.taxesPaid;
  const items = [
    ['1. Personal Information', itr.personal?.name ? 'Completed' : 'Pending'],
    ['2. Gross Total Income', r.grossTotalIncome ? fmtINR(r.grossTotalIncome) : '₹ 0.00', 'Pending'],
    ['3. Total Deductions', fmtINR(r.deductions), 'Pending'],
    ['4. Tax Paid', fmtINR(paid), 'Pending'],
    ['5. Total Tax Liability', fmtINR(r.totalLiability), 'Pending'],
  ];
  return `<div class="card"><div class="card-title-row"><h2>Return Summary</h2><span class="muted small">${esc(itr.form)} · ${esc(regimeName(itr.regime))}</span></div>
    <div class="checklist">${items.map(([label, value], i) => `<div class="between" style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)">
      <span class="small">${esc(label)}<br><span class="muted">${esc(value)}</span></span>
      <span>${i + 1 < stepNumber(new URLSearchParams(location.hash.split('?')[1] || ''), itr) ? '<span class="badge ok">Done</span>' : i + 1 === stepNumber(new URLSearchParams(location.hash.split('?')[1] || ''), itr) ? '<span class="badge warn">In progress</span>' : '<span class="badge">Pending</span>'}</span></div>`).join('')}</div>
    <div class="section-sep"></div>
    ${kvRows([
    ['Gross total income', fmtINR(r.grossTotalIncome)], ['Deductions', fmtINR(r.deductions)],
    ['Total income (rounded)', fmtINR(r.totalIncome)], ['Tax before rebate', fmtINR(r.taxBeforeRebate)],
    ['Rebate', fmtINR(r.rebate)], ['Cess (4%)', fmtINR(r.cess)], ['Total tax liability', `<b>${fmtINR(r.totalLiability)}</b>`],
    [r.payable > 0 ? 'Tax payable' : 'Refund', `<b>${fmtINR(r.payable > 0 ? r.payable : r.refund)}</b>`],
  ])}</div>`;
}

function step1Html(itr) {
  const p = itr.personal || {};
  return `<div class="form-grid three">
    <div class="field"><label class="req">Name</label><input name="name" value="${esc(p.name || '')}" required></div>
    <div class="field"><label class="req">PAN</label><input name="pan" value="${esc(p.pan || itr.pan)}" maxlength="10" style="text-transform:uppercase" required></div>
    <div class="field"><label class="req">Date of Birth</label><input name="dob" type="date" value="${esc(p.dob || '')}" required></div>
    <div class="field"><label>Mobile</label><input name="mobile" maxlength="10" value="${esc(p.mobile || '')}"></div>
    <div class="field"><label>Email</label><input name="email" type="email" value="${esc(p.email || '')}"></div>
    <div class="field"><label>Employment type</label><select name="employment">${['Central Government', 'State Government', 'Public Sector Undertaking', 'Pensioners', 'Others', 'Not Applicable (e.g. Family Pension)'].map((x) => `<option ${x === (p.employment || 'Others') ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="field"><label>Filing section</label><select name="section">${['139(1) - On or before due date', '139(4) - Belated', '139(5) - Revised'].map((x) => `<option ${x === (p.section || '139(1)') ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="field full"><label>Address</label><input name="address" value="${esc(p.address || '')}"></div>
  </div>
  <p class="muted small">Practice note: the return is filed by the taxpayer registered for this PAN. The details are copied to the taxpayer record when you press Proceed.</p>`;
}

function step2Html(itr) {
  const inc = itr.income;
  const vf = visibleFields(itr);
  const f = (name, label, disabled = false, hint = '') => `<div class="field"><label>${label}</label>
    <input name="${name}" type="number" step="0.01" min="0" value="${num(inc[name]) || ''}" placeholder="0" ${disabled ? 'disabled' : ''}>${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
  return `<h3>Salary</h3><div class="form-grid three">
      ${f('grossSalary', 'Gross salary')}${f('exemptAllowances', 'Exempt allowances (HRA, LTA, etc.)')}${f('profTax', 'Professional tax')}
    </div>
    <div class="section-sep"></div><h3>House property</h3><div class="form-grid three">
      ${f('housePropertyIncome', 'Income from house property (net)')}
    </div>
    ${(itr.form !== 'ITR-1' || vf.business) ? `<div class="section-sep"></div><h3>Business / profession</h3><div class="form-grid three">
      ${f('businessIncome', 'Business / professional income', !vf.business, vf.business ? '' : `${itr.form} cannot report business income — use ITR-3 or ITR-4.`)}
      ${f('capitalGains', 'Capital gains', !vf.capitalGains, vf.capitalGains ? '' : `${itr.form} cannot report capital gains — use ITR-2 or ITR-3.`)}
    </div>` : ''}
    <div class="section-sep"></div><h3>Other sources</h3><div class="form-grid three">
      ${f('savingsInterest', 'Interest from savings bank accounts')}${f('depositInterest', 'Interest on deposits / other interest')}${f('otherIncome', 'Any other income')}
    </div>
    <p class="muted small" style="margin-top:10px">Practice simplification: the income heads are the same for every form; the eligibility restrictions of ITR-1 (no business, no capital gains) and ITR-4 (presumptive business) are shown above. Detailed schedules of ITR-2, ITR-3 and ITR-4 are not modelled.</p>`;
}

function step3Html(itr) {
  const inc = itr.income;
  return `<h3>Deductions</h3>
    <div class="form-grid three">
      <div class="field"><label>Age (years)</label><input name="age" type="number" min="0" max="120" value="${num(inc.age) || 36}"><span class="hint">60+ gets a higher basic exemption; 80+ higher still (old regime).</span></div>
      <div class="field"><label>Chapter VI-A deductions (80C, 80D, 80G…)</label><input name="chapterVia" type="number" min="0" step="0.01" value="${num(inc.chapterVia) || ''}" placeholder="0"><span class="hint">Old regime only.</span></div>
      <div class="field"><label>Employer's contribution to NPS (80CCD(2))</label><input name="npsEmployer" type="number" min="0" step="0.01" value="${num(inc.npsEmployer) || ''}" placeholder="0"><span class="hint">Allowed in both regimes as modelled.</span></div>
    </div>
    <div class="inline-note" style="margin-top:12px">
      <b>New tax regime (section 115BAC):</b> standard deduction of ₹75,000 (capped at gross salary), no chapter VI-A deductions (80C, 80D, HRA exemption, etc.).
      <br><b>Old tax regime:</b> standard deduction of ₹50,000, chapter VI-A deductions as entered, and 80TTA up to ₹10,000 on savings bank interest (auto-applied on savings interest in this practice engine).
    </div>
    <p class="muted small">The practice engine does not model HRA exemption by the 10/40/50% rule, LTA exemption limits, 80CCD(1B), or each section's monetary ceiling: enter the aggregate chapter VI-A amount you want to claim.</p>`;
}

function step4Html(itr) {
  const inc = itr.income;
  const res = itrResult(itr);
  const r = itr.regime === 'old' ? res.old : res.new;
  const f = (name, label) => `<div class="field"><label>${label}</label><input name="${name}" type="number" min="0" step="0.01" value="${num(inc[name]) || ''}" placeholder="0"></div>`;
  return `<h3>Taxes already paid</h3>
    <div class="form-grid three">
      ${f('tdsSalary', 'TDS on salary (Form 16 / 24Q)')}${f('tdsOther', 'TDS on other income (26AS / Form 168)')}
      ${f('advanceTax', 'Advance tax paid')}${f('selfAssessment', 'Self-assessment tax paid (challan 280)')}
    </div>
    <div class="toolbar" style="margin-top:10px"><button type="button" class="btn ghost" data-fetch-challans>Fetch self-assessment tax from challans</button>
      <button type="button" class="btn ghost" data-pay-now>Pay tax now</button></div>
    <div class="section-sep"></div>
    <div class="inline-note">
      ${kvRows([
    ['Taxes paid as entered', fmtINR(r.taxesPaid)], ['Total tax liability', fmtINR(r.totalLiability)],
    [r.payable > 0 ? 'Balance payable' : 'Refund due', `<b>${fmtINR(r.payable > 0 ? r.payable : r.refund)}</b>`],
  ])}
    </div>
    <p class="muted small">“Fetch from challans” adds the challans paid under this PAN and assessment year. TDS is not fetched automatically here: enter the TDS from your Form 16 or Form 168 / 26AS practice statement.</p>`;
}

function comparisonTable(res) {
  const row = (label, f) => `<tr><td>${label}</td><td class="num">${f(res.new)}</td><td class="num">${f(res.old)}</td></tr>`;
  const money0 = (v) => fmtNum(v, 0);
  return `<div class="table-wrap"><table><thead><tr><th>Particulars</th><th class="num">New regime</th><th class="num">Old regime</th></tr></thead><tbody>
    ${row('Gross salary', (r) => money0(r.grossSalary))}
    ${row('Less: exempt allowances', (r) => money0(r.exemptAllowances))}
    ${row('Less: professional tax', (r) => money0(r.profTax))}
    ${row('Less: standard deduction', (r) => money0(r.stdDeduction))}
    ${row('Income from salary', (r) => money0(r.salaryIncome))}
    ${row('House property', (r) => money0(r.houseProperty))}
    ${row('Business / profession', (r) => money0(r.businessIncome))}
    ${row('Capital gains', (r) => money0(r.capitalGains))}
    ${row('Other sources', (r) => money0(r.otherSources))}
    ${row('<b>Gross total income</b>', (r) => `<b>${money0(r.grossTotalIncome)}</b>`)}
    ${row('Less: deductions', (r) => money0(r.deductions))}
    ${row('<b>Total income (rounded off u/s 288A)</b>', (r) => `<b>${money0(r.totalIncome)}</b>`)}
    ${row('Tax before rebate', (r) => money0(r.taxBeforeRebate))}
    ${row('Less: rebate (87A)', (r) => money0(r.rebate))}
    ${row('Add: health & education cess (4%)', (r) => money0(r.cess))}
    ${row('<b>Total tax liability</b>', (r) => `<b>${money0(r.totalLiability)}</b>`)}
    ${row('Add: interest u/s 234B (practice)', (r) => money0(r.interest234B))}
    ${row('Less: taxes paid', (r) => money0(r.taxesPaid))}
    ${row('<b>Payable / Refund</b>', (r) => `<b>${r.payable > 0 ? `Payable ${money0(r.payable)}` : `Refund ${money0(r.refund)}`}</b>`)}
  </tbody></table></div>`;
}

function step5Html(itr) {
  const res = itrResult(itr);
  const r = itr.regime === 'old' ? res.old : res.new;
  const filed = itr.status === 'Filed';
  const lower = res.lower;
  return `<h3>Computation of total income and tax</h3>
    <div class="pill-row" style="margin-bottom:10px">
      <span class="pill">Recommended: <b>${lower === 'new' ? 'New regime' : 'Old regime'}</b> — saves ${fmtINR(res.savings)}</span>
    </div>
    ${comparisonTable(res)}
    <div class="section-sep"></div>
    ${filed ? `
      <div class="inline-note ok-note"><b>Return filed.</b> Acknowledgement No. <b class="mono">${esc(itr.ack)}</b> · filed on ${esc(niceDate(itr.filedOn))} · e-verified by ${esc(itr.verificationMode || 'Aadhaar OTP')} on ${esc(niceDate(itr.verifiedOn))}.</div>
      ${kvRows([['Assessment year', esc(itr.ay)], ['ITR form', esc(itr.form)], ['Regime opted', esc(regimeName(itr.regimeChosen || itr.regime))],
    ['Total income', fmtINR((itr.result?.[itr.regimeChosen || itr.regime] || r).totalIncome)], ['Total tax liability', fmtINR((itr.result?.[itr.regimeChosen || itr.regime] || r).totalLiability)],
    ['Refund / payable at filing', fmtINR(itr.refundAtFiling || 0)]])}
      <div class="toolbar" style="margin-top:12px"><button type="button" class="btn ghost" data-print-ack>Print acknowledgement</button></div>
      <p class="muted small">This is a practice acknowledgement. Nothing has been filed with the Income Tax Department.</p>` : `
      <div class="inline-note ${r.payable > 0 ? 'warn-note' : 'ok-note'}">
        ${r.payable > 0 ? `<b>${fmtINR(r.payable)} is payable</b> before the return can be e-verified. Use Pay Now, then e-verify.` : r.refund > 0 ? `<b>Refund due ${fmtINR(r.refund)}.</b> e-Verify to file the return and claim it (practice).` : '<b>No tax is payable or refundable.</b> e-Verify to file the return.'}
      </div>`}
    <div class="form-grid" style="margin-top:12px">
      <div class="field"><label>Tax regime to be used for filing</label>
        <label class="check"><input type="radio" name="regimeChoice" value="new" ${itr.regime !== 'old' ? 'checked' : ''}> New tax regime (section 115BAC)</label>
        <label class="check"><input type="radio" name="regimeChoice" value="old" ${itr.regime === 'old' ? 'checked' : ''}> Old tax regime</label>
        <span class="hint">Changing the regime in this radio reloads the computation for the chosen regime. On filing the choice is recorded in the return.</span>
      </div>
    </div>
    ${!filed ? `<div class="toolbar" style="margin-top:8px">
      <button type="button" class="btn ghost" data-save-draft>Save Draft</button>
      ${r.payable > 0 ? `<button type="button" class="btn ghost" data-pay-now>Pay Now ${fmtINR(r.payable)}</button>` : ''}
      <button type="button" class="btn" data-verify>Proceed to Verification</button>
    </div>` : ''}`;
}

function verifyModal(itr, onDone) {
  showModal({
    title: 'e-Verify your return', wide: true,
    body: `<p class="small">Choose a mode to verify the practice return. All modes are dummy simulations.</p>
      <div class="checklist">
        <label class="check"><input type="radio" name="mode" value="Aadhaar OTP" checked> Aadhaar OTP</label>
        <label class="check"><input type="radio" name="mode" value="Net Banking"> Net Banking</label>
        <label class="check"><input type="radio" name="mode" value="Bank Account"> Bank Account / Demat</label>
        <label class="check"><input type="radio" name="mode" value="EVC"> Electronic Verification Code</label>
      </div>
      <div class="field" style="margin-top:10px"><label class="check"><input type="checkbox" id="decl"> I declare that this return is true and complete, and that I am filing it as a practice exercise (not on the income tax portal).</label></div>
      <div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button type="button" class="btn" data-do-verify>e-Verify and Submit</button></div>`,
    onMount(m) {
      m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
      m.querySelector('[data-do-verify]').addEventListener('click', () => {
        if (!$('#decl', m).checked) { toast('Tick the declaration first'); return; }
        const mode = $('input[name=mode]:checked', m)?.value || 'Aadhaar OTP';
        const comp = computeReview(itr);
        if (comp.payable > 0.004) { closeModal(); toast(`Pay ${fmtINR(comp.payable)} first, then e-verify`); return; }
        if (!canFileItr(itr, comp)) { closeModal(); toast('Fix the validation errors in the ITR Utility first'); return; }
        const chosen = itr.regime === 'old' ? 'old' : 'new';
        const on = todayISO();
        itr.status = 'Filed';
        itr.regimeChosen = chosen;
        itr.filedOn = on;
        itr.verifiedOn = on;
        itr.verificationMode = mode;
        itr.refundAtFiling = comp.refund;
        itr.payableAtFiling = comp.payable;
        const { ack, ackData } = makeAcknowledgement(itr, comp, on);
        itr.ack = ack;
        itr.ackData = ackData;
        syncItrRecord(itr, comp);
        itr.filedRegime = chosen;
        save(); closeModal();
        toast(`ITR filed (practice) — acknowledgement ${itr.ack}`);
        if (onDone) onDone(itr); else refresh();
      });
    },
  });
}

function printAck(itr) {
  const kind = itr.regimeChosen || itr.regime;
  const snap = itr.ackData?.computation;
  let r;
  if (snap) {
    r = {
      grossTotalIncome: snap.grossTotalIncome, totalIncome: snap.totalIncome,
      totalLiability: snap.totalLiability, taxesPaid: snap.taxesPaid,
      refund: snap.refund, payable: snap.payable,
    };
  } else {
    const res = itr.result || itrResult(itr);
    r = kind === 'old' ? res.old : res.new;
    if (!r) r = res.new || {};
  }
  const p = itr.data?.personal || itr.personal || {};
  printView(`Acknowledgement ${itr.ack}`, `<div class="box"><h1>Indian Income Tax Return — Acknowledgement</h1>
    <p class="muted"><b>PRACTICE — NOT A GOVERNMENT DOCUMENT</b> · TRAINING ONLY — not filed with the Income Tax Department</p>
    <table><tbody>
      <tr><th>PAN</th><td>${esc(itr.pan || p.pan || '')}</td><th>Assessment Year</th><td>${esc(itr.ay)}</td></tr>
      <tr><th>Name</th><td>${esc(p.name || itr.name || '')}</td><th>Form</th><td>${esc(itr.form)}</td></tr>
      <tr><th>Regime</th><td>${esc(regimeName(kind))}</td><th>Filing section</th><td>${esc(p.section || p.filingSection || '139(1)')}</td></tr>
      <tr><th>Gross total income</th><td>${fmtINR(r.grossTotalIncome)}</td><th>Total income</th><td>${fmtINR(r.totalIncome)}</td></tr>
      <tr><th>Total tax liability</th><td>${fmtINR(r.totalLiability)}</td><th>Taxes paid</th><td>${fmtINR(r.taxesPaid)}</td></tr>
      <tr><th>Refund</th><td>${fmtINR(r.refund)}</td><th>Payable</th><td>${fmtINR(r.payable)}</td></tr>
      <tr><th>Acknowledgement No.</th><td>${esc(itr.ack || '')}</td><th>Filed on</th><td>${esc(niceDate(itr.filedOn))}</td></tr>
      <tr><th>e-Verified by</th><td>${esc(itr.verificationMode || 'Aadhaar OTP')}</td><th>Verified on</th><td>${esc(niceDate(itr.verifiedOn))}</td></tr>
    </tbody></table>
    <p class="muted small">Practice acknowledgement only. All numbers, acknowledgements and references are dummy practice values.</p></div>`);
}

function notFoundCard(params, message) {
  const body = `<div class="portal-card" style="margin-top:12px">
    <h2>Return not found</h2><p class="muted">${esc(message || 'No practice return matches that reference.')}</p>
    <div class="toolbar"><a class="btn" href="#it-portal?view=list">← Returns list</a><a class="btn ghost" href="#it-portal">Income Tax Portal</a></div></div>`;
  return portalShell({ portal: 'it', params, title: 'Income Tax Returns', eyebrow: 'e-File › Returns', body, active: 'list' });
}

function reviewHtml(params, itr) {
  ensureItrData(itr);
  const comp = computeReview(itr);
  const validation = validateItrData(itr.form, itr.data, {});
  const filed = itr.status === 'Filed';
  const p = itr.data.personal || {};
  const reg = itr.regime === 'old' ? 'old' : 'new';
  const rc = comp.regimeComparison || {};
  const nS = rc.new || {}; const oS = rc.old || {};
  const entity = ['ITR-5', 'ITR-6', 'ITR-7'].includes(itr.form);
  const blockers = [];
  const errs = [...(comp.errors || [])];
  if (errs.length) blockers.push(`${errs.length} validation error${errs.length === 1 ? '' : 's'} must be fixed in the ITR Utility.`);
  const decl = Boolean(itr.data.verification?.declaration);
  if (!decl) blockers.push('Tick the verification declaration in the ITR Utility.');
  if ((comp.payable || 0) > 0.004) blockers.push(`Tax payable is ${fmtINR(comp.payable)} — pay by challan 280 and link the challan first.`);
  const canFile = canFileItr(itr, comp) && (comp.payable || 0) <= 0.004;
  const linkable = linkableChallans(state, itr);
  const linkedIds = new Set([...(itr.challanIds || []), ...(itr.challanId ? [itr.challanId] : [])]);
  const linked = CHALLANS().filter((c) => linkedIds.has(c.id) || c.itrId === itr.id || (Array.isArray(c.linkedReturns) && c.linkedReturns.includes(itr.id)));
  const row = (label, fn) => `<tr><td>${esc(label)}</td><td class="num">${fmtINR(fn(nS))}</td><td class="num">${fmtINR(fn(oS))}</td></tr>`;
  const compTable = `<div class="table-wrap"><table class="itr-summary-table"><thead><tr><th>Particulars</th><th class="num">New regime</th><th class="num">Old regime</th></tr></thead><tbody>
    ${row('Gross total income', (r) => r.grossTotalIncome || 0)}
    ${row('Deductions', (r) => r.deductions || 0)}
    ${row('<b>Total income</b>', (r) => r.totalIncome || 0)}
    ${row('Tax on total income', (r) => r.slabTax || 0)}
    ${row('Rebate 87A', (r) => r.rebate || 0)}
    ${row('Surcharge', (r) => r.surcharge || 0)}
    ${row('Cess 4%', (r) => r.cess || 0)}
    ${row('<b>Total tax</b>', (r) => r.totalTax || 0)}
    ${row('Interest u/s 234B', (r) => r.interest234B || 0)}
    ${row('Late filing fee', (r) => r.fee || 0)}
    ${row('<b>Total liability</b>', (r) => r.totalLiability || 0)}
    ${row('Taxes paid', (r) => r.taxesPaid || 0)}
    ${row('<b>Payable / refund</b>', (r) => (r.payable > 0.004 ? r.payable : r.refund || 0))}
  </tbody></table></div>`;
  const issues = [...errs, ...(comp.warnings || [])];
  const actions = filed
    ? `<a class="btn ghost" href="#it-portal?view=list">← Returns</a><a class="btn ghost" href="#itr-utility?r=${esc(itr.id)}">View filed return</a><button type="button" class="btn" data-print-ack>Print acknowledgement</button>`
    : `<a class="btn ghost" href="#it-portal?view=list">← Returns</a><a class="btn ghost" href="#itr-utility?r=${esc(itr.id)}">← Back to utility</a><button type="button" class="btn ghost" data-print-review>Print</button>${(comp.payable || 0) > 0.004 ? `<button type="button" class="btn ghost" data-pay-now>Pay Now ${fmtINR(comp.payable)}</button>` : ''}<button type="button" class="btn" data-verify ${canFile ? '' : 'disabled'}>e-Verify &amp; Submit</button>`;
  const body = `
    ${filed ? `<div class="inline-note ok-note" style="margin-top:12px">This return is <b>Filed</b> (practice). Acknowledgement <b class="mono">${esc(itr.ack || '')}</b> · filed on ${esc(niceDate(itr.filedOn))} · e-verified by ${esc(itr.verificationMode || 'Aadhaar OTP')}.</div>` : ''}
    <div class="portal-card" style="margin-top:12px">
      <div class="portal-section-title"><h2>Review &amp; Submit</h2>${filed ? badge('Filed') : badge('Draft')}</div>
      <div class="kv">
        <span class="k">Form</span><span class="v"><b>${esc(itr.form)}</b></span>
        <span class="k">Name</span><span class="v">${esc(p.name || itr.name || '')}</span>
        <span class="k">PAN</span><span class="v mono">${esc(p.pan || itr.pan || '')}</span>
        <span class="k">Assessment Year</span><span class="v">${esc(itr.ay)}</span>
        <span class="k">Regime</span><span class="v">${esc(regimeName(itr.regime))}</span>
        <span class="k">Gross total income</span><span class="v">${fmtINR(comp.grossTotalIncome)}</span>
        <span class="k">Deductions</span><span class="v">${fmtINR(comp.deductions?.total || 0)}</span>
        <span class="k">Total income</span><span class="v"><b>${fmtINR(comp.totalIncome)}</b></span>
        <span class="k">Total tax</span><span class="v">${fmtINR(comp.tax?.totalTax || 0)}</span>
        <span class="k">Interest / fee</span><span class="v">${fmtINR((comp.tax?.interest234B || 0) + (comp.tax?.fee || 0))}</span>
        <span class="k">Total liability</span><span class="v"><b>${fmtINR(comp.tax?.totalLiability || 0)}</b></span>
        <span class="k">Taxes paid (TDS, TCS, advance, self-assessment, challans)</span><span class="v">${fmtINR(comp.taxesPaid?.total || 0)}</span>
        <span class="k">${(comp.payable || 0) > 0.004 ? 'Tax payable' : 'Refund due'}</span><span class="v"><b>${fmtINR((comp.payable || 0) > 0.004 ? comp.payable : (comp.refund || 0))}</b></span>
      </div>
      ${!filed && blockers.length ? `<div class="inline-note warn-note" style="margin-top:10px"><b>Cannot submit yet:</b><ul class="small" style="margin:6px 0 0 18px">${blockers.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div>` : ''}
      ${!filed && !blockers.length ? '<div class="inline-note ok-note" style="margin-top:10px">Ready for e-verification. Verify to file this practice return.</div>' : ''}
    </div>
    ${!entity ? `<div class="portal-card"><div class="portal-section-title"><h2>Regime comparison</h2><span class="muted small">Recommended: ${esc(rc.better === 'old' ? 'Old regime' : 'New regime')}</span></div>${compTable}</div>` : ''}
    ${!filed ? `<div class="portal-card"><div class="portal-section-title"><h2>Taxes paid and challans</h2><a class="small" href="#it-portal?view=pay">e-Pay Tax →</a></div>
      <div class="kv"><span class="k">TDS</span><span class="v">${fmtINR(comp.taxesPaid?.tds || 0)}</span><span class="k">TCS</span><span class="v">${fmtINR(comp.taxesPaid?.tcs || 0)}</span><span class="k">Advance tax</span><span class="v">${fmtINR(comp.taxesPaid?.advanceTax || 0)}</span><span class="k">Manual self-assessment</span><span class="v">${fmtINR(comp.taxesPaid?.selfAssessment || 0)}</span><span class="k">Linked challans</span><span class="v">${fmtINR(comp.taxesPaid?.linkedChallans || 0)}</span></div>
      ${linked.length ? `<h3 style="margin-top:10px">Linked challans</h3><div class="table-wrap"><table class="itable"><thead><tr><th>Challan No.</th><th>Paid on</th><th class="num">Amount</th></tr></thead><tbody>${linked.map((c) => `<tr><td class="mono">${esc(c.challanNo)}</td><td>${esc(niceDate(c.paidOn))}</td><td class="num">${fmtINR(challanTaxPart(c))}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${linkable.length ? `<h3 style="margin-top:10px">Paid challans available for this PAN and A.Y.</h3><div class="table-wrap"><table class="itable"><thead><tr><th>Challan No.</th><th>Paid on</th><th class="num">Amount</th><th></th></tr></thead><tbody>${linkable.map((c) => `<tr><td class="mono">${esc(c.challanNo)}</td><td>${esc(niceDate(c.paidOn))}</td><td class="num">${fmtINR(challanTaxPart(c))}</td><td><button type="button" class="btn xs ghost" data-link-ch="${esc(c.id)}">Link</button></td></tr>`).join('')}</tbody></table></div>` : `<p class="small muted" style="margin:8px 0 0">${CHALLANS().filter((c) => c.pan === itr.pan && c.ay === itr.ay && c.status === 'Paid').length ? 'All matching paid challans are already linked.' : 'No paid challan matches this PAN and assessment year yet.'}</p>`}
    </div>` : ''}
    <div class="portal-card"><div class="portal-section-title"><h2>Validation</h2><span class="muted small">${errs.length} error${errs.length === 1 ? '' : 's'} · ${(comp.warnings || []).length} warning${(comp.warnings || []).length === 1 ? '' : 's'}</span></div>
      ${issues.length ? `<div class="itr-issues">${issues.map((x) => `<div class="itr-issue ${x.severity === 'warning' ? 'warn' : 'err'}"><b>${x.severity === 'warning' ? 'Warning' : 'Error'}</b> — ${esc(x.message)}</div>`).join('')}</div>` : '<p class="small muted" style="margin:0">No validation errors or warnings.</p>'}
      ${!filed && validation.errors.length ? '<p class="small muted" style="margin:8px 0 0">Open the ITR Utility to fix the highlighted fields, then come back to review.</p>' : ''}
    </div>`;
  return portalShell({ portal: 'it', params, title: 'Review & Submit', eyebrow: 'e-File › Income Tax Returns › Review', actions, body, active: 'list' });
}

function mountReview(root, params, itr) {
  const comp = () => computeReview(itr);
  $('[data-pay-now]', root)?.addEventListener('click', () => {
    if (itr.status === 'Filed') return;
    openEpayModal({ ...payNowOptions(itr), onPaid(ch) { linkChallanToItr(itr, ch); } });
  });
  $('[data-verify]', root)?.addEventListener('click', () => {
    if (itr.status === 'Filed') return;
    const c = comp();
    if ((c.payable || 0) > 0.004) { toast(`Pay ${fmtINR(c.payable)} first, then e-verify`); return; }
    if (!canFileItr(itr, c)) { toast('Fix the validation errors and tick the declaration in the ITR Utility first'); return; }
    verifyModal(itr, () => { location.hash = `#it-portal?view=view&r=${encodeURIComponent(itr.id)}`; });
  });
  $('[data-print-review]', root)?.addEventListener('click', () => {
    const c = comp();
    printView(`Practice return review — ${itr.form}`, `<div class="box"><h1>ITR Review — Practice</h1>
      <p class="muted"><b>PRACTICE — NOT A GOVERNMENT DOCUMENT</b> · TRAINING ONLY — nothing is filed.</p>
      <table><tbody>
        <tr><th>Name</th><td>${esc(itr.data.personal?.name || itr.name || '')}</td><th>PAN</th><td>${esc(itr.pan || '')}</td></tr>
        <tr><th>Form</th><td>${esc(itr.form)}</td><th>A.Y.</th><td>${esc(itr.ay)}</td></tr>
        <tr><th>Gross total income</th><td colspan="3">${fmtINR(c.grossTotalIncome)}</td></tr>
        <tr><th>Total income</th><td colspan="3">${fmtINR(c.totalIncome)}</td></tr>
        <tr><th>Total liability</th><td colspan="3">${fmtINR(c.tax?.totalLiability || 0)}</td></tr>
        <tr><th>Taxes paid</th><td colspan="3">${fmtINR(c.taxesPaid?.total || 0)}</td></tr>
        <tr><th>${(c.payable || 0) > 0.004 ? 'Payable' : 'Refund'}</th><td colspan="3">${fmtINR((c.payable || 0) > 0.004 ? c.payable : (c.refund || 0))}</td></tr>
      </tbody></table></div>`);
  });
  $$('[data-link-ch]', root).forEach((b) => b.addEventListener('click', () => {
    const ch = CHALLANS().find((c) => c.id === b.dataset.linkCh);
    if (ch) linkChallanToItr(itr, ch);
  }));
  $('[data-print-ack]', root)?.addEventListener('click', () => printAck(itr));
}

function ackHtml(params, itr) {
  const comp = itr.ackData?.computation || null;
  const p = itr.data?.personal || itr.personal || {};
  const legacyRes = itr.result || {};
  const kind = itr.regimeChosen || itr.regime;
  const lr = kind === 'old' ? legacyRes.old : legacyRes.new;
  const snap = comp || (lr ? { grossTotalIncome: lr.grossTotalIncome, totalIncome: lr.totalIncome, totalLiability: lr.totalLiability, taxesPaid: lr.taxesPaid, payable: lr.payable, refund: lr.refund } : {});
  const body = `<div class="portal-card" style="margin-top:12px">
    <div class="portal-section-title"><h2>Return Acknowledgement</h2><span class="portal-status ok">Filed</span></div>
    <div class="inline-note ok-note">Practice acknowledgement — not filed with the Income Tax Department. This return is now read-only.</div>
    <div class="kv">
      <span class="k">Acknowledgement No.</span><span class="v mono"><b>${esc(itr.ack || '—')}</b></span>
      <span class="k">Filed on</span><span class="v">${esc(niceDate(itr.filedOn))}</span>
      <span class="k">e-Verified by</span><span class="v">${esc(itr.verificationMode || 'Aadhaar OTP')}</span>
      <span class="k">Name</span><span class="v">${esc(p.name || itr.name || '')}</span>
      <span class="k">PAN</span><span class="v mono">${esc(p.pan || itr.pan || '')}</span>
      <span class="k">Form / A.Y.</span><span class="v">${esc(itr.form)} · ${esc(itr.ay)}</span>
      <span class="k">Regime</span><span class="v">${esc(regimeName(kind))}</span>
      <span class="k">Gross total income</span><span class="v">${fmtINR(snap.grossTotalIncome || 0)}</span>
      <span class="k">Total income</span><span class="v"><b>${fmtINR(snap.totalIncome || 0)}</b></span>
      <span class="k">Total tax liability</span><span class="v">${fmtINR(snap.totalLiability || 0)}</span>
      <span class="k">Taxes paid</span><span class="v">${fmtINR(snap.taxesPaid || 0)}</span>
      <span class="k">Refund</span><span class="v">${fmtINR(snap.refund || 0)}</span>
      <span class="k">Payable</span><span class="v">${fmtINR(snap.payable || 0)}</span>
    </div>
    <div class="toolbar" style="margin-top:12px">
      <button type="button" class="btn" data-print-ack>Print acknowledgement</button>
      <a class="btn ghost" href="#itr-utility?r=${esc(itr.id)}">Open filed return (read-only)</a>
      <a class="btn ghost" href="#it-portal?view=list">← Returns list</a>
    </div>
  </div>`;
  return portalShell({ portal: 'it', params, title: 'Acknowledgement', eyebrow: 'e-File › Income Tax Returns › Acknowledgement', body, active: 'list' });
}

function wizardPage(params, itr) {
  const step = stepNumber(params, itr);
  const p = itr.personal || {};
  const contents = {
    1: step1Html(itr), 2: step2Html(itr), 3: step3Html(itr), 4: step4Html(itr), 5: step5Html(itr),
  };
  const res = itrResult(itr);
  const r = itr.regime === 'old' ? res.old : res.new;
  const filed = itr.status === 'Filed';
  const stepTitle = ['Personal Information', 'Gross Total Income', 'Deductions', 'Tax Paid', 'Summary and Verification'][step - 1];
  const body = `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">e-File › Income Tax Returns › File Income Tax Return</div>
      <h2 style="margin-bottom:4px">${esc(itr.form)} · ${esc(p.name || itr.name || itr.pan)}</h2>
      <p>PAN ${esc(itr.pan)} · Assessment Year ${esc(itr.ay)} · ${esc(regimeName(itr.regime))}</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=itax&view=list">← Returns</a></div></div>
    <div class="grid split">
      <div>
        <div class="card">
          <div class="card-title-row"><h2>${esc(stepTitle)}</h2><span class="muted small">Step ${step} of 5 · ${filed ? badge('Filed') : badge('Draft')}</span></div>
          <form id="itr-form" autocomplete="off">
            ${contents[step]}
            ${step < 5 ? `<div class="form-actions"><button type="button" class="btn ghost" data-back ${step === 1 ? 'disabled' : ''}>Back</button><button type="submit" class="btn">Proceed</button></div>` : ''}
          </form>
        </div>
      </div>
      <div style="display:grid;gap:14px">
        <div class="card">
          <div class="card-title-row"><h2>Return Summary</h2><span class="muted small">Step ${step} of 5</span></div>
          <div class="small" style="display:grid;gap:8px">
            ${[['1. Personal Information', p.name ? 'Completed' : 'Pending'], ['2. Gross Total Income', fmtINR(r.grossTotalIncome)], ['3. Total Deductions', fmtINR(r.deductions)], ['4. Tax Paid', fmtINR(r.taxesPaid)], ['5. Total Tax Liability', fmtINR(r.totalLiability)]]
    .map(([label, val], i) => `<div class="between" style="display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid var(--line);padding-bottom:6px">
                <span><b>${esc(label)}</b><br><span class="muted">${esc(val)}${i > 0 && i < 4 ? ' · Pending' : ''}</span></span>
                ${i + 1 < step || filed ? '<span class="badge ok">Done</span>' : i + 1 === step ? '<span class="badge warn">In progress</span>' : '<span class="badge">Pending</span>'}</div>`).join('')}
          </div>
          <div class="section-sep"></div>
          ${kvRows([
    ['Gross total income', fmtINR(r.grossTotalIncome)], ['Deductions', fmtINR(r.deductions)], ['Total income', fmtINR(r.totalIncome)],
    ['Tax liability', fmtINR(r.totalLiability)], ['Taxes paid', fmtINR(r.taxesPaid)],
    [r.payable > 0 ? 'Payable' : 'Refund', `<b>${fmtINR(r.payable > 0 ? r.payable : r.refund)}</b>`],
  ])}
          ${!filed ? `<div class="toolbar" style="margin-top:10px;flex-wrap:wrap">${[1, 2, 3, 4, 5].map((n) => `<a class="btn xs ${n === step ? '' : 'ghost'}" href="#training?tab=itax&view=file&r=${esc(itr.id)}&step=${n}">${n}</a>`).join('')}</div>` : ''}
        </div>
        <div class="card small muted">
          <b>Practice notes</b><br>
          This practice build uses AY 2026-27 slabs and rebate under section 87A. Section 234B interest is simplified at 1% a month for four months on unpaid tax, rounded to the nearest ₹10. The return is a practice record: nothing is sent to the e-filing portal.
        </div>
      </div>
    </div>`;
  return trainingShell(params, 'Income Tax', body, { active: 'itax' });
}

function mountWizard(root, params, itr) {
  const step = stepNumber(params, itr);
  const form = $('#itr-form', root);
  if (!form) return;
  if (step === 5) {
    const res = itrResult(itr);
    const r = itr.regime === 'old' ? res.old : res.new;
    $('[data-save-draft]', root)?.addEventListener('click', () => { save(); toast('Draft saved'); });
    $('[data-pay-now]', root)?.addEventListener('click', () => {
      openEpayModal({ ...payNowOptions(itr), onPaid(ch) { creditChallan(itr, ch); } });
    });
    $('[data-verify]', root)?.addEventListener('click', () => {
      const res2 = itrResult(itr);
      const r2 = itr.regime === 'old' ? res2.old : res2.new;
      if (r2.payable > 0.004) { toast(`Pay ${fmtINR(r2.payable)} before e-verifying`); return; }
      verifyModal(itr);
    });
    $('[data-print-ack]', root)?.addEventListener('click', () => printAck(itr));
    $$('input[name=regimeChoice]', form).forEach((rdo) => rdo.addEventListener('change', () => {
      itr.regime = rdo.value; save(); refresh();
    }));
    return;
  }

  $('[data-fetch-challans]', root)?.addEventListener('click', () => {
    const paid = CHALLANS().filter((c) => c.pan === itr.pan && c.ay === itr.ay && c.status === 'Paid');
    const total = round2(paid.reduce((s, c) => s + challanTaxPart(c), 0));
    const interest = round2(paid.reduce((s, c) => s + num(c.interest) + num(c.fee), 0));
    itr.income.selfAssessment = total;
    save(); toast(total > 0 ? `Fetched ${fmtINR(total)} of self-assessment tax from challans${interest ? ` (interest / fee of ${fmtINR(interest)} not counted as tax paid)` : ''}` : `No challans paid for ${itr.pan} · AY ${itr.ay}`); refresh();
  });
  $('[data-pay-now]', root)?.addEventListener('click', () => {
    openEpayModal({ ...payNowOptions(itr), onPaid(ch) { creditChallan(itr, ch); } });
  });
  $('[data-back]', root)?.addEventListener('click', () => {
    updateItrFromForm(itr, form, step);
    save(); go(`#training?tab=itax&view=file&r=${encodeURIComponent(itr.id)}&step=${Math.max(1, step - 1)}`);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    updateItrFromForm(itr, form, step);
    if (step === 1) {
      const p = itr.personal;
      if (!p.name || !PAN_RE.test(p.pan) || !p.dob) { save(); toast('Enter name, PAN (AAAPA9999A) and date of birth'); refresh(); return; }
      itr.name = p.name; itr.pan = p.pan;
      const tp = TAXPAYERS().find((t) => t.pan === itr.taxpayerId);
      if (tp) tp.pan = p.pan;
      itr.taxpayerId = p.pan;
    }
    save();
    go(`#training?tab=itax&view=file&r=${encodeURIComponent(itr.id)}&step=${Math.min(5, step + 1)}`);
  });
}

// ---------------------------------------------------------------------------
// ITR list and view
// ---------------------------------------------------------------------------
function listPage(params) {
  const rows = ITRS().slice().reverse().map((r) => {
    const filed = r.status === 'Filed';
    const name = r.name || r.data?.personal?.name || panNameOf(r.pan) || '';
    const action = filed
      ? `<a class="btn xs ghost" href="#it-portal?view=view&r=${esc(r.id)}">View</a>`
      : `<a class="btn xs ghost" href="#itr-utility?r=${esc(r.id)}">Continue</a> <a class="btn xs ghost" href="#it-portal?view=review&r=${esc(r.id)}">Review</a>`;
    return [
      `<b>${esc(r.form)}</b>`, `<span class="mono">${esc(r.pan || r.data?.personal?.pan || '')}</span><br><span class="muted small">${esc(name)}</span>`,
      esc(r.ay), esc(regimeName(r.regimeChosen || r.regime)), filed ? badge('Filed') : badge('Draft'),
      r.filedOn ? niceDate(r.filedOn) : '—', `<span class="mono small">${esc(r.ack || '—')}</span>`, action,
    ];
  });
  return `<div class="portal-card" style="margin-top:12px">
    <div class="portal-section-title"><h2>Income Tax Returns</h2><span class="muted small">${ITRS().length} return${ITRS().length === 1 ? '' : 's'}</span></div>
    ${table(['Form', 'PAN / Name', 'A.Y.', 'Regime', 'Status', 'Filed on', 'Acknowledgement', ''], rows, 'No returns yet. Press “File Income Tax Return” to start a practice return.')}
    <p class="small muted" style="margin:10px 0 0">Drafts open in the ITR Utility. Filed returns open in the read-only acknowledgement view. Nothing is sent to the Income Tax Department.</p>
  </div>`;
}

export function itrFilePage(params) {
  ensureArrays();
  const view = params.get('view');
  if (view === 'review') {
    const itr = getItr(params.get('r'));
    if (!itr) return { html: notFoundCard(params, 'That return draft does not exist for this student.'), mount() {} };
    ensureItrData(itr);
    return { html: reviewHtml(params, itr), mount: (root) => mountReview(root, params, itr) };
  }
  if (view === 'view') {
    const itr = getItr(params.get('r'));
    if (itr && itr.status === 'Filed') {
      return {
        html: ackHtml(params, itr),
        mount(root) { $('[data-print-ack]', root)?.addEventListener('click', () => printAck(itr)); },
      };
    }
  }
  if (view === 'file' || view === 'view') {
    const itr = getItr(params.get('r'));
    if (itr) {
      return { html: wizardPage(params, itr), mount: (root) => mountWizard(root, params, itr) };
    }
  }
  const actions = '<a class="btn sm ghost" href="#it-portal">← Income Tax Portal</a><button class="btn sm" data-new-itr>+ File Income Tax Return</button>';
  const html = portalShell({
    portal: 'it', params, title: 'Income Tax Returns', eyebrow: 'e-File › Income Tax Returns',
    actions, body: listPage(params), active: 'list',
  });
  return {
    html,
    mount(root) {
      const newItr = () => {
        if (!TAXPAYERS().length) {
          openRegisterModal((tp) => { afterRegister(tp); });
          return;
        }
        if (TAXPAYERS().length === 1) { openNewItrModal(TAXPAYERS()[0]); return; }
        showModal({
          title: 'File Income Tax Return',
          body: `<p class="small">Choose the taxpayer whose return you want to prepare.</p>
            <div class="checklist">${TAXPAYERS().map((t) => `<button class="btn ghost" style="justify-content:flex-start" data-pick-tp="${esc(t.pan)}">${esc(taxpayerOptionLabel(t))}</button>`).join('')}</div>
            <div class="form-actions"><button class="btn ghost" data-close-modal>Cancel</button></div>`,
          onMount(m) {
            m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
            $$('[data-pick-tp]', m).forEach((b) => b.addEventListener('click', () => {
              const tp = TAXPAYERS().find((t) => t.pan === b.dataset.pickTp);
              closeModal(); openNewItrModal(tp);
            }));
          },
        });
      };
      const afterRegister = (tp) => openNewItrModal(tp);
      $('[data-new-itr]', root)?.addEventListener('click', newItr);
    },
  };
}

export function openNewItrModal(tp) {
  const kind = taxpayerKindLabel(tp);
  const individual = kind === 'Individual' || kind === 'HUF';
  const baseAnswers = () => {
    if (kind === 'Company') return { entityType: 'Company' };
    if (kind === 'Trust/AOP/Other') return { entityType: 'Trust' };
    if (kind === 'Firm' || kind === 'LLP') return { entityType: kind };
    return { residential: tp.residentialStatus === 'Non-Resident' ? 'Non-Resident' : 'Resident' };
  };
  const initial = suggestItrForm(baseAnswers()).form;
  const flagInputs = [
    ['nonResident', 'Non-resident / not ordinarily resident'],
    ['business', 'Regular business or profession income (books of account)'],
    ['presumptive', 'Presumptive business / profession (44AD, 44ADA, 44AE)'],
    ['otherCapitalGains', 'Capital gains other than 112A LTCG up to ₹1.25 lakh'],
    ['moreThanOneHouse', 'More than one house property'],
    ['foreignAssets', 'Foreign assets or income'],
    ['director', 'Director or unlisted equity shares'],
  ];
  showModal({
    title: 'File Income Tax Return', wide: true,
    body: `<p class="small muted" style="margin-top:0">Practice e-filing — the draft opens in the ITR Utility and is saved as a practice record only.</p>
      <form id="new-itr" autocomplete="off"><div class="form-grid three">
        <div class="field"><label>Taxpayer</label><input value="${esc(taxpayerOptionLabel(tp))} (${esc(kind)})" disabled></div>
        <div class="field"><label class="req" for="new-ay">Assessment Year</label><select id="new-ay" name="ay">${AYS.map((y) => `<option>${y}</option>`).join('')}</select></div>
        <div class="field"><label class="req" for="new-form">ITR Form</label><select id="new-form" name="form">${ITR_FORMS.map((f) => `<option ${f === initial ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
        <div class="field full"><label class="req">Tax Regime</label>
          <label class="check"><input type="radio" name="regime" value="new" checked> New tax regime (section 115BAC)</label>
          <label class="check"><input type="radio" name="regime" value="old"> Old tax regime</label>
        </div>
      </div>
      ${individual ? `<div class="field full"><div class="eyebrow">Quick eligibility check</div>
        <div class="checklist">${flagInputs.map(([k, label]) => `<label class="check"><input type="checkbox" name="${k}"> ${esc(label)}</label>`).join('')}</div></div>` : ''}
      <div class="calc-box" style="position:static;margin-top:10px" id="new-itr-info" aria-live="polite"></div>
      <div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button type="button" class="btn ghost" data-which-from-modal>Which ITR form?</button><button class="btn">Continue</button></div></form>`,
    onMount(m) {
      const f = $('#new-itr', m);
      const info = $('#new-itr-info', m);
      const flags = () => {
        const v = { entityType: kind === 'Trust/AOP/Other' ? 'Trust' : kind };
        $$('input[type=checkbox]', f).forEach((c) => { v[c.name] = c.checked; });
        return v;
      };
      const refreshInfo = () => {
        const form = f.form.value;
        const schema = formSchema(form);
        const v = flags();
        const answers = individual ? {
          residential: v.nonResident ? 'Non-Resident' : 'Resident',
          businessIncome: v.business ? 1 : 0,
          presumptive44AD: v.presumptive,
          presumptive44ADA: v.presumptive,
          houseProperties: v.moreThanOneHouse ? 2 : 0,
          otherCapitalGains: v.otherCapitalGains ? 1 : 0,
          foreignAssets: v.foreignAssets,
          director: v.director,
          income: 0,
        } : { entityType: kind === 'Trust/AOP/Other' ? 'Trust' : kind };
        const suggestion = suggestItrForm(answers);
        const err = formEligibilityError(tp, form, v);
        const suggestedPct = suggestion.form === form;
        info.innerHTML = `<div class="eyebrow">${esc(schema?.title || form)}</div>
          <p class="small" style="margin:4px 0 0">${esc(schema?.eligibilitySummary || '')}</p>
          <p class="small" style="margin:6px 0 0"><b>Suggested:</b> ${esc(suggestion.form)}${suggestedPct ? ' — matches your answers.' : ` — ${esc(suggestion.reasons[0] || 'check the conditions.')}`}</p>
          ${err ? `<div class="inline-note warn-note" style="margin-top:8px">${esc(err)}</div>` : ''}`;
      };
      f.addEventListener('change', refreshInfo);
      refreshInfo();
      m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
      m.querySelector('[data-which-from-modal]').addEventListener('click', () => { closeModal(); openWhichItrModal(); });
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = formObject(f);
        const v = flags();
        const err = formEligibilityError(tp, d.form, v);
        if (err) { toast(err); return; }
        const name = taxpayerName(tp);
        const itr = {
          id: dummyRef('itr_', 8), taxpayerId: tp.pan, pan: tp.pan, name,
          ay: d.ay, form: d.form, regime: d.regime === 'old' ? 'old' : 'new', status: 'Draft', step: 1,
          income: defaultIncome(tp, d.form),
          personal: {
            name, pan: tp.pan, dob: tp.dob || '', mobile: tp.mobile, email: tp.email,
            address: tp.address || '', city: tp.city || '', state: tp.state || 'Telangana', pincode: tp.pincode || '500001',
            residentialStatus: tp.residentialStatus || 'Resident', employment: 'Others', section: '139(1) - On or before due date',
          },
          createdAt: todayISO(), inPortal: true, origin: 'portal',
        };
        ensureItrData(itr);
        if (!individual) {
          const catMap = { Company: 'Domestic company', Firm: 'Firm', LLP: 'LLP', 'Trust/AOP/Other': 'Trust' };
          itr.data.personal.entityCategory = catMap[kind] || 'Other';
        }
        ITRS().push(itr);
        save(); closeModal();
        go(`#itr-utility?r=${encodeURIComponent(itr.id)}`);
      });
    },
  });
}
