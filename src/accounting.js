import { state, save, uid, nextSerial, currentStudent, exportBackup } from './store.js';
import { computeProgress } from './progress.js';
import { levelInfo } from './gamification.js';
import {
  round2, num, fmtINR, todayISO, niceDate, gstSplit, invoiceTotals,
  ageingBuckets, inFY, fyFromDate, sumBy, GST_RATES,
} from './calc.js';
import {
  esc, $, $$, money, dmy, badge, emptyState, table, showModal, closeModal,
  confirmDialog, toast, formObject, numVal, printView,
} from './ui.js';
import { stateOptions } from './training/common.js';
import { contentMetaHtml } from './content-meta.js';

const refresh = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
const today = () => todayISO();
const SAME_STATE = () => true;
const defaultInvoiceTerms = () => [
  '1. Payment due within 30 days from the invoice date.',
  '2. Interest at 18% per annum is payable on delayed payment (practice term).',
  '3. Goods once sold will not be taken back except with an approved credit note.',
  `4. Subject to ${state.company.state || 'the place of business'} jurisdiction (practice term).`,
].join('\n');
const brText = (s) => esc(s || '').replace(/\n/g, '<br>');

export function contactOptions(type, selected = '') {
  return [`<option value="">— select —</option>`,
    ...state.contacts.filter((c) => !type || c.type === type).map((c) =>
      `<option value="${esc(c.name)}" ${c.name === selected ? 'selected' : ''}>${esc(c.name)}${c.gstin ? ` · ${esc(c.gstin)}` : ''}</option>`)].join('');
}

export function itemStock(item) {
  const bought = state.purchases.reduce((sum, p) => sum + (p.lines || []).reduce((s, l) => s + (l.itemId === item.id ? num(l.qty) : 0), 0), 0);
  const sold = state.invoices.reduce((sum, inv) => sum + (inv.lines || []).reduce((s, l) => s + (l.itemId === item.id ? num(l.qty) : 0), 0), 0);
  return num(item.openingStock) + bought - sold;
}

function lineRow(prefix, line = {}) {
  const gstOpts = GST_RATES.map((r) => `<option value="${r}" ${Number(line.gstRate) === r ? 'selected' : ''}>${r}%</option>`).join('');
  const itemOpts = state.items.map((it) => `<option value="${esc(it.id)}" ${line.itemId === it.id ? 'selected' : ''}>${esc(it.name)}</option>`).join('');
  return `<tr>
    <td><select data-line-item style="min-width:130px"><option value="">— item —</option>${itemOpts}</select>
      <input data-line="desc" placeholder="Item / service description" value="${esc(line.desc || '')}" style="margin-top:4px;min-width:170px"></td>
    <td><input data-line="hsn" placeholder="HSN/SAC" value="${esc(line.hsn || '')}" style="min-width:84px"></td>
    <td><input data-line="qty" type="number" min="0" step="0.01" value="${line.qty ?? 1}" style="width:72px"></td>
    <td><input data-line="rate" type="number" min="0" step="0.01" value="${line.rate ?? ''}" style="width:96px"></td>
    <td><select data-line="gstRate" style="width:78px">${gstOpts}</select></td>
    <td class="num" data-line-amt>0.00</td>
    <td><button type="button" class="btn xs ghost" data-remove-line title="Remove row">×</button></td>
  </tr>`;
}

function mountLineEditor(scope, { onChange } = {}) {
  const tbody = $('[data-lines]', scope);
  if (!tbody) return { recalc() {}, collect() { return []; } };
  const recalc = () => {
    let same = true;
    $$('tr', tbody).forEach((tr) => {
      const qty = numVal($('[data-line="qty"]', tr)?.value, 0);
      const rate = numVal($('[data-line="rate"]', tr)?.value, 0);
      const amt = $('[data-line-amt]', tr);
      if (amt) amt.textContent = money(qty * rate);
    });
    onChange?.(collect(), same);
  };
  const collect = () => $$('tr', tbody).map((tr) => ({
    itemId: $('[data-line-item]', tr)?.value || '',
    desc: $('[data-line="desc"]', tr)?.value.trim() || '',
    hsn: $('[data-line="hsn"]', tr)?.value.trim() || '',
    qty: numVal($('[data-line="qty"]', tr)?.value, 0),
    rate: numVal($('[data-line="rate"]', tr)?.value, 0),
    gstRate: numVal($('[data-line="gstRate"]', tr)?.value, 0),
  })).filter((l) => l.desc && l.qty > 0 && l.rate >= 0);
  tbody.addEventListener('input', recalc);
  tbody.addEventListener('change', (e) => {
    if (e.target.matches('[data-line-item]')) {
      const item = state.items.find((it) => it.id === e.target.value);
      const tr = e.target.closest('tr');
      if (item) {
        $('[data-line="desc"]', tr).value = item.name;
        $('[data-line="hsn"]', tr).value = item.hsn || '';
        $('[data-line="rate"]', tr).value = item.rate || 0;
        const gst = $('[data-line="gstRate"]', tr);
        const opt = [...gst.options].find((o) => Number(o.value) === Number(item.gstRate));
        if (opt) gst.value = opt.value;
      }
    }
    recalc();
  });
  tbody.addEventListener('click', (e) => {
    if (e.target.matches('[data-remove-line]')) {
      if ($$('tr', tbody).length > 1) e.target.closest('tr').remove();
      recalc();
    }
  });
  const addBtn = $('[data-add-line]', scope);
  addBtn?.addEventListener('click', () => {
    tbody.insertAdjacentHTML('beforeend', lineRow('line'));
    recalc();
  });
  return { recalc, collect };
}

function linesTable(prefix = 'line') {
  return `<div class="table-wrap"><table>
    <thead><tr><th>Item / Description</th><th>HSN/SAC</th><th>Qty</th><th>Rate ₹</th><th>GST %</th><th class="num">Amount ₹</th><th></th></tr></thead>
    <tbody data-lines>${lineRow(prefix)}</tbody>
  </table></div>
  <div style="margin-top:8px"><button type="button" class="btn sm ghost" data-add-line>+ Add Item Row</button></div>`;
}

function invoiceFromLines(lines, { sameState, date, buyerState }) {
  const isSame = sameState ?? (buyerState === state.company.state || !buyerState);
  return invoiceTotals(lines, { sameState: isSame });
}

// ---------------------------------------------------------------------------
// Sales
// ---------------------------------------------------------------------------
export function salesPage() {
  const rows = [...state.invoices].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((inv) => [
    `<a href="#invoice" onclick="return false" class="mono">${esc(inv.no)}</a>`,
    dmy(inv.date), esc(inv.buyerName || '—'),
    `<span class="muted small">${esc(inv.paymentMode || '—')}</span>`,
    `<span class="num">${fmtINR(inv.total)}</span>`,
    badge(inv.status),
    `<button class="btn xs ghost" data-print-inv="${esc(inv.id)}">Print</button>
     <button class="btn xs ghost" data-del-inv="${esc(inv.id)}">Delete</button>`,
  ]);
  return {
    html: `<div class="page-head"><div><h1>Sales</h1><p>Invoices, delivery challans, credit notes and outstanding — practice on your own books.</p></div>
      <div class="toolbar"><a class="btn" href="#invoice">+ New Invoice</a><button class="btn ghost" data-po-upload>Upload PO</button></div></div>
      <div class="card">
        <div class="card-title-row"><h2>Invoices</h2><div class="toolbar">
          <a class="btn sm ghost" href="#challans">Delivery Challans</a>
          <a class="btn sm ghost" href="#notes?kind=CN">Credit Notes</a>
          <a class="btn sm ghost" href="#money?kind=receipt">Receipts</a>
          <a class="btn sm ghost" href="#aging">Outstanding</a>
          <a class="btn sm ghost" href="#salesReport">Report</a>
          <button class="btn sm ghost" data-irn-info>e-Invoice / E-Way</button>
        </div></div>
        ${table(['Invoice No', 'Date', 'Buyer', 'Mode', 'Total', 'Status', ''], rows, 'No invoices saved yet. Use + New Invoice to make your first one.')}
      </div>`,
    mount(root) {
      $$('[data-del-inv]', root).forEach((b) => b.addEventListener('click', async () => {
        if (await confirmDialog('Delete this invoice? Stock and reports will update.', { okText: 'Delete' })) {
          state.invoices = state.invoices.filter((x) => x.id !== b.dataset.delInv); save(); toast('Invoice deleted'); refresh();
        }
      }));
      $$('[data-print-inv]', root).forEach((b) => b.addEventListener('click', () => {
        const inv = state.invoices.find((x) => x.id === b.dataset.printInv); if (inv) printInvoice(inv);
      }));
      $('[data-po-upload]', root)?.addEventListener('click', () => showModal({
        title: 'Upload Purchase Orders',
        body: `<p class="modal-msg">Upload a CSV or Excel file of customer purchase orders in the template and every purchase order becomes a sales invoice. One row per item, with the PO Number on each row. With Upsert a PO number already on an invoice updates it; with Insert existing ones are skipped.</p>
          <p class="small muted">This practice build supports creating invoices directly instead of file import.</p>`,
      }));
      $('[data-irn-info]', root)?.addEventListener('click', () => showModal({
        title: 'e-Invoices & E-Way Bills', body: `<p class="modal-msg">Nothing pending: every invoice that needs an e-invoice or an e-way bill has one. IRN and e-way bill generation is a practice toggle only — nothing is sent to a government portal.</p>`,
      }));
    },
  };
}

function printInvoice(inv) {
  const rows = (inv.lines || []).map((l) => `<tr><td>${esc(l.desc)}</td><td>${esc(l.hsn || '—')}</td><td class="num">${money(l.qty)}</td><td class="num">${money(l.rate)}</td><td class="num">${money(l.gstRate)}%</td><td class="num">${money(l.qty * l.rate)}</td></tr>`).join('');
  const isSame = inv.igst === 0;
  const shipName = inv.shipName || inv.buyerName;
  const shipGstin = inv.shipName ? inv.shipGstin : inv.buyerGstin;
  const shipState = inv.shipName ? inv.shipState : inv.buyerState;
  printView(`Tax Invoice ${inv.no}`, `
    <h1>TAX INVOICE</h1>
    <div class="box"><b>${esc(state.company.name)}</b><br>${brText(state.company.address)}<br>${state.company.gstin ? `GSTIN: ${esc(state.company.gstin)}` : 'GSTIN: not registered'}</div>
    <p><b>Invoice:</b> ${esc(inv.no)} &nbsp; <b>Date:</b> ${dmy(inv.date)} &nbsp; <b>Due date:</b> ${dmy(inv.dueDate)} &nbsp; <b>Mode:</b> ${esc(inv.paymentMode)}</p>
    <table><tbody><tr><td style="width:50%;vertical-align:top"><b>Bill to:</b><br>${brText(inv.buyerName)}${inv.buyerAddress ? `<br>${esc(inv.buyerAddress)}` : ''}${inv.buyerGstin ? `<br>GSTIN: ${esc(inv.buyerGstin)}` : ''}${inv.buyerState ? `<br>State: ${esc(inv.buyerState)}` : ''}${inv.buyerPhone ? `<br>Phone: ${esc(inv.buyerPhone)}` : ''}</td>
      <td style="width:50%;vertical-align:top"><b>Ship to:</b><br>${brText(shipName)}${shipGstin ? `<br>GSTIN: ${esc(shipGstin)}` : ''}${shipState ? `<br>State: ${esc(shipState)}` : ''}${inv.buyerState ? `<br>Place of supply: ${esc(inv.buyerState)}` : ''}</td></tr></tbody></table>
    <table><thead><tr><th>Description</th><th>HSN/SAC</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">GST</th><th class="num">Amount</th></tr></thead><tbody>${rows}</tbody></table>
    <table><tbody>
      <tr><td>Taxable value</td><td class="num">${fmtINR(inv.taxable)}</td></tr>
      ${isSame ? `<tr><td>CGST</td><td class="num">${fmtINR(inv.cgst)}</td></tr><tr><td>SGST</td><td class="num">${fmtINR(inv.sgst)}</td></tr>` : `<tr><td>IGST</td><td class="num">${fmtINR(inv.igst)}</td></tr>`}
      <tr><td><b>Total</b></td><td class="num"><b>${fmtINR(inv.total)}</b></td></tr>
    </tbody></table>
    ${inv.terms ? `<div class="box"><b>Terms &amp; Conditions</b><br>${brText(inv.terms)}</div>` : ''}
    ${inv.notes ? `<p><b>Notes:</b> ${esc(inv.notes)}</p>` : ''}
    <p class="muted">Training sample — not a government document.</p>`);
}

