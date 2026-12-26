import { state, save } from '../store.js';
import {
  round2, num, fmtINR, todayISO, niceDate, gstSplit, gstDueDate, gst3bLateFee, gst3bInterest,
  fpToISO, fpLabel, isoToFp, sumBy,
} from '../calc.js';
import {
  esc, $, $$, badge, emptyState, table, showModal, closeModal, confirmDialog, toast, formObject, numVal,
} from '../ui.js';
import {
  refresh, go, stateOptions, kvRows, ensureArrays, fakeAck, digits, MONTHS_2026,
} from './common.js';
import { gstShell } from './gstportal.js';

ensureArrays();

const FY_LIST = [2026, 2025, 2024, 2023];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DEFAULT_FP = '112026';

function gstDrafts() {
  if (!state.training.gstDrafts || typeof state.training.gstDrafts !== 'object') state.training.gstDrafts = {};
  return state.training.gstDrafts;
}
const dkey = (kind, gstin, fp) => `${kind}:${gstin}:${fp}`;
function getDraft(kind, gstin, fp, make = () => ({})) {
  const d = gstDrafts();
  const k = dkey(kind, gstin, fp);
  if (!d[k]) d[k] = make();
  return d[k];
}
function dropDraft(kind, gstin, fp) { delete gstDrafts()[dkey(kind, gstin, fp)]; }

export function approvedGstins() {
  return ensureArrays().gstApplications.filter((a) => a.status === 'Approved' && a.gstin && !a.cancelled);
}

function activeGstin(params) {
  const apps = approvedGstins();
  const wanted = params.get('g');
  return apps.find((a) => a.gstin === wanted) || apps.find((a) => a.gstin === state.company.gstin) || apps[0] || null;
}

function activeFp(params) {
  const fp = params.get('fp');
  return /^[A-Za-z0-9]{6}$/.test(String(params.get('fp') || '')) && fp ? fp : DEFAULT_FP;
}

// Build the outward supply rows for a month from the practice sales book.
export function supplyRowsFromBooks(fp) {
  const month = fpToISO(fp);
  if (!month) return [];
  return state.invoices
    .filter((i) => String(i.date || '').startsWith(month) && !['Draft', 'Cancelled'].includes(i.status))
    .map((i) => ({
      id: `inv_${i.id}`, source: 'Books', invoiceNo: i.no, date: i.date,
      buyerName: String(i.buyerName || '').split('\n')[0] || 'Customer',
      buyerGstin: (i.buyerGstin || '').toUpperCase(),
      pos: i.buyerState || state.company.state,
      taxable: round2(i.taxable), cgst: round2(i.cgst), sgst: round2(i.sgst), igst: round2(i.igst),
      type: (i.buyerGstin || '').toUpperCase() ? 'B2B' : 'B2C',
    }));
}

export function gstr2bFor(fp) {
  const month = fpToISO(fp);
  const purchases = state.purchases
    .filter((p) => String(p.date || '').startsWith(month) && p.status !== 'Cancelled')
    .map((p) => ({
      supplier: p.supplier, gstin: (p.gstin || '').toUpperCase(), invoiceNo: p.billNo || p.no, date: p.date,
      taxable: round2(p.taxable), cgst: round2(p.cgst), sgst: round2(p.sgst), igst: round2(p.igst),
      rcm: !!p.rcm,
    }));
  const itc = { cgst: 0, sgst: 0, igst: 0 };
  for (const p of purchases) { itc.cgst += p.cgst; itc.sgst += p.sgst; itc.igst += p.igst; }
  itc.cgst = round2(itc.cgst); itc.sgst = round2(itc.sgst); itc.igst = round2(itc.igst);
  itc.total = round2(itc.cgst + itc.sgst + itc.igst);
  return { purchases, itc };
}

// Set-off of input tax credit against output tax under the practice rules:
// IGST credit first, then CGST and SGST credit; IGST credit may be used
// against CGST/SGST and CGST/SGST credit against IGST.
export function setOffCredit(liability, itc) {
  const l = { igst: round2(liability.igst), cgst: round2(liability.cgst), sgst: round2(liability.sgst) };
  const c = { igst: round2(itc.igst), cgst: round2(itc.cgst), sgst: round2(itc.sgst) };
  const use = { igst: 0, cgst: 0, sgst: 0 };
  // IGST credit
  let x = Math.min(c.igst, l.igst); c.igst -= x; l.igst -= x; use.igst += x;
  x = Math.min(c.igst, l.cgst); c.igst -= x; l.cgst -= x; use.igst += x;
  x = Math.min(c.igst, l.sgst); c.igst -= x; l.sgst -= x; use.igst += x;
  // CGST credit
  x = Math.min(c.cgst, l.cgst); c.cgst -= x; l.cgst -= x; use.cgst += x;
  x = Math.min(c.cgst, l.igst); c.cgst -= x; l.igst -= x; use.cgst += x;
  // SGST credit
  x = Math.min(c.sgst, l.sgst); c.sgst -= x; l.sgst -= x; use.sgst += x;
  x = Math.min(c.sgst, l.igst); c.sgst -= x; l.igst -= x; use.sgst += x;
  const cash = { igst: round2(l.igst), cgst: round2(l.cgst), sgst: round2(l.sgst) };
  cash.total = round2(cash.igst + cash.cgst + cash.sgst);
  const remaining = { igst: round2(c.igst), cgst: round2(c.cgst), sgst: round2(c.sgst) };
  remaining.total = round2(remaining.igst + remaining.cgst + remaining.sgst);
  return { liability: liability, itc, used: use, cash, remaining };
}

function gstinField(gstin) {
  return `<div class="field"><label class="req">GSTIN</label><select id="g" name="g">${approvedGstins().map((a) => `<option value="${esc(a.gstin)}">${esc(a.gstin)} ${esc(a.legalName)}</option>`).join('')}</select></div>`;
}

function fyFromFp(fp) {
  const iso = fpToISO(fp);
  const [y, m] = iso.split('-').map(Number);
  return m >= 4 ? y : y - 1;
}

function fpOptionsForFy(fy) {
  const out = [];
  for (let m = 4; m <= 15; m += 1) {
    const y = m <= 12 ? fy : fy + 1;
    const mm = m <= 12 ? m : m - 12;
    out.push({ fp: `${String(mm).padStart(2, '0')}${y}`, iso: `${y}-${String(mm).padStart(2, '0')}`, label: `${MONTH_NAMES[mm - 1]} ${y}` });
  }
  return out;
}

function fyMonths(fy) { return fpOptionsForFy(fy).map((x) => x.iso); }

