import { state, save } from '../store.js';
import {
  round2, num, fmtINR, todayISO, niceDate, fastDsPayable, fastDsLateInterest,
} from '../calc.js';
import {
  esc, $, $$, badge, table, showModal, closeModal, toast, formObject, printView,
} from '../ui.js';
import {
  refresh, go, stateOptions, stateCapital, dummyRef, digits, trainingShell, kvRows, ensureArrays, PAN_RE, todayLong,
} from './common.js';

ensureArrays();

const DECL = () => state.training.fastds;
const WINDOW_START = '2026-08-16';
const WINDOW_END = '2026-12-31';
const TYPE_LABELS = {
  1: 'Type 1 — Undisclosed foreign asset (section 133, Sl. 1)',
  2: 'Type 2 — Undisclosed foreign income (section 133, Sl. 1)',
  3: 'Type 3 — Foreign asset bought out of foreign income while non-resident (Sl. 2)',
  4: 'Type 4 — Foreign asset out of already-taxed income not reported in Schedule FA (Sl. 2)',
};

function endOfNextMonth(iso, addMonths = 0) {
  const [y, m] = String(iso || todayISO()).split('-').map(Number);
  const d = new Date(y, m + addMonths, 0); // day 0 of next month = last day of this month
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function afterMonthsEnd(iso, addMonths) { return endOfNextMonth(iso, addMonths); }

function byId(id) { return DECL().find((d) => d.id === id) || null; }

function declarationDueDates(d) {
  return {
    orderDue: d.filedOn ? afterMonthsEnd(d.filedOn, 1) : '',
    payDue: d.orderDate ? afterMonthsEnd(d.orderDate, 2) : '',
    form3Due: d.paidOn ? afterMonthsEnd(d.paidOn, 1) : '',
    certDue: d.form3On ? afterMonthsEnd(d.form3On, 1) : '',
  };
}

function declarationPayable(d) {
  const calc = fastDsPayable(d.entries || []);
  const principal = calc.total;
  const interestInfo = d.orderDate && !d.paidOn ? fastDsLateInterest(calc.sl1Total > 0 ? calc.total : 0, declarationDueDates(d).payDue, todayISO()) : { months: 0, interest: 0 };
  return { calc, principal, interestInfo };
}

function statusBadge(d) {
  const map = { Draft: 'Draft', Submitted: 'Submitted', 'Order issued': 'Order issued', Paid: 'Paid', 'Form 3 filed': 'Form 3 filed', 'Certificate issued': 'Certificate issued' };
  return badge(map[d.status] || d.status || 'Draft');
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------
function dashboard(params) {
  const list = DECL();
  const rows = list.slice().reverse().map((d) => [
    `<b>${esc(d.name)}</b><br><span class="mono small">${esc(d.pan)}</span>`, d.form1Ack ? `<span class="mono small">${esc(d.form1Ack)}</span>` : '—',
    d.entries?.length || 0, d.filedOn ? niceDate(d.filedOn) : '—', statusBadge(d),
    `<a class="btn xs ghost" href="#training?tab=fastds&id=${esc(d.id)}">Open</a>`,
  ]);
  const tps = state.training.taxpayers;
  const body = `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">Income Tax › FAST-DS 2026</div>
      <h2 style="margin-bottom:4px">FAST-DS 2026: Foreign Assets Disclosure</h2>
      <p>Foreign Assets of Small Taxpayers Disclosure Scheme, 2026 — a one-time window under Chapter IV of the Finance Act, 2026. Declare foreign assets and income up to the previous year 2025-26 in Form 1 between 16/08/2026 and 31/12/2026; assets are valued as on 31/03/2026.</p></div>
      <div class="toolbar"><button class="btn" data-new-fd ${tps.length ? '' : 'disabled'}>File Form 1</button></div></div>
    ${!tps.length ? `<div class="inline-note warn-note" style="margin-bottom:12px">Register a taxpayer under <a href="#training?tab=itax">Training → Income Tax</a> first: Form 1 is filed with the PAN of the declarant.</div>` : ''}
    <div class="grid four" style="margin-bottom:14px">
      <div class="stat"><div class="label">Declarations</div><div class="value">${list.length}</div><div class="sub">${list.filter((d) => d.status !== 'Draft').length} submitted</div></div>
      <div class="stat"><div class="label">Payment — Type 1/2</div><div class="value" style="font-size:19px">60%</div><div class="sub">30% tax + equal amount · limit ₹1 crore</div></div>
      <div class="stat"><div class="label">Payment — Type 3/4</div><div class="value" style="font-size:19px">₹1,00,000</div><div class="sub">Fee for all such assets · limit ₹5 crore</div></div>
      <div class="stat"><div class="label">Window</div><div class="value" style="font-size:18px">16 Aug – 31 Dec 2026</div><div class="sub">Form 1 · one-time disclosure</div></div>
    </div>
    <div class="card">
      <div class="card-title-row"><h2>Declarations</h2><span class="muted small">${list.length} Form 1 record${list.length === 1 ? '' : 's'}</span></div>
      ${table(['Declarant', 'Form 1 acknowledgement', 'Assets / income lines', 'Form 1 date', 'Stage', ''], rows, 'No declaration filed yet. Press “File Form 1” to start a practice declaration.')}
    </div>
    <div class="card">
      <div class="card-title-row"><h2>Section 133 — what is declared and what is paid</h2><span class="muted small">Finance Act, 2026, Chapter IV</span></div>
      ${table(['Sl.', 'What is declared', 'Types', 'Limit (all together)', 'Amount payable'], [
        ['1', 'Undisclosed foreign asset, or undisclosed foreign income', 'Type 1 — asset<br>Type 2 — income', '₹1,00,00,000', '30% tax + an equal amount = <b>60% in all</b>'],
        ['2', 'Foreign asset bought from foreign income while non-resident, or out of already-taxed income not reported in Schedule FA', 'Type 3<br>Type 4', '₹5,00,00,000', '<b>₹1,00,000</b> fee for all such assets together'],
      ])}
      <p class="muted small" style="margin-top:8px">Types 1 and 2 share the ₹1 crore limit; Types 3 and 4 share the ₹5 crore limit. Declarations to which the scheme does not apply (for example proceeds of crime under the PMLA, or a completed assessment under the Black Money Act) are excluded.</p>
    </div>
    <div class="card">
      <h3>Forms and timeline</h3>
      <div class="checklist small" style="margin-top:8px">
        <div><b>Form 1</b> — declaration by the declarant (16/08/2026 to 31/12/2026) · <b>Form 2</b> — order of the authority, within one month from the end of the month of Form 1</div>
        <div><b>Challan ITNS 289</b> — payment within two months from the end of the month of the Form 2 order (up to two more months with simple interest at 1% a month)</div>
        <div><b>Form 3</b> — intimation of payment within one month from the end of the month of payment · <b>Form 4</b> — certificate within one month from the end of the month of Form 3</div>
        <div>On payment, the declared asset or income gets immunity under the Black Money Act as provided by the scheme — this is a practice simulation only.</div>
      </div>
    </div>`;
  return trainingShell(params, 'FAST-DS 2026', body, { active: 'fastds' });
}

function openNewDeclaration(root) {
  const tps = state.training.taxpayers;
  showModal({
    title: 'FAST-DS 2026 — File Form 1', wide: true,
    body: `<form id="fd-new"><div class="form-grid three">
        <div class="field"><label class="req">PAN of the declarant</label><select name="pan">${tps.map((t) => `<option value="${esc(t.pan)}">${esc(t.pan)} — ${esc(`${t.firstName} ${t.lastName}`.trim())}</option>`).join('')}</select></div>
        <div class="field"><label class="req">Name</label><input name="name" value="${esc(tps[0] ? `${tps[0].firstName} ${tps[0].lastName}`.trim() : '')}" required></div>
        <div class="field"><label class="req">Date of Birth</label><input name="dob" type="date" value="${esc(tps[0]?.dob || '1990-01-01')}" required></div>
        <div class="field full"><label class="req">Address</label><input name="address" value="${esc([tps[0]?.address, tps[0]?.city, tps[0]?.state, tps[0]?.pincode].filter(Boolean).join(', '))}" required></div>
        <div class="field"><label>Mobile</label><input name="mobile" maxlength="10" value="${esc(tps[0]?.mobile || '')}"></div>
        <div class="field"><label>Email</label><input name="email" type="email" value="${esc(tps[0]?.email || '')}"></div>
        <div class="field"><label>Passport No. (if any)</label><input name="passport"></div>
        <div class="field full"><span class="hint">The declaration is made for assets and income up to the previous year 2025-26, valued as on 31/03/2026. Amounts are in Indian rupees.</span></div>
      </div>
      <div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Create Form 1 draft</button></div></form>`,
    onMount(m) {
      const f = $('#fd-new', m);
      m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
      f.pan.addEventListener('change', () => {
        const tp = tps.find((t) => t.pan === f.pan.value);
        if (!tp) return;
        f.name.value = `${tp.firstName} ${tp.lastName}`.trim();
        f.dob.value = tp.dob || f.dob.value;
        f.address.value = [tp.address, tp.city, tp.state, tp.pincode].filter(Boolean).join(', ');
        f.mobile.value = tp.mobile || ''; f.email.value = tp.email || '';
      });
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = formObject(f);
        const td = todayISO();
        if (td < WINDOW_START || td > WINDOW_END) { toast(`Form 1 can be filed between 16/08/2026 and 31/12/2026 (today is ${niceDate(td)})`); return; }
        const rec = {
          id: dummyRef('fd_', 8), pan: d.pan, name: d.name.trim(), dob: d.dob, address: d.address.trim(),
          mobile: d.mobile, email: d.email, passport: d.passport || '', entries: [], status: 'Draft',
          createdAt: td, declarationPlace: stateCapital(state.company.state), declarationDate: td, declaration: false,
        };
        DECL().push(rec);
        save(); closeModal();
        go(`#training?tab=fastds&id=${rec.id}`);
      });
    },
  });
}

