// Schema-driven ITR utility workspace for ITR-1 to ITR-7.
// Practice only: nothing is uploaded. All inputs write through state + save().

import { state, save, uid } from '../store.js';
import { fmtINR, niceDate, todayISO } from '../calc.js';
import { esc, $, $$, showModal, closeModal, confirmDialog, toast, formObject, printView } from '../ui.js';
import { portalShell } from './portal.js';
import { ensureArrays, PAN_RE, refresh } from './common.js';
import { ITR_SCHEMAS, ITR_FORM_CODES, AY_OPTIONS, formSchema, emptyItrData, validateItrData } from './itr-schema.js';
import {
  computeItrReturn, ensureItrData, applyItrPreset, syncItrRecord, practiceJsonPayload,
  sectionCompletion,
} from './itr-calc.js';
import { ITR_SAMPLES, ITR1_CASE_PRESETS, sampleById, presetByCase } from './itr-samples.js';

const ITRS = () => (state.training.itrs = Array.isArray(state.training.itrs) ? state.training.itrs : []);
const getItr = (id) => ITRS().find((r) => r.id === id) || null;
const nowStamp = () => {
  const d = new Date();
  const p = (x) => String(x).padStart(2, '0');
  return `${todayISO()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fmtTime = (iso) => {
  if (!iso) return '—';
  const s = String(iso);
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      const p = (x) => String(x).padStart(2, '0');
      return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
    }
  }
  return s.replace('T', ' ');
};
const ctxOf = (itr) => ({ challans: state.training.itrChallans || [], __itr: itr, asOfDate: '2026-12-31' });

function computeFor(itr) {
  ensureItrData(itr);
  return computeItrReturn(itr.form, itr.data, ctxOf(itr));
}

function newDraft({ form = 'ITR-1', ay = '2026-27', name = '', pan = '', regime = 'new', origin = 'utility', data = null, label = '' } = {}) {
  ensureArrays();
  const safeForm = formSchema(form) ? form : 'ITR-1';
  const id = uid('itr');
  const itr = {
    id, taxpayerId: pan || '', pan: (pan || '').toUpperCase(), name: name || 'Practice taxpayer',
    ay: AY_OPTIONS.includes(ay) ? ay : '2026-27', form: safeForm,
    regime: regime === 'old' ? 'old' : 'new', status: 'Draft', step: 1,
    income: {}, personal: {},
    createdAt: todayISO(), updatedAt: new Date().toISOString(), origin, inPortal: origin === 'portal',
    savedAt: nowStamp(),
  };
  if (data) {
    itr.data = emptyItrData(safeForm, data);
    ensureItrData(itr);
  } else {
    itr.data = emptyItrData(safeForm, {
      personal: { name, pan: (pan || '').toUpperCase(), regime: itr.regime },
    });
    ensureItrData(itr);
    itr.data.personal.name = name || '';
    itr.data.personal.pan = (pan || '').toUpperCase();
    itr.data.personal.regime = itr.regime;
  }
  if (!itr.name && itr.data.personal.name) itr.name = itr.data.personal.name;
  const comp = computeFor(itr);
  syncItrRecord(itr, comp);
  ITRS().push(itr);
  save();
  return itr;
}

// ---------------------------------------------------------------------------
// Field rendering
// ---------------------------------------------------------------------------
function inputValue(v) {
  if (v === undefined || v === null) return '';
  return String(v);
}

function optionList(options) {
  return (options || []).map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
}

function fieldHtml(f, secId, secData, ctx, { idPrefix = '', disabled = false } = {}) {
  const v = secData[f.id];
  const fid = `${idPrefix}${esc(secId)}-${esc(f.id)}`;
  const req = f.required ? ' <span class="req-mark" title="Required">*</span>' : '';
  const label = `<label for="${fid}">${esc(f.label)}${req}</label>`;
  const help = f.help ? `<span class="hint">${esc(f.help)}</span>` : '';
  const dis = disabled ? 'disabled' : '';
  const common = `id="${fid}" data-sec="${esc(secId)}" data-field="${esc(f.id)}" ${dis}`;
  if (f.type === 'note') {
    return `<div class="itr-note"><b>${esc(f.label)}</b>${f.help ? `<span>${esc(f.help)}</span>` : ''}</div>`;
  }
  if (f.type === 'computed') {
    const val = ctx.computedSections?.[secId]?.[f.id];
    return `<div class="field itr-computed-field"><label>${esc(f.label)}</label>
      <output class="itr-computed" data-computed="${esc(secId)}.${esc(f.id)}">${esc(ctx.money(val))}</output>${help}</div>`;
  }
  if (f.type === 'checkbox') {
    return `<div class="field"><label class="check"><input type="checkbox" ${common} ${v === true ? 'checked' : ''}> ${esc(f.label)}${req}</label>${help}</div>`;
  }
  if (f.type === 'radio' || f.type === 'select') {
    const opts = optionList(f.options);
    if (f.type === 'radio') {
      return `<fieldset class="field itr-radio-group"><legend>${esc(f.label)}${req}</legend>
        ${opts.map((o, i) => `<label class="check"><input type="radio" name="${fid}" value="${esc(o.value)}" data-sec="${esc(secId)}" data-field="${esc(f.id)}" ${String(v ?? '') === String(o.value) ? 'checked' : ''} ${dis}> ${esc(o.label)}</label>`).join('')}${help}</fieldset>`;
    }
    return `<div class="field">${label}<select ${common}>${opts.map((o) => `<option value="${esc(o.value)}" ${String(v ?? '') === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>${help}</div>`;
  }
  if (f.type === 'money' || f.type === 'number') {
    const unit = f.unit ? `<span class="itr-unit">${esc(f.unit)}</span>` : '';
    return `<div class="field">${label}<div class="itr-input-wrap">${unit}<input type="number" step="${f.type === 'money' ? '0.01' : '1'}" ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.max !== undefined ? `max="${f.max}"` : ''} ${common} value="${esc(inputValue(v))}" placeholder="0"></div>${help}</div>`;
  }
  if (f.type === 'date') {
    return `<div class="field">${label}<input type="date" ${common} value="${esc(inputValue(v))}">${help}</div>`;
  }
  if (f.type === 'table') {
    return `<div class="field">${label}<span class="hint">${esc(String(v || ''))}</span></div>`;
  }
  const upper = f.uppercase ? 'style="text-transform:uppercase"' : '';
  return `<div class="field">${label}<input type="text" ${common} value="${esc(inputValue(v))}" ${f.pattern && f.uppercase ? 'maxlength="10"' : ''} ${upper} placeholder="${esc(f.placeholder || '')}">${help}</div>`;
}

function repeaterHtml(secId, rep, secData, ctx, disabled) {
  const rows = Array.isArray(secData[rep.id]) ? secData[rep.id] : [];
  return `<div class="itr-repeater" data-rep-wrap="${esc(secId)}.${esc(rep.id)}">
    <div class="between itr-rep-head"><h3>${esc(rep.label)}</h3>
      ${!disabled ? `<button type="button" class="btn xs" data-add-row="${esc(secId)}.${esc(rep.id)}">+ Add ${esc(rep.rowLabel)}</button>` : ''}</div>
    ${rows.length === 0
    ? `<p class="small muted">No rows yet.${!disabled ? ` Press “Add ${esc(rep.rowLabel)}”.` : ''}</p>`
    : `<div class="table-wrap"><table class="itr-table"><thead><tr>
        <th>#</th>${rep.columns.map((c) => `<th>${esc(c.label)}${c.required ? ' *' : ''}</th>`).join('')}<th></th>
      </tr></thead><tbody>
        ${rows.map((row, idx) => `<tr>
          <td class="itr-row-no">${idx + 1}</td>
          ${rep.columns.map((col) => {
    if (col.type === 'computed') {
      const val = ctx.computedRows?.[secId]?.[rep.id]?.[idx]?.[col.id];
      return `<td><output class="itr-computed" data-computed-row="${esc(secId)}.${esc(rep.id)}.${idx}.${esc(col.id)}">${esc(ctx.money(val))}</output></td>`;
    }
    const idp = `r${idx}-${secId}-${rep.id}-`;
    if (col.type === 'checkbox') {
      return `<td><input type="checkbox" data-sec="${esc(secId)}" data-rep="${esc(rep.id)}" data-row="${idx}" data-col="${esc(col.id)}" ${row[col.id] === true ? 'checked' : ''} ${disabled ? 'disabled' : ''} aria-label="${esc(col.label)} row ${idx + 1}"></td>`;
    }
    if (col.type === 'select') {
      return `<td><select data-sec="${esc(secId)}" data-rep="${esc(rep.id)}" data-row="${idx}" data-col="${esc(col.id)}" ${disabled ? 'disabled' : ''} aria-label="${esc(col.label)} row ${idx + 1}">
        ${optionList(col.options).map((o) => `<option value="${esc(o.value)}" ${String(row[col.id] ?? '') === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></td>`;
    }
    const type = col.type === 'money' || col.type === 'number' ? 'number' : col.type === 'date' ? 'date' : 'text';
    return `<td><input type="${type}" ${type === 'number' ? 'step="0.01" min="0"' : ''} data-sec="${esc(secId)}" data-rep="${esc(rep.id)}" data-row="${idx}" data-col="${esc(col.id)}" value="${esc(inputValue(row[col.id]))}" ${disabled ? 'disabled' : ''} placeholder="${esc(col.placeholder || '')}" aria-label="${esc(col.label)} row ${idx + 1}" ${col.uppercase ? 'style="text-transform:uppercase"' : ''}></td>`;
  }).join('')}
          <td class="itr-row-actions">${!disabled ? `<button type="button" class="btn xs ghost" data-dup-row="${esc(secId)}.${esc(rep.id)}.${idx}" title="Duplicate row">⧉</button><button type="button" class="btn xs ghost" data-del-row="${esc(secId)}.${esc(rep.id)}.${idx}" title="Remove row">✕</button>` : ''}</td>
        </tr>`).join('')}
      </tbody></table></div>`}
  </div>`;
}

function sectionHtml(schema, sec, itr, comp) {
  const disabled = itr.status === 'Filed';
  const data = itr.data || {};
  const secData = data[sec.id] && typeof data[sec.id] === 'object' ? data[sec.id] : {};
  const ctx = {
    money: (v) => (v === undefined || v === null || v === '' ? '—' : fmtINR(v)),
    computedSections: comp.computed?.sections || {},
    computedRows: comp.computed?.rows || {},
    data,
  };
  const visibleFields = (sec.fields || []).filter((f) => (typeof f.when === 'function' ? f.when(data, ctx, null) : true));
  const visibleReps = (sec.repeaters || []).filter((rep) => (typeof rep.when === 'function' ? rep.when(data, ctx) : true));
  return `<section class="portal-card itr-section" id="sec-${esc(sec.id)}" data-section="${esc(sec.id)}">
    <div class="between itr-sec-head"><h2>${esc(sec.label)}</h2>${sec.subset ? '<span class="portal-status warn">Practice subset</span>' : ''}</div>
    ${sec.description ? `<p class="small muted" style="margin-top:-2px">${esc(sec.description)}</p>` : ''}
    ${sec.subset ? `<div class="inline-note warn-note">This schedule is listed for awareness. It is not part of the core practice set and never blocks validation.</div>` : ''}
    ${sec.subset ? '' : `<div class="form-grid three itr-fields">${visibleFields.map((f) => fieldHtml(f, sec.id, secData, ctx, { disabled })).join('')}</div>`}
    ${visibleReps.map((rep) => repeaterHtml(sec.id, rep, secData, ctx, disabled)).join('')}
  </section>`;
}

// ---------------------------------------------------------------------------
// Summary rendering
// ---------------------------------------------------------------------------
function regimeSummaryTable(comp, itr) {
  const rc = comp.regimeComparison || {};
  const nS = rc.new || {};
  const oS = rc.old || {};
  const row = (label, fn) => `<tr><td>${esc(label)}</td><td class="num">${fn(nS)}</td><td class="num">${fn(oS)}</td></tr>`;
  const m0 = (v) => fmtINR(v || 0);
  return `<div class="table-wrap"><table class="itr-summary-table"><thead><tr><th>Particulars</th><th class="num">New regime</th><th class="num">Old regime</th></tr></thead><tbody>
    ${row('Income from salary', (r) => m0(r.salaryIncome))}
    ${row('House property', (r) => m0(r.houseProperty))}
    ${row('Business / profession', (r) => m0(r.businessIncome))}
    ${row('Capital gains', (r) => m0(r.capitalGains))}
    ${row('Other sources', (r) => m0(r.otherSources))}
    ${row('<b>Gross total income</b>', (r) => `<b>${m0(r.grossTotalIncome)}</b>`)}
    ${row('Less: deductions', (r) => m0(r.deductions))}
    ${row('<b>Total income</b>', (r) => `<b>${m0(r.totalIncome)}</b>`)}
    ${row('Tax on total income', (r) => m0(r.slabTax))}
    ${row('Tax at special rates', (r) => m0(r.specialRateTax))}
    ${row('Less: rebate 87A', (r) => m0(r.rebate))}
    ${row('Add: surcharge', (r) => m0(r.surcharge))}
    ${row('Add: cess 4%', (r) => m0(r.cess))}
    ${row('<b>Total tax</b>', (r) => `<b>${m0(r.totalTax)}</b>`)}
    ${row('Interest u/s 234B', (r) => m0(r.interest234B))}
    ${row('Late filing fee', (r) => m0(r.fee))}
    ${row('<b>Total liability</b>', (r) => `<b>${m0(r.totalLiability)}</b>`)}
    ${row('Less: taxes paid', (r) => m0(r.taxesPaid))}
    ${row('<b>Payable / refund</b>', (r) => (r.payable > 0.004 ? `<b>Payable ${m0(r.payable)}</b>` : `<b>Refund ${m0(r.refund)}</b>`))}
  </tbody></table></div>`;
}

function summaryHtml(itr, comp) {
  const issues = [...(comp.errors || [])];
  for (const w of comp.warnings || []) if (!issues.some((x) => x.message === w.message)) issues.push(w);
  const schema = formSchema(itr.form);
  const secLabel = (id) => schema?.sections.find((s) => s.id === id)?.label || id;
  const errs = issues.filter((x) => x.severity !== 'warning');
  const warns = issues.filter((x) => x.severity === 'warning');
  const statusChip = itr.status === 'Filed'
    ? '<span class="portal-status ok">Filed</span>'
    : errs.length === 0 ? '<span class="portal-status ok">Ready</span>' : '<span class="portal-status warn">Needs attention</span>';
  const rc = comp.regimeComparison || {};
  const better = rc.better === 'old' ? 'Old regime' : 'New regime';
  const items = issues.length
    ? `<div class="itr-issues">${issues.map((x) => {
      const cls = x.severity === 'warning' ? 'warn' : 'err';
      const jump = x.jump?.sectionId ? `data-jump-issue="${esc(x.jump.sectionId)}" data-jump-field="${esc(x.jump.fieldId || '')}"` : '';
      return `<button type="button" class="itr-issue ${cls}" ${jump}><b>${x.severity === 'warning' ? 'Warning' : 'Error'}</b> — ${esc(secLabel(x.sectionId))}: ${esc(x.message)}</button>`;
    }).join('')}</div>`
    : '<p class="small muted" style="margin:6px 0 0">No validation errors or warnings.</p>';
  const entity = ['ITR-5', 'ITR-6', 'ITR-7'].includes(itr.form);
  return `<div class="itr-summary-status" aria-live="polite">
      <div class="between"><b>Computation</b>${statusChip}</div>
      <p class="small muted" style="margin:4px 0 0">Recommendation: <b>${esc(better)}</b>${entity ? '' : ` (saves ${fmtINR(rc.new && rc.old ? Math.abs((rc.old.totalLiability || 0) - (rc.new.totalLiability || 0)) : 0)})`}</p>
      ${entity ? '' : regimeSummaryTable(comp, itr)}
      ${entity ? `<div class="kv small"><span class="k">Gross total income</span><span class="v">${fmtINR(comp.grossTotalIncome)}</span><span class="k">Deductions</span><span class="v">${fmtINR(comp.deductions?.total || 0)}</span><span class="k">Total income</span><span class="v">${fmtINR(comp.totalIncome)}</span><span class="k">Total tax</span><span class="v">${fmtINR(comp.tax?.totalTax || 0)}</span><span class="k">Total liability</span><span class="v"><b>${fmtINR(comp.tax?.totalLiability || 0)}</b></span><span class="k">Taxes paid</span><span class="v">${fmtINR(comp.taxesPaid?.total || 0)}</span><span class="k">${comp.payable > 0.004 ? 'Payable' : 'Refund'}</span><span class="v"><b>${fmtINR(comp.payable > 0.004 ? comp.payable : comp.refund)}</b></span></div>` : ''}
      <div class="itr-auto-note">Auto-calculated · practice values</div>
    </div>
    <div class="itr-validation" aria-live="polite">
      <div class="itr-validation-head">Validation <span class="muted small">${errs.length} error${errs.length === 1 ? '' : 's'} · ${warns.length} warning${warns.length === 1 ? '' : 's'}</span></div>
      ${items}
    </div>
    <div class="itr-saved small muted">Saved: <span data-saved-label>${esc(itr.savedAt || fmtTime(itr.updatedAt))}</span></div>`;
}

function railHtml(schema, completion, comp) {
  const byGroup = new Map();
  for (const sec of schema.sections) {
    const g = sec.group || 'Other';
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(sec);
  }
  return `<nav class="itr-rail" id="itr-rail" aria-label="Parts and schedules">
    <div class="between itr-rail-head"><b>Parts &amp; schedules</b>
      <button type="button" class="btn xs ghost itr-rail-toggle" data-rail-toggle aria-expanded="false">Menu</button></div>
    <div class="itr-rail-groups" data-rail-groups>
      ${[...byGroup.entries()].map(([g, secs]) => `<div class="itr-rail-group"><div class="itr-rail-group-label">${esc(g)}</div>
        ${secs.map((sec) => {
    const c = completion[sec.id] || { status: 'empty', errors: 0, warnings: 0 };
    const dot = c.errors ? 'err' : c.status === 'done' ? 'done' : c.status === 'partial' ? 'partial' : 'empty';
    return `<button type="button" class="itr-rail-link" data-jump="sec-${esc(sec.id)}">
            <span class="itr-dot ${dot}" aria-hidden="true"></span><span>${esc(sec.label)}</span>
            ${(c.errors + c.warnings) ? `<span class="itr-rail-badge">${c.errors ? c.errors : c.warnings}</span>` : ''}
          </button>`;
  }).join('')}</div>`).join('')}
    </div>
  </nav>`;
}

// ---------------------------------------------------------------------------
// Workspace page
// ---------------------------------------------------------------------------
function workspaceHtml(params, itr) {
  const schema = formSchema(itr.form);
  const comp = computeFor(itr);
  const filed = itr.status === 'Filed';
  const completion = sectionCompletion(schema, itr.data, [...(comp.errors || []), ...(comp.warnings || [])]);
  const p = itr.data.personal || {};
  const ayOptions = AY_OPTIONS.map((y) => `<option ${y === itr.ay ? 'selected' : ''}>${y}</option>`).join('');
  const toolbar = filed
    ? `<a class="btn ghost" href="#itr-utility">← Drafts</a><a class="btn ghost" href="#it-portal?view=view&r=${esc(itr.id)}">View acknowledgement</a><button type="button" class="btn" data-print>Print</button>`
    : `<a class="btn ghost" href="#itr-utility">← Drafts</a>
       <button type="button" class="btn ghost" data-validate>Validate</button>
       <button type="button" class="btn ghost" data-load-preset>Load sample / case</button>
       <button type="button" class="btn ghost" data-save>Save draft</button>
       <button type="button" class="btn ghost" data-json>Summary / JSON</button>
       <button type="button" class="btn ghost" data-open-portal>Open in portal</button>
       <button type="button" class="btn ghost" data-print>Print</button>
       <button type="button" class="btn ghost" data-reset-form>Reset form</button>`;
  const regimeToggle = !['ITR-5', 'ITR-6', 'ITR-7'].includes(itr.form)
    ? `<div class="itr-regime-toggle" role="group" aria-label="Tax regime">
        <button type="button" class="btn xs ${itr.regime !== 'old' ? '' : 'ghost'}" data-set-regime="new">New regime</button>
        <button type="button" class="btn xs ${itr.regime === 'old' ? '' : 'ghost'}" data-set-regime="old">Old regime</button>
      </div>` : '';
  const body = `
    ${filed ? `<div class="inline-note ok-note" style="margin-top:12px">This return is <b>Filed</b> and read-only. Acknowledgement <b class="mono">${esc(itr.ack || '—')}</b> · filed on ${esc(niceDate(itr.filedOn))}. Reset, edit and delete are disabled for filed returns.</div>` : ''}
    <div class="portal-card itr-toolbar" style="margin-top:12px">
      <div class="itr-toolbar-top">
        <div><div class="eyebrow">ITR Utility · ${esc(schema.title)}</div>
          <h2 style="margin:2px 0 2px">${esc(p.name || itr.name || 'Practice taxpayer')} <span class="muted small">${esc(itr.pan || p.pan || '')}</span></h2>
          <div class="small muted">${esc(itr.form)} · A.Y. <select data-set-ay aria-label="Assessment year" ${filed ? 'disabled' : ''}>${ayOptions}</select> · <span data-status-chip>${filed ? 'Filed' : 'Draft'}</span></div></div>
        ${regimeToggle}
      </div>
      <div class="small muted" style="margin-top:6px">${esc(schema.description)}</div>
      <p class="small" style="margin:6px 0 0"><b>Eligibility:</b> ${esc(schema.eligibilitySummary)}</p>
      <div class="inline-note" style="margin-top:8px">Practice utility — not the official utility; nothing is uploaded or filed. All PANs, numbers and acknowledgements are practice values.</div>
      ${schema.depth === 'core' ? `<div class="inline-note warn-note" style="margin-top:8px"><b>Core practice subset.</b> Advanced schedules listed below are not modelled:
        <ul class="small" style="margin:6px 0 0 18px">${(schema.subsetNotes || []).map((x) => `<li><b>${esc(x.title)}</b> — ${esc(x.covers)}</li>`).join('')}</ul></div>` : ''}
    </div>
    <div class="itr-layout">
      ${railHtml(schema, completion, comp)}
      <div class="itr-main">
        <form id="itr-utility-form" autocomplete="off" novalidate>
          ${schema.sections.map((sec) => sectionHtml(schema, sec, itr, comp)).join('')}
        </form>
      </div>
      <aside class="itr-summary" id="itr-summary" aria-label="Computation summary">
        ${summaryHtml(itr, comp)}
      </aside>
    </div>`;
  return portalShell({
    portal: 'it', params, title: `ITR Utility — ${itr.form}`, eyebrow: 'e-File › ITR Utility', actions: toolbar, body, wide: true, active: 'utility',
  });
}

function mountWorkspace(root, params, itr) {
  const schema = formSchema(itr.form);
  const filed = itr.status === 'Filed';
  // Auto-initialise repeaters that need a starter row.
  if (!filed) {
    let changed = false;
    for (const sec of schema.sections) {
      const sd = itr.data[sec.id] = itr.data[sec.id] || {};
      for (const rep of sec.repeaters || []) {
        if (!Array.isArray(sd[rep.id])) sd[rep.id] = [];
        if (sd[rep.id].length === 0 && typeof rep.autoWhen === 'function' && rep.autoWhen(itr.data, {}, null)) {
          const row = { rid: uid('row') };
          for (const col of rep.columns) {
            if (col.type === 'checkbox') row[col.id] = false;
            else if (col.type === 'money' || col.type === 'number' || col.type === 'computed') row[col.id] = 0;
            else row[col.id] = col.default !== undefined ? col.default : (col.type === 'select' ? (optionList(col.options)[0]?.value ?? '') : '');
          }
          if (rep.id === 'salaries') row.employer = '';
          if (rep.id === 'properties') row.type = 'self';
          sd[rep.id].push(row);
          changed = true;
        }
      }
    }
    if (changed) { save(); }
  }

  const persist = (toastIt = false) => {
    itr.updatedAt = new Date().toISOString();
    itr.savedAt = nowStamp();
    const comp = computeFor(itr);
    syncItrRecord(itr, comp);
    save();
    patch(comp);
    if (toastIt) toast('Draft saved');
  };

  const patch = (comp) => {
    const summary = $('#itr-summary', root);
    if (summary) summary.innerHTML = summaryHtml(itr, comp);
    $$('[data-saved-label]', root).forEach((el) => { el.textContent = itr.savedAt || fmtTime(itr.updatedAt); });
    // Patch computed outputs in the form.
    for (const [secId, vals] of Object.entries(comp.computed?.sections || {})) {
      for (const [fieldId, val] of Object.entries(vals)) {
        const el = root.querySelector(`[data-computed="${CSS.escape(secId)}.${CSS.escape(fieldId)}"]`);
        if (el) el.textContent = fmtINR(val);
      }
    }
    for (const [secId, reps] of Object.entries(comp.computed?.rows || {})) {
      for (const [repId, rows] of Object.entries(reps)) {
        rows.forEach((row, idx) => {
          for (const [col, val] of Object.entries(row)) {
            const el = root.querySelector(`[data-computed-row="${CSS.escape(secId)}.${CSS.escape(repId)}.${idx}.${CSS.escape(col)}"]`);
            if (el) el.textContent = fmtINR(val);
          }
        });
      }
    }
    const chip = $('[data-status-chip]', root);
    if (chip) {
      const errs = (comp.errors || []).length;
      chip.textContent = itr.status === 'Filed' ? 'Filed' : errs ? 'Needs attention' : 'Ready';
    }
    // Rail dots/badges.
    const completion = sectionCompletion(schema, itr.data, [...(comp.errors || []), ...(comp.warnings || [])]);
    $$('.itr-rail-link', root).forEach((btn) => {
      const sid = btn.dataset.jump.replace(/^sec-/, '');
      const c = completion[sid] || { status: 'empty', errors: 0, warnings: 0 };
      const dot = btn.querySelector('.itr-dot');
      if (dot) dot.className = `itr-dot ${c.errors ? 'err' : c.status === 'done' ? 'done' : c.status === 'partial' ? 'partial' : 'empty'}`;
      let badge = btn.querySelector('.itr-rail-badge');
      const count = c.errors ? c.errors : c.warnings;
      if (count) {
        if (!badge) { badge = document.createElement('span'); badge.className = 'itr-rail-badge'; btn.appendChild(badge); }
        badge.textContent = String(count);
      } else if (badge) badge.remove();
    });
  };

  const readInput = (el) => {
    const secId = el.dataset.sec;
    if (!secId) return;
    const sd = itr.data[secId] = itr.data[secId] || {};
    if (el.dataset.rep) {
      const repId = el.dataset.rep;
      const rows = sd[repId] = Array.isArray(sd[repId]) ? sd[repId] : [];
      const row = rows[Number(el.dataset.row)];
      if (!row) return;
      const col = el.dataset.col;
      if (el.type === 'checkbox') row[col] = el.checked;
      else if (el.type === 'number') row[col] = el.value === '' ? '' : Number(el.value);
      else row[col] = el.value;
      return;
    }
    const f = el.dataset.field;
    // Radio groups share data-field; read from the checked radio.
    if (el.type === 'radio') {
      const checked = root.querySelector(`input[type="radio"][data-sec="${CSS.escape(secId)}"][data-field="${CSS.escape(f)}"]:checked`);
      sd[f] = checked ? checked.value : sd[f];
    } else if (el.type === 'checkbox') {
      sd[f] = el.checked;
    } else if (el.type === 'number') {
      sd[f] = el.value === '' ? '' : Number(el.value);
    } else {
      sd[f] = el.value;
    }
    if (secId === 'personal' && f === 'pan') {
      const up = String(sd.pan || '').toUpperCase();
      sd.pan = up;
      if (el.value !== up) el.value = up;
    }
    if (secId === 'personal' && f === 'regime') {
      itr.regime = sd.regime === 'old' ? 'old' : 'new';
    }
    if (secId === 'personal' && (f === 'name' || f === 'pan')) {
      if (f === 'name') itr.name = sd.name || itr.name;
      if (f === 'pan') itr.pan = String(sd.pan || '').toUpperCase();
    }
  };

  const handleEdit = (e) => {
    const el = e.target;
    if (!el || !el.dataset || !el.dataset.sec) return;
    if (filed) return;
    readInput(el);
    persist(false);
  };
  const form = $('#itr-utility-form', root);
  form?.addEventListener('input', handleEdit);
  form?.addEventListener('change', handleEdit);

  // Repeater row actions, jump links, toolbar and header controls.
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-add-row],[data-del-row],[data-dup-row],[data-jump],[data-jump-issue]');
    if (!t) return;
    if (t.dataset.addRow) {
      if (filed) return;
      const [secId, repId] = t.dataset.addRow.split('.');
      const sec = schema.sections.find((s) => s.id === secId);
      const rep = sec?.repeaters?.find((r) => r.id === repId);
      if (!rep) return;
      const rows = itr.data[secId][repId] = Array.isArray(itr.data[secId][repId]) ? itr.data[secId][repId] : [];
      if (rep.max && rows.length >= rep.max) { toast(`Up to ${rep.max} rows are allowed here`); return; }
      const row = { rid: uid('row') };
      for (const col of rep.columns) {
        if (col.type === 'checkbox') row[col.id] = false;
        else if (col.type === 'money' || col.type === 'number' || col.type === 'computed') row[col.id] = 0;
        else row[col.id] = col.default !== undefined ? col.default : (col.type === 'select' ? (optionList(col.options)[0]?.value ?? '') : '');
      }
      rows.push(row);
      persist(true);
      refresh();
    } else if (t.dataset.delRow) {
      if (filed) return;
      const [secId, repId, idx] = t.dataset.delRow.split('.');
      const sec = schema.sections.find((s) => s.id === secId);
      const rep = sec?.repeaters?.find((r) => r.id === repId);
      const rows = itr.data[secId]?.[repId];
      if (!Array.isArray(rows)) return;
      if (rep?.min && rows.length <= rep.min) { toast(`At least ${rep.min} row is needed`); return; }
      rows.splice(Number(idx), 1);
      persist(true);
      refresh();
    } else if (t.dataset.dupRow) {
      if (filed) return;
      const [secId, repId, idx] = t.dataset.dupRow.split('.');
      const rows = itr.data[secId]?.[repId];
      if (!Array.isArray(rows)) return;
      const copy = JSON.parse(JSON.stringify(rows[Number(idx)] || {}));
      copy.rid = uid('row');
      rows.splice(Number(idx) + 1, 0, copy);
      persist(true);
      refresh();
    } else if (t.dataset.jump) {
      const el = $(`#${t.dataset.jump}`, root);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      $$('.itr-rail-link', root).forEach((x) => x.classList.toggle('active', x === t));
      const groups = $('[data-rail-groups]', root);
      if (groups && window.innerWidth <= 1000) {
        groups.classList.remove('open');
        const toggle = $('[data-rail-toggle]', root);
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
      }
    } else if (t.dataset.jumpIssue) {
      const el = $(`#sec-${t.dataset.jumpIssue}`, root);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (t.dataset.jumpField) {
        const target = el?.querySelector(`[data-field="${CSS.escape(t.dataset.jumpField)}"],[data-rep][data-col="${CSS.escape(t.dataset.jumpField)}"]`);
        target?.focus({ preventScroll: true });
      }
    }
  });

  root.querySelector('[data-rail-toggle]')?.addEventListener('click', (e) => {
    const groups = $('[data-rail-groups]', root);
    if (!groups) return;
    const open = groups.classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  // Toolbar actions.
  const base = params.get('r') || itr.id;
  $('[data-save]', root)?.addEventListener('click', () => persist(true));
  $('[data-validate]', root)?.addEventListener('click', () => {
    const comp = computeFor(itr);
    persist(false);
    const errs = (comp.errors || []).length;
    const first = comp.errors?.[0];
    if (first?.jump?.sectionId) {
      const el = $(`#sec-${first.jump.sectionId}`, root);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (first.jump.fieldId) {
        el?.querySelector(`[data-field="${CSS.escape(first.jump.fieldId)}"],[data-rep][data-col="${CSS.escape(first.jump.fieldId)}"]`)?.focus({ preventScroll: true });
      }
    }
    toast(errs ? `${errs} validation error${errs === 1 ? '' : 's'} — see the summary` : 'Validation passed — no errors (practice values)');
  });
  $('[data-json]', root)?.addEventListener('click', () => {
    const comp = computeFor(itr);
    const payload = practiceJsonPayload(itr, comp);
    showModal({
      title: 'Summary / practice JSON', wide: true,
      body: `<p class="small muted" style="margin-top:0">Practice return summary and JSON. This is <b>not</b> the official utility JSON and nothing is uploaded.</p>
        <div id="itr-json-summary">${summaryHtml(itr, comp)}</div>
        <div class="field"><label for="itr-json-text">Practice JSON</label>
          <textarea id="itr-json-text" rows="8" readonly style="font-family:ui-monospace,monospace;font-size:12px">${esc(JSON.stringify(payload, null, 2))}</textarea></div>
        <div class="form-actions">
          <button type="button" class="btn ghost" data-json-print>Print summary</button>
          <button type="button" class="btn" data-json-download>Download practice JSON</button>
          <button type="button" class="btn ghost" data-close-modal>Close</button>
        </div>`,
      onMount(m) {
        m.querySelector('[data-close-modal]')?.addEventListener('click', closeModal);
        m.querySelector('[data-json-download]')?.addEventListener('click', () => {
          const name = `practice-${itr.form}-${itr.pan || 'PAN'}-${itr.ay}.json`;
          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = name;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          toast(`Practice JSON downloaded — ${name}`);
        });
        m.querySelector('[data-json-print]')?.addEventListener('click', () => printReturn(itr, comp));
      },
    });
  });
  $('[data-print]', root)?.addEventListener('click', () => printReturn(itr, computeFor(itr)));
  $('[data-open-portal]', root)?.addEventListener('click', () => {
    persist(false);
    location.hash = `#it-portal?view=review&r=${encodeURIComponent(itr.id)}`;
  });
  $$('[data-set-regime]', root).forEach((btn) => btn.addEventListener('click', () => {
    if (filed) return;
    const reg = btn.dataset.setRegime === 'old' ? 'old' : 'new';
    itr.regime = reg;
    itr.data.personal = itr.data.personal || {};
    itr.data.personal.regime = reg;
    persist(true);
    refresh();
  }));
  $('[data-set-ay]', root)?.addEventListener('change', (e) => {
    if (filed) return;
    itr.ay = AY_OPTIONS.includes(e.target.value) ? e.target.value : '2026-27';
    persist(true);
  });
  $('[data-load-preset]', root)?.addEventListener('click', () => {
    if (filed) { toast('Filed returns cannot be changed'); return; }
    openPresetModal((choice) => {
      confirmDialog(
        'Load sample / case?',
        `This replaces the current entries in this ${itr.form} draft with “${esc(choice.label)}”.`,
        () => {
          if (choice.sample) {
            const sample = sampleById(choice.sample);
            if (!sample) { toast('Sample not found'); return; }
            itr.form = sample.form;
            applyItrPreset(itr, sample);
            ensureItrData(itr);
          } else {
            const preset = presetByCase(choice.case);
            if (!preset) { toast('Case not found'); return; }
            itr.form = 'ITR-1';
            applyItrPreset(itr, preset);
            ensureItrData(itr);
          }
          itr.updatedAt = new Date().toISOString();
          itr.savedAt = nowStamp();
          syncItrRecord(itr, computeFor(itr));
          save(); closeModal();
          toast(`Loaded — ${choice.label}`);
          refresh();
        },
      );
    });
  });
  $('[data-reset-form]', root)?.addEventListener('click', () => {
    if (filed) { toast('Filed returns cannot be reset'); return; }
    confirmDialog('Reset form?', 'All entries in this draft will be cleared. Identity fields (name, PAN, form, A.Y., regime) are kept.', () => {
      const keep = { name: itr.data.personal?.name || itr.name || '', pan: itr.data.personal?.pan || itr.pan || '', regime: itr.regime };
      itr.data = emptyItrData(itr.form, { personal: keep });
      ensureItrData(itr);
      itr.data.personal.name = keep.name;
      itr.data.personal.pan = keep.pan;
      itr.data.personal.regime = keep.regime;
      syncItrRecord(itr, computeFor(itr));
      itr.updatedAt = new Date().toISOString();
      itr.savedAt = nowStamp();
      save(); closeModal(); toast('Draft form reset');
      refresh();
    });
  });
}

function printReturn(itr, comp) {
  const rc = comp.regimeComparison || {};
  const r = rc[itr.regime === 'old' ? 'old' : 'new'] || rc.new || {};
  const v = validateItrData(itr.form, itr.data, {});
  const lines = [
    ['Name', itr.data.personal?.name || itr.name || ''],
    ['PAN', itr.data.personal?.pan || itr.pan || ''],
    ['Form', itr.form], ['Assessment Year', itr.ay],
    ['Regime', itr.regime === 'old' ? 'Old tax regime' : 'New tax regime'],
    ['Gross total income', fmtINR(comp.grossTotalIncome)],
    ['Deductions', fmtINR(comp.deductions?.total || 0)],
    ['Total income', fmtINR(comp.totalIncome)],
    ['Tax on total income', fmtINR(comp.tax?.slabTax || 0)],
    ['Tax at special rates', fmtINR(comp.tax?.specialRateTax || 0)],
    ['Rebate 87A', fmtINR(comp.tax?.rebate || 0)],
    ['Surcharge', fmtINR(comp.tax?.surcharge || 0)],
    ['Cess 4%', fmtINR(comp.tax?.cess || 0)],
    ['Total tax', fmtINR(comp.tax?.totalTax || 0)],
    ['Interest u/s 234B', fmtINR(comp.tax?.interest234B || 0)],
    ['Late filing fee', fmtINR(comp.tax?.fee || 0)],
    ['Total liability', fmtINR(comp.tax?.totalLiability || 0)],
    ['Taxes paid', fmtINR(comp.taxesPaid?.total || 0)],
    [comp.payable > 0.004 ? 'Tax payable' : 'Refund due', fmtINR(comp.payable > 0.004 ? comp.payable : comp.refund)],
  ];
  printView(`ITR Utility — ${itr.form}`, `<div class="box"><h1>ITR Utility — Practice Return Summary</h1>
    <p class="muted"><b>PRACTICE — NOT A GOVERNMENT DOCUMENT</b> · TRAINING ONLY — nothing is filed.</p>
    <table><tbody>${lines.map(([k, val]) => `<tr><th>${esc(k)}</th><td>${esc(String(val))}</td></tr>`).join('')}</tbody></table>
    <p class="muted small">Practice values only. Verify against the official utility before any real filing.</p></div>`);
}

// ---------------------------------------------------------------------------
// Sample / case picker and start screen
// ---------------------------------------------------------------------------
function openPresetModal(onPick) {
  showModal({
    title: 'Load a practice sample or ITR-1 case', wide: true,
    body: `<p class="small muted" style="margin-top:0">All names, PANs and numbers are fictional practice data.</p>
      <h3>Form samples (ITR-1 to ITR-7)</h3>
      <div class="checklist">${ITR_SAMPLES.map((s) => `<button type="button" class="btn ghost" style="justify-content:flex-start" data-sample="${esc(s.id)}"><b>${esc(s.form)}</b> — ${esc(s.label)}</button>`).join('')}</div>
      <h3 style="margin-top:14px">ITR-1 case facts (P1–P5)</h3>
      <div class="checklist">${ITR1_CASE_PRESETS.map((p) => `<button type="button" class="btn ghost" style="justify-content:flex-start" data-case="${esc(p.caseId)}"><b>${esc(p.caseId.toUpperCase())}</b> — ${esc(p.label)}</button>`).join('')}</div>
      <div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button></div>`,
    onMount(m) {
      m.querySelector('[data-close-modal]')?.addEventListener('click', closeModal);
      $$('[data-sample]', m).forEach((b) => b.addEventListener('click', () => {
        const s = sampleById(b.dataset.sample);
        closeModal();
        if (s) onPick({ sample: s.id, label: `${s.form} — ${s.label}` });
      }));
      $$('[data-case]', m).forEach((b) => b.addEventListener('click', () => {
        const p = presetByCase(b.dataset.case);
        closeModal();
        if (p) onPick({ case: p.caseId, label: `ITR-1 case ${p.caseId.toUpperCase()} — ${p.label}` });
      }));
    },
  });
}

function startBody(params) {
  const drafts = ITRS().filter((r) => r.status !== 'Filed').slice().reverse();
  const filed = ITRS().filter((r) => r.status === 'Filed');
  const preselect = formSchema(params.get('form')) ? params.get('form') : 'ITR-1';
  const formOptions = ITR_SCHEMAS.map((s) => `<option value="${esc(s.form)}" ${s.form === preselect ? 'selected' : ''}>${esc(s.form)} — ${esc(s.title)} (${esc(s.depth)})</option>`).join('');
  const summaryHtmlLine = `<p class="small muted" data-form-summary style="margin:4px 0 0">${esc(formSchema(preselect)?.eligibilitySummary || 'Select a form to see eligibility.')}</p>`;
  const rows = drafts.map((r) => [
    `<b>${esc(r.form)}</b>`, `<span class="mono">${esc(r.pan || r.data?.personal?.pan || '—')}</span><br><span class="muted small">${esc(r.name || r.data?.personal?.name || '')}</span>`,
    esc(r.ay), r.origin === 'portal' ? 'Portal' : 'Utility',
    `<a class="btn xs ghost" href="#itr-utility?r=${esc(r.id)}">Continue</a><button type="button" class="btn xs ghost" data-del-draft="${esc(r.id)}">Delete</button>`,
  ]);
  const body = `
    <div class="portal-card" style="margin-top:12px">
      <h2>Start a new practice return</h2>
      <p class="small muted" style="margin-top:0">Choose ITR-1 to ITR-7. A saved draft opens in the schema-driven workspace with live computation. Nothing is uploaded or filed.</p>
      <form id="itr-new-return" autocomplete="off">
        <div class="form-grid three">
          <div class="field"><label for="nu-form">ITR form</label><select name="form" id="nu-form">${formOptions}</select></div>
          <div class="field"><label for="nu-ay">Assessment year</label><select name="ay" id="nu-ay">${AY_OPTIONS.map((y) => `<option>${y}</option>`).join('')}</select></div>
          <div class="field"><label for="nu-regime">Tax regime (for individual/HUF forms)</label><select name="regime" id="nu-regime"><option value="new">New tax regime</option><option value="old">Old tax regime</option></select></div>
          <div class="field"><label for="nu-name">Name (optional)</label><input name="name" id="nu-name" placeholder="Practice taxpayer"></div>
          <div class="field"><label for="nu-pan">PAN (optional)</label><input name="pan" id="nu-pan" maxlength="10" placeholder="AAAPA1234A" style="text-transform:uppercase"></div>
        </div>
        ${summaryHtmlLine}
        <div class="form-actions"><button class="btn">Start filling</button></div>
      </form>
    </div>

    <div class="portal-card">
      <div class="portal-section-title"><h2>Saved drafts</h2><span class="muted small">${drafts.length} draft${drafts.length === 1 ? '' : 's'}</span></div>
      ${drafts.length ? `<div class="table-wrap"><table class="itr-table"><thead><tr><th>Form</th><th>PAN / Name</th><th>A.Y.</th><th>Source</th><th></th></tr></thead><tbody>
        ${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div>` : '<p class="portal-empty">No drafts yet. Start a new return or load a practice sample below.</p>'}
      ${filed.length ? `<p class="small muted" style="margin:10px 0 0">${filed.length} filed return${filed.length === 1 ? '' : 's'} open in the <a href="#it-portal?view=list">Income Tax portal returns list</a> (read-only).</p>` : ''}
    </div>

    <div class="portal-card">
      <div class="portal-section-title"><h2>Load a practice sample or case</h2><span class="muted small">7 samples · 5 ITR-1 cases</span></div>
      <div class="portal-tile-grid">
        ${ITR_SAMPLES.map((s) => `<button type="button" class="portal-tile" data-load-sample="${esc(s.id)}"><b>${esc(s.form)} — ${esc(s.label.split('—')[1]?.trim() || s.label)}</b><span>${esc(s.description)}</span></button>`).join('')}
      </div>
      <div class="portal-tile-grid" style="margin-top:10px">
        ${ITR1_CASE_PRESETS.map((p) => `<button type="button" class="portal-tile" data-load-case="${esc(p.caseId)}"><b>ITR-1 Case ${esc(p.caseId.toUpperCase())} — ${esc(p.label.split('—')[0].trim())}</b><span>${esc(p.label.split('—')[1]?.trim() || '')}</span></button>`).join('')}
      </div>
    </div>`;
  return body;
}

function mountStart(root, params) {
  const formSel = $('#nu-form', root);
  const summary = $('[data-form-summary]', root);
  const syncSummary = () => {
    if (!summary) return;
    const s = formSchema(formSel?.value || 'ITR-1');
    summary.textContent = s?.eligibilitySummary || '';
  };
  formSel?.addEventListener('change', syncSummary);
  syncSummary();
  $('#itr-new-return', root)?.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = formObject(e.currentTarget);
    if (d.pan && !PAN_RE.test(String(d.pan).toUpperCase())) { toast('PAN must be 10 characters like AAAPA1234A'); return; }
    const itr = newDraft({ form: d.form, ay: d.ay, name: d.name, pan: d.pan, regime: d.regime, origin: 'utility' });
    location.hash = `#itr-utility?r=${encodeURIComponent(itr.id)}`;
  });
  $$('[data-load-sample]', root).forEach((b) => b.addEventListener('click', () => {
    const s = sampleById(b.dataset.loadSample);
    if (!s) return;
    const itr = newDraft({ form: s.form, ay: s.ay || '2026-27', regime: s.data?.personal?.regime || 'new', origin: 'utility', data: s.data });
    location.hash = `#itr-utility?r=${encodeURIComponent(itr.id)}`;
  }));
  $$('[data-load-case]', root).forEach((b) => b.addEventListener('click', () => {
    const p = presetByCase(b.dataset.loadCase);
    if (!p) return;
    const itr = newDraft({ form: 'ITR-1', ay: p.ay || '2026-27', regime: p.data?.personal?.regime || 'new', origin: 'utility', data: p.data });
    location.hash = `#itr-utility?r=${encodeURIComponent(itr.id)}`;
  }));
  $$('[data-del-draft]', root).forEach((b) => b.addEventListener('click', () => {
    const itr = getItr(b.dataset.delDraft);
    if (!itr) return;
    if (itr.status === 'Filed') { toast('Filed returns cannot be deleted'); return; }
    confirmDialog('Delete this draft?', `Delete the ${itr.form} draft${itr.name ? ` for ${itr.name}` : ''}? This cannot be undone.`, () => {
      const idx = ITRS().findIndex((r) => r.id === itr.id);
      if (idx >= 0) ITRS().splice(idx, 1);
      save(); closeModal(); toast('Draft deleted');
      refresh();
    });
  }));
}