// ---------------------------------------------------------------------------
// Returns dashboard
// ---------------------------------------------------------------------------
function dashboardPage(params) {
  const app = activeGstin(params);
  if (!app) {
    return gstShell(params, 'GST Returns', `<div class="card">${emptyState('No GSTIN yet. Submit a GST registration application first — it is auto-approved in 30 seconds and issues your practice GSTIN — then come back to file returns.',
      '<a class="btn" href="#training?tab=gstreg&step=a">New Registration</a>')}</div>`);
  }
  const fp = activeFp(params);
  const fy = fyFromFp(fp);
  const iso = fpToISO(fp);
  const month = Number(iso.slice(5, 7));
  const quarter = month >= 4 && month <= 6 ? 1 : month >= 7 && month <= 9 ? 2 : month >= 10 ? 3 : 4;
  const g1 = state.training.gstReturns.gstr1.find((r) => r.gstin === app.gstin && r.fp === fp);
  const g3 = state.training.gstReturns.gstr3b.find((r) => r.gstin === app.gstin && r.fp === fp);
  const g9 = state.training.gstReturns.gstr9.find((r) => r.gstin === app.gstin && r.fy === fy);
  const d1 = gstDueDate(fp, 'gstr1');
  const d3 = gstDueDate(fp, 'gstr3b');

  const card = (code, title, sub, filed, due, href, actionLabel) => `<div class="card" style="display:flex;flex-direction:column;gap:8px">
      <div class="card-title-row" style="margin-bottom:0"><h3>${code}</h3>${badge(filed ? 'Filed' : 'Not Filed')}</div>
      <div class="small"><b>${esc(title)}</b><br><span class="muted">${esc(sub)}</span></div>
      <div class="small">Due Date - ${esc(niceDate(due))}${filed ? ` · Filed ${esc(niceDate(filed.filedOn))} · ARN <span class="mono">${esc(filed.arn)}</span>` : ''}</div>
      <div class="toolbar"><a class="btn sm ${filed ? 'ghost' : ''}" href="${href}">${esc(filed ? 'View' : actionLabel)}</a></div>
    </div>`;

  return gstShell(params, 'GST Returns', `
    <div class="card">
      <div class="card-title-row"><h2>File Returns</h2><span class="muted small">* indicates mandatory fields</span></div>
      <form id="ret-search" class="form-grid four">
        <div class="field"><label class="req">GSTIN</label><select name="g">${approvedGstins().map((a) => `<option value="${esc(a.gstin)}" ${a.gstin === app.gstin ? 'selected' : ''}>${esc(a.gstin)} ${esc(a.legalName)}</option>`).join('')}</select></div>
        <div class="field"><label class="req">Financial Year</label><select name="fy">${FY_LIST.map((y) => `<option value="${y}" ${y === fy ? 'selected' : ''}>${y}-${String((y + 1) % 100).padStart(2, '0')}</option>`).join('')}</select></div>
        <div class="field"><label class="req">Quarter</label><select name="q"><option value="">Select</option>${[1, 2, 3, 4].map((q) => `<option value="${q}" ${q === quarter ? 'selected' : ''}>Quarter ${q} (${['Apr - Jun', 'Jul - Sep', 'Oct - Dec', 'Jan - Mar'][q - 1]})</option>`).join('')}</select></div>
        <div class="field"><label class="req">Period</label><select name="m"><option value="">Select</option>${fpOptionsForFy(fy).map((x) => `<option value="${x.fp}" ${x.fp === fp ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></div>
        <div class="field full"><div class="toolbar"><button class="btn" type="submit">Search</button>
          <a class="btn ghost" href="#training?tab=gstret&view=annual&g=${esc(app.gstin)}&fy=${fy}">Annual Return (GSTR-9, GSTR-9C)</a></div></div>
      </form>
    </div>
    <div class="section-title-row between" style="margin:16px 0 10px"><div><b>${esc(app.legalName)} · ${esc(app.gstin)} · ${esc(fpLabel(fp))}</b></div><span class="muted small">Returns are filed in the order of their periods — earlier unfiled months stay open until filed.</span></div>
    <div class="grid two">
      ${card('GSTR-1', 'Details of outward supplies of goods or services', 'Invoice-wise details of sales, B2B and B2C, exports, credit / debit notes, HSN summary and documents issued.', g1, d1, `#training?tab=gstr1&g=${esc(app.gstin)}&fp=${fp}`, 'Prepare Online')}
      <div class="card" style="display:flex;flex-direction:column;gap:8px">
        <div class="card-title-row" style="margin-bottom:0"><h3>GSTR-2B</h3><span class="muted small">Auto drafted · 14th</span></div>
        <div class="small"><b>Auto Drafted ITC Statement</b><br><span class="muted">The statement of input tax credit for the period, prepared from the suppliers' filed GSTR-1.</span></div>
        <div class="toolbar"><a class="btn sm ghost" href="#training?tab=gst2&view=2b&g=${esc(app.gstin)}&fp=${fp}">View GSTR-2B</a>
          <a class="btn sm ghost" href="#training?tab=gst2&view=2a&g=${esc(app.gstin)}&fp=${fp}">View GSTR-2A</a></div>
      </div>
      ${card('GSTR-3B', 'Monthly summary return and payment', 'Summary of outward supplies, input tax credit, the set-off and the tax paid by challan. Due on the 20th of the next month.', g3, d3, `#training?tab=gstr3b&g=${esc(app.gstin)}&fp=${fp}`, 'Prepare Online')}
      ${card('GSTR-9', `Annual Return for FY ${fy}-${String((fy + 1) % 100).padStart(2, '0')}`, 'Annual turnover, tax paid and ITC availed, reconciled with GSTR-9C where applicable.', g9, `${fy + 1}-12-31`, `#training?tab=gstret&view=annual&g=${esc(app.gstin)}&fy=${fy}`, 'Prepare Online')}
    </div>
    <p class="muted small" style="margin-top:12px">Practice note: due dates follow the normal monthly calendar (11th for GSTR-1, 20th for GSTR-3B). Extended dates notified by the Government are not modelled. Nothing is sent to the GST portal.</p>`);
}

function mountDashboard(root) {
  const form = $('#ret-search', root);
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = formObject(form);
    const fp = d.m || `${String(new Date().getMonth() + 1).padStart(2, '0')}${new Date().getFullYear()}`;
    go(`#training?tab=gstret&g=${encodeURIComponent(d.g)}&fp=${encodeURIComponent(fp)}`);
  });
  form.fy.addEventListener('change', () => { form.m.value = ''; });
  form.m.addEventListener('change', () => {
    if (form.m.value) { form.q.value = ''; }
  });
}