// ---------------------------------------------------------------------------
// Form 1 page
// ---------------------------------------------------------------------------
function formPage(params, d) {
  const { calc, interestInfo } = declarationPayable(d);
  const editable = d.status === 'Draft';
  const entryRows = (d.entries || []).map((e, i) => [
    `Type ${e.type}`, esc(e.description), esc(e.location || '—'), e.acquiredDate ? niceDate(e.acquiredDate) : '—', fmtINR(e.value),
    e.type <= 2 ? `<span class="badge">Sl. 1 · 60%</span>` : `<span class="badge">Sl. 2 · fee</span>`,
    editable ? `<button class="btn xs ghost" data-del-entry="${i}">×</button>` : '',
  ]);
  const timeline = [
    ['Form 1 — declaration', d.filedOn ? `Filed ${niceDate(d.filedOn)} · Ack ${d.form1Ack}` : 'Not filed', Boolean(d.filedOn)],
    ['Form 2 — order of the authority', d.orderDate ? `Order ${d.orderNo} dated ${niceDate(d.orderDate)}` : (d.status === 'Submitted' ? `Pending · due by ${niceDate(declarationDueDates(d).orderDue)}` : 'Not issued'), Boolean(d.orderDate)],
    ['Challan ITNS 289 — payment', d.paidOn ? `${d.challanNo} paid ${niceDate(d.paidOn)} · ${fmtINR(d.totalPaid)}${d.interestPaid ? ' (incl. interest)' : ''}` : (d.orderDate ? `Pending · due by ${niceDate(declarationDueDates(d).payDue)}` : 'Not paid'), Boolean(d.paidOn)],
    ['Form 3 — intimation of payment', d.form3On ? `Filed ${niceDate(d.form3On)} · Ack ${d.form3Ack}` : (d.paidOn ? `Pending · due by ${niceDate(declarationDueDates(d).form3Due)}` : 'Not filed'), Boolean(d.form3On)],
    ['Form 4 — certificate', d.certDate ? `${d.certNo} dated ${niceDate(d.certDate)}` : (d.form3On ? `Pending · due by ${niceDate(declarationDueDates(d).certDue)}` : 'Not issued'), Boolean(d.certDate)],
  ];

  const body = `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">FAST-DS 2026 › Form 1</div>
      <h2 style="margin-bottom:4px">${esc(d.name)} · <span class="mono">${esc(d.pan)}</span></h2><p>Foreign Assets of Small Taxpayers Disclosure Scheme, 2026 · ${statusBadge(d)}</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=fastds">← FAST-DS 2026</a></div></div>
    <div class="grid split">
      <div>
        <form id="fd-form" class="card">
          <div class="card-title-row"><h2>Part A — Basic information</h2><span class="muted small">${editable ? 'Draft' : 'Submitted'}</span></div>
          <div class="form-grid three">
            <div class="field"><label class="req">Name of the declarant</label><input name="name" value="${esc(d.name)}" ${editable ? '' : 'disabled'}></div>
            <div class="field"><label>PAN</label><input value="${esc(d.pan)}" disabled></div>
            <div class="field"><label class="req">Date of Birth</label><input name="dob" type="date" value="${esc(d.dob || '')}" ${editable ? '' : 'disabled'}></div>
            <div class="field full"><label class="req">Address</label><input name="address" value="${esc(d.address || '')}" ${editable ? '' : 'disabled'}></div>
            <div class="field"><label>Mobile</label><input name="mobile" maxlength="10" value="${esc(d.mobile || '')}" ${editable ? '' : 'disabled'}></div>
            <div class="field"><label>Email</label><input name="email" type="email" value="${esc(d.email || '')}" ${editable ? '' : 'disabled'}></div>
            <div class="field"><label>Passport No.</label><input name="passport" value="${esc(d.passport || '')}" ${editable ? '' : 'disabled'}></div>
            <div class="field"><label>Place of declaration</label><input name="declarationPlace" value="${esc(d.declarationPlace || stateCapital(state.company.state))}" ${editable ? '' : 'disabled'}></div>
            <div class="field"><label>Date of declaration</label><input name="declarationDate" type="date" value="${esc(d.declarationDate || todayISO())}" ${editable ? '' : 'disabled'}></div>
            <div class="field full"><label class="check"><input type="checkbox" name="declaration" ${d.declaration ? 'checked' : ''} ${editable ? '' : 'disabled'}> I declare that the information given in this Form 1 is true and complete, and that the assets / income declared are up to the previous year 2025-26, valued as on 31/03/2026 (practice declaration).</label></div>
          </div>
          <div class="section-sep"></div>
          <h3>Part B — Annexure: foreign assets and income</h3>
          ${table(['Type', 'Description', 'Location / country', 'Acquired on', 'Value (₹)', 'Schedule', ''], entryRows, editable ? 'No asset or income line added yet. Add one below.' : 'No asset or income line was added.')}
          ${editable ? `
          <div class="section-sep"></div>
          <div class="form-grid three" id="fd-entry-fields">
            <div class="field"><label class="req">Type</label><select name="e_type">${[1, 2, 3, 4].map((t) => `<option value="${t}">${esc(TYPE_LABELS[t])}</option>`).join('')}</select></div>
            <div class="field"><label class="req">Description of asset / income</label><input name="e_desc" placeholder="e.g. Bank deposit with ABC Bank, London"></div>
            <div class="field"><label>Location / country</label><input name="e_location" placeholder="United Kingdom"></div>
            <div class="field"><label>Date acquired / year</label><input name="e_acquired" type="date"></div>
            <div class="field"><label class="req">Value as on 31/03/2026 (₹)</label><input name="e_value" type="number" step="0.01" min="0" placeholder="0"></div>
            <div class="field" style="display:flex;align-items:flex-end"><button type="button" class="btn ghost" data-add-entry>+ Add asset / income</button></div>
          </div>` : ''}
          <div class="section-sep"></div>
          <h3>Part C — Summary of what is declared and payable</h3>
          ${table(['Schedule', 'Type', 'Value declared', 'Limit'], [
    ['Sl. 1', 'Type 1 — undisclosed foreign asset', fmtINR(calc.type1), fmtINR(calc.limit1)],
    ['Sl. 1', 'Type 2 — undisclosed foreign income', fmtINR(calc.type2), ''],
    ['Sl. 2', 'Type 3 — bought from foreign income while non-resident', fmtINR(calc.type3), fmtINR(calc.limit2)],
    ['Sl. 2', 'Type 4 — already-taxed income not in Schedule FA', fmtINR(calc.type4), ''],
  ])}
          ${kvRows([
    ['Sl. 1 total (Types 1 + 2)', fmtINR(calc.sl1Total)], ['Sl. 2 total (Types 3 + 4)', fmtINR(calc.sl2Total)],
    ['Tax at 30% on Sl. 1', fmtINR(calc.tax)], ['Equal amount (total 60%)', fmtINR(calc.equalAmount)],
    ['Fee — Sl. 2 (all such assets together)', fmtINR(calc.fee)], ['Total amount payable', `<b>${fmtINR(calc.total)}</b>`],
  ])}
          ${calc.exceedsSl1 ? `<div class="inline-note bad-note" style="margin-top:10px">Sl. 1 value ${fmtINR(calc.sl1Total)} exceeds the ₹1,00,00,000 limit for Types 1 and 2. The scheme is for small taxpayers within the limit.</div>` : ''}
          ${calc.exceedsSl2 ? `<div class="inline-note bad-note" style="margin-top:10px">Sl. 2 value ${fmtINR(calc.sl2Total)} exceeds the ₹5,00,00,000 limit for Types 3 and 4.</div>` : ''}
          <div class="form-actions">
            ${editable ? `<button type="button" class="btn ghost" data-save-draft>Save Draft</button><button type="button" class="btn" data-submit-form1>Preview and Proceed to e-Verify</button>` : ''}
          </div>
        </form>
      </div>
      <div style="display:grid;gap:14px">
        <div class="card">
          <div class="card-title-row"><h2>Declaration stages</h2><span class="muted small">Form 1 → Form 4</span></div>
          <div class="checklist small" style="margin-top:8px">
            ${timeline.map(([label, text, done]) => `<div style="border-bottom:1px solid var(--line);padding-bottom:8px">
              <b>${done ? '✓ ' : '○ '}${esc(label)}</b><br><span class="muted">${esc(text)}</span></div>`).join('')}
          </div>
        </div>
        ${d.status === 'Submitted' ? `<div class="card"><h3>Authority action</h3>
          <p class="small muted">The authority passes an order in Form 2 within one month from the end of the month of Form 1. In this practice studio, press the button to receive the order.</p>
          <button class="btn" data-order>Issue Form 2 order (authority)</button></div>` : ''}
        ${d.status === 'Order issued' ? `<div class="card"><h3>Pay by Challan ITNS 289</h3>
          ${kvRows([['Order', esc(d.orderNo)], ['Order date', esc(niceDate(d.orderDate))], ['Principal payable', `<b>${fmtINR(d.principal)}</b>`],
    ['Payment due', esc(niceDate(declarationDueDates(d).payDue))], ['Interest at 1% a month after due date', fmtINR(interestInfo.interest)], ['Total payable today', `<b>${fmtINR(round2(d.principal + interestInfo.interest))}</b>`]])}
          <div class="toolbar" style="margin-top:10px"><button class="btn" data-pay>Pay Challan ITNS 289</button></div></div>` : ''}
        ${d.status === 'Paid' ? `<div class="card"><h3>Form 3 — intimation of payment</h3>
          <p class="small muted">Challan ${esc(d.challanNo)} paid on ${esc(niceDate(d.paidOn))}. File Form 3 within one month from the end of the month of payment.</p>
          <button class="btn" data-form3>File Form 3 intimation</button></div>` : ''}
        ${d.status === 'Form 3 filed' ? `<div class="card"><h3>Form 4 — certificate</h3>
          <p class="small muted">Form 3 filed on ${esc(niceDate(d.form3On))}. The authority issues the certificate in Form 4 within one month from the end of that month.</p>
          <button class="btn" data-form4>Issue Form 4 certificate</button></div>` : ''}
        ${d.status === 'Certificate issued' ? `<div class="card"><h3>Certificate issued</h3>
          ${kvRows([['Certificate No.', `<span class="mono">${esc(d.certNo)}</span>`], ['Date', esc(niceDate(d.certDate))], ['Challan', esc(d.challanNo)], ['Total paid', fmtINR(d.totalPaid)]])}
          <div class="toolbar" style="margin-top:10px"><button class="btn ghost" data-print-cert>Print Form 4 certificate</button></div></div>` : ''}
      </div>
    </div>`;
  return trainingShell(params, 'FAST-DS 2026', body, { active: 'fastds' });
}

