import { state, save } from '../store.js';
import { fmtINR, todayISO, niceDate } from '../calc.js';
import { esc, $, $$, badge, table, emptyState, toast, formObject, confirmDialog, printView } from '../ui.js';
import {
  refresh, go, stateOptions, stateCodeOf, digits, trainingShell, kvRows,
  ensureArrays, PAN_RE, districtsForState, stateCapital, GSTIN_RE, todayLong,
} from './common.js';
import { APPROVAL_SECONDS, startWait, waitTimerHtml, timerChip, approvedStamp } from '../approvals.js';
import { gstShell } from './gstportal.js';

ensureArrays();

const CONSTITUTIONS = [
  'Proprietorship', 'Partnership', 'Limited Liability Partnership', 'Private Limited Company',
  'Public Limited Company', 'One Person Company', 'Foreign Company', 'Foreign Limited Liability Partnership',
  'Hindu Undivided Family', 'Society / Club / Trust / AOP', 'Government Department', 'Local Authority', 'Others',
];
const REG_REASONS = [
  'Crossing the Threshold', 'Inter-State supply', 'Liability to pay as recipient of goods or services',
  'Transfer / Succession of business', 'Death of the Proprietor', 'De-merger', 'Change in constitution of business',
  'Merger / Amalgamation', 'E-Commerce Operator', 'Selling through e-Commerce portal', 'Voluntary Basis',
  'Input Service Distributor only', 'Supplies on behalf of other taxable Person', 'SEZ Unit', 'SEZ Developer', 'Others',
];
const PROOFS = ['Partnership Deed', 'Certificate of Incorporation', 'Registration Certificate', 'Trust Deed', 'Any other proof substantiating constitution'];
const PREMISES = ['Own', 'Rented', 'Leased', 'Shared', 'Co-working', 'Others'];
const APPS = () => state.training.gstApplications;
const byId = (id) => APPS().find((a) => a.id === id);

function listPage(params) {
  const apps = APPS();
  const approved = apps.filter((a) => a.status === 'Approved' && !a.cancelled).length;
  const pending = apps.filter((a) => a.status === 'Pending');
  const rows = apps.map((a) => [
    `<a href="#training?tab=gstreg&id=${esc(a.id)}"><b>${esc(a.tradeName || a.legalName)}</b></a><br><span class="muted small">${esc(a.legalName)} · ${esc(a.pan)}</span>`,
    esc(a.state), `<span class="mono">${esc(a.trn || '—')}</span>`, `<span class="mono">${esc(a.gstin || '—')}</span>`,
    a.status === 'Pending'
      ? `${badge('Pending approval')}<br>${timerChip(a.approvalDueAt)}`
      : badge(a.cancelled ? 'Cancelled' : a.status),
    niceDate(a.createdOn),
    `<a class="btn xs ghost" href="#training?tab=gstreg&id=${esc(a.id)}">Open</a>`,
  ]);
  return gstShell(params, 'GST Registration', `
    <div class="page-head" style="margin-bottom:12px">
      <div><div class="muted small">Services › Registration › New Registration</div>
        <h2 style="margin-bottom:4px">Apply for GST registration</h2>
        <p>Part A gives a Temporary Reference Number (TRN). Part B is Form GST REG-01 and gives an ARN. The application then goes to the GST officer; in this practice build it is approved automatically after ${APPROVAL_SECONDS} seconds and a dummy GSTIN is issued with its certificate.</p></div>
      <div class="toolbar"><a class="btn" href="#training?tab=gstreg&step=a">+ New Registration</a></div>
    </div>
    ${pending.map((a) => `<div class="inline-note warn-note" style="margin-bottom:10px">Application <b>${esc(a.tradeName || a.legalName)}</b> (ARN <span class="mono">${esc(a.arn || '—')}</span>) is with the GST officer for approval. ${timerChip(a.approvalDueAt)} <a href="#training?tab=gstreg&id=${esc(a.id)}">View status →</a></div>`).join('')}
    <div class="card">
      <div class="card-title-row"><h2>My applications</h2><span class="muted small">${apps.length} application${apps.length === 1 ? '' : 's'}, ${approved} GSTIN${approved === 1 ? '' : 's'}</span></div>
      ${table(['Business', 'State', 'TRN', 'GSTIN', 'Status', 'Applied on', ''], rows, 'No registration applications yet. Start with New Registration (Form GST REG-01).')}
    </div>
    <div class="card">
      <h3>How the practice registration works</h3>
      <ol class="small" style="margin:8px 0 0 18px;line-height:1.9">
        <li><b>Part A</b> — applicant type, State, legal name, PAN, email and mobile; an OTP is shown on screen and a dummy TRN is issued.</li>
        <li><b>Part B</b> — Business Details, Promoter / Partners, Authorised Signatory, Principal Place of Business, Goods and Services, Bank Accounts and Verification.</li>
        <li><b>Submit with EVC</b> — a dummy ARN is generated and the application is sent to the GST officer. A highlighted countdown shows the time left for approval.</li>
        <li><b>Auto-approval after ${APPROVAL_SECONDS} seconds</b> — no trainer or admin has to press anything. When the timer ends the application is approved, a dummy GSTIN and registration certificate (REG-06) are issued, and that GSTIN becomes your practice book's GSTIN and unlocks GST Returns.</li>
      </ol>
      <p class="muted small" style="margin-top:8px">Training only: registration is modelled on the Form GST REG-01 in force from 1 November 2026 (One Person Company, proof of constitution, CIN / LLPIN, SEZ Entity ID, section 9(5) operators). Nothing is filed on the GST portal.</p>
    </div>`);
}