// ---------------------------------------------------------------------------
// GSTR-1
// ---------------------------------------------------------------------------
function summariseRows(rows) {
  const s = { b2b: { count: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0 }, b2c: { count: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0 } };
  for (const r of rows) {
    const k = r.type === 'B2B' ? 'b2b' : 'b2c';
    s[k].count += 1;
    for (const f of ['taxable', 'cgst', 'sgst', 'igst']) s[k][f] = round2(s[k][f] + num(r[f]));
  }
  s.totalTaxable = round2(s.b2b.taxable + s.b2c.taxable);
  s.totalCgst = round2(s.b2b.cgst + s.b2c.cgst);
  s.totalSgst = round2(s.b2b.sgst + s.b2c.sgst);
  s.totalIgst = round2(s.b2b.igst + s.b2c.igst);
  s.totalTax = round2(s.totalCgst + s.totalSgst + s.totalIgst);
  s.count = rows.length;
  s.nil = rows.length === 0;
  return s;
}

function gstr1Page(params, app, fp) {
  const filed = state.training.gstReturns.gstr1.find((r) => r.gstin === app.gstin && r.fp === fp);
  const due = gstDueDate(fp, 'gstr1');
  if (filed) {
    const s = filed.summary || summariseRows(filed.invoices || []);
    return gstShell(params, 'GST Returns', `
      <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">Dashboard › Returns › GSTR-1</div>
        <h2 style="margin-bottom:4px">GSTR-1 · ${esc(fpLabel(fp))}</h2><p>${esc(app.legalName)} · <span class="mono">${esc(app.gstin)}</span></p></div>
        <div class="toolbar"><a class="btn ghost" href="#training?tab=gstret&g=${esc(app.gstin)}&fp=${fp}">← Returns Dashboard</a><a class="btn" href="#training?tab=gstr3b&g=${esc(app.gstin)}&fp=${fp}">GSTR-3B →</a></div></div>
      <div class="inline-note ok-note">Status - <b>Filed</b> on ${esc(niceDate(filed.filedOn))} · ARN <b class="mono">${esc(filed.arn)}</b> · Due date ${esc(niceDate(due))}</div>
      <div class="grid four" style="margin-top:12px">
        <div class="stat"><div class="label">Records</div><div class="value">${s.count}</div><div class="sub">${s.nil ? 'Nil return' : `${s.b2b.count} B2B · ${s.b2c.count} B2C`}</div></div>
        <div class="stat"><div class="label">Taxable value</div><div class="value" style="font-size:19px">${fmtINR(s.totalTaxable)}</div><div class="sub">Tables 4, 5, 6, 7</div></div>
        <div class="stat"><div class="label">CGST + SGST</div><div class="value" style="font-size:19px">${fmtINR(s.totalCgst + s.totalSgst)}</div><div class="sub">${fmtINR(s.totalCgst)} + ${fmtINR(s.totalSgst)}</div></div>
        <div class="stat"><div class="label">IGST</div><div class="value" style="font-size:19px">${fmtINR(s.totalIgst)}</div><div class="sub">Inter-State supplies</div></div>
      </div>
      <div class="card" style="margin-top:14px"><div class="card-title-row"><h2>Table 4 / 7 — Invoice details</h2><span class="muted small">${s.nil ? 'No outward supplies reported' : ''}</span></div>
        ${table(['Invoice', 'Date', 'Buyer', 'GSTIN', 'Type', 'Taxable', 'CGST', 'SGST', 'IGST'],
          (filed.invoices || []).map((r) => [esc(r.invoiceNo), niceDate(r.date), esc(r.buyerName), `<span class="mono">${esc(r.buyerGstin || '—')}</span>`, esc(r.type), fmtINR(r.taxable), fmtINR(r.cgst), fmtINR(r.sgst), fmtINR(r.igst)]),
          'Nil GSTR-1 filed for this period.')}</div>`, { active: 'gstret' });
  }

  const draft = getDraft('gstr1', app.gstin, fp, () => ({ invoices: [], nilFiled: false }));
  const s = summariseRows(draft.invoices);
  const sorted = [...draft.invoices].sort((a, b) => String(a.date).localeCompare(String(b.date)));

  return gstShell(params, 'GST Returns', `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">Dashboard › Returns › GSTR-1</div>
      <h2 style="margin-bottom:4px">GSTR-1 · ${esc(fpLabel(fp))}</h2><p>${esc(app.legalName)} · <span class="mono">${esc(app.gstin)}</span> · Status - Not Filed · Due Date ${esc(niceDate(due))}</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=gstret&g=${esc(app.gstin)}&fp=${fp}">← Returns Dashboard</a></div></div>
    <div class="inline-note warn-note">Returns are filed in the order of their periods. File any earlier unfiled month first; the practice screen lets you prepare this period now and records a dummy ARN on filing.</div>
    <div class="card">
      <div class="card-title-row"><h2>Outward supplies — ${esc(fpLabel(fp))}</h2>
        <div class="toolbar"><button class="btn sm ghost" data-fill-books>Fill from my books</button><button class="btn sm" data-add-inv>+ Add invoice</button></div></div>
      <div class="grid four" style="margin-bottom:12px">
        <div class="stat" style="box-shadow:none"><div class="label">Records</div><div class="value" style="font-size:20px">${s.count}</div><div class="sub">${s.b2b.count} B2B · ${s.b2c.count} B2C</div></div>
        <div class="stat" style="box-shadow:none"><div class="label">Taxable value</div><div class="value" style="font-size:20px">${fmtINR(s.totalTaxable)}</div><div class="sub">Table 4 / 7</div></div>
        <div class="stat" style="box-shadow:none"><div class="label">CGST + SGST</div><div class="value" style="font-size:20px">${fmtINR(s.totalCgst + s.totalSgst)}</div><div class="sub">Intra-State</div></div>
        <div class="stat" style="box-shadow:none"><div class="label">IGST</div><div class="value" style="font-size:20px">${fmtINR(s.totalIgst)}</div><div class="sub">Inter-State</div></div>
      </div>
      ${table(['Invoice', 'Date', 'Buyer', 'GSTIN', 'Type', 'Taxable', 'CGST', 'SGST', 'IGST', ''],
        sorted.map((r) => [esc(r.invoiceNo), niceDate(r.date), esc(r.buyerName), `<span class="mono">${esc(r.buyerGstin || '—')}</span>`, esc(r.type), fmtINR(r.taxable), fmtINR(r.cgst), fmtINR(r.sgst), fmtINR(r.igst),
          r.source === 'Books' ? '<span class="muted small">Books</span>' : `<button class="btn xs ghost" data-del-row="${esc(r.id)}">×</button>`]),
        "No outward supplies added. Use “Fill from my books” to bring in this month's practice invoices, or add an invoice manually.")}
      <div class="form-actions">
        <button class="btn ghost" data-clear-draft>Clear draft</button>
        <button class="btn ghost" data-file-nil>${s.nil ? 'File Nil GSTR-1' : 'File as Nil'}</button>
        <button class="btn" data-file-gstr1>File Statement</button>
      </div>
      <p class="muted small" style="margin-top:10px">On filing, the tables are frozen and a dummy ARN is generated. You can then prepare GSTR-3B for this period.</p>
    </div>`, { active: 'gstret' });
}