export function invoicePage() {
  const no = nextSerial('INV', state.invoices);
  const date = today();
  const due = (() => { const d = new Date(date + 'T00:00:00'); d.setDate(d.getDate() + 30); return d.toISOString().slice(0, 10); })();
  return {
    html: `<div class="page-head"><div><h1>New Invoice</h1><p>Tax invoice with GST split, buyer details and practice e-invoice / e-way bill toggles.</p></div>
      <div class="toolbar"><a class="btn ghost" href="#sales">← Back to Sales</a></div></div>
      <form id="inv-form"><div class="grid split">
        <div class="card">
          <div class="card-title-row"><h2>Invoice details</h2><span class="muted small">${esc(no)}</span></div>
          <div class="form-grid three">
            <div class="field"><label class="req">Invoice No</label><input name="no" value="${esc(no)}" required></div>
            <div class="field"><label class="req">Dated</label><input name="date" type="date" value="${date}" required></div>
            <div class="field"><label>Payment Mode</label><select name="paymentMode"><option>Cash</option><option>Online</option><option>Cheque</option><option>Credit</option></select></div>
            <div class="field"><label>Due Date</label><input name="dueDate" type="date" value="${due}"></div>
            <div class="field full"><label>Terms &amp; Conditions</label><textarea name="terms" rows="3" placeholder="Terms printed on the invoice">${esc(defaultInvoiceTerms())}</textarea></div>
          </div>
          <hr>
          <h3>Buyer &amp; shipping details</h3>
          <div class="form-grid">
            <div class="field full"><label for="buyerSearch">Search saved customer to identify</label><input id="buyerSearch" name="buyerSearch" type="search" placeholder="Type customer name, GSTIN, phone or state" autocomplete="off"><span class="hint">Filters the buyer list below. Pick a saved customer to fill bill-to and ship-to details.</span></div>
            <div class="field full"><label class="req">Buyer (Bill To)</label><select name="buyerPick">${contactOptions('Customer')}</select><span class="hint">Choose a saved customer or type the details below.</span></div>
            <div class="field full"><label class="req">Buyer Name &amp; Address</label><textarea name="buyerName" rows="2" placeholder="Name on the first line, address next" required></textarea></div>
            <div class="field"><label>GSTIN</label><input name="buyerGstin" placeholder="Buyer GSTIN (optional)"></div>
            <div class="field"><label>State (Place of Supply)</label><select name="buyerState">${stateOptions(state.company.state)}</select></div>
            <div class="field"><label>Phone</label><input name="buyerPhone"></div>
            <div class="field"><label>Email</label><input name="buyerEmail" type="email"></div>
          </div>
          <hr>
          <h3>Shipping details</h3>
          <label class="check" style="margin-bottom:10px"><input type="checkbox" name="shipSame" checked> Ship to the same address as the buyer</label>
          <div class="form-grid" data-ship-fields>
            <div class="field full"><label>Ship to (Name &amp; Address)</label><textarea name="shipName" rows="2" placeholder="Delivery name and address"></textarea></div>
            <div class="field"><label>Shipping GSTIN</label><input name="shipGstin" placeholder="Optional"></div>
            <div class="field"><label>Shipping State</label><select name="shipState">${stateOptions(state.company.state)}</select></div>
          </div>
          <hr>
          <h3>Item rows</h3>
          ${linesTable('inv')}
          <div class="form-grid" style="margin-top:12px">
            <div class="field"><label>Notes</label><textarea name="notes" placeholder="Optional note"></textarea></div>
            <div class="field"><label>Practice toggles</label>
              <label class="check"><input type="checkbox" name="genIrn"> Generate IRN (e-invoice) — practice only</label>
              <label class="check"><input type="checkbox" name="genEway"> Generate E-Way Bill — practice only</label>
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn ghost" data-save-draft>Save Draft</button>
            <button type="button" class="btn ghost" data-save-challan>Save as Delivery Challan</button>
            <button type="submit" class="btn">Save Invoice</button>
          </div>
        </div>
        <div class="calc-box">
          <h3>Amount payable</h3>
          <div class="kv">
            <span class="k">Taxable value</span><span class="v" data-total-taxable>₹ 0.00</span>
            <span class="k" data-cgst-label>CGST</span><span class="v" data-total-cgst>₹ 0.00</span>
            <span class="k" data-sgst-label>SGST</span><span class="v" data-total-sgst>₹ 0.00</span>
            <span class="k" data-igst-label style="display:none">IGST</span><span class="v" data-total-igst style="display:none">₹ 0.00</span>
            <span class="k total"><b>Grand Total</b></span><span class="v total" data-total-grand><b>₹ 0.00</b></span>
          </div>
          <p class="hint" style="margin-top:10px">Intra-state if buyer state matches your state (${esc(state.company.state)}); otherwise IGST is charged.</p>
        </div>
      </div></form>`,
    mount(root) {
      const form = $('#inv-form', root);
      const editor = mountLineEditor(form, { onChange: recalc });
      function recalc() {
        const same = form.buyerState.value === state.company.state || !form.buyerState.value;
        const totals = invoiceTotals(editor.collect(), { sameState: same });
        $('[data-total-taxable]', form).textContent = fmtINR(totals.taxable);
        $('[data-total-cgst]', form).textContent = fmtINR(totals.cgst);
        $('[data-total-sgst]', form).textContent = fmtINR(totals.sgst);
        $('[data-total-igst]', form).textContent = fmtINR(totals.igst);
        $('[data-total-grand]', form).innerHTML = `<b>${fmtINR(totals.total)}</b>`;
        const showIgst = !same;
        $('[data-cgst-label]', form).style.display = showIgst ? 'none' : '';
        $('[data-total-cgst]', form).style.display = showIgst ? 'none' : '';
        $('[data-sgst-label]', form).style.display = showIgst ? 'none' : '';
        $('[data-total-sgst]', form).style.display = showIgst ? 'none' : '';
        $('[data-igst-label]', form).style.display = showIgst ? '' : 'none';
        $('[data-total-igst]', form).style.display = showIgst ? '' : 'none';
        return { same, totals };
      }
      const buyerSearch = $('#buyerSearch', form);
      const filterBuyers = () => {
        const q = String(buyerSearch?.value || '').trim().toLowerCase();
        [...form.buyerPick.options].forEach((opt) => {
          if (!opt.value) return;
          const c = state.contacts.find((x) => x.name === opt.value) || {};
          const hay = [c.name, c.gstin, c.phone, c.email, c.state, c.address].filter(Boolean).join(' ').toLowerCase();
          const show = !q || hay.includes(q);
          opt.hidden = !show;
          opt.disabled = !show;
        });
      };
      const shipFields = { name: form.shipName, gstin: form.shipGstin, state: form.shipState };
      const syncShipping = () => {
        const same = !!form.shipSame?.checked;
        Object.values(shipFields).forEach((el) => { if (el) el.disabled = same; });
        if (same) {
          if (shipFields.name) shipFields.name.value = form.buyerName.value;
          if (shipFields.gstin) shipFields.gstin.value = form.buyerGstin.value;
          if (shipFields.state) shipFields.state.value = form.buyerState.value;
        }
      };
      buyerSearch?.addEventListener('input', filterBuyers);
      form.shipSame?.addEventListener('change', syncShipping);
      form.buyerName.addEventListener('input', () => { if (form.shipSame?.checked) syncShipping(); });
      form.buyerGstin.addEventListener('input', () => { if (form.shipSame?.checked) syncShipping(); });
      form.buyerState.addEventListener('change', () => { if (form.shipSame?.checked) syncShipping(); });
      form.buyerPick.addEventListener('change', () => {
        const c = state.contacts.find((x) => x.name === form.buyerPick.value);
        if (c) {
          form.buyerName.value = `${c.name}${c.address ? `\n${c.address}` : ''}`;
          form.buyerGstin.value = c.gstin || '';
          form.buyerPhone.value = c.phone || '';
          form.buyerEmail.value = c.email || '';
          form.buyerState.value = c.state || state.company.state;
          form.buyerState.dispatchEvent(new Event('change'));
          syncShipping();
        }
        recalc();
      });
      form.buyerState.addEventListener('change', recalc);
      form.addEventListener('input', recalc);
      syncShipping();
      recalc();

      const collect = (status) => {
        const data = formObject(form);
        const lines = editor.collect();
        if (!data.buyerName.trim()) { toast('Enter buyer name'); return null; }
        if (!lines.length) { toast('Add at least one item row'); return null; }
        const { same, totals } = recalc();
        const sameShip = !!data.shipSame;
        return {
          id: uid('inv'), no: data.no || no, date: data.date || date, dueDate: data.dueDate || date,
          paymentMode: data.paymentMode, buyerName: data.buyerName.trim(), buyerGstin: data.buyerGstin.trim(),
          buyerState: data.buyerState, buyerPhone: data.buyerPhone, buyerEmail: data.buyerEmail,
          shipName: sameShip ? data.buyerName.trim() : String(data.shipName || '').trim(),
          shipGstin: sameShip ? data.buyerGstin.trim() : String(data.shipGstin || '').trim(),
          shipState: sameShip ? data.buyerState : data.shipState,
          lines, sameState: same, paymentState: same,
          taxable: totals.taxable, cgst: totals.cgst, sgst: totals.sgst, igst: totals.igst, total: totals.total,
          paid: data.paymentMode === 'Credit' ? 0 : totals.total,
          terms: data.terms || '', notes: data.notes || '', genIrn: !!data.genIrn, genEway: !!data.genEway,
          status, createdAt: new Date().toISOString(),
        };
      };
      const saveInv = (status) => {
        const inv = collect(status); if (!inv) return;
        state.invoices.push(inv); save(); toast(status === 'Draft' ? 'Draft saved' : 'Invoice saved'); location.hash = '#sales';
      };
      $('[data-save-draft]', form).addEventListener('click', () => saveInv('Draft'));
      form.addEventListener('submit', (e) => { e.preventDefault(); saveInv('Saved'); });
      $('[data-save-challan]', form).addEventListener('click', () => {
        const data = formObject(form);
        const lines = editor.collect();
        if (!data.buyerName.trim() || !lines.length) { toast('Add buyer and at least one item row'); return; }
        const { totals } = recalc();
        state.challans.push({
          id: uid('dc'), no: nextSerial('DC', state.challans), date: data.date || date,
          buyerName: data.buyerName.trim(), buyerState: data.buyerState, lines, total: totals.total,
          status: 'Draft', createdAt: new Date().toISOString(),
        });
        save(); toast('Delivery challan saved'); location.hash = '#challans';
      });
    },
  };
}