function partAPage(params) {
  return gstShell(params, 'GST Registration', `
    <div class="page-head" style="margin-bottom:12px">
      <div><div class="muted small">Services › Registration › New Registration</div><h2 style="margin-bottom:4px">New Registration — Part A</h2>
      <p>Generate a Temporary Reference Number (TRN). Fields marked <span class="req">*</span> are mandatory.</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=gstreg">← Applications</a></div>
    </div>
    <form id="gstreg-a" class="card" style="max-width:900px">
      <div class="card-title-row"><h2>User credentials</h2><span class="muted small">1 User Credentials → 2 OTP Verification</span></div>
      <div class="form-grid three">
        <div class="field"><label class="req">I am a</label><select name="applicantType" required>
          <option value="Taxpayer">Taxpayer</option><option value="Tax Deductor">Tax Deductor</option><option value="Tax Collector (e-Commerce)">Tax Collector (e-Commerce)</option>
          <option value="GST Practitioner">GST Practitioner</option><option value="Non Resident Taxable Person">Non Resident Taxable Person</option>
          <option value="United Nation Body">United Nation Body</option><option value="Other Notified Person">Other Notified Person</option></select></div>
        <div class="field"><label class="req">State / UT</label><select name="state" required>${stateOptions(state.company.state)}</select></div>
        <div class="field"><label>District</label><select name="district">${districtsForState(state.company.state).map((d) => `<option>${esc(d)}</option>`).join('')}</select></div>
        <div class="field"><label class="req">Legal Name of Business</label><input name="legalName" value="${esc(state.company.legalName || '')}" required></div>
        <div class="field"><label class="req">PAN</label><input name="pan" value="${esc(state.company.pan || '')}" maxlength="10" style="text-transform:uppercase" placeholder="AAAPA1234A" required></div>
        <div class="field"><label>PAN holder type</label><select name="panKind">${['Individual / Proprietor', 'Company', 'Firm / LLP', 'Hindu Undivided Family', 'Trust', 'Association of Persons', 'Government'].map((x) => `<option>${x}</option>`).join('')}</select></div>
        <div class="field"><label class="req">Trade Name</label><input name="tradeName" value="${esc(state.company.name || '')}" required></div>
        <div class="field"><label class="req">Email ID</label><input name="email" type="email" value="${esc(state.company.email || 'practice@example.com')}" required></div>
        <div class="field"><label class="req">Mobile Number</label><input name="mobile" inputmode="numeric" maxlength="10" value="${esc(state.company.phone || '9000000000')}" required></div>
      </div>
      <div class="form-actions">
        <a class="btn ghost" href="#training?tab=gstreg">Cancel</a>
        <button class="btn" type="submit">Proceed</button>
      </div>
      <p class="muted small" style="margin-top:10px">Practice note: the TRN, OTP and all later numbers are dummy numbers generated in this browser.</p>
    </form>`, { active: 'gstreg' });
}