function mountGstr1(root, app, fp) {
  const filed = state.training.gstReturns.gstr1.find((r) => r.gstin === app.gstin && r.fp === fp);
  if (filed) return;
  const draft = getDraft('gstr1', app.gstin, fp, () => ({ invoices: [], nilFiled: false }));

  const openAdd = () => showModal({
    title: 'Add invoice — GSTR-1', wide: true,
    body: `<form id="g1-inv"><div class="form-grid three">
        <div class="field"><label class="req">Invoice No</label><input name="invoiceNo" required placeholder="INV-0001"></div>
        <div class="field"><label class="req">Invoice Date</label><input name="date" type="date" required value="${fpToISO(fp)}-01"></div>
        <div class="field"><label>Supply Type</label><select name="supplyType"><option>B2B</option><option>B2C</option><option>Export</option><option>SEZ</option><option>Deemed Export</option></select></div>
        <div class="field"><label class="req">Buyer Name</label><input name="buyerName" required></div>
        <div class="field"><label>Buyer GSTIN</label><input name="buyerGstin" maxlength="15" style="text-transform:uppercase" placeholder="Required for B2B"></div>
        <div class="field"><label class="req">Place of Supply</label><select name="pos">${stateOptions(app.state)}</select></div>
        <div class="field"><label class="req">Taxable Value</label><input name="taxable" type="number" step="0.01" min="0" required></div>
        <div class="field"><label>GST Rate %</label><select name="rate"><option>0</option><option>0.25</option><option>3</option><option>5</option><option>12</option><option>18</option><option>28</option><option>40</option></select></div>
        <div class="field"><label>HSN / SAC</label><input name="hsn" placeholder="Optional"></div>
        <div class="field full"><span class="hint">CGST + SGST is computed when the place of supply is in ${esc(app.state)}; otherwise IGST.</span></div>
      </div>
      <div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Add to GSTR-1</button></div></form>`,
    onMount(m) {
      const f = $('#g1-inv', m);
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = formObject(f);
        const taxable = numVal(d.taxable, 0);
        if (!(taxable > 0)) { toast('Enter a taxable value'); return; }
        const type = d.supplyType === 'B2C' || d.supplyType === 'Export' ? 'B2C' : 'B2B';
        const gstin = (d.buyerGstin || '').trim().toUpperCase();
        if (d.supplyType === 'B2B' && gstin.length !== 15) { toast('A B2B invoice needs a 15-character buyer GSTIN'); return; }
        const same = d.pos === app.state;
        const split = gstSplit(taxable, d.rate, same);
        draft.invoices.push({
          id: `man_${Date.now().toString(36)}${Math.floor(Math.random() * 900 + 100)}`, source: 'Manual',
          invoiceNo: d.invoiceNo.trim(), date: d.date, buyerName: d.buyerName.trim(), buyerGstin: gstin,
          pos: d.pos, type, supplyType: d.supplyType, hsn: d.hsn || '', rate: Number(d.rate),
          taxable: split.taxable, cgst: split.cgst, sgst: split.sgst, igst: split.igst,
        });
        save(); closeModal(); toast('Invoice added to GSTR-1'); refresh();
      });
      f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
    },
  });

  const fileGstr1 = (nil = false) => {
    if (nil) draft.invoices = [];
    const summary = summariseRows(draft.invoices);
    const rec = {
      id: `g1_${Date.now().toString(36)}`, gstin: app.gstin, fp, arn: `AA${app.stateCode}${digits(13)}`,
      filedOn: todayISO(), status: 'Filed', invoices: nil ? [] : draft.invoices, summary,
    };
    state.training.gstReturns.gstr1.push(rec);
    dropDraft('gstr1', app.gstin, fp);
    save();
    toast(`GSTR-1 filed (practice) — ARN ${rec.arn}`);
    go(`#training?tab=gstr1&g=${encodeURIComponent(app.gstin)}&fp=${fp}`);
  };

  $('[data-fill-books]', root)?.addEventListener('click', () => {
    const rows = supplyRowsFromBooks(fp);
    const existing = draft.invoices.filter((r) => r.source === 'Manual');
    draft.invoices = [...rows, ...existing];
    save();
    toast(rows.length ? `${rows.length} invoice${rows.length === 1 ? '' : 's'} pulled from Sales for ${fpLabel(fp)}` : `No saved invoices in ${fpLabel(fp)} — add one under Sales or enter manually`);
    refresh();
  });
  $('[data-add-inv]', root)?.addEventListener('click', openAdd);
  $$('[data-del-row]', root).forEach((b) => b.addEventListener('click', () => {
    draft.invoices = draft.invoices.filter((r) => r.id !== b.dataset.delRow);
    save(); refresh();
  }));
  $('[data-clear-draft]', root)?.addEventListener('click', () => {
    draft.invoices = []; save(); toast('Draft cleared'); refresh();
  });
  $('[data-file-gstr1]', root)?.addEventListener('click', () => {
    if (!draft.invoices.length) {
      showModal({ title: 'Nil return?', body: `<p class="modal-msg">No outward supplies are in this GSTR-1. Filing it will record a nil return for ${esc(fpLabel(fp))}.</p>`,
        footer: `<button class="btn ghost" data-close-modal>Cancel</button><button class="btn" data-nil-ok>File Nil GSTR-1</button>`,
        onMount(m) { m.querySelector('[data-close-modal]').addEventListener('click', closeModal); m.querySelector('[data-nil-ok]').addEventListener('click', () => { closeModal(); fileGstr1(true); }); } });
      return;
    }
    fileGstr1(false);
  });
  $('[data-file-nil]', root)?.addEventListener('click', async () => {
    if (await confirmDialog('File GSTR-1 for this period as a nil return? Any rows in the draft will be discarded.', { title: 'File Nil GSTR-1', okText: 'File Nil GSTR-1' })) fileGstr1(true);
  });
}