function mountForm(root, params, d) {
  const f = $('#fd-form', root);
  if (!f) return;
  const editable = d.status === 'Draft';
  const saveBasics = () => {
    const fd = new FormData(f);
    const get = (k) => String(fd.get(k) ?? '');
    d.name = get('name').trim() || d.name;
    d.dob = get('dob'); d.address = get('address').trim(); d.mobile = get('mobile');
    d.email = get('email'); d.passport = get('passport');
    d.declarationPlace = get('declarationPlace'); d.declarationDate = get('declarationDate') || todayISO();
    d.declaration = fd.get('declaration') === 'on';
  };
  if (editable) {
    $('[data-save-draft]', root)?.addEventListener('click', () => { saveBasics(); save(); toast('Form 1 draft saved'); refresh(); });
    $('[data-add-entry]', root)?.addEventListener('click', () => {
      saveBasics();
      const type = Number(f.e_type.value);
      const v = num(f.e_value.value);
      const desc = f.e_desc.value.trim();
      if (!desc) { toast('Describe the asset or income'); return; }
      if (!(v > 0)) { toast('Enter the value as on 31/03/2026'); return; }
      d.entries.push({ type, description: desc, location: f.e_location.value.trim(), acquiredDate: f.e_acquired.value || '', value: round2(v) });
      save(); toast(`Type ${type} line added`); refresh();
    });
    $$('[data-del-entry]', root).forEach((b) => b.addEventListener('click', () => {
      saveBasics(); d.entries.splice(Number(b.dataset.delEntry), 1); save(); refresh();
    }));
    $('[data-submit-form1]', root)?.addEventListener('click', () => {
      saveBasics();
      if (!d.name || !d.dob || !d.address) { save(); toast('Complete name, date of birth and address'); refresh(); return; }
      if (!d.entries.length) { save(); toast('Add at least one foreign asset or income line'); refresh(); return; }
      if (!d.declaration) { save(); toast('Tick the declaration in Part A'); refresh(); return; }
      const { calc } = declarationPayable(d);
      if (!calc.withinLimits) { save(); toast('The declared value exceeds the limit for the scheme — correct the entry'); refresh(); return; }
      const td = todayISO();
      if (td < WINDOW_START || td > WINDOW_END) { toast(`Form 1 can be filed between 16/08/2026 and 31/12/2026 (today is ${niceDate(td)})`); return; }
      showModal({
        title: 'Preview and e-Verify — Form 1',
        body: `<p class="modal-msg">Declarant <b>${esc(d.name)}</b> (${esc(d.pan)}) declares ${d.entries.length} line(s) of foreign assets / income and an amount payable of <b>${fmtINR(calc.total)}</b> under the FAST-DS 2026 practice scheme.</p>
          <p class="small muted">e-Verify the practice declaration to submit Form 1. A dummy acknowledgement will be generated; the date of filing is ${esc(niceDate(td))}.</p>
          <div class="form-actions"><button class="btn ghost" data-close-modal>Back</button><button class="btn" data-verify>e-Verify and Submit Form 1</button></div>`,
        onMount(m) {
          m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
          m.querySelector('[data-verify]').addEventListener('click', () => {
            d.status = 'Submitted';
            d.filedOn = todayISO();
            d.form1Ack = `FD${digits(12)}`;
            d.principal = calc.total;
            save(); closeModal(); toast(`Form 1 submitted (practice) — acknowledgement ${d.form1Ack}`); refresh();
          });
        },
      });
    });
  }
  $('[data-order]', root)?.addEventListener('click', () => {
    const du = declarationDueDates(d);
    showModal({
      title: 'Form 2 — Order of the authority', wide: true,
      body: `<form id="fd-order"><div class="form-grid three">
          <div class="field"><label class="req">Order date</label><input name="orderDate" type="date" value="${todayISO()}" max="${du.orderDue}"></div>
          <div class="field"><label>Order No.</label><input name="orderNo" value="FDS/2026/${digits(5)}"></div>
          <div class="field"><label>Amount payable</label><input value="${fmtINR(declarationPayable(d).calc.total)}" disabled></div>
          <div class="field full"><span class="hint">Practice: the order must be passed within one month from the end of the month of Form 1 (by ${esc(niceDate(du.orderDue))}). Payment is then due within two months from the end of the month of the order; up to two more months are allowed with simple interest at 1% a month.</span></div>
        </div>
        <div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Pass order in Form 2</button></div></form>`,
      onMount(m) {
        const of = $('#fd-order', m);
        m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        of.addEventListener('submit', (e) => {
          e.preventDefault();
          const od = formObject(of);
          if (od.orderDate > du.orderDue) { toast(`Form 2 is due by ${niceDate(du.orderDue)}`); return; }
          d.status = 'Order issued'; d.orderDate = od.orderDate; d.orderNo = od.orderNo;
          save(); closeModal(); toast('Form 2 order passed (practice)'); refresh();
        });
      },
    });
  });
  $('[data-pay]', root)?.addEventListener('click', () => {
    const { calc, interestInfo } = declarationPayable(d);
    const total = round2(d.principal + interestInfo.interest);
    showModal({
      title: 'Challan ITNS 289 — payment under FAST-DS 2026',
      body: `<div class="form-grid">
          <div class="field"><label>PAN</label><input value="${esc(d.pan)}" disabled></div>
          <div class="field"><label>Order</label><input value="${esc(d.orderNo)}" disabled></div>
          <div class="field"><label>Principal</label><input value="${fmtINR(d.principal)}" disabled></div>
          <div class="field"><label>Interest (1% a month for late months)</label><input value="${fmtINR(interestInfo.interest)}" disabled></div>
          <div class="field"><label>Total payable now</label><input value="${fmtINR(total)}" disabled></div>
        </div>
        <p class="small muted">Practice challan: paying debits nothing and creates a dummy challan record in this browser.</p>
        <div class="form-actions"><button class="btn ghost" data-close-modal>Cancel</button><button class="btn" data-pay-now>Make Payment</button></div>`,
      onMount(m) {
        m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        m.querySelector('[data-pay-now]').addEventListener('click', () => {
          d.status = 'Paid'; d.paidOn = todayISO(); d.challanNo = `289${digits(12)}`;
          d.interestPaid = interestInfo.interest; d.interestMonths = interestInfo.months; d.totalPaid = total;
          if (d.entries.some((e) => e.type <= 2)) d.tdsDeposit = round2(calc.sl1Total * 0.30);
          save(); closeModal(); toast(`Challan ${d.challanNo} paid (practice) — ${fmtINR(total)}`); refresh();
        });
      },
    });
  });
  $('[data-form3]', root)?.addEventListener('click', () => {
    d.status = 'Form 3 filed'; d.form3On = todayISO(); d.form3Ack = `F3${digits(12)}`;
    save(); toast(`Form 3 filed (practice) — acknowledgement ${d.form3Ack}`); refresh();
  });
  $('[data-form4]', root)?.addEventListener('click', () => {
    d.status = 'Certificate issued'; d.certDate = todayISO(); d.certNo = `F4/${digits(6)}`;
    save(); toast(`Form 4 certificate ${d.certNo} issued (practice)`); refresh();
  });
  $('[data-print-cert]', root)?.addEventListener('click', () => {
    printView(`Form 4 certificate — ${d.certNo}`, `<div class="box"><h1>FAST-DS 2026 — Certificate in Form 4</h1>
      <p class="muted">Practice certificate — not a government document</p>
      <table><tbody>
        <tr><th>Certificate No.</th><td>${esc(d.certNo)}</td><th>Date</th><td>${esc(niceDate(d.certDate))}</td></tr>
        <tr><th>Declarant</th><td>${esc(d.name)}</td><th>PAN</th><td>${esc(d.pan)}</td></tr>
        <tr><th>Form 1 acknowledgement</th><td>${esc(d.form1Ack)}</td><th>Form 2 order</th><td>${esc(d.orderNo)} dated ${esc(niceDate(d.orderDate))}</td></tr>
        <tr><th>Challan ITNS 289</th><td>${esc(d.challanNo)}</td><th>Paid on</th><td>${esc(niceDate(d.paidOn))}</td></tr>
        <tr><th>Amount paid</th><td><b>${fmtINR(d.totalPaid)}</b></td><th>Form 3 acknowledgement</th><td>${esc(d.form3Ack)}</td></tr>
      </tbody></table>
      <p>Assets / income declared:</p>
      <table><thead><tr><th>Type</th><th>Description</th><th>Location</th><th>Value</th></tr></thead><tbody>
        ${(d.entries || []).map((e) => `<tr><td>${e.type}</td><td>${esc(e.description)}</td><td>${esc(e.location || '—')}</td><td>${fmtINR(e.value)}</td></tr>`).join('')}
      </tbody></table></div>`);
  });
}

export function fastdsPage(params) {
  ensureArrays();
  const id = params.get('id');
  if (id) {
    const d = byId(id);
    if (d) {
      return { html: formPage(params, d), mount: (root) => mountForm(root, params, d) };
    }
  }
  const html = dashboard(params);
  return {
    html,
    mount(root) {
      $('[data-new-fd]', root)?.addEventListener('click', () => {
        if (!state.training.taxpayers.length) { toast('Register a taxpayer under Income Tax first'); return; }
        openNewDeclaration(root);
      });
    },
  };
}