function mountPartA(root) {
  const form = $('#gstreg-a', root);
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = formObject(form);
    const pan = d.pan.toUpperCase().trim();
    if (!PAN_RE.test(pan)) { toast('PAN must be 10 characters like AAAPA1234A'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) { toast('Enter a valid email ID'); return; }
    if (!/^\d{10}$/.test(d.mobile)) { toast('Mobile number must be 10 digits'); return; }
    const id = `gst_${Date.now().toString(36)}${Math.floor(Math.random() * 900 + 100)}`;
    const trn = `${stateCodeOf(d.state)}${digits(10)}TRN`;
    const app = {
      id, applicantType: d.applicantType, state: d.state, stateCode: stateCodeOf(d.state), district: d.district,
      legalName: d.legalName.trim(), tradeName: d.tradeName.trim(), pan, panKind: d.panKind,
      email: d.email.trim(), mobile: d.mobile, trn, otp: digits(6), createdOn: todayISO(), status: 'Draft',
      partB: { legalName: d.legalName.trim(), pan, tradeName: d.tradeName.trim(), state: d.state, district: d.district },
    };
    APPS().push(app);
    save();
    toast(`OTP ${app.otp} verified (practice) — TRN ${trn} generated`);
    go(`#training?tab=gstreg&id=${id}`);
  });
  const stateSel = form.querySelector('[name="state"]');
  const distSel = form.querySelector('[name="district"]');
  stateSel?.addEventListener('change', () => {
    if (distSel) distSel.innerHTML = districtsForState(stateSel.value).map((d) => `<option>${esc(d)}</option>`).join('');
  });
}

function partBProgress(app) {
  const b = app.partB || {};
  const checks = [
    ['Business Details', Boolean(b.constitution && b.reason && (b.composition ? b.compCat : true))],
    ['Promoter / Partners', Boolean(b.promoterFirst && b.promoterPan && b.promoterAadhaar)],
    ['Authorized Signatory', Boolean(b.signatoryName && b.signatoryDesignation)],
    ['Principal Place of Business', Boolean(b.placeAddress && b.placePincode)],
    ['Goods and Services', Boolean((app.goods || []).length || (app.services || []).length)],
    ['Verification', Boolean(b.declaration && b.signatoryName)],
    ['Bank Accounts (optional)', Boolean(b.bankAccount)],
    ['Aadhaar Authentication (optional)', Boolean(b.aadhaarAuth)],
  ];
  const mandatory = checks.slice(0, 6);
  const done = mandatory.filter(([, ok]) => ok).length;
  return { checks, done, pct: Math.round((done / mandatory.length) * 100) };
}