// ---------------------------------------------------------------------------
// GSTR-3B
// ---------------------------------------------------------------------------
function gstr3bNumbers(app, fp, filedG1) {
  const g1 = filedG1 || state.training.gstReturns.gstr1.find((r) => r.gstin === app.gstin && r.fp === fp);
  const outward = g1 ? summariseRows(g1.invoices || []) : null;
  const b2 = gstr2bFor(fp);
  const liability = { igst: outward ? outward.totalIgst : 0, cgst: outward ? outward.totalCgst : 0, sgst: outward ? outward.totalSgst : 0 };
  const so = setOffCredit(liability, b2.itc);
  const due = gstDueDate(fp, 'gstr3b');
  const today = todayISO();
  const nil = round2(liability.igst + liability.cgst + liability.sgst) === 0;
  return { g1, outward, b2, so, due, nil };
}

function gstr3bPage(params, app, fp, g1Override) {
  const rec = state.training.gstReturns.gstr3b.find((r) => r.gstin === app.gstin && r.fp === fp);
  const due = gstDueDate(fp, 'gstr3b');
  if (rec) {
    const t = rec.tax || { cgst: 0, sgst: 0, igst: 0 };
    const itc = rec.itc || { cgst: 0, sgst: 0, igst: 0 };
    return gstShell(params, 'GST Returns', `
      <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">Dashboard › Returns › GSTR-3B</div>
        <h2 style="margin-bottom:4px">GSTR-3B · ${esc(fpLabel(fp))}</h2><p>${esc(app.legalName)} · <span class="mono">${esc(app.gstin)}</span></p></div>
        <div class="toolbar"><a class="btn ghost" href="#training?tab=gstret&g=${esc(app.gstin)}&fp=${fp}">← Returns Dashboard</a></div></div>
      <div class="inline-note ok-note">Status - <b>Filed</b> on ${esc(niceDate(rec.filedOn))} · ARN <b class="mono">${esc(rec.arn)}</b> · Due date ${esc(niceDate(due))}</div>
      <div class="grid split" style="margin-top:14px">
        <div class="card"><div class="card-title-row"><h2>3.1 Details of outward supplies and inward supplies liable to reverse charge</h2></div>
          ${table(['Nature of supply', 'Taxable value', 'IGST', 'CGST', 'SGST'], [
            ['Outward taxable supplies (other than zero rated, nil rated and exempted)', fmtINR(rec.taxable || 0), fmtINR(t.igst), fmtINR(t.cgst), fmtINR(t.sgst)],
            ['Inward supplies liable to reverse charge', fmtINR(0), fmtINR(0), fmtINR(0), fmtINR(0)],
          ])}</div>
        <div class="card"><h2>Payment of tax</h2>
          ${kvRows([
            ['Tax payable — IGST', fmtINR(t.igst)], ['Tax payable — CGST', fmtINR(t.cgst)], ['Tax payable — SGST', fmtINR(t.sgst)],
            ['Paid through ITC — IGST', fmtINR(rec.used?.igst || 0)], ['Paid through ITC — CGST', fmtINR(rec.used?.cgst || 0)], ['Paid through ITC — SGST', fmtINR(rec.used?.sgst || 0)],
            ['Paid in cash — IGST', fmtINR(rec.cash?.igst || 0)], ['Paid in cash — CGST', fmtINR(rec.cash?.cgst || 0)], ['Paid in cash — SGST', fmtINR(rec.cash?.sgst || 0)],
            ['Interest (section 50)', fmtINR(rec.interest || 0)], ['Late fee (section 47)', fmtINR(rec.lateFee || 0)],
            ['Challan', esc(rec.challanNo || '—')], ['Total paid', fmtINR(rec.totalPaid || 0)],
          ])}
        </div>
      </div>`, { active: 'gstret' });
  }

  const n = gstr3bNumbers(app, fp, g1Override);
  if (!n.g1) {
    return gstShell(params, 'GST Returns', `
      <div class="card">
        <div class="card-title-row"><h2>GSTR-3B · ${esc(fpLabel(fp))}</h2>${badge('Not Filed')}</div>
        <p class="modal-msg">GSTR-1 for ${esc(fpLabel(fp))} is not filed yet. Returns are filed in the order of their periods: file GSTR-1 first, then GSTR-3B takes the outward supplies from it automatically.</p>
        <div class="toolbar"><a class="btn" href="#training?tab=gstr1&g=${esc(app.gstin)}&fp=${fp}">Prepare GSTR-1</a><a class="btn ghost" href="#training?tab=gstret&g=${esc(app.gstin)}&fp=${fp}">← Returns Dashboard</a></div>
      </div>`, { active: 'gstret' });
  }

  const draft = getDraft('gstr3b', app.gstin, fp, () => ({ paid: false }));
  const today = todayISO();
  const late = gst3bLateFee(n.due, today, { nil: n.nil || draft.nilOpted });
  const interest = gst3bInterest(n.so.cash.total, n.due, today);
  const totalPayable = round2(n.so.cash.total + late.total + interest.interest);
  if (!draft.paid) {
    draft.cgst = n.so.cash.cgst; draft.sgst = n.so.cash.sgst; draft.igst = n.so.cash.igst;
    draft.lateFee = late.total; draft.interest = interest.interest; draft.total = totalPayable;
  }

  const o = n.outward;
  return gstShell(params, 'GST Returns', `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">Dashboard › Returns › GSTR-3B</div>
      <h2 style="margin-bottom:4px">GSTR-3B · ${esc(fpLabel(fp))}</h2><p>${esc(app.legalName)} · <span class="mono">${esc(app.gstin)}</span> · Status - ${draft.paid ? 'Paid, ready to file' : 'Not Filed'} · Due Date ${esc(niceDate(n.due))}</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=gstr1&g=${esc(app.gstin)}&fp=${fp}">GSTR-1</a><a class="btn ghost" href="#training?tab=gstret&g=${esc(app.gstin)}&fp=${fp}">← Returns Dashboard</a></div></div>
    <div class="grid split">
      <div>
        <div class="card">
          <div class="card-title-row"><h2>3.1 Details of outward supplies</h2><span class="muted small">from GSTR-1 of ${esc(fpLabel(fp))}</span></div>
          ${table(['Nature of supply', 'Taxable value', 'IGST', 'CGST', 'SGST'], [
            ['Outward taxable supplies (other than zero rated, nil rated and exempted)', fmtINR(o.totalTaxable), fmtINR(o.totalIgst), fmtINR(o.totalCgst), fmtINR(o.totalSgst)],
            ['Inward supplies liable to reverse charge', fmtINR(0), fmtINR(0), fmtINR(0), fmtINR(0)],
            ['Total taxable value and tax', `<b>${fmtINR(o.totalTaxable)}</b>`, `<b>${fmtINR(o.totalIgst)}</b>`, `<b>${fmtINR(o.totalCgst)}</b>`, `<b>${fmtINR(o.totalSgst)}</b>`],
          ])}
        </div>
        <div class="card">
          <div class="card-title-row"><h2>4. Eligible input tax credit</h2><a class="small" href="#training?tab=gst2&view=2b&g=${esc(app.gstin)}&fp=${fp}">View GSTR-2B →</a></div>
          ${table(['Details', 'IGST', 'CGST', 'SGST'], [
            ['ITC available — from GSTR-2B (inward supplies from registered suppliers)', fmtINR(n.b2.itc.igst), fmtINR(n.b2.itc.cgst), fmtINR(n.b2.itc.sgst)],
            ['ITC reversed', fmtINR(0), fmtINR(0), fmtINR(0)],
            ['Net ITC available', `<b>${fmtINR(n.b2.itc.igst)}</b>`, `<b>${fmtINR(n.b2.itc.cgst)}</b>`, `<b>${fmtINR(n.b2.itc.sgst)}</b>`],
          ])}
          <p class="muted small" style="margin-top:8px">Practice rule: the ITC of table 4 is taken from the purchases entered for ${esc(fpLabel(fp))}; the set-off uses IGST credit first, then CGST and SGST.</p>
        </div>
        <div class="card">
          <div class="card-title-row"><h2>6.1 Payment of tax</h2>${n.nil ? badge('Nil return') : ''}</div>
          ${table(['Head', 'Tax payable', 'Paid through ITC', 'Paid in cash'], [
            ['IGST', fmtINR(n.so.liability.igst), fmtINR(n.so.used.igst), fmtINR(draft.paid ? draft.igst : n.so.cash.igst)],
            ['CGST', fmtINR(n.so.liability.cgst), fmtINR(n.so.used.cgst), fmtINR(draft.paid ? draft.cgst : n.so.cash.cgst)],
            ['SGST', fmtINR(n.so.liability.sgst), fmtINR(n.so.used.sgst), fmtINR(draft.paid ? draft.sgst : n.so.cash.sgst)],
            ['Interest (section 50)', '—', '—', fmtINR(draft.paid ? draft.interest : interest.interest)],
            ['Late fee (section 47)', '—', '—', fmtINR(draft.paid ? draft.lateFee : late.total)],
            ['<b>Total</b>', '', '', `<b>${fmtINR(draft.paid ? draft.total : totalPayable)}</b>`],
          ])}
        </div>
      </div>
      <div class="card calc-box">
        <h3>Self-assessment</h3>
        ${kvRows([
          ['Outward tax (GSTR-1)', fmtINR(o.totalTax)], ['ITC available (GSTR-2B)', fmtINR(n.b2.itc.total)],
          ['ITC set off', fmtINR(round2(n.so.used.igst + n.so.used.cgst + n.so.used.sgst))],
          ['Balance ITC carried forward', fmtINR(n.so.remaining.total)],
          ['Tax payable in cash', fmtINR(n.so.cash.total)],
          [`Interest — ${interest.days} day${interest.days === 1 ? '' : 's'} late @18%`, fmtINR(interest.interest)],
          [`Late fee — ${late.days} day${late.days === 1 ? '' : 's'} @Rs ${n.nil ? '20' : '100'}/day`, fmtINR(late.total)],
          ['<b>Total payable</b>', `<b>${fmtINR(totalPayable)}</b>`],
        ])}
        ${n.nil && !draft.paid && totalPayable > 0 ? `<label class="check small" style="margin-top:8px"><input type="checkbox" id="chk-nil" ${draft.nilOpted ? 'checked' : ''}> Nil return in table 3.1(1)(c) — late fee at Rs 20/day</label>
          <p class="hint">Late fee shown at the normal rate unless the nil box is ticked — a practice simplification.</p>` : ''}
        <div class="section-sep"></div>
        ${draft.paid
    ? `<div class="inline-note ok-note">Challan paid · <b class="mono">${esc(draft.challanNo)}</b><br>CIN <span class="mono">${esc(draft.cin)}</span> · ${esc(niceDate(draft.paidOn))}</div>
             <div class="toolbar" style="margin-top:10px"><button class="btn" data-file-3b>File GSTR-3B</button></div>`
    : `<div class="toolbar"><button class="btn" data-pay-3b>Proceed to Payment</button></div>
             <p class="muted small" style="margin-top:8px">Create a dummy PMT-06 challan, make the payment, then file the return.</p>`}
      </div>
    </div>`, { active: 'gstret' });
}