export function challansPage() {
  const rows = state.challans.map((c) => [esc(c.no), dmy(c.date), esc(c.buyerName), fmtINR(c.total), badge(c.status),
    `<button class="btn xs ghost" data-make-inv="${esc(c.id)}">Make Invoice</button><button class="btn xs ghost" data-del-dc="${esc(c.id)}">Delete</button>`]);
  return {
    html: `<div class="page-head"><div><h1>Delivery Challans</h1><p>Send goods out before the invoice, then convert a challan into an invoice.</p></div>
      <div class="toolbar"><button class="btn" data-new-dc>+ New Challan</button><a class="btn ghost" href="#sales">← Sales</a></div></div>
      <div class="card">${table(['Challan', 'Date', 'Buyer', 'Value', 'Status', ''], rows, 'No delivery challans yet.')}</div>`,
    mount(root) {
      $('[data-new-dc]', root).addEventListener('click', () => showModal({
        title: 'New Delivery Challan',
        body: `<form id="dc-form"><div class="form-grid">
          <div class="field"><label>Challan No</label><input name="no" value="${esc(nextSerial('DC', state.challans))}"></div>
          <div class="field"><label>Date</label><input name="date" type="date" value="${today()}"></div>
          <div class="field full"><label class="req">Buyer</label><select name="buyerPick">${contactOptions('Customer')}</select></div>
          <div class="field full"><label class="req">Buyer name & address</label><input name="buyerName" required></div>
          <div class="field full"><label>Item description</label><input name="desc" required value="Goods"></div>
          <div class="field"><label>Qty</label><input name="qty" type="number" value="1" min="0.01" step="0.01"></div>
          <div class="field"><label>Value ₹</label><input name="value" type="number" value="0" min="0" step="0.01"></div>
        </div><div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Save Challan</button></div></form>`,
        onMount(m) {
          const f = $('#dc-form', m);
          f.buyerPick.addEventListener('change', () => {
            const c = state.contacts.find((x) => x.name === f.buyerPick.value); if (c) f.buyerName.value = c.name;
          });
          f.addEventListener('submit', (e) => {
            e.preventDefault(); const d = formObject(f);
            state.challans.push({ id: uid('dc'), no: d.no, date: d.date, buyerName: d.buyerName.trim(), lines: [{ desc: d.desc, qty: numVal(d.qty), rate: 0 }], total: numVal(d.value), status: 'Draft' });
            save(); closeModal(); toast('Challan saved'); refresh();
          });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      }));
      $$('[data-del-dc]', root).forEach((b) => b.addEventListener('click', async () => {
        if (await confirmDialog('Delete this delivery challan?')) { state.challans = state.challans.filter((x) => x.id !== b.dataset.delDc); save(); refresh(); }
      }));
      $$('[data-make-inv]', root).forEach((b) => b.addEventListener('click', () => {
        const c = state.challans.find((x) => x.id === b.dataset.makeInv); if (!c) return;
        const lines = (c.lines || []).map((l) => ({ ...l, qty: num(l.qty), rate: num(l.rate), gstRate: num(l.gstRate || 0) }));
        const total = invoiceTotals(lines, { sameState: true });
        state.invoices.push({ id: uid('inv'), no: nextSerial('INV', state.invoices), date: today(), dueDate: today(), paymentMode: 'Credit', buyerName: c.buyerName, buyerState: state.company.state, lines, sameState: true, taxable: total.taxable, cgst: total.cgst, sgst: total.sgst, igst: total.igst, total: total.total, paid: 0, status: 'Saved' });
        c.status = 'Invoiced'; save(); toast('Invoice created from challan'); location.hash = '#sales';
      }));
    },
  };
}

export function notesPage(params) {
  const kind = params.get('kind') === 'DN' ? 'DN' : 'CN';
  const isCN = kind === 'CN';
  const list = state.notes.filter((n) => n.kind === kind);
  const rows = list.map((n) => [esc(n.no), dmy(n.date), esc(n.party), esc(n.ref || '—'), fmtINR(n.taxable), `${n.rate}%`, fmtINR(n.total), badge(n.settled),
    `<button class="btn xs ghost" data-del-note="${esc(n.id)}">Delete</button>`]);
  return {
    html: `<div class="page-head"><div><h1>${isCN ? 'Credit Notes' : 'Debit Notes'}</h1><p>${isCN ? 'Credit notes reduce a customer invoice — they cannot exceed the invoice value.' : 'Debit notes reduce a supplier purchase.'}</p></div>
      <div class="toolbar"><button class="btn" data-new-note>+ New ${isCN ? 'Credit' : 'Debit'} Note</button><a class="btn ghost" href="#sales">← Sales</a></div></div>
      <div class="card">${table(['Note No', 'Date', isCN ? 'Customer' : 'Supplier', isCN ? 'Against Invoice' : 'Against Purchase', 'Taxable', 'GST', 'Total', 'Settlement', ''], rows, `No ${isCN ? 'credit' : 'debit'} notes yet.`)}</div>`,
    mount(root) {
      $('[data-new-note]', root).addEventListener('click', () => showModal({
        title: `New ${isCN ? 'Credit' : 'Debit'} Note`,
        body: `<form id="note-form"><div class="form-grid">
          <div class="field"><label>Note No</label><input name="no" value="${esc(nextSerial(isCN ? 'CN' : 'DN', state.notes.filter((n) => n.kind === kind)))}"></div>
          <div class="field"><label>Date</label><input name="date" type="date" value="${today()}"></div>
          <div class="field"><label class="req">${isCN ? 'Customer' : 'Supplier'}</label><select name="partyPick">${contactOptions(isCN ? 'Customer' : 'Supplier')}</select></div>
          <div class="field"><label class="req">Party name</label><input name="party" required></div>
          <div class="field"><label>Against ${isCN ? 'Invoice' : 'Purchase'}</label><input name="ref" placeholder="${isCN ? 'INV-0001' : 'PUR-0001'}"></div>
          <div class="field"><label class="req">Reason</label><select name="reason">${(isCN ? ['Price adjustment', 'Quantity issue', 'Goods returned', 'Damaged or defective goods', 'Discount allowed', 'Wrong billing', 'Deficiency in service', 'Order cancelled', 'Other'] : ['Price adjustment', 'Quantity issue', 'Goods returned to supplier', 'Damaged or defective goods', 'Discount received', 'Wrong billing', 'Deficiency in service', 'Order cancelled', 'Other']).map((r) => `<option>${r}</option>`).join('')}</select></div>
          <div class="field"><label class="req">Taxable Value ₹</label><input name="taxable" type="number" min="0" step="0.01" value="0"></div>
          <div class="field"><label>GST Rate %</label><select name="rate">${GST_RATES.map((r) => `<option>${r}</option>`).join('')}</select></div>
          <div class="field"><label>Settlement</label><select name="settlement"><option>Credit</option><option>Cash</option><option>Online</option><option>Cheque</option></select></div>
          <div class="field full"><label>Remarks</label><input name="remarks"></div>
        </div><div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Save Note</button></div></form>`,
        onMount(m) {
          const f = $('#note-form', m);
          f.partyPick.addEventListener('change', () => { const c = state.contacts.find((x) => x.name === f.partyPick.value); if (c) f.party.value = c.name; });
          f.addEventListener('submit', (e) => {
            e.preventDefault(); const d = formObject(f);
            const split = gstSplit(numVal(d.taxable), numVal(d.rate), true);
            state.notes.push({ id: uid('note'), kind, no: d.no, date: d.date, party: d.party.trim(), ref: d.ref, reason: d.reason, remarks: d.remarks, taxable: split.taxable, rate: numVal(d.rate), gst: split.cgst + split.sgst, total: split.total, settled: 'Credit', settlement: d.settlement });
            save(); closeModal(); toast('Note saved'); refresh();
          });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      }));
      $$('[data-del-note]', root).forEach((b) => b.addEventListener('click', async () => {
        if (await confirmDialog('Delete this note?')) { state.notes = state.notes.filter((x) => x.id !== b.dataset.delNote); save(); refresh(); }
      }));
    },
  };
}

export function contactsPage(params) {
  const type = params.get('type') === 'Supplier' ? 'Supplier' : 'Customer';
  const list = state.contacts.filter((c) => c.type === type);
  const rows = list.map((c) => [esc(c.name), esc(c.phone || '—'), esc(c.gstin || '—'), esc(c.state || '—'),
    c.tds ? 'Yes' : '—', `<button class="btn xs ghost" data-del-contact="${esc(c.id)}">Delete</button>`]);
  return {
    html: `<div class="page-head"><div><h1>${type} Contacts</h1><p>${type === 'Customer' ? 'Customers who buy from you.' : 'Suppliers you purchase from.'}</p></div>
      <div class="toolbar"><button class="btn" data-add-contact>+ Add ${type}</button><a class="btn ghost" href="#contacts?type=${type === 'Customer' ? 'Supplier' : 'Customer'}">${type === 'Customer' ? 'Suppliers' : 'Customers'}</a></div></div>
      <div class="card">${table(['Name', 'Phone', 'GSTIN', 'State', 'TDS applicable', ''], rows, `No ${type} contacts found. Click + Add ${type} to create one.`)}</div>`,
    mount(root) {
      $('[data-add-contact]', root).addEventListener('click', () => showModal({
        title: `Create Contact (${type})`,
        body: `<form id="contact-form"><div class="form-grid">
          <div class="field"><label>Name / Company Name <span class="req"></span></label><input name="name" required></div>
          <div class="field"><label>Phone (10 digits)</label><input name="phone" maxlength="10" inputmode="numeric"></div>
          <div class="field"><label>Email Address</label><input name="email" type="email"></div>
          <div class="field"><label>GSTIN Number</label><input name="gstin" maxlength="15" placeholder="15-character GSTIN (optional)"></div>
          <div class="field"><label>State</label><select name="state">${stateOptions(state.company.state)}</select></div>
          <div class="field"><label>PIN Code</label><input name="pin" maxlength="6" inputmode="numeric"></div>
          <div class="field full"><label>Address</label><textarea name="address"></textarea></div>
          <div class="field full"><label class="check"><input type="checkbox" name="tds"> TDS applicable</label></div>
        </div><div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Save Contact</button></div></form>`,
        onMount(m) {
          const f = $('#contact-form', m);
          f.addEventListener('submit', (e) => {
            e.preventDefault(); const d = formObject(f);
            if (!d.name.trim()) return;
            state.contacts.push({ id: uid('con'), type, name: d.name.trim(), phone: d.phone.trim(), email: d.email.trim(), gstin: d.gstin.trim().toUpperCase(), state: d.state, address: d.address.trim(), pin: d.pin.trim(), tds: !!d.tds });
            save(); closeModal(); toast('Contact saved'); refresh();
          });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      }));
      $$('[data-del-contact]', root).forEach((b) => b.addEventListener('click', async () => {
        if (await confirmDialog('Delete this contact?')) { state.contacts = state.contacts.filter((x) => x.id !== b.dataset.delContact); save(); refresh(); }
      }));
    },
  };
}

export function catalogPage() {
  const rows = state.items.map((it) => [esc(it.name), esc(it.code || '—'), esc(it.hsn || '—'), `${it.gstRate}%`, fmtINR(it.rate), `${itemStock(it)}`,
    `<button class="btn xs ghost" data-del-item="${esc(it.id)}">Delete</button>`]);
  return {
    html: `<div class="page-head"><div><h1>Stock — Item Master</h1><p>Items and services with HSN/SAC, GST rate and selling price (inclusive of tax). Stock in hand updates from purchases and invoices.</p></div>
      <div class="toolbar"><button class="btn" data-add-item>+ Add Item</button></div></div>
      <div class="card">${table(['Item Name', 'Code', 'HSN / SAC', 'GST Rate', 'Price (incl. tax)', 'Stock in Hand', ''], rows, 'No master items found. Add your first item.')}</div>`,
    mount(root) {
      $('[data-add-item]', root).addEventListener('click', () => showModal({
        title: 'Add Item',
        body: `<form id="item-form"><div class="form-grid">
          <div class="field full"><label class="req">Item Name</label><input name="name" required></div>
          <div class="field"><label>Item Code</label><input name="code" placeholder="e.g. SKU-101"></div>
          <div class="field"><label>Category</label><input name="category" placeholder="e.g. Beverages"></div>
          <div class="field"><label>HSN / SAC</label><input name="hsn"></div>
          <div class="field"><label>GST Rate %</label><select name="gstRate">${GST_RATES.map((r) => `<option ${r === 18 ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
          <div class="field"><label>Price ₹ (inclusive of tax)</label><input name="rate" type="number" min="0" step="0.01" value="0"></div>
          <div class="field"><label>Opening Stock</label><input name="openingStock" type="number" min="0" step="1" value="0"></div>
        </div><div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Save Item</button></div></form>`,
        onMount(m) {
          const f = $('#item-form', m);
          f.addEventListener('submit', (e) => {
            e.preventDefault(); const d = formObject(f);
            state.items.push({ id: uid('item'), name: d.name.trim(), code: d.code, category: d.category, hsn: d.hsn, gstRate: numVal(d.gstRate), rate: numVal(d.rate), openingStock: numVal(d.openingStock) });
            save(); closeModal(); toast('Item saved'); refresh();
          });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      }));
      $$('[data-del-item]', root).forEach((b) => b.addEventListener('click', async () => {
        if (await confirmDialog('Delete this item?')) { state.items = state.items.filter((x) => x.id !== b.dataset.delItem); save(); refresh(); }
      }));
    },
  };
}

export function salesReportPage(params) {
  const period = params.get('period') || 'month';
  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
  const list = state.invoices.filter((inv) => period === 'all' ? true : inv.date >= monthStart && inv.date <= monthEnd);
  const totals = {
    taxable: sumBy(list, (i) => i.taxable), cgst: sumBy(list, (i) => i.cgst), sgst: sumBy(list, (i) => i.sgst),
    igst: sumBy(list, (i) => i.igst), total: sumBy(list, (i) => i.total),
  };
  const rows = list.map((inv) => [esc(inv.no), dmy(inv.date), esc(inv.buyerName), esc(inv.paymentMode), fmtINR(inv.taxable), fmtINR(inv.cgst + inv.sgst), fmtINR(inv.igst), fmtINR(inv.total)]);
  return {
    html: `<div class="page-head"><div><h1>Sales Report — Invoice Wise</h1><p>Period ${period === 'all' ? 'All dates' : `${dmy(monthStart)} to ${dmy(monthEnd)}`}</p></div>
      <div class="toolbar"><a class="btn sm ${period === 'month' ? '' : 'ghost'}" href="#salesReport">This Month</a><a class="btn sm ${period === 'all' ? '' : 'ghost'}" href="#salesReport?period=all">All dates</a></div></div>
      <div class="grid four">
        <div class="stat"><div class="label">Invoices</div><div class="value">${list.length}</div></div>
        <div class="stat"><div class="label">Taxable</div><div class="value" style="font-size:19px">${fmtINR(totals.taxable)}</div></div>
        <div class="stat"><div class="label">GST</div><div class="value" style="font-size:19px">${fmtINR(totals.cgst + totals.sgst + totals.igst)}</div></div>
        <div class="stat"><div class="label">Grand Total</div><div class="value" style="font-size:19px">${fmtINR(totals.total)}</div></div>
      </div>
      <div class="card" style="margin-top:14px">${table(['Invoice', 'Date', 'Buyer', 'Mode', 'Taxable', 'CGST + SGST', 'IGST', 'Grand Total'], rows, 'No invoices in this period.')}</div>`,
    mount() {},
  };
}

export function agingPage() {
  const b = ageingBuckets(state.invoices, today());
  const open = state.invoices.filter((inv) => inv.paymentMode === 'Credit' && inv.status !== 'Cancelled' && (num(inv.total) - num(inv.paid || 0)) > 0.004);
  const rows = open.map((inv) => [esc(inv.no), dmy(inv.date), dmy(inv.dueDate || inv.date), esc(inv.buyerName), fmtINR(inv.total), fmtINR(inv.paid || 0), fmtINR(num(inv.total) - num(inv.paid || 0)),
    `<button class="btn xs ghost" data-receive="${esc(inv.id)}">Receive Payment</button>`]);
  return {
    html: `<div class="page-head"><div><h1>Outstanding &amp; Ageing</h1><p>As at ${dmy(today())} — open credit invoices and how long they have been due.</p></div>
      <div class="toolbar"><a class="btn ghost" href="#sales">Sales</a></div></div>
      <div class="grid four">
        <div class="stat"><div class="label">0–30 days</div><div class="value" style="font-size:19px">${fmtINR(b.b30)}</div></div>
        <div class="stat"><div class="label">31–60 days</div><div class="value" style="font-size:19px">${fmtINR(b.b60)}</div></div>
        <div class="stat"><div class="label">61–90 days</div><div class="value" style="font-size:19px">${fmtINR(b.b90)}</div></div>
        <div class="stat"><div class="label">Over 90 days</div><div class="value" style="font-size:19px">${fmtINR(b.over90)}</div></div>
      </div>
      <div class="card" style="margin-top:14px">
        <div class="card-title-row"><h2>Open credit invoices</h2><span class="muted">Total outstanding: <b>${fmtINR(b.total)}</b> · ${b.count} invoices</span></div>
        ${table(['Invoice', 'Date', 'Due', 'Customer', 'Total', 'Received', 'Outstanding', ''], rows, 'Nothing is due on credit invoices.')}
      </div>`,
    mount(root) {
      $$('[data-receive]', root).forEach((btn) => btn.addEventListener('click', () => {
        const inv = state.invoices.find((x) => x.id === btn.dataset.receive); if (!inv) return;
        const due = round2(num(inv.total) - num(inv.paid || 0));
        showModal({
          title: `Receive payment — ${inv.no}`,
          body: `<form id="recv-form"><div class="form-grid">
            <div class="field"><label>Date</label><input name="date" type="date" value="${today()}"></div>
            <div class="field"><label>Amount ₹</label><input name="amount" type="number" min="0" max="${due}" step="0.01" value="${due}"></div>
            <div class="field"><label>Mode</label><select name="mode"><option>Cash</option><option>Bank Transfer</option><option>UPI</option><option>Cheque</option><option>Card</option></select></div>
            <div class="field"><label>Reference</label><input name="ref"></div>
          </div><div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Receive</button></div></form>`,
          onMount(m) {
            const f = $('#recv-form', m);
            f.addEventListener('submit', (e) => {
              e.preventDefault(); const d = formObject(f); const amt = Math.min(due, Math.max(0, numVal(d.amount)));
              inv.paid = round2(num(inv.paid || 0) + amt);
              state.payments.push({ id: uid('pay'), kind: 'Receipt', no: nextSerial('RCPT', state.payments.filter((p) => p.kind === 'Receipt')), date: d.date, party: inv.buyerName, amount: amt, mode: d.mode, ref: d.ref, narration: `Against ${inv.no}`, invoiceId: inv.id, createdAt: new Date().toISOString() });
              save(); closeModal(); toast('Receipt recorded'); refresh();
            });
            f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
          },
        });
      }));
    },
  };
}

// ---------------------------------------------------------------------------
// Purchases & Procurement
// ---------------------------------------------------------------------------
export function purchasesPage() {
  const rows = state.purchases.map((p) => [esc(p.no), dmy(p.date), esc(p.supplier), esc(p.billNo || '—'), fmtINR(p.taxable), fmtINR(p.cgst + p.sgst + p.igst), fmtINR(p.total), badge(p.status),
    `<button class="btn xs ghost" data-del-pur="${esc(p.id)}">Delete</button>`]);
  return {
    html: `<div class="page-head"><div><h1>Purchases &amp; Quotations</h1><p>Purchase bills, quotations, stock and supplier dues. Items ticked as stock add to Stock in Hand.</p></div>
      <div class="toolbar"><button class="btn" data-new-pur>+ Purchase</button><button class="btn ghost" data-new-quote>+ Quotation</button></div></div>
      <div class="card">
        <div class="card-title-row"><h2>Purchases</h2><div class="toolbar">
          <a class="btn sm ghost" href="#procurement">Procurement</a>
          <a class="btn sm ghost" href="#catalog">Stock</a>
          <a class="btn sm ghost" href="#notes?kind=DN">Debit Notes</a>
          <a class="btn sm ghost" href="#money?kind=payment">Payments</a>
          <a class="btn sm ghost" href="#contacts?type=Supplier">Suppliers</a>
        </div></div>
        ${table(['Purchase No', 'Date', 'Supplier', 'Supplier Bill', 'Taxable', 'GST', 'Total', 'Status', ''], rows, 'No purchases or quotations yet.')}
      </div>
      ${state.quotations.length ? `<div class="card"><div class="card-title-row"><h2>Quotations</h2></div>${table(['Quotation No', 'Date', 'Supplier', 'Total', 'Status'], state.quotations.map((q) => [esc(q.no), dmy(q.date), esc(q.supplier), fmtINR(q.total), badge(q.status)]))}</div>` : ''}`,
    mount(root) {
      const openPurchase = (isQuote) => showModal({
        title: isQuote ? 'New Quotation' : 'New Purchase',
        wide: true,
        body: `<form id="pur-form"><div class="form-grid three">
          <div class="field"><label>${isQuote ? 'Quotation' : 'Purchase'} No</label><input name="no" value="${esc(nextSerial(isQuote ? 'QT' : 'PUR', isQuote ? state.quotations : state.purchases))}"></div>
          <div class="field"><label class="req">Date</label><input name="date" type="date" value="${today()}" required></div>
          <div class="field"><label>${isQuote ? 'Expected Payment' : 'Paid By'}</label><select name="paidBy"><option>Cash</option><option>Online</option><option>Cheque</option><option>Credit</option></select></div>
          <div class="field"><label class="req">Supplier</label><select name="supplierPick">${contactOptions('Supplier')}</select></div>
          <div class="field"><label class="req">Supplier name</label><input name="supplier" required></div>
          <div class="field"><label>Supplier GSTIN</label><input name="gstin"></div>
          ${!isQuote ? `<div class="field"><label>Supplier Bill No</label><input name="billNo"></div><div class="field"><label>Supplier Bill Date</label><input name="billDate" type="date"></div>` : ''}
        </div>
        <div class="section-sep"></div>${linesTable('pur')}
        <div class="form-grid" style="margin-top:10px">
          <div class="field"><label>Notes</label><textarea name="notes"></textarea></div>
          <div class="field"><label class="check"><input type="checkbox" name="rcm"> Reverse charge (RCM) — GST payable by us</label></div>
        </div>
        <div class="inline-note" data-pur-total style="margin-top:10px">Taxable ₹ 0.00 · GST ₹ 0.00 · Total ₹ 0.00</div>
        <div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Save ${isQuote ? 'Quotation' : 'Purchase'}</button></div></form>`,
        onMount(m) {
          const f = $('#pur-form', m);
          const ed = mountLineEditor(f, { onChange() {
            const t = invoiceTotals(ed.collect(), { sameState: true });
            $('[data-pur-total]', f).textContent = `Taxable ${fmtINR(t.taxable)} · GST ${fmtINR(t.cgst + t.sgst)} · Total ${fmtINR(t.total)}`;
          } });
          f.supplierPick.addEventListener('change', () => {
            const c = state.contacts.find((x) => x.name === f.supplierPick.value); if (c) { f.supplier.value = c.name; f.gstin.value = c.gstin || ''; }
          });
          f.addEventListener('submit', (e) => {
            e.preventDefault(); const d = formObject(f); const lines = ed.collect();
            if (!d.supplier.trim() || !lines.length) { toast('Enter supplier and at least one item'); return; }
            const t = invoiceTotals(lines, { sameState: true });
            const rec = { id: uid('pur'), no: d.no, date: d.date, paidBy: d.paidBy, supplier: d.supplier.trim(), gstin: d.gstin.trim(), billNo: d.billNo || '', billDate: d.billDate || '', lines, taxable: t.taxable, cgst: t.cgst, sgst: t.sgst, igst: t.igst, total: t.total, notes: d.notes, rcm: !!d.rcm, status: isQuote ? 'Quotation' : 'Saved' };
            if (isQuote) state.quotations.push(rec); else state.purchases.push(rec);
            save(); closeModal(); toast(isQuote ? 'Quotation saved' : 'Purchase saved'); refresh();
          });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      });
      $('[data-new-pur]', root).addEventListener('click', () => openPurchase(false));
      $('[data-new-quote]', root).addEventListener('click', () => openPurchase(true));
      $$('[data-del-pur]', root).forEach((b) => b.addEventListener('click', async () => {
        if (await confirmDialog('Delete this purchase bill?')) { state.purchases = state.purchases.filter((x) => x.id !== b.dataset.delPur); save(); refresh(); }
      }));
    },
  };
}

export function procurementPage() {
  const poRows = state.purchaseOrders.map((po) => [esc(po.no), dmy(po.date), esc(po.supplier), dmy(po.expected), badge(po.status), fmtINR(po.total), `<button class="btn xs ghost" data-del-po="${esc(po.id)}">Delete</button>`]);
  const reqRows = state.requisitions.map((r) => [esc(r.no), dmy(r.date), dmy(r.neededBy), esc(r.requestedBy), badge(r.status), esc(r.item), `<button class="btn xs ghost" data-del-req="${esc(r.id)}">Delete</button>`]);
  return {
    html: `<div class="page-head"><div><h1>Procurement</h1><p>Purchase orders and purchase requisitions for your practice business.</p></div>
      <div class="toolbar"><button class="btn" data-new-po>+ Purchase Order</button><button class="btn ghost" data-new-req>+ Requisition</button></div></div>
      <div class="card"><div class="card-title-row"><h2>Purchase Orders</h2></div>${table(['PO No', 'Date', 'Supplier', 'Expected Delivery', 'Status', 'Order Value', ''], poRows, 'No purchase orders yet.')}</div>
      <div class="card"><div class="card-title-row"><h2>Requisitions</h2></div>${table(['Req No', 'Date', 'Needed By', 'Requested By', 'Status', 'Item', ''], reqRows, 'No requisitions yet.')}</div>`,
    mount(root) {
      $('[data-new-po]', root).addEventListener('click', () => showModal({
        title: 'New Purchase Order',
        body: `<form id="po-form"><div class="form-grid">
          <div class="field"><label>Purchase Order No</label><input name="no" value="${esc(nextSerial('PO', state.purchaseOrders))}"></div>
          <div class="field"><label>Date</label><input name="date" type="date" value="${today()}"></div>
          <div class="field"><label>Expected delivery</label><input name="expected" type="date"></div>
          <div class="field"><label class="req">Supplier</label><select name="supplierPick">${contactOptions('Supplier')}</select></div>
          <div class="field"><label class="req">Supplier name</label><input name="supplier" required></div>
          <div class="field"><label>Status</label><select name="status"><option>Draft</option><option>Sent to supplier</option></select></div>
          <div class="field full"><label>Item</label><input name="item" required></div>
          <div class="field"><label>Qty</label><input name="qty" type="number" min="0.01" value="1" step="0.01"></div>
          <div class="field"><label>Rate ₹</label><input name="rate" type="number" min="0" value="0" step="0.01"></div>
          <div class="field"><label>GST %</label><select name="gstRate">${GST_RATES.map((r) => `<option ${r === 18 ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
          <div class="field full"><label>Terms</label><textarea name="terms" placeholder="Delivery / payment / warranty"></textarea></div>
        </div><div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Save Purchase Order</button></div></form>`,
        onMount(m) {
          const f = $('#po-form', m);
          f.supplierPick.addEventListener('change', () => { const c = state.contacts.find((x) => x.name === f.supplierPick.value); if (c) f.supplier.value = c.name; });
          f.addEventListener('submit', (e) => {
            e.preventDefault(); const d = formObject(f); const amt = numVal(d.qty) * numVal(d.rate); const t = gstSplit(amt, numVal(d.gstRate), true);
            state.purchaseOrders.push({ id: uid('po'), no: d.no, date: d.date, expected: d.expected, supplier: d.supplier.trim(), status: d.status, item: d.item, qty: numVal(d.qty), rate: numVal(d.rate), gstRate: numVal(d.gstRate), taxable: t.taxable, total: t.total, terms: d.terms });
            save(); closeModal(); toast('Purchase order saved'); refresh();
          });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      }));
      $('[data-new-req]', root).addEventListener('click', () => showModal({
        title: 'New Requisition',
        body: `<form id="req-form"><div class="form-grid">
          <div class="field"><label>Requisition No</label><input name="no" value="${esc(nextSerial('REQ', state.requisitions))}"></div>
          <div class="field"><label>Date</label><input name="date" type="date" value="${today()}"></div>
          <div class="field"><label>Needed by</label><input name="neededBy" type="date"></div>
          <div class="field"><label>Requested by</label><input name="requestedBy"></div>
          <div class="field"><label>Status</label><select name="status"><option>Open</option><option>Closed</option></select></div>
          <div class="field"><label class="req">Item</label><input name="item" required></div>
          <div class="field"><label>Qty</label><input name="qty" type="number" min="0.01" value="1" step="0.01"></div>
          <div class="field full"><label>Notes</label><textarea name="notes"></textarea></div>
        </div><div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Save Requisition</button></div></form>`,
        onMount(m) {
          const f = $('#req-form', m);
          f.addEventListener('submit', (e) => {
            e.preventDefault(); const d = formObject(f);
            state.requisitions.push({ id: uid('req'), no: d.no, date: d.date, neededBy: d.neededBy, requestedBy: d.requestedBy, status: d.status, item: d.item, qty: numVal(d.qty), notes: d.notes });
            save(); closeModal(); toast('Requisition saved'); refresh();
          });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      }));
      $$('[data-del-po]', root).forEach((b) => b.addEventListener('click', async () => { if (await confirmDialog('Delete this purchase order?')) { state.purchaseOrders = state.purchaseOrders.filter((x) => x.id !== b.dataset.delPo); save(); refresh(); } }));
      $$('[data-del-req]', root).forEach((b) => b.addEventListener('click', async () => { if (await confirmDialog('Delete this requisition?')) { state.requisitions = state.requisitions.filter((x) => x.id !== b.dataset.delReq); save(); refresh(); } }));
    },
  };
}

export function expensesPage() {
  const rows = state.expenses.map((e) => [dmy(e.date), esc(e.category), esc(e.vendor || '—'), esc(e.paidBy), fmtINR(e.taxable), fmtINR(e.gst), fmtINR(e.total),
    `<button class="btn xs ghost" data-del-exp="${esc(e.id)}">Delete</button>`]);
  const total = sumBy(state.expenses, (e) => e.total);
  return {
    html: `<div class="page-head"><div><h1>Expenses</h1><p>Record business expenses with GST and reverse charge.</p></div>
      <div class="toolbar"><button class="btn" data-add-exp>+ Add Expense</button></div></div>
      <div class="card"><div class="card-title-row"><h2>Recorded expenses</h2><span class="muted">Total: <b>${fmtINR(total)}</b></span></div>
        ${table(['Date', 'Category', 'Vendor', 'Paid By', 'Taxable', 'GST', 'Total', ''], rows, 'No expenses recorded yet.')}</div>`,
    mount(root) {
      $('[data-add-exp]', root).addEventListener('click', () => showModal({
        title: 'Add Expense',
        body: `<form id="exp-form"><div class="form-grid">
          <div class="field"><label class="req">Date</label><input name="date" type="date" value="${today()}" required></div>
          <div class="field"><label>Paid By</label><select name="paidBy"><option>Cash</option><option>Online</option><option>Cheque</option><option>Credit</option></select></div>
          <div class="field"><label class="req">Category</label><input name="category" placeholder="e.g. Rent" required></div>
          <div class="field"><label>How do you want to enter it?</label><select name="mode"><option>Enter bill value (incl. GST)</option><option>Enter taxable value + GST</option></select></div>
          <div class="field"><label class="req">Bill / Taxable Value ₹</label><input name="value" type="number" min="0" step="0.01" value="0" required></div>
          <div class="field"><label>GST Rate %</label><select name="rate">${GST_RATES.map((r) => `<option ${r === 18 ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
          <div class="field"><label>Vendor GSTIN</label><input name="vendorGstin" placeholder="optional, decides IGST vs CGST/SGST"></div>
          <div class="field"><label>Description</label><input name="desc" placeholder="What was it for?"></div>
          <div class="field full"><label class="check"><input type="checkbox" name="rcm"> Reverse charge (RCM) — GST payable by us</label></div>
        </div><div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Save Expense</button></div></form>`,
        onMount(m) {
          const f = $('#exp-form', m);
          f.addEventListener('submit', (e) => {
            e.preventDefault(); const d = formObject(f); const rate = numVal(d.rate); const raw = numVal(d.value);
            const inclusive = d.mode.startsWith('Enter bill');
            const taxable = inclusive && rate > 0 ? round2(raw / (1 + rate / 100)) : round2(raw);
            const split = gstSplit(taxable, rate, true);
            const total = inclusive ? round2(raw) : split.total;
            state.expenses.push({ id: uid('exp'), date: d.date, paidBy: d.paidBy, category: d.category.trim(), taxRate: rate, taxable, gst: round2(total - taxable), cgst: split.cgst, sgst: split.sgst, igst: 0, total, vendor: d.category.trim(), vendorGstin: d.vendorGstin, rcm: !!d.rcm, desc: d.desc });
            save(); closeModal(); toast('Expense saved'); refresh();
          });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      }));
      $$('[data-del-exp]', root).forEach((b) => b.addEventListener('click', async () => { if (await confirmDialog('Delete this expense?')) { state.expenses = state.expenses.filter((x) => x.id !== b.dataset.delExp); save(); refresh(); } }));
    },
  };
}

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------
export function daybookPage() {
  const entries = [];
  state.invoices.forEach((i) => entries.push({ date: i.date, type: 'Sales Invoice', no: i.no, party: i.buyerName, amount: i.total, sign: '+', status: i.status }));
  state.purchases.forEach((p) => entries.push({ date: p.date, type: 'Purchase', no: p.no, party: p.supplier, amount: p.total, sign: '-', status: p.status }));
  state.expenses.forEach((e) => entries.push({ date: e.date, type: 'Expense', no: '—', party: e.category, amount: e.total, sign: '-', status: 'Recorded' }));
  state.payments.forEach((p) => entries.push({ date: p.date, type: p.kind === 'Receipt' ? 'Receipt' : 'Payment', no: p.no, party: p.party, amount: p.amount, sign: p.kind === 'Receipt' ? '+' : '-', status: 'Recorded' }));
  state.journals.forEach((j) => entries.push({ date: j.date, type: 'Journal', no: j.no, party: j.narration || '—', amount: j.amount, sign: '±', status: 'Posted' }));
  entries.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const rows = entries.map((e) => [dmy(e.date), esc(e.type), `<span class="mono">${esc(e.no)}</span>`, esc(e.party), `${e.sign} ${fmtINR(e.amount)}`, badge(e.status)]);
  return {
    html: `<div class="page-head"><div><h1>Day Transactions</h1><p>Every transaction from sales, purchases, expenses, receipts, payments and journals.</p></div></div>
      <div class="card">${table(['Date', 'Type', 'No', 'Party / Narration', 'Amount', 'Status'], rows, 'No transactions yet.')}</div>`,
    mount() {},
  };
}

export function moneyPage(params) {
  const kindFilter = params.get('kind') === 'receipt' ? 'Receipt' : params.get('kind') === 'payment' ? 'Payment' : '';
  const list = state.payments.filter((p) => !kindFilter || p.kind === kindFilter).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const received = sumBy(state.payments.filter((p) => p.kind === 'Receipt'), (p) => p.amount);
  const paid = sumBy(state.payments.filter((p) => p.kind === 'Payment'), (p) => p.amount);
  const rows = list.map((p) => [dmy(p.date), `<span class="mono">${esc(p.no)}</span>`, badge(p.kind), esc(p.party), fmtINR(p.amount), esc(p.mode || '—'), esc(p.narration || p.ref || '—'),
    `<button class="btn xs ghost" data-del-pay="${esc(p.id)}">Delete</button>`]);
  return {
    html: `<div class="page-head"><div><h1>Receipts &amp; Payments</h1><p>Money received and paid, with TDS options and bank statement upload.</p></div>
      <div class="toolbar"><button class="btn" data-add-receipt>+ Receipt</button><button class="btn ghost" data-add-payment>+ Payment</button></div></div>
      <div class="grid four">
        <div class="stat"><div class="label">Received</div><div class="value" style="font-size:20px">${fmtINR(received)}</div></div>
        <div class="stat"><div class="label">Paid</div><div class="value" style="font-size:20px">${fmtINR(paid)}</div></div>
        <div class="stat"><div class="label">Net</div><div class="value" style="font-size:20px">${fmtINR(received - paid)}</div></div>
        <div class="stat"><div class="label">Entries</div><div class="value" style="font-size:20px">${state.payments.length}</div></div>
      </div>
      <div class="card" style="margin-top:14px">
        <div class="card-title-row"><h2>Transactions</h2><div class="pill-row">
          <a class="pill ${!kindFilter ? 'active' : ''}" href="#money">All</a>
          <a class="pill ${kindFilter === 'Receipt' ? 'active' : ''}" href="#money?kind=receipt">Receipts</a>
          <a class="pill ${kindFilter === 'Payment' ? 'active' : ''}" href="#money?kind=payment">Payments</a>
        </div></div>
        ${table(['Date', 'No', 'Type', 'Party', 'Amount', 'Mode', 'Narration', ''], rows, 'No receipts or payments yet. Add one.')}
      </div>`,
    mount(root) {
      const openMoney = (kind) => showModal({
        title: `New ${kind}`,
        body: `<form id="money-form"><div class="form-grid">
          <div class="field"><label>${kind} No</label><input name="no" value="${esc(nextSerial(kind === 'Receipt' ? 'RCPT' : 'PAY', state.payments.filter((p) => p.kind === kind)))}"></div>
          <div class="field"><label class="req">Date</label><input name="date" type="date" value="${today()}" required></div>
          <div class="field full"><label class="req">${kind === 'Receipt' ? 'Received from' : 'Paid to'}</label><select name="partyPick">${contactOptions('')}</select></div>
          <div class="field full"><label class="req">Party / Account name</label><input name="party" placeholder="Party name or account (Capital, Sales, Rent ...)" required></div>
          <div class="field"><label class="req">Amount ₹</label><input name="amount" type="number" min="0.01" step="0.01" value="0" required></div>
          <div class="field"><label>${kind === 'Receipt' ? 'Received in' : 'Paid from'}</label><select name="mode"><option>Cash</option><option>Bank Transfer</option><option>UPI</option><option>Cheque</option><option>Card</option></select></div>
          <div class="field"><label>Reference</label><input name="ref" placeholder="UTR / cheque no."></div>
          <div class="field"><label>Narration</label><input name="narration" placeholder="Optional"></div>
          <div class="field"><label>TDS code (optional)</label><input name="tdsCode" placeholder="e.g. 1027"></div>
          <div class="field"><label>TDS amount ₹</label><input name="tdsAmount" type="number" min="0" step="0.01" value="0"></div>
        </div><div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Save ${kind}</button></div></form>`,
        onMount(m) {
          const f = $('#money-form', m);
          f.partyPick.addEventListener('change', () => { if (f.partyPick.value) f.party.value = f.partyPick.value; });
          f.addEventListener('submit', (e) => {
            e.preventDefault(); const d = formObject(f);
            state.payments.push({ id: uid('pay'), kind, no: d.no, date: d.date, party: d.party.trim(), amount: numVal(d.amount), mode: d.mode, ref: d.ref, narration: d.narration, tdsCode: d.tdsCode, tdsAmount: numVal(d.tdsAmount), createdAt: new Date().toISOString() });
            save(); closeModal(); toast(`${kind} saved`); refresh();
          });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      });
      $('[data-add-receipt]', root).addEventListener('click', () => openMoney('Receipt'));
      $('[data-add-payment]', root).addEventListener('click', () => openMoney('Payment'));
      $$('[data-del-pay]', root).forEach((b) => b.addEventListener('click', async () => { if (await confirmDialog('Delete this entry?')) { state.payments = state.payments.filter((x) => x.id !== b.dataset.delPay); save(); refresh(); } }));
    },
  };
}

export function bankstmtPage() {
  state.bankLines = state.bankLines || [];
  const rows = state.bankLines.map((l) => [dmy(l.date), esc(l.particulars), fmtINR(l.deposit), fmtINR(l.withdrawal)]);
  const deposits = sumBy(state.bankLines, (l) => l.deposit);
  const withdrawals = sumBy(state.bankLines, (l) => l.withdrawal);
  return {
    html: `<div class="page-head"><div><h1>Bank Statement</h1><p>Add your main bank account and import bank lines from CSV to record entries.</p></div>
      <div class="toolbar"><button class="btn ghost" data-add-bank>+ Add Bank Account</button><label class="btn ghost" for="bsFile">Upload Statement</label><input id="bsFile" type="file" accept=".csv,text/csv" hidden></div></div>
      <div class="card">
        <div class="card-title-row"><h2>${esc(state.company.bank || 'No bank account added')}</h2>
          <span class="muted small">${state.company.accountNo ? `A/c ${esc(state.company.accountNo)} · IFSC ${esc(state.company.ifsc || '—')}` : 'Add an account for invoices and bank entries'}</span></div>
        <div class="grid three" style="margin-bottom:12px">
          <div class="stat"><div class="label">Lines</div><div class="value" style="font-size:20px">${state.bankLines.length}</div></div>
          <div class="stat"><div class="label">Deposits</div><div class="value" style="font-size:20px">${fmtINR(deposits)}</div></div>
          <div class="stat"><div class="label">Withdrawals</div><div class="value" style="font-size:20px">${fmtINR(withdrawals)}</div></div>
        </div>
        ${table(['Date', 'Particulars', 'Deposit', 'Withdrawal'], rows, 'No bank lines yet. Upload a CSV with columns date, particulars, deposit, withdrawal.')}
      </div>`,
    mount(root) {
      $('[data-add-bank]', root).addEventListener('click', () => showModal({
        title: 'Add Bank Account',
        body: `<p class="modal-msg small muted">This becomes the main bank account of the company — printed on invoices and used for bank entries.</p>
          <form id="bank-form" style="margin-top:10px"><div class="form-grid">
            <div class="field full"><label class="req">Account Number</label><input name="accountNo" required></div>
            <div class="field"><label>Account Holder Name</label><input name="holder" value="${esc(state.company.name)}"></div>
            <div class="field"><label>IFSC Code</label><input name="ifsc" placeholder="e.g. HDFC0001234"></div>
            <div class="field"><label class="req">Bank Name</label><input name="bank" required></div>
            <div class="field"><label>Branch Name</label><input name="branch"></div>
          </div><div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Add Account</button></div></form>`,
        onMount(m) {
          const f = $('#bank-form', m);
          f.addEventListener('submit', (e) => {
            e.preventDefault(); const d = formObject(f);
            state.company.accountNo = d.accountNo.trim(); state.company.bank = d.bank.trim(); state.company.branch = d.branch; state.company.ifsc = d.ifsc.trim().toUpperCase();
            save(); closeModal(); toast('Bank account added'); refresh();
          });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      }));
      $('#bsFile', root).addEventListener('change', async (e) => {
        const file = e.target.files[0]; if (!file) return;
        const text = await file.text();
        const lines = text.split(/\r?\n/).map((l) => l.split(',')).filter((r) => r.length >= 3);
        let start = 0;
        if (lines.length && /date/i.test(lines[0][0])) start = 1;
        const parsed = lines.slice(start).map((r) => ({ date: (r[0] || '').trim(), particulars: (r[1] || '').trim(), deposit: numVal((r[2] || '0').replace(/[^0-9.-]/g, '')), withdrawal: numVal((r[3] || '0').replace(/[^0-9.-]/g, '')) })).filter((l) => l.date);
        state.bankLines.push(...parsed); save(); toast(`${parsed.length} bank lines imported`); refresh();
      });
    },
  };
}

export function tdsRegisterPage() {
  const payments = state.payments.filter((p) => num(p.tdsAmount) > 0);
  const deducted = sumBy(payments, (p) => p.tdsAmount);
  const rows = payments.map((p) => [dmy(p.date), badge(p.kind), esc(p.party), esc(p.tdsCode || '—'), fmtINR(p.amount), fmtINR(p.tdsAmount)]);
  return {
    html: `<div class="page-head"><div><h1>TDS Register</h1><p>Tax deducted by you and deposits. Deducted in a month is deposited by the 7th of the next month (30 April for March).</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=tds">TDS / TCS practice →</a></div></div>
      <div class="grid four">
        <div class="stat"><div class="label">TDS deducted by us</div><div class="value" style="font-size:20px">${fmtINR(deducted)}</div></div>
        <div class="stat"><div class="label">Deposited</div><div class="value" style="font-size:20px">${fmtINR(0)}</div></div>
        <div class="stat"><div class="label">TDS payable</div><div class="value" style="font-size:20px">${fmtINR(deducted)}</div></div>
        <div class="stat"><div class="label">Entries</div><div class="value" style="font-size:20px">${payments.length}</div></div>
      </div>
      <div class="card" style="margin-top:14px"><div class="card-title-row"><h2>Deducted by us</h2></div>
        ${table(['Date', 'Voucher', 'Party', 'Code', 'Paid', 'TDS'], rows, 'No TDS deducted yet. Add TDS on a payment entry.')}</div>`,
    mount() {},
  };
}

export function journalPage() {
  const rows = state.journals.map((j) => [dmy(j.date), `<span class="mono">${esc(j.no)}</span>`, esc(j.narration || '—'), fmtINR(j.amount),
    `<button class="btn xs ghost" data-del-j="${esc(j.id)}">Delete</button>`]);
  return {
    html: `<div class="page-head"><div><h1>Journal Entries</h1><p>Manual double-entry journals; every entry must have equal debit and credit.</p></div>
      <div class="toolbar"><button class="btn" data-add-j>+ Add Journal Entry</button><button class="btn ghost" data-open-bal>Opening Balances</button></div></div>
      <div class="card">${table(['Date', 'No', 'Narration', 'Amount', ''], rows, 'No journal entries yet.')}</div>`,
    mount(root) {
      const openJournal = (opening = false) => showModal({
        title: opening ? 'Opening Balances' : 'Add Journal Entry',
        body: `<p class="modal-msg small muted">${opening ? 'Enter what the books begin with. Debit what you have or are owed; credit what you owe. Keep debits equal to credits.' : 'Debit one account and credit another for the same amount.'}</p>
          <form id="j-form" style="margin-top:10px"><div class="form-grid three">
            <div class="field"><label class="req">Date</label><input name="date" type="date" value="${today()}" required></div>
            <div class="field"><label>Entry No</label><input name="no" value="${esc(nextSerial(opening ? 'OB' : 'JV', state.journals))}"></div>
            <div class="field full"><label>Narration</label><input name="narration" placeholder="e.g. Capital introduced by owner"></div>
          </div>
          <div class="table-wrap" style="margin-top:10px"><table><thead><tr><th>Dr / Cr</th><th>Account</th><th>Amount ₹</th></tr></thead><tbody>
            <tr><td><select name="side1"><option>Dr</option><option>Cr</option></select></td><td><input name="account1" placeholder="e.g. Cash" value="${opening ? 'Cash' : ''}"></td><td><input name="amount1" type="number" min="0" step="0.01" value="0"></td></tr>
            <tr><td><select name="side2"><option>Cr</option><option>Dr</option></select></td><td><input name="account2" placeholder="e.g. Capital" value="${opening ? 'Capital' : ''}"></td><td><input name="amount2" type="number" min="0" step="0.01" value="0"></td></tr>
          </tbody></table></div>
          <div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Save Journal</button></div></form>`,
        onMount(m) {
          const f = $('#j-form', m);
          f.addEventListener('submit', (e) => {
            e.preventDefault(); const d = formObject(f);
            const a1 = numVal(d.amount1), a2 = numVal(d.amount2);
            if (Math.abs(a1 - a2) > 0.004 || a1 <= 0) { toast('Debit and credit amounts must be equal and above zero'); return; }
            if (!d.account1.trim() || !d.account2.trim()) { toast('Enter both accounts'); return; }
            state.journals.push({ id: uid('jv'), no: d.no, date: d.date, narration: d.narration.trim(), amount: a1, side1: d.side1, account1: d.account1.trim(), side2: d.side2, account2: d.account2.trim(), opening });
            save(); closeModal(); toast(opening ? 'Opening balances saved' : 'Journal saved'); refresh();
          });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      });
      $('[data-add-j]', root).addEventListener('click', () => openJournal(false));
      $('[data-open-bal]', root).addEventListener('click', () => openJournal(true));
      $$('[data-del-j]', root).forEach((b) => b.addEventListener('click', async () => { if (await confirmDialog('Delete this journal entry?')) { state.journals = state.journals.filter((x) => x.id !== b.dataset.delJ); save(); refresh(); } }));
    },
  };
}

export function ledgerPage(params) {
  const parties = [...new Set([...state.contacts.map((c) => c.name), ...state.invoices.map((i) => i.buyerName), ...state.purchases.map((p) => p.supplier)])];
  const party = params.get('party') || parties[0] || '';
  const entries = [];
  if (party) {
    state.invoices.filter((i) => i.buyerName === party).forEach((i) => entries.push({ date: i.date, desc: `Sales invoice ${i.no}`, debit: i.total, credit: 0 }));
    state.purchases.filter((p) => p.supplier === party).forEach((p) => entries.push({ date: p.date, desc: `Purchase ${p.no}`, debit: 0, credit: p.total }));
    state.payments.filter((p) => p.party === party).forEach((p) => entries.push({ date: p.date, desc: `${p.kind} ${p.no}`, debit: p.kind === 'Payment' ? p.amount : 0, credit: p.kind === 'Receipt' ? p.amount : 0 }));
  }
  entries.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  let bal = 0;
  const rows = entries.map((e) => {
    bal += e.debit - e.credit;
    return [dmy(e.date), esc(e.desc), e.debit ? fmtINR(e.debit) : '—', e.credit ? fmtINR(e.credit) : '—', fmtINR(Math.abs(bal)) + (bal >= 0 ? ' Dr' : ' Cr')];
  });
  const options = parties.map((p) => `<option ${p === party ? 'selected' : ''}>${esc(p)}</option>`).join('');
  return {
    html: `<div class="page-head"><div><h1>Party Ledger</h1><p>Transactions and running balance for each customer or supplier.</p></div>
      <div class="toolbar"><select id="ledgerParty" style="min-width:220px">${options || '<option value="">No parties yet</option>'}</select></div></div>
      <div class="card">${table(['Date', 'Particulars', 'Debit', 'Credit', 'Balance'], rows, party ? 'No transactions for this party yet.' : 'Choose a supplier or customer to see the ledger.')}</div>`,
    mount(root) {
      $('#ledgerParty', root)?.addEventListener('change', (e) => { location.hash = `#ledger?party=${encodeURIComponent(e.target.value)}`; });
    },
  };
}

export function computeProfitLoss() {
  const fy = 2026;
  const invoices = state.invoices.filter((i) => inFY(i.date, fy) && i.status !== 'Draft');
  const creditNotes = state.notes.filter((n) => n.kind === 'CN' && inFY(n.date, fy));
  const sales = sumBy(invoices, (i) => i.taxable) - sumBy(creditNotes, (n) => n.taxable);
  const purchases = state.purchases.filter((p) => inFY(p.date, fy));
  const purchaseTotal = sumBy(purchases, (p) => p.taxable);
  const expenses = state.expenses.filter((e) => inFY(e.date, fy));
  const expenseTotal = sumBy(expenses, (e) => e.taxable);
  const grossProfit = round2(sales - purchaseTotal);
  const netProfit = round2(grossProfit - expenseTotal);
  const outputCgst = sumBy(invoices, (i) => i.cgst);
  const outputSgst = sumBy(invoices, (i) => i.sgst);
  const outputIgst = sumBy(invoices, (i) => i.igst);
  const inputCgst = sumBy(purchases, (p) => p.cgst);
  const inputSgst = sumBy(purchases, (p) => p.sgst);
  const inputIgst = sumBy(purchases, (p) => p.igst);
  return {
    fy, invoiceCount: invoices.length, purchaseCount: purchases.length, sales, purchaseTotal, expenseTotal, grossProfit, netProfit,
    outputCgst, outputSgst, outputIgst, inputCgst, inputSgst, inputIgst,
    outputGst: round2(outputCgst + outputSgst + outputIgst),
    inputGst: round2(inputCgst + inputSgst + inputIgst),
    netGst: round2(outputCgst + outputSgst + outputIgst - inputCgst - inputSgst - inputIgst),
    margin: sales > 0 ? (grossProfit / sales * 100) : null,
    netMargin: sales > 0 ? (netProfit / sales * 100) : null,
  };
}

export function pnlPage() {
  const p = computeProfitLoss();
  const pct = (v) => (v == null ? 'n/a' : `${v.toFixed(1)}%`);
  return {
    html: `<div class="page-head"><div><h1>Profit &amp; Loss</h1><p>Period: 01/04/2026 to 31/03/2027 · financial year ${p.fy}-${String(p.fy + 1).slice(-2)}</p></div></div>
      <div class="grid two">
        <div class="card"><h2>Income &amp; expenses</h2>
          <div class="kv">
            <span class="k">Sales (${p.invoiceCount} invoices, before GST)</span><span class="v">${fmtINR(p.sales)}</span>
            <span class="k">Purchases (${p.purchaseCount} bills, before GST)</span><span class="v">${fmtINR(p.purchaseTotal)}</span>
            <span class="k">Gross Profit</span><span class="v">${fmtINR(p.grossProfit)}</span>
            <span class="k">Expenses</span><span class="v">${fmtINR(p.expenseTotal)}</span>
            <span class="k total"><b>Net Profit</b></span><span class="v total"><b>${fmtINR(p.netProfit)}</b></span>
          </div>
          <div class="section-sep"></div>
          <h3>Ratios</h3>
          <div class="kv"><span class="k">Gross profit margin</span><span class="v">${pct(p.margin)}</span><span class="k">Net profit margin</span><span class="v">${pct(p.netMargin)}</span></div>
        </div>
        <div class="card"><h2>GST (not part of profit)</h2>
          <div class="kv">
            <span class="k">Output CGST</span><span class="v">${fmtINR(p.outputCgst)}</span>
            <span class="k">Output SGST</span><span class="v">${fmtINR(p.outputSgst)}</span>
            <span class="k">Output IGST</span><span class="v">${fmtINR(p.outputIgst)}</span>
            <span class="k">Total output GST on sales</span><span class="v">${fmtINR(p.outputGst)}</span>
            <span class="k">Input CGST</span><span class="v">${fmtINR(p.inputCgst)}</span>
            <span class="k">Input SGST</span><span class="v">${fmtINR(p.inputSgst)}</span>
            <span class="k">Input IGST</span><span class="v">${fmtINR(p.inputIgst)}</span>
            <span class="k">Total input GST on purchases</span><span class="v">${fmtINR(p.inputGst)}</span>
            <span class="k total"><b>Net GST payable</b></span><span class="v total"><b>${fmtINR(Math.max(0, p.netGst))}</b></span>
          </div>
        </div>
      </div>`,
    mount() {},
  };
}

export function balancePage() {
  const p = computeProfitLoss();
  const b = ageingBuckets(state.invoices, today());
  const stockValue = sumBy(state.items, (it) => Math.max(0, itemStock(it)) * num(it.purchaseRate || it.rate));
  const cashIn = sumBy(state.payments.filter((x) => x.kind === 'Receipt' && x.mode === 'Cash'), (x) => x.amount);
  const bankIn = sumBy(state.payments.filter((x) => x.kind === 'Receipt' && x.mode !== 'Cash'), (x) => x.amount);
  const cashOut = sumBy(state.payments.filter((x) => x.kind === 'Payment' && x.mode === 'Cash'), (x) => x.amount);
  const bankOut = sumBy(state.payments.filter((x) => x.kind === 'Payment' && x.mode !== 'Cash'), (x) => x.amount);
  const paidSales = sumBy(state.invoices.filter((i) => i.paymentMode !== 'Credit' && i.status !== 'Draft'), (i) => i.total);
  const paidPurch = sumBy(state.purchases.filter((x) => x.paidBy !== 'Credit'), (x) => x.total);
  const paidExp = sumBy(state.expenses.filter((x) => x.paidBy !== 'Credit'), (x) => x.total);
  const cash = round2(cashIn - cashOut + sumBy(state.invoices.filter((i) => i.paymentMode === 'Cash' && i.status !== 'Draft'), (i) => i.total) - sumBy(state.purchases.filter((x) => x.paidBy === 'Cash'), (x) => x.total) - sumBy(state.expenses.filter((x) => x.paidBy === 'Cash'), (x) => x.total));
  const bank = round2(bankIn - bankOut + sumBy(state.invoices.filter((i) => ['Online', 'Cheque'].includes(i.paymentMode) && i.status !== 'Draft'), (i) => i.total) - sumBy(state.purchases.filter((x) => ['Online', 'Cheque'].includes(x.paidBy)), (x) => x.total) - sumBy(state.expenses.filter((x) => ['Online', 'Cheque'].includes(x.paidBy)), (x) => x.total));
  const receivables = b.total;
  const payables = round2(sumBy(state.purchases.filter((x) => x.paidBy === 'Credit'), (x) => x.total) + sumBy(state.expenses.filter((x) => x.paidBy === 'Credit'), (x) => x.total));
  const inputGst = p.inputGst;
  const outputGst = p.outputGst;
  const netGstPayable = round2(Math.max(0, outputGst - inputGst));
  const totalAssets = round2(Math.max(0, cash) + Math.max(0, bank) + receivables + stockValue + inputGst);
  const totalLiabilities = round2(payables + outputGst + netGstPayable + p.netProfit);
  const diff = round2(totalAssets - totalLiabilities);
  const row = (label, value) => `<span class="k">${label}</span><span class="v">${fmtINR(value)}</span>`;
  return {
    html: `<div class="page-head"><div><h1>Balance Sheet</h1><p>As at ${dmy(today())} · financial year 2026-27. From invoices, purchases, expenses, payments and journal entries; stock at purchase rate.</p></div></div>
      <div class="grid two">
        <div class="card"><h2>Assets</h2><div class="kv">
          ${row('Cash in hand', cash)}${row('Bank (online & cheque)', bank)}${row('Receivables (credit sales & parties)', receivables)}${row('Stock in hand', stockValue)}${row('Input GST credit', inputGst)}
          <span class="k total"><b>Total Assets</b></span><span class="v total"><b>${fmtINR(totalAssets)}</b></span></div></div>
        <div class="card"><h2>Liabilities &amp; Capital</h2><div class="kv">
          ${row('Payables (credit purchases & expenses)', payables)}${row('Output GST on sales', outputGst)}${row('Net GST payable (output less input)', netGstPayable)}${row("Owner's capital (accumulated profit)", p.netProfit)}
          <span class="k total"><b>Total Liabilities &amp; Capital</b></span><span class="v total"><b>${fmtINR(totalLiabilities)}</b></span></div>
          ${Math.abs(diff) > 0.01 ? `<div class="inline-note warn-note" style="margin-top:10px">Practice balance check differs by ${fmtINR(diff)}. Add opening balances or complete credit/paid entries to reconcile.</div>` : `<div class="inline-note ok-note" style="margin-top:10px">Balance sheet tallies.</div>`}
        </div>
      </div>`,
    mount() {},
  };
}

export function groupPage() {
  const p = computeProfitLoss();
  return {
    html: `<div class="page-head"><div><h1>Group Statements</h1><p>Companies in your group. This practice book has one company: ${esc(state.company.name)}.</p></div></div>
      <div class="card"><div class="inline-note">Only one company so far. Group consolidation is available when more companies are added in this practice book.</div>
        <div class="grid two" style="margin-top:14px">
          <div class="card" style="box-shadow:none"><h3>Profit &amp; Loss — ${esc(state.company.name)}</h3><div class="kv"><span class="k">Sales</span><span class="v">${fmtINR(p.sales)}</span><span class="k">Net Profit</span><span class="v">${fmtINR(p.netProfit)}</span></div></div>
          <div class="card" style="box-shadow:none"><h3>GST position</h3><div class="kv"><span class="k">Output GST</span><span class="v">${fmtINR(p.outputGst)}</span><span class="k">Input GST</span><span class="v">${fmtINR(p.inputGst)}</span><span class="k">Net GST payable</span><span class="v">${fmtINR(Math.max(0, p.netGst))}</span></div></div>
        </div>
      </div>`,
    mount() {},
  };
}

export function builderPage(params) {
  const src = params.get('src') || 'invoices';
  const datasets = {
    invoices: { label: 'Sales invoices', cols: ['Invoice', 'Date', 'Buyer', 'Mode', 'Taxable', 'GST', 'Total', 'Status'], rows: () => state.invoices.map((i) => [esc(i.no), dmy(i.date), esc(i.buyerName), esc(i.paymentMode), fmtINR(i.taxable), fmtINR(i.cgst + i.sgst + i.igst), fmtINR(i.total), badge(i.status)]) },
    purchases: { label: 'Purchases', cols: ['Purchase', 'Date', 'Supplier', 'Taxable', 'GST', 'Total'], rows: () => state.purchases.map((p) => [esc(p.no), dmy(p.date), esc(p.supplier), fmtINR(p.taxable), fmtINR(p.cgst + p.sgst + p.igst), fmtINR(p.total)]) },
    expenses: { label: 'Expenses', cols: ['Date', 'Category', 'Paid By', 'Taxable', 'GST', 'Total'], rows: () => state.expenses.map((e) => [dmy(e.date), esc(e.category), esc(e.paidBy), fmtINR(e.taxable), fmtINR(e.gst), fmtINR(e.total)]) },
    payments: { label: 'Receipts & payments', cols: ['Date', 'No', 'Type', 'Party', 'Mode', 'Amount'], rows: () => state.payments.map((p) => [dmy(p.date), esc(p.no), badge(p.kind), esc(p.party), esc(p.mode), fmtINR(p.amount)]) },
    contacts: { label: 'Customers & suppliers', cols: ['Name', 'Type', 'Phone', 'GSTIN', 'State'], rows: () => state.contacts.map((c) => [esc(c.name), esc(c.type), esc(c.phone || '—'), esc(c.gstin || '—'), esc(c.state || '—')]) },
    items: { label: 'Items', cols: ['Item', 'Code', 'HSN/SAC', 'GST', 'Price', 'Stock'], rows: () => state.items.map((it) => [esc(it.name), esc(it.code || '—'), esc(it.hsn || '—'), `${it.gstRate}%`, fmtINR(it.rate), itemStock(it)]) },
  };
  const cur = datasets[src] || datasets.invoices;
  const rows = cur.rows();
  return {
    html: `<div class="page-head"><div><h1>Report Builder</h1><p>Build a report from sales invoices, purchases, expenses, receipts, contacts or items.</p></div>
      <div class="toolbar"><button class="btn ghost" data-export-csv>Download CSV</button></div></div>
      <div class="card"><div class="card-title-row"><h2>${esc(cur.label)}</h2><span class="muted">${rows.length} records</span></div>
        <div class="form-grid" style="max-width:420px"><div class="field"><label>What to report on</label>
          <select id="rep-src">${Object.entries(datasets).map(([k, v]) => `<option value="${k}" ${k === src ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></div></div>
        <div style="margin-top:12px">${table(cur.cols, rows, 'Nothing in the books matches this report in the period.')}</div>
      </div>`,
    mount(root) {
      $('#rep-src', root).addEventListener('change', (e) => { location.hash = `#builder?src=${e.target.value}`; });
      $('[data-export-csv]', root).addEventListener('click', () => {
        const csv = [cur.cols, ...rows.map((r) => r.map((c) => String(c).replace(/<[^>]+>/g, '').replace(/"/g, '""')))].map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' }); const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = `report-${src}.csv`; a.click(); URL.revokeObjectURL(a.href);
      });
    },
  };
}

export function objectsPage() {
  const rows = state.objects.map((o) => [esc(o.plural), esc(o.singular), '0 records', `<button class="btn xs ghost" data-del-obj="${esc(o.id)}">Delete</button>`]);
  return {
    html: `<div class="page-head"><div><h1>Custom Objects</h1><p>A list of your own beside customers, items and invoices — vehicles, sites, routes, machines, contracts.</p></div>
      <div class="toolbar"><button class="btn" data-new-obj>+ New object</button></div></div>
      <div class="card">${table(['List', 'One record called', 'Records', ''], rows, 'No objects of your own yet.')}</div>`,
    mount(root) {
      $('[data-new-obj]', root).addEventListener('click', () => showModal({
        title: 'New object',
        body: `<form id="obj-form"><div class="form-grid">
          <div class="field"><label class="req">Name of one record</label><input name="singular" placeholder="e.g. Vehicle" required></div>
          <div class="field"><label class="req">Name of the list</label><input name="plural" placeholder="e.g. Vehicles" required></div>
        </div><div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Create object</button></div></form>`,
        onMount(m) {
          const f = $('#obj-form', m);
          f.addEventListener('submit', (e) => { e.preventDefault(); const d = formObject(f); state.objects.push({ id: uid('obj'), singular: d.singular.trim(), plural: d.plural.trim() }); save(); closeModal(); toast('Custom object created'); refresh(); });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      }));
      $$('[data-del-obj]', root).forEach((b) => b.addEventListener('click', async () => { if (await confirmDialog('Delete this custom object?')) { state.objects = state.objects.filter((x) => x.id !== b.dataset.delObj); save(); refresh(); } }));
    },
  };
}

// ---------------------------------------------------------------------------
// Help & Support
// ---------------------------------------------------------------------------
export const SUPPORT_KINDS = ['Issue or mistake', 'Real-world case to add', 'Suggestion or improvement'];
export const SUPPORT_CATEGORIES = ['Login and account', 'Invoices and sales', 'Purchases and stock', 'Receipts, payments and accounts', 'GST and returns', 'Income Tax', 'TDS', 'MSME', 'Private limited company', 'Right to Know case', 'Sample documents', 'Payroll and HR', 'Training', 'Website feature or design', 'Something is not working', 'Suggestion', 'Other'];
export const SUPPORT_DEPARTMENTS = ['Technical Support', 'Billing and Plans', 'Accounts and GST', 'Training', 'Learning content', 'Sales and Licences', 'General'];
export const SUPPORT_PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'];
export const SUPPORT_STATUSES = ['Open', 'Solved', 'Unsolved'];
const SUPPORT_KIND_DEFAULTS = {
  'Issue or mistake': { category: 'Something is not working', department: 'Technical Support' },
  'Real-world case to add': { category: 'Right to Know case', department: 'Learning content' },
  'Suggestion or improvement': { category: 'Suggestion', department: 'General' },
};
const FALLBACK_SUPPORT_DEFAULTS = { category: 'Other', department: 'General' };

// Sensible category and department presets for the ticket type chosen. They
// are only presets: the student can still pick any category or department.
export function supportDefaultsFor(kind) {
  const preset = SUPPORT_KIND_DEFAULTS[kind] || FALLBACK_SUPPORT_DEFAULTS;
  return { ...preset };
}

export const supportSlug = (s) => String(s || 'issue').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'issue';
const supportStatusBadge = (s) => `<span class="badge ${/solved|resolved|closed/i.test(s) ? 'ok' : /open|pending|unsolved/i.test(s) ? 'warn' : ''}">${esc(s || '—')}</span>`;
export const ticketFileName = (t) => `issue-${t.no}-${supportSlug(t.subject)}.txt`;
export const ticketCsvRow = (t) => [
  t.no, t.date, t.student || '', t.kind || 'Issue or mistake', t.category, t.priority, t.status,
  t.department, t.subject, t.body, t.solution || '', t.tags || '', `help-and-support/${ticketFileName(t)}`,
];
export const SUPPORT_CSV_HEAD = ['ticket_no', 'date', 'student', 'kind', 'category', 'priority', 'status', 'department', 'subject', 'situation', 'solution_or_expected', 'tags', 'suggested_file'];
export const csvCell = (v) => `"${String(v ?? '').replace(/\r?\n/g, ' ').replace(/"/g, '""')}"`;
export const ticketsCsv = (list) => [SUPPORT_CSV_HEAD, ...list.map(ticketCsvRow)].map((r) => r.map(csvCell).join(',')).join('\n');
export function nextTicketNo(tickets) {
  const max = (Array.isArray(tickets) ? tickets : []).reduce((highest, ticket) => {
    const match = /^TK-(\d+)$/i.exec(String(ticket && ticket.no || ''));
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);
  return `TK-${String(max + 1).padStart(4, '0')}`;
}
export function ticketText(t) {
  return [
    'TaxPractice — Help & Support contribution',
    `Suggested upload path: help-and-support/${ticketFileName(t)}`,
    `Ticket: ${t.no}`,
    `Date: ${t.date}`,
    `Student: ${t.student || ''}`,
    `Kind: ${t.kind || 'Issue or mistake'}`,
    `Category: ${t.category}`,
    `Status: ${t.status}`,
    `Priority: ${t.priority}`,
    `Department: ${t.department}`,
    `Tags / legal terms: ${t.tags || '—'}`,
    `Subject: ${t.subject}`,
    '',
    'WHAT HAPPENED / SITUATION',
    t.body || '',
    '',
    'HOW IT WAS SOLVED / EXPECTED RESULT',
    t.solution || '—',
    '',
    '---',
    'TRAINING / PRACTICE NOTE: verify the current Act, Rules and notifications before acting on a real matter.',
  ].join('\n');
}
function downloadSupportFile(name, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const SUPPORT_BUNDLE_SCHEMA = 'taxpractice-help-bundle-v1';
// One-file contribution bundle: instructions, ticket TXT files and the CSV
// ready to upload to the GitHub help-and-support folder. Optional contact
// details from the ticket form are deliberately left out.
export function supportBundle(tickets, { student = '', exportedAt = new Date().toISOString() } = {}) {
  const list = (Array.isArray(tickets) ? tickets : []).filter((t) => t && typeof t === 'object');
  return JSON.stringify({
    schema: SUPPORT_BUNDLE_SCHEMA,
    exportedAt,
    student: String(student || '').slice(0, 80),
    note: 'TRAINING ONLY — contribution bundle for help-and-support. Do not include real client names, PAN, Aadhaar, bank details or private documents.',
    instructions: [
      'Each file in files[] matches the TXT format expected in the help-and-support folder.',
      'Save each entry as help-and-support/<fileName> or paste its text into a new GitHub issue.',
      'The csv field matches issues-log.csv and Excel-compatible column order.',
      'Verify the current Act, Rules and notifications before acting on a real matter.',
    ],
    csv: ticketsCsv(list),
    files: list.map((t) => ({ fileName: ticketFileName(t), text: ticketText(t) })),
  }, null, 2);
}

function copySupportText(text, okMessage) {
  const done = () => toast(okMessage);
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => toast('Could not copy automatically — select the TXT text and copy it'));
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); done(); } catch { toast('Could not copy automatically — select the TXT text and copy it'); }
  ta.remove();
}

export function supportPage() {
  const student = currentStudent();
  const progress = computeProgress(state);
  const xp = levelInfo(state.gamification?.xp || 0);
  const list = [...state.tickets].reverse();
  const rows = list.map((t) => [
    `<span class="mono">${esc(t.no)}</span>`,
    esc(t.subject),
    esc(t.kind || 'Issue or mistake'),
    esc(t.category),
    supportStatusBadge(t.status),
    `<span class="mono support-file">help-and-support/${esc(ticketFileName(t))}</span>`,
    `<button class="btn xs ghost" data-view-ticket="${esc(t.id)}">View</button> <button class="btn xs ghost" data-dl-ticket="${esc(t.id)}">TXT</button>`,
  ]);
  const next = progress.nextStep;
  const optionList = (values, selected) => values.map((x) => `<option ${x === selected ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const defaults = supportDefaultsFor(SUPPORT_KINDS[0]);
  return {
    html: `<div class="page-head"><div><h1>Help &amp; Support</h1><p>Raise a ticket, add a real-world case or mistake for the learning library, and download the file to upload to the GitHub help-and-support folder.</p></div>
      <div class="toolbar"><button class="btn" data-new-ticket>New Ticket</button><button class="btn ghost" data-dl-all-csv>Download all tickets (CSV)</button><button class="btn ghost" data-dl-bundle>Download contribution bundle (JSON)</button><button class="btn ghost" data-dl-progress>Download progress backup</button></div></div>
      <p class="content-meta small muted" data-content-meta>${contentMetaHtml()}</p>

      <div class="inline-note">
        <b>How saving works:</b> tickets and progress save automatically in this browser for the signed-in student. This offline practice site cannot write to GitHub by itself. Download the TXT or CSV file, then upload it to the <span class="mono">help-and-support</span> folder in the TaxPractice GitHub repository. Use the CSV file to add issues and real-world cases to the shared sheet.
      </div>

      <div class="support-grid">
        <div class="card support-progress-card">
          <div class="card-title-row"><h2>Student progress snapshot</h2><span class="badge ok">Saved in this browser</span></div>
          <div class="kv">
            <span class="k">Student</span><span class="v">${esc(student.name)} <span class="muted mono">(${esc(student.userId)})</span></span>
            <span class="k">Level</span><span class="v">Level ${esc(String(xp.level))} · ${esc(xp.title)} · ${esc(String(xp.xp))} XP</span>
            <span class="k">Core path</span><span class="v">${progress.overall.done} of ${progress.overall.total} steps done (${progress.overall.pct}%)</span>
            <span class="k">Next step</span><span class="v">${next ? `${esc(next.title)}${next.href ? ` · <a href="${esc(next.href)}">Continue</a>` : ''}` : 'Core path complete'}</span>
            <span class="k">Tickets raised</span><span class="v">${state.tickets.length}</span>
          </div>
          <div class="support-progress" aria-hidden="true"><span style="width:${progress.overall.pct}%"></span></div>
          <div class="small muted">Your progress is kept between visits. Download a backup before clearing the browser or changing device.</div>
        </div>
        <div class="card support-guide-card">
          <div class="card-title-row"><h2>Add to the shared help folder</h2></div>
          <ol class="support-steps">
            <li>Press <b>New Ticket</b> and choose the type: issue or mistake, real-world case to add, or suggestion.</li>
            <li>Write what happened and how it was solved or what you expect. Add legal terms as tags.</li>
            <li>The ticket gets a file name like <span class="mono">help-and-support/issue-TK-0001-gst-wrong-gstin.txt</span>. The TXT file downloads when you save.</li>
            <li>Upload that TXT file to the <span class="mono">help-and-support</span> folder in GitHub. For the shared Excel sheet, press <b>Download all tickets (CSV)</b> and upload the CSV.</li>
          </ol>
          <div class="small muted">CSV files open in Excel. Use one row per issue or case so other students can collaborate and reuse the solution. The contribution bundle packs the CSV and every ticket TXT into one JSON file, and each saved ticket can be copied to the clipboard for a GitHub issue.</div>
        </div>
      </div>

      <div class="card">
        <div class="card-title-row"><h2>Your tickets and contributions</h2><span class="muted">${state.tickets.length} saved</span></div>
        ${table(['Ticket', 'Subject', 'Type', 'Category', 'Status', 'Suggested file', ''], rows, 'You have raised no ticket. Press New Ticket to ask a question, report a mistake or add a real-world case.')}
      </div>`,
    mount(root) {
      $('[data-new-ticket]', root).addEventListener('click', () => showModal({
        title: 'New Ticket or Contribution',
        body: `<form id="tk-form"><div class="form-grid">
          <div class="field full"><label class="req">Subject</label><input name="subject" placeholder="A few words: what is it about?" required></div>
          <div class="field"><label>What is it?</label><select name="kind">${optionList(SUPPORT_KINDS, SUPPORT_KINDS[0])}</select></div>
          <div class="field"><label class="req">Category</label><select name="category">${optionList(SUPPORT_CATEGORIES, defaults.category)}</select></div>
          <div class="field"><label>Status</label><select name="status">${optionList(SUPPORT_STATUSES, 'Open')}</select></div>
          <div class="field"><label>Priority</label><select name="priority">${optionList(SUPPORT_PRIORITIES, 'Normal')}</select></div>
          <div class="field"><label class="req">Department</label><select name="department">${optionList(SUPPORT_DEPARTMENTS, defaults.department)}</select></div>
          <div class="field"><label>Tags / legal terms</label><input name="tags" placeholder="e.g. GSTR-2B, ITC reversal, section 16"></div>
          <div class="field full"><label class="req">What happened / situation</label><textarea name="body" placeholder="What did you do, what went wrong, and what papers or notices are involved?" required></textarea></div>
          <div class="field full"><label>How it was solved / what you expect</label><textarea name="solution" placeholder="Steps taken, result, or the improvement you suggest."></textarea></div>
          <div class="field full"><label>Also notify (optional)</label><input name="notify" placeholder="contact details, comma separated"></div>
        </div><div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button class="btn">Save and download TXT</button></div></form>`,
        onMount(m) {
          const f = $('#tk-form', m);
          f.kind.addEventListener('change', () => {
            const preset = supportDefaultsFor(f.kind.value);
            f.category.value = preset.category;
            f.department.value = preset.department;
          });
          f.addEventListener('submit', (e) => {
            e.preventDefault(); const d = formObject(f);
            const no = nextTicketNo(state.tickets);
            const t = { id: uid('tk'), no, subject: d.subject.trim(), kind: d.kind || 'Issue or mistake', category: d.category, priority: d.priority, department: d.department, notify: d.notify || '', body: d.body.trim(), solution: (d.solution || '').trim(), tags: (d.tags || '').trim(), status: d.status || 'Open', date: today(), student: currentStudent().name, fileName: '' };
            t.fileName = ticketFileName(t);
            state.tickets.push(t);
            save(); closeModal();
            downloadSupportFile(ticketFileName(t), ticketText(t), 'text/plain');
            toast(`Ticket ${no} saved. TXT downloaded for help-and-support.`);
            refresh();
          });
          f.querySelector('[data-close-modal]').addEventListener('click', closeModal);
        },
      }));

      $('[data-dl-all-csv]', root).addEventListener('click', () => {
        if (!state.tickets.length) { toast('No tickets to download yet'); return; }
        downloadSupportFile(`student-issues-${today()}.csv`, ticketsCsv([...state.tickets].reverse()), 'text/csv');
        toast('CSV downloaded. Upload it to help-and-support in GitHub.');
      });

      $('[data-dl-bundle]', root)?.addEventListener('click', () => {
        if (!state.tickets.length) { toast('No tickets to bundle yet'); return; }
        const name = `taxpractice-help-bundle-${today()}.json`;
        downloadSupportFile(name, supportBundle([...state.tickets].reverse(), { student: currentStudent().name }), 'application/json');
        toast('Contribution bundle downloaded. Upload or attach it to a GitHub issue.');
      });

      $('[data-dl-progress]', root).addEventListener('click', () => {
        downloadSupportFile(`taxpractice-progress-${supportSlug(student.name)}-${today()}.json`, exportBackup(), 'application/json');
        toast('Progress backup downloaded');
      });

      $$('[data-dl-ticket]', root).forEach((b) => b.addEventListener('click', () => {
        const t = state.tickets.find((x) => x.id === b.dataset.dlTicket); if (!t) return;
        downloadSupportFile(ticketFileName(t), ticketText(t), 'text/plain');
        toast('TXT downloaded. Upload it to help-and-support in GitHub.');
      }));

      $$('[data-view-ticket]', root).forEach((b) => b.addEventListener('click', () => {
        const t = state.tickets.find((x) => x.id === b.dataset.viewTicket); if (!t) return;
        showModal({
          title: `${t.no} — ${t.subject}`,
          body: `<div class="kv"><span class="k">Status</span><span class="v">${supportStatusBadge(t.status)}</span><span class="k">Type</span><span class="v">${esc(t.kind || 'Issue or mistake')}</span><span class="k">Category</span><span class="v">${esc(t.category)}</span><span class="k">Department</span><span class="v">${esc(t.department)}</span><span class="k">Priority</span><span class="v">${esc(t.priority)}</span><span class="k">Student</span><span class="v">${esc(t.student || currentStudent().name)}</span><span class="k">Suggested file</span><span class="v mono">help-and-support/${esc(ticketFileName(t))}</span>${t.tags ? `<span class="k">Tags</span><span class="v">${esc(t.tags)}</span>` : ''}</div>
            <div class="rtk-block"><h4>What happened / situation</h4><p>${esc(t.body).replace(/\n/g, '<br>')}</p></div>
            ${t.solution ? `<div class="rtk-block rtk-solved"><h4>How it was solved / expected</h4><p>${esc(t.solution).replace(/\n/g, '<br>')}</p></div>` : ''}`,
          footer: `${t.status !== 'Closed' ? '<button class="btn ghost" data-close-ticket>Mark Closed</button>' : ''}<button class="btn ghost" data-copy-ticket-modal>Copy TXT</button><button class="btn ghost" data-dl-ticket-modal>Download TXT</button><button class="btn ghost" data-close-modal>Close</button>`,
        });
        const m = $('.modal'); const closeBtn = $('[data-close-ticket]', m);
        closeBtn?.addEventListener('click', () => { t.status = 'Closed'; save(); closeModal(); refresh(); });
        $('[data-copy-ticket-modal]', m)?.addEventListener('click', () => copySupportText(ticketText(t), `${t.no} TXT copied to clipboard`));
        $('[data-dl-ticket-modal]', m)?.addEventListener('click', () => downloadSupportFile(ticketFileName(t), ticketText(t), 'text/plain'));
        $$('[data-close-modal]', m).forEach((x) => x.addEventListener('click', closeModal));
      }));
    },
  };
}

export const accountingRoutes = {
  sales: salesPage,
  invoice: invoicePage,
  challans: challansPage,
  notes: notesPage,
  contacts: contactsPage,
  catalog: catalogPage,
  salesReport: salesReportPage,
  aging: agingPage,
  purchases: purchasesPage,
  procurement: procurementPage,
  expenses: expensesPage,
  daybook: daybookPage,
  money: moneyPage,
  bankstmt: bankstmtPage,
  tds: tdsRegisterPage,
  journal: journalPage,
  ledger: ledgerPage,
  pnl: pnlPage,
  balance: balancePage,
  group: groupPage,
  builder: builderPage,
  objects: objectsPage,
  support: supportPage,
};