function detailPage(params, app) {
  const b = app.partB || {};
  const prog = partBProgress(app);
  const editable = app.status === 'Draft';
  const dis = editable ? '' : 'disabled';
  const stateList = districtsForState(app.state);
  const opts = (list, val) => list.map((x) => `<option ${String(x) === String(val || '') ? 'selected' : ''}>${esc(x)}</option>`).join('');

  const progress = `<div class="card">
    <div class="card-title-row"><h2>Application</h2>${badge(app.status === 'Pending' ? 'Pending approval' : app.status === 'Approved' ? (app.cancelled ? 'Cancelled' : 'Approved') : 'Draft')}</div>
    <div class="kv">
      <span class="k">Application type</span><span class="v">${esc(app.applicantType)}</span>
      <span class="k">Temporary Reference Number</span><span class="v mono">${esc(app.trn)}</span>
      <span class="k">State / UT</span><span class="v">${esc(app.state)}</span>
      <span class="k">Legal Name</span><span class="v">${esc(app.legalName)}</span>
      <span class="k">Trade Name</span><span class="v">${esc(app.tradeName)}</span>
      <span class="k">PAN</span><span class="v mono">${esc(app.pan)}</span>
      <span class="k">Profile</span><span class="v">${prog.pct}% of the mandatory tabs</span>
    </div>
    <div class="checklist" style="margin-top:12px">
      ${prog.checks.map(([label, ok]) => `<div class="small">${ok ? '<span style="color:var(--ok,#18794e)">✓</span>' : '<span class="muted">○</span>'} ${esc(label)}</div>`).join('')}
    </div>
    ${app.arn ? `<div class="inline-note ${app.status === 'Pending' ? 'warn-note' : 'ok-note'}" style="margin-top:12px">ARN <b class="mono">${esc(app.arn)}</b> · submitted ${niceDate(app.submittedOn)}${app.status === 'Pending' ? ' · with the GST officer for approval' : ''}</div>` : ''}
    ${app.status === 'Pending' ? `<div class="toolbar" style="margin-top:12px"><span class="muted small">Approval is automatic — no trainer action is needed. The countdown above keeps running if you leave this page.</span></div>` : ''}
    ${app.gstin ? `<div class="inline-note ok-note" style="margin-top:12px">GSTIN <b class="mono">${esc(app.gstin)}</b> · ${app.cancelled ? `cancelled with effect from ${niceDate(app.cancelledOn)}` : `registered from ${niceDate(app.effectiveDate)}`}</div>` : ''}
    <div class="toolbar" style="margin-top:12px">
      ${app.status === 'Approved' && !app.cancelled ? `<button class="btn ghost" data-cert>Registration certificate</button><button class="btn ghost danger" data-cancel-reg>Cancel registration (REG-16)</button>` : ''}
      ${app.status === 'Draft' ? `<span class="muted small">Fill the tabs and press Submit with EVC.</span>` : ''}
    </div>
  </div>`;

  const formHtml = `
    <form id="gstreg-b" class="card">
      <div class="card-title-row"><h2>Form GST REG-01 — Part B</h2><span class="muted small">${editable ? 'Draft' : 'Read only'}</span></div>
      <h3>1. Business Details</h3>
      <div class="form-grid three">
        <div class="field"><label class="req">Legal Name of the Business</label><input name="b_legalName" value="${esc(b.legalName || app.legalName)}" ${dis}></div>
        <div class="field"><label>PAN</label><input name="b_pan" value="${esc(app.pan)}" ${dis}></div>
        <div class="field"><label class="req">Trade Name</label><input name="b_tradeName" value="${esc(b.tradeName || app.tradeName)}" ${dis}></div>
        <div class="field"><label class="req">Constitution of Business</label><select name="b_constitution" ${dis}><option value="">Select</option>${opts(CONSTITUTIONS, b.constitution)}</select></div>
        <div class="field"><label>CIN / LLPIN / Registration No.</label><input name="b_constNo" value="${esc(b.constNo || '')}" ${dis}></div>
        <div class="field"><label>Proof of constitution</label><select name="b_constProof" ${dis}><option value="">Select</option>${opts(PROOFS, b.constProof)}</select></div>
        <div class="field"><label class="req">Reason for registration</label><select name="b_reason" ${dis}><option value="">Select</option>${opts(REG_REASONS, b.reason)}</select></div>
        <div class="field"><label>Date liability arises</label><input type="date" name="b_dateLiability" value="${esc(b.dateLiability || todayISO())}" ${dis}></div>
        <div class="field"><label>Date of commencement</label><input type="date" name="b_dateCommencement" value="${esc(b.dateCommencement || todayISO())}" ${dis}></div>
        <div class="field full"><label>Business activities</label><input name="b_activities" value="${esc(b.activities || '')}" placeholder="e.g. Trader of goods, works contractor, consultant" ${dis}></div>
        <div class="field"><label class="check"><input type="checkbox" name="b_casual" ${b.casual ? 'checked' : ''} ${dis}> Casual taxable person / Non-resident taxable person</label></div>
        <div class="field"><label class="check"><input type="checkbox" name="b_composition" ${b.composition ? 'checked' : ''} ${dis}> Opting for composition levy (section 10)</label></div>
        <div class="field"><label>Composition category</label><select name="b_compCat" ${dis}><option value="">Select</option>${opts(['Manufacturer of goods: 1%', 'Restaurant service: 5%', 'Trader of goods: 1%', 'Services under section 10(2A): 6%'], b.compCat)}</select></div>
        <div class="field full"><label class="check"><input type="checkbox" name="b_sez" ${b.sez ? 'checked' : ''} ${dis}> SEZ unit / SEZ developer (SEZ Entity ID)</label></div>
        <div class="field"><label>SEZ Entity ID</label><input name="b_sezId" value="${esc(b.sezId || '')}" ${dis}></div>
        <div class="field"><label>UIN (embassy / UN body)</label><input name="b_uin" value="${esc(b.uin || '')}" ${dis}></div>
        <div class="field full"><label>Existing GSTINs of the business</label><input name="b_existingGstin" value="${esc(b.existingGstin || '')}" placeholder="Optional" ${dis}></div>
      </div>

      <div class="section-sep"></div><h3>2. Promoter / Partners</h3>
      <div class="form-grid three">
        <div class="field"><label class="req">First Name</label><input name="b_promoterFirst" value="${esc(b.promoterFirst || '')}" ${dis}></div>
        <div class="field"><label>Middle Name</label><input name="b_promoterMiddle" value="${esc(b.promoterMiddle || '')}" ${dis}></div>
        <div class="field"><label class="req">Last Name</label><input name="b_promoterLast" value="${esc(b.promoterLast || '')}" ${dis}></div>
        <div class="field"><label class="req">PAN</label><input name="b_promoterPan" value="${esc(b.promoterPan || app.pan)}" maxlength="10" ${dis}></div>
        <div class="field"><label class="req">Aadhaar (12 digits, dummy)</label><input name="b_promoterAadhaar" value="${esc(b.promoterAadhaar || '')}" maxlength="12" ${dis}></div>
        <div class="field"><label>Date of Birth</label><input type="date" name="b_promoterDob" value="${esc(b.promoterDob || '')}" ${dis}></div>
        <div class="field"><label>Designation</label><input name="b_promoterDesignation" value="${esc(b.promoterDesignation || 'Proprietor')}" ${dis}></div>
        <div class="field"><label>Mobile</label><input name="b_promoterMobile" value="${esc(b.promoterMobile || app.mobile)}" ${dis}></div>
        <div class="field"><label>Email</label><input name="b_promoterEmail" value="${esc(b.promoterEmail || app.email)}" ${dis}></div>
        <div class="field full"><label>Residential address</label><input name="b_promoterAddress" value="${esc(b.promoterAddress || '')}" ${dis}></div>
      </div>

      <div class="section-sep"></div><h3>3. Authorised Signatory</h3>
      <div class="form-grid three">
        <div class="field"><label class="req">Name</label><input name="b_signatoryName" value="${esc(b.signatoryName || '')}" ${dis}></div>
        <div class="field"><label class="req">Designation</label><input name="b_signatoryDesignation" value="${esc(b.signatoryDesignation || 'Proprietor')}" ${dis}></div>
        <div class="field"><label>Mobile</label><input name="b_signatoryMobile" value="${esc(b.signatoryMobile || app.mobile)}" ${dis}></div>
        <div class="field"><label class="check"><input type="checkbox" name="b_aadhaarAuth" ${b.aadhaarAuth ? 'checked' : ''} ${dis}> Aadhaar authentication opted (optional)</label></div>
      </div>

      <div class="section-sep"></div><h3>4. Principal Place of Business</h3>
      <div class="form-grid three">
        <div class="field full"><label class="req">Flat / Door / Building / Floor</label><input name="b_placeAddress" value="${esc(b.placeAddress || state.company.address || '')}" ${dis}></div>
        <div class="field"><label>Road / Street / Locality</label><input name="b_placeStreet" value="${esc(b.placeStreet || '')}" ${dis}></div>
        <div class="field"><label class="req">District</label><select name="b_placeDistrict" ${dis}>${opts(stateList, b.placeDistrict || app.district)}</select></div>
        <div class="field"><label class="req">PIN Code</label><input name="b_placePincode" value="${esc(b.placePincode || state.company.pincode || '')}" maxlength="6" placeholder="6-digit PIN" ${dis}></div>
        <div class="field"><label>Premises type</label><select name="b_premisesType" ${dis}>${opts(PREMISES, b.premisesType || 'Own')}</select></div>
        <div class="field"><label>Nature of possession</label><input name="b_possession" value="${esc(b.possession || '')}" placeholder="Owner / Lessor name" ${dis}></div>
      </div>

      <div class="section-sep"></div><h3>5. Goods and Services</h3>
      <div class="form-grid">
        <div class="field"><label>Goods (one per line: HSN | Description | UQC | Rate %)</label>
          <textarea name="b_goods" rows="3" placeholder="1006 | Rice | KGS | 5" ${dis}>${esc((app.goods || []).map((g) => `${g.hsn} | ${g.desc} | ${g.uqc} | ${g.rate}`).join('\n'))}</textarea></div>
        <div class="field"><label>Services (one per line: SAC | Description)</label>
          <textarea name="b_services" rows="3" placeholder="998212 | Engineering consultancy" ${dis}>${esc((app.services || []).map((s) => `${s.sac} | ${s.desc}`).join('\n'))}</textarea></div>
      </div>
      ${(app.goods || app.services || []).length ? table(['Type', 'Code', 'Description', 'Rate'], [
        ...(app.goods || []).map((g) => ['Goods', esc(g.hsn), esc(g.desc), `${g.rate}%`]),
        ...(app.services || []).map((s) => ['Services', esc(s.sac), esc(s.desc), '—']),
      ]) : ''}

      <div class="section-sep"></div><h3>6. Bank Accounts (optional)</h3>
      <div class="form-grid three">
        <div class="field"><label>Bank Account Number</label><input name="b_bankAccount" value="${esc(b.bankAccount || '')}" ${dis}></div>
        <div class="field"><label>IFSC</label><input name="b_bankIfsc" value="${esc(b.bankIfsc || '')}" ${dis}></div>
        <div class="field"><label>Bank Name</label><input name="b_bankName" value="${esc(b.bankName || '')}" ${dis}></div>
        <div class="field"><label>Branch</label><input name="b_bankBranch" value="${esc(b.bankBranch || '')}" ${dis}></div>
        <div class="field"><label>Account type</label><select name="b_bankType" ${dis}>${opts(['Current', 'Savings', 'Cash / Credit', 'Overdraft'], b.bankType || 'Current')}</select></div>
      </div>

      <div class="section-sep"></div><h3>7. Verification</h3>
      <div class="form-grid three">
        <div class="field"><label>Place</label><input name="b_verifyPlace" value="${esc(b.verifyPlace || stateCapital(app.state))}" ${dis}></div>
        <div class="field"><label>Date</label><input name="b_verifyDate" value="${esc(b.verifyDate || todayISO())}" ${dis}></div>
        <div class="field full"><label class="check"><input type="checkbox" name="b_declaration" ${b.declaration ? 'checked' : ''} ${dis}> I declare that the information given is true and complete to the best of my knowledge (practice declaration).</label></div>
      </div>
      ${editable ? `<div class="form-actions">
        <button type="button" class="btn ghost" data-save-draft>Save Draft</button>
        <button type="submit" class="btn">Submit with EVC</button>
      </div>` : `<div class="form-actions"><a class="btn ghost" href="#training?tab=gstreg">← Back to applications</a></div>`}
    </form>`;

  const statusPanel = app.status === 'Pending'
    ? waitTimerHtml({
      dueAt: app.approvalDueAt, startedAt: app.approvalStartedAt, seconds: app.approvalSeconds || APPROVAL_SECONDS,
      title: 'Application submitted to the GST officer',
      subtitle: `${app.tradeName || app.legalName} · new registration`,
      refHtml: `ARN <b class="mono">${esc(app.arn || '—')}</b> · submitted on ${esc(niceDate(app.submittedOn))} · TRN <span class="mono">${esc(app.trn)}</span>`,
      office: 'the GST officer',
      steps: ['<b>1</b> Application received', '<b>2</b> Officer approval (automatic)', '<b>3</b> GSTIN + REG-06 certificate'],
    })
    : app.status === 'Approved'
      ? approvedStamp(app.approvedAtMs, `GSTIN <b class="mono">${esc(app.gstin)}</b> issued · certificate No. <span class="mono">${esc(app.certificateNo || '—')}</span>${app.cancelled ? ' · registration cancelled under REG-16' : ''}`)
      : '';

  return gstShell(params, 'GST Registration', `
    <div class="page-head" style="margin-bottom:12px">
      <div><div class="muted small">Home › Services › Registration › Application for New Registration</div>
        <h2 style="margin-bottom:4px">${esc(app.tradeName || app.legalName)}</h2>
        <p>Application Type: New Registration · TRN <span class="mono">${esc(app.trn)}</span></p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=gstreg">← Applications</a></div>
    </div>
    ${statusPanel}
    <div class="grid split"><div>${formHtml}</div><div style="display:grid;gap:14px">${progress}</div></div>`, { active: 'gstreg' });
}