function mountGstr3b(root, app, fp, g1Override) {
  if (state.training.gstReturns.gstr3b.find((r) => r.gstin === app.gstin && r.fp === fp)) return;
  const n = gstr3bNumbers(app, fp, g1Override);
  if (!n.g1) return;
  const draft = getDraft('gstr3b', app.gstin, fp, () => ({ paid: false }));
  const chk = $('#chk-nil', root);
  if (chk) chk.addEventListener('change', () => { draft.nilOpted = chk.checked; save(); refresh(); });

  $('[data-pay-3b]', root)?.addEventListener('click', () => {
    const today = todayISO();
    const late = gst3bLateFee(n.due, today, { nil: draft.nilOpted || n.nil });
    const interest = gst3bInterest(n.so.cash.total, n.due, today);
    const total = round2(n.so.cash.total + late.total + interest.interest);
    showModal({
      title: 'Payment of tax — GSTR-3B', wide: true,
      body: `<p class="modal-msg">Create a practice PMT-06 challan for ${esc(fpLabel(fp))} and pay it in this browser.</p>
        <div class="form-grid">
          <div class="field"><label>GSTIN</label><input value="${esc(app.gstin)}" disabled></div>
          <div class="field"><label>Return period</label><input value="${esc(fpLabel(fp))}" disabled></div>
          <div class="field"><label>Tax payable — IGST</label><input value="${n.so.cash.igst.toFixed(2)}" disabled></div>
          <div class="field"><label>Tax payable — CGST</label><input value="${n.so.cash.cgst.toFixed(2)}" disabled></div>
          <div class="field"><label>Tax payable — SGST</label><input value="${n.so.cash.sgst.toFixed(2)}" disabled></div>
          <div class="field"><label>Interest</label><input value="${(round2(interest.interest)).toFixed(2)}" disabled></div>
          <div class="field"><label>Late fee</label><input value="${(round2(late.total)).toFixed(2)}" disabled></div>
          <div class="field"><label>Total payable</label><input value="${total.toFixed(2)}" disabled></div>
        </div>
        <div class="form-actions"><button class="btn ghost" data-close-modal>Cancel</button><button class="btn" data-create-challan>Create Challan</button></div>`,
      onMount(m) {
        m.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        m.querySelector('[data-create-challan]').addEventListener('click', () => {
          draft.paid = true;
          draft.challanNo = `PMT06${digits(10)}`;
          draft.cin = `CIN${digits(12)}`;
          draft.paidOn = todayISO();
          draft.cash = { ...n.so.cash };
          draft.interest = round2(interest.interest);
          draft.lateFee = round2(late.total);
          draft.total = total;
          draft.used = { ...n.so.used };
          save();
          closeModal();
          toast(`Challan ${draft.challanNo} created and paid (practice)`);
          refresh();
        });
      },
    });
  });

  $('[data-file-3b]', root)?.addEventListener('click', () => {
    const o = n.outward;
    const rec = {
      id: `g3_${Date.now().toString(36)}`, gstin: app.gstin, fp, arn: `AA${app.stateCode}${digits(13)}`,
      filedOn: todayISO(), status: 'Filed',
      taxable: o.totalTaxable, tax: { igst: n.so.liability.igst, cgst: n.so.liability.cgst, sgst: n.so.liability.sgst },
      itc: { ...n.b2.itc }, used: { ...n.so.used }, cash: { ...n.so.cash },
      interest: draft.interest, lateFee: draft.lateFee, totalPaid: draft.total,
      challanNo: draft.challanNo, cin: draft.cin,
    };
    state.training.gstReturns.gstr3b.push(rec);
    dropDraft('gstr3b', app.gstin, fp);
    save();
    toast(`GSTR-3B filed (practice) — ARN ${rec.arn}`);
    go(`#training?tab=gstr3b&g=${encodeURIComponent(app.gstin)}&fp=${fp}`);
  });
}