// ---------------------------------------------------------------------------
// Route entry
// ---------------------------------------------------------------------------
export function itrUtilityPage(params) {
  ensureArrays();
  if (!Array.isArray(state.training.itrs)) state.training.itrs = [];
  const rId = params.get('r');
  let itr = rId ? getItr(rId) : null;
  if (rId && !itr) {
    const body = `<div class="portal-card" style="margin-top:12px">
      <h2>Return not found</h2>
      <p class="muted">No practice return matches that reference. It may have been deleted or belongs to another student.</p>
      <div class="toolbar"><a class="btn" href="#itr-utility">← Back to ITR Utility</a><a class="btn ghost" href="#it-portal">Income Tax Portal</a></div>
    </div>`;
    return { html: portalShell({ portal: 'it', params, title: 'ITR Utility', eyebrow: 'e-File › ITR Utility', body, active: 'utility' }), mount() {} };
  }
  if (!itr && !rId) {
    const formParam = params.get('form');
    const caseParam = params.get('case');
    const sampleParam = params.get('sample');
    if (sampleParam) {
      const s = sampleById(sampleParam);
      if (s) {
        itr = newDraft({ form: s.form, ay: s.ay || '2026-27', regime: s.data?.personal?.regime || 'new', origin: 'utility', data: s.data });
      } else {
        toast('Practice sample not found');
      }
    } else if (caseParam) {
      const p = presetByCase(caseParam);
      if (p) itr = newDraft({ form: 'ITR-1', ay: p.ay || '2026-27', regime: p.data?.personal?.regime || 'new', origin: 'utility', data: p.data });
      else toast('Practice case not found');
    } else if (formParam && formSchema(formParam) && params.get('new') === '1') {
      itr = newDraft({ form: formParam, origin: 'utility' });
    }
    if (itr) {
      try { history.replaceState(null, '', `${location.pathname}${location.search}#itr-utility?r=${encodeURIComponent(itr.id)}`); } catch { /* ignore */ }
    }
  }
  if (!itr) {
    const body = startBody(params);
    return {
      html: portalShell({ portal: 'it', params, title: 'ITR Utility', eyebrow: 'e-File › ITR Utility', body, active: 'utility', wide: true }),
      mount: (root) => mountStart(root, params),
    };
  }
  ensureItrData(itr);
  if (itr.status === 'Filed') {
    // Read-only view; still render the workspace with disabled inputs.
  }
  const html = workspaceHtml(params, itr);
  return { html, mount: (root) => mountWorkspace(root, params, itr) };
}