function collectPartB(app, d) {
  const goods = String(d.b_goods || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p[0])
    .map(([hsn, desc, uqc, rate]) => ({ hsn: hsn || '', desc: desc || '', uqc: uqc || 'NOS', rate: Number(rate) || 0 }));
  const services = String(d.b_services || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p[0])
    .map(([sac, desc]) => ({ sac: sac || '', desc: desc || '' }));
  const str = (k) => String(d[k] || '').trim();
  app.partB = {
    legalName: str('b_legalName') || app.legalName, pan: app.pan, tradeName: str('b_tradeName') || app.tradeName,
    state: app.state, district: app.district, constitution: str('b_constitution'), constNo: str('b_constNo'),
    constProof: str('b_constProof'), reason: str('b_reason'), dateLiability: str('b_dateLiability'),
    dateCommencement: str('b_dateCommencement'), activities: str('b_activities'), casual: d.b_casual === 'on',
    composition: d.b_composition === 'on', compCat: str('b_compCat'), sez: d.b_sez === 'on', sezId: str('b_sezId'),
    uin: str('b_uin'), existingGstin: str('b_existingGstin'),
    promoterFirst: str('b_promoterFirst'), promoterMiddle: str('b_promoterMiddle'), promoterLast: str('b_promoterLast'),
    promoterPan: str('b_promoterPan').toUpperCase(), promoterAadhaar: str('b_promoterAadhaar'), promoterDob: str('b_promoterDob'),
    promoterDesignation: str('b_promoterDesignation'), promoterMobile: str('b_promoterMobile'), promoterEmail: str('b_promoterEmail'),
    promoterAddress: str('b_promoterAddress'),
    signatoryName: str('b_signatoryName'), signatoryDesignation: str('b_signatoryDesignation'),
    signatoryMobile: str('b_signatoryMobile'), aadhaarAuth: d.b_aadhaarAuth === 'on',
    placeAddress: str('b_placeAddress'), placeStreet: str('b_placeStreet'), placeDistrict: str('b_placeDistrict'),
    placePincode: str('b_placePincode'), premisesType: str('b_premisesType'), possession: str('b_possession'),
    bankAccount: str('b_bankAccount'), bankIfsc: str('b_bankIfsc'), bankName: str('b_bankName'),
    bankBranch: str('b_bankBranch'), bankType: str('b_bankType'),
    verifyPlace: str('b_verifyPlace'), verifyDate: str('b_verifyDate'), declaration: d.b_declaration === 'on',
  };
  app.goods = goods;
  app.services = services;
  if (app.partB.legalName) app.legalName = app.partB.legalName;
  if (app.partB.tradeName) app.tradeName = app.partB.tradeName;
}