// ---------------------------------------------------------------------------
// GSTR-2A / 2B
// ---------------------------------------------------------------------------
function gst2Page(params, g2Override) {
  const app = activeGstin(params);
  if (!app) return gstShell(params, 'GSTR-2A / 2B', `<div class="card">${emptyState('Complete a GST registration first (auto-approved in 30 seconds) to see your GSTR-2A and GSTR-2B.', '<a class="btn" href="#training?tab=gstreg">GST Registration</a>')}</div>`);
  const fp = activeFp(params);
  const view = params.get('view') === '2a' ? '2a' : '2b';
  const { purchases, itc } = gstr2bFor(fp);
  const registered = purchases.filter((p) => p.gstin);
  const unregistered = purchases.filter((p) => !p.gstin);
  return gstShell(params, 'GST Returns', `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">Dashboard › Returns › GSTR-2A / 2B</div>
      <h2 style="margin-bottom:4px">Auto-drafted ITC statement — ${esc(fpLabel(fp))}</h2><p>${esc(app.legalName)} · <span class="mono">${esc(app.gstin)}</span></p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=gstret&g=${esc(app.gstin)}&fp=${fp}">← Returns Dashboard</a></div></div>
    <div class="pill-row" style="margin-bottom:12px">
      <a class="pill ${view === '2b' ? 'active' : ''}" href="#training?tab=gst2&view=2b&g=${esc(app.gstin)}&fp=${fp}">GSTR-2B — static statement, drafted on the 14th</a>
      <a class="pill ${view === '2a' ? 'active' : ''}" href="#training?tab=gst2&view=2a&g=${esc(app.gstin)}&fp=${fp}">GSTR-2A — dynamic statement, as suppliers file</a>
    </div>
    <div class="grid four" style="margin-bottom:12px">
      <div class="stat"><div class="label">Supplies reported</div><div class="value">${purchases.length}</div><div class="sub">${registered.length} registered · ${unregistered.length} unregistered</div></div>
      <div class="stat"><div class="label">Taxable value</div><div class="value" style="font-size:19px">${fmtINR(sumBy(purchases, (p) => p.taxable))}</div><div class="sub">Inward supplies</div></div>
      <div class="stat"><div class="label">ITC available</div><div class="value" style="font-size:19px">${fmtINR(itc.total)}</div><div class="sub">${view === '2b' ? 'Eligible for GSTR-3B' : 'As reported till date'}</div></div>
      <div class="stat"><div class="label">Credit not available</div><div class="value" style="font-size:19px">${fmtINR(sumBy(unregistered, (p) => p.cgst + p.sgst + p.igst))}</div><div class="sub">Unregistered suppliers</div></div>
    </div>
    <div class="card">
      <div class="card-title-row"><h2>${view === '2b' ? 'GSTR-2B' : 'GSTR-2A'} — ${esc(fpLabel(fp))}</h2><span class="muted small">Read only · practice data</span></div>
      ${table(['Supplier', 'GSTIN', 'Invoice / Bill', 'Date', 'Taxable', 'IGST', 'CGST', 'SGST', 'ITC eligible'], purchases.map((p) => [
        esc(p.supplier), `<span class="mono">${esc(p.gstin || 'Unregistered')}</span>`, esc(p.invoiceNo), niceDate(p.date),
        fmtINR(p.taxable), fmtINR(p.igst), fmtINR(p.cgst), fmtINR(p.sgst), p.gstin ? badge('Available') : badge('Not available'),
      ]), `No purchases entered in ${fpLabel(fp)}. Add purchase bills under Purchases and they appear here.`)}
    </div>
    <div class="card"><h3>How the practice statement is built</h3>
      <ul class="small" style="margin:8px 0 0 18px;line-height:1.9">
        <li><b>GSTR-2A</b> is what suppliers report in their GSTR-1, and changes as they file. <b>GSTR-2B</b> is the static statement prepared for a month, available from the 14th of the next month.</li>
        <li>Here both are drawn from the purchase bills entered in this browser for the month. A bill from a registered supplier (one with a GSTIN) gives eligible credit; one from an unregistered supplier does not.</li>
        <li>Table 4 of GSTR-3B takes its ITC from this statement. Reverse-charge credit and blocked credits under section 17(5) are not modelled.</li>
      </ul></div>`, { active: 'gst2' });
}

// ---------------------------------------------------------------------------
// GSTR-9 annual return
// ---------------------------------------------------------------------------
function annualPage(params, app, fpDefault) {
  const fy = Number(params.get('fy')) || fyFromFp(fpDefault);
  const months = fyMonths(fy);
  const g1s = state.training.gstReturns.gstr1.filter((r) => r.gstin === app.gstin && months.includes(fpToISO(r.fp)));
  const g3s = state.training.gstReturns.gstr3b.filter((r) => r.gstin === app.gstin && months.includes(fpToISO(r.fp)));
  const filed9 = state.training.gstReturns.gstr9.find((r) => r.gstin === app.gstin && r.fy === fy);
  const outwardTaxable = sumBy(g1s, (r) => (r.summary || {}).totalTaxable || 0);
  const outwardCgst = sumBy(g1s, (r) => (r.summary || {}).totalCgst || 0);
  const outwardSgst = sumBy(g1s, (r) => (r.summary || {}).totalSgst || 0);
  const outwardIgst = sumBy(g1s, (r) => (r.summary || {}).totalIgst || 0);
  const itc = sumBy(g3s, (r) => (r.itc || {}).total || 0);
  const cash = sumBy(g3s, (r) => (r.cash || {}).total || 0);
  const fyLabel = `${fy}-${String((fy + 1) % 100).padStart(2, '0')}`;
  const monthsTable = fpOptionsForFy(fy).map((x) => {
    const r1 = state.training.gstReturns.gstr1.find((r) => r.gstin === app.gstin && r.fp === x.fp);
    const r3 = state.training.gstReturns.gstr3b.find((r) => r.gstin === app.gstin && r.fp === x.fp);
    return [esc(x.label), r1 ? badge('Filed') : badge('Not filed'), r1 ? fmtINR((r1.summary || {}).totalTaxable || 0) : '—', r3 ? badge('Filed') : badge('Not filed'), r3 ? fmtINR((r3.tax || {}).cgst + (r3.tax || {}).sgst + (r3.tax || {}).igst || 0) : '—'];
  });

  const body = `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">Dashboard › Returns › Annual Return</div>
      <h2 style="margin-bottom:4px">GSTR-9 · FY ${esc(fyLabel)}</h2><p>${esc(app.legalName)} · <span class="mono">${esc(app.gstin)}</span></p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=gstret&g=${esc(app.gstin)}">← Returns Dashboard</a></div></div>
    ${filed9 ? `<div class="inline-note ok-note">Status - <b>Filed</b> on ${esc(niceDate(filed9.filedOn))} · ARN <b class="mono">${esc(filed9.arn)}</b></div>` : ''}
    <div class="card">
      <div class="card-title-row"><h2>Monthly returns of FY ${esc(fyLabel)}</h2><span class="muted small">${g1s.length} of 12 GSTR-1 filed · ${g3s.length} of 12 GSTR-3B filed</span></div>
      ${table(['Month', 'GSTR-1', 'Outward taxable value', 'GSTR-3B', 'Tax payable'], monthsTable)}
    </div>
    <div class="card">
      <div class="card-title-row"><h2>GSTR-9 — Annual Return</h2>${filed9 ? badge('Filed') : badge('Draft')}</div>
      ${table(['Particulars', 'Amount'], [
        ['4A / 5A — Outward taxable turnover (from filed GSTR-1)', fmtINR(outwardTaxable)],
        ['9 — Tax payable on outward supplies', fmtINR(round2(outwardCgst + outwardSgst + outwardIgst))],
        ['CGST', fmtINR(outwardCgst)], ['SGST', fmtINR(outwardSgst)], ['IGST', fmtINR(outwardIgst)],
        ['6A — ITC availed (from filed GSTR-3B)', fmtINR(itc)],
        ['Tax paid in cash', fmtINR(cash)],
      ])}
      ${!filed9 ? `<div class="form-actions"><button class="btn" data-file-gstr9>File GSTR-9</button></div>` : ''}
      <p class="muted small" style="margin-top:10px">Practice GSTR-9 draws its figures from the GSTR-1 and GSTR-3B filed in this browser. The detailed tables of the annual return, reconciliation under GSTR-9C, and the late fee on the annual return are not modelled. Due date shown: 31/12/${fy + 1} (practice calendar).</p>
    </div>`;
  return { html: gstShell(params, 'GST Returns', body, { active: 'gstret' }), app, fy };
}

// ---------------------------------------------------------------------------
// Tab entry point
// ---------------------------------------------------------------------------
export function gstRetPage(params) {
  const view = params.get('view');
  const fp = activeFp(params);
  const app = activeGstin(params);

  if (view === 'annual') {
    if (!app) return { html: gst2Page(params) };
    const { html, fy } = annualPage(params, app, fp);
    return {
      html,
      mount(root) {
        $('[data-file-gstr9]', root)?.addEventListener('click', async () => {
          if (!await confirmDialog(`File GSTR-9 for FY ${fy}-${String((fy + 1) % 100).padStart(2, '0')} with the figures shown?`, { title: 'File GSTR-9', okText: 'File GSTR-9' })) return;
          const months = fyMonths(fy);
          const g1s = state.training.gstReturns.gstr1.filter((r) => r.gstin === app.gstin && months.includes(fpToISO(r.fp)));
          const rec = {
            id: `g9_${Date.now().toString(36)}`, gstin: app.gstin, fy, arn: `AA${app.stateCode}${digits(13)}`,
            filedOn: todayISO(), status: 'Filed',
            turnover: sumBy(g1s, (r) => (r.summary || {}).totalTaxable || 0),
            tax: sumBy(g1s, (r) => ((r.summary || {}).totalCgst || 0) + ((r.summary || {}).totalSgst || 0) + ((r.summary || {}).totalIgst || 0)),
          };
          state.training.gstReturns.gstr9.push(rec);
          save(); toast(`GSTR-9 filed (practice) — ARN ${rec.arn}`); refresh();
        });
      },
    };
  }

  const sub = params.get('tab');
  if (view === '2a' || view === '2b' || sub === 'gst2') {
    return { html: gst2Page(params) };
  }
  if (!app) return { html: dashboardPage(params), mount: mountDashboard };
  if (sub === 'gstr1') {
    return { html: gstr1Page(params, app, fp), mount: (root) => mountGstr1(root, app, fp) };
  }
  if (sub === 'gstr3b') {
    return { html: gstr3bPage(params, app, fp), mount: (root) => mountGstr3b(root, app, fp) };
  }
  return { html: dashboardPage(params), mount: mountDashboard };
}

export function trainingGst2Page(params) {
  return { html: gst2Page(params) };
}