function mountDetail(root, app) {
  const form = $('#gstreg-b', root);
  if (form && app.status === 'Draft') {
    const saveDraft = () => { collectPartB(app, formObject(form)); save(); toast('Draft saved'); refresh(); };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      collectPartB(app, formObject(form));
      const b = app.partB;
      const missing = [];
      if (!b.constitution) missing.push('constitution of business');
      if (!b.reason) missing.push('reason for registration');
      if (b.composition && !b.compCat) missing.push('composition category');
      if (!b.promoterFirst || !b.promoterLast) missing.push('promoter name');
      if (!PAN_RE.test(b.promoterPan)) missing.push('promoter PAN (AAAPA1234A)');
      if (!/^\d{12}$/.test(b.promoterAadhaar)) missing.push('promoter Aadhaar (12 digits)');
      if (!b.signatoryName) missing.push('authorised signatory name');
      if (!b.placeAddress || !/^\d{6}$/.test(b.placePincode)) missing.push('principal place of business and 6-digit PIN');
      if (!app.goods.length && !app.services.length) missing.push('at least one good or service');
      if (!b.declaration) missing.push('verification declaration');
      if (missing.length) { save(); toast(`Complete: ${missing.join(', ')}`); refresh(); return; }
      app.status = 'Pending';
      app.arn = `AA${app.stateCode}${digits(13)}`;
      app.submittedOn = todayISO();
      app.approvedOn = '';
      app.approvedAtMs = 0;
      app.gstin = '';
      startWait(app, APPROVAL_SECONDS);
      save();
      toast(`Part B submitted (practice) — ARN ${app.arn}. Sent to the GST officer; approval in ${APPROVAL_SECONDS} sec.`);
      refresh();
    });
    form.querySelector('[data-save-draft]')?.addEventListener('click', saveDraft);
  }
  $('[data-cert]', root)?.addEventListener('click', () => {
    const b = app.partB || {};
    const html = `<div class="box"><h1>Government of India — Registration Certificate</h1>
      <p class="muted">Form GST REG-06 · Practice certificate — not a government document</p>
      <p><b>Registration Number (GSTIN):</b> ${esc(app.gstin)}</p>
      <p><b>Legal Name:</b> ${esc(b.legalName || app.legalName)}</p>
      <p><b>Trade Name:</b> ${esc(b.tradeName || app.tradeName)}</p>
      <p><b>Constitution:</b> ${esc(b.constitution || '—')}</p>
      <p><b>Principal Place of Business:</b> ${esc([b.placeAddress, b.placeStreet, b.placeDistrict, app.state, b.placePincode].filter(Boolean).join(', '))}</p>
      <p><b>Date of Liability:</b> ${esc(niceDate(app.effectiveDate))}</p>
      <table><thead><tr><th>Type</th><th>Code</th><th>Description</th></tr></thead><tbody>
        ${(app.goods || []).map((g) => `<tr><td>Goods</td><td>${esc(g.hsn)}</td><td>${esc(g.desc)}</td></tr>`).join('')}
        ${(app.services || []).map((s) => `<tr><td>Services</td><td>${esc(s.sac)}</td><td>${esc(s.desc)}</td></tr>`).join('')}
      </tbody></table>
      <p class="muted">Certificate No. ${esc(app.certificateNo || '—')} · issued ${esc(todayLong())} · practice only</p></div>`;
    printView(`GST Registration Certificate — ${app.gstin}`, html);
  });
  $('[data-cancel-reg]', root)?.addEventListener('click', async () => {
    if (!await confirmDialog('Cancel this GST registration (Form GST REG-16)? The GSTIN stops being active in practice.', { title: 'Cancel registration', okText: 'Cancel registration' })) return;
    app.cancelled = true;
    app.cancelledOn = todayISO();
    app.cancelReason = 'Discontinuance of business (practice)';
    if (state.company.gstin === app.gstin) state.company.gstin = '';
    save();
    toast('Registration cancelled (REG-16 practice)');
    refresh();
  });
}

export function gstRegPage(params) {
  const id = params.get('id');
  const step = params.get('step');
  if (id) {
    const app = byId(id);
    if (app) return { html: detailPage(params, app), mount: (root) => mountDetail(root, app) };
  }
  if (step === 'a') return { html: partAPage(params), mount: mountPartA };
  return { html: listPage(params) };
}
