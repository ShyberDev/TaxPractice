import { state, save } from '../store.js';
import { sumBy, fmtINR, niceDate, todayISO, tdsInfo } from '../calc.js';
import { esc, $, $$, badge, table, emptyState, toast, formObject, printView } from '../ui.js';
import {
  refresh, go, trainingShell, kvRows, ensureArrays, digits,
} from './common.js';

ensureArrays();

const YEARS = ['2026-27', '2025-26', '2024-25'];
const TDS_FORM = (code) => (String(code || '').startsWith('107') || ['1068', '1069'].includes(String(code)) ? 'TCS' : 'TDS');

function panChoices() {
  const set = new Map();
  for (const tp of state.training.taxpayers) {
    if (tp.pan) set.set(tp.pan, `${tp.pan} — ${`${tp.firstName} ${tp.lastName}`.trim()}`);
  }
  for (const s of state.training.tdsStatements) {
    for (const d of s.deductees || []) if (d.pan && !set.has(d.pan)) set.set(d.pan, `${d.pan} — ${d.name} (deductee)`);
  }
  for (const c of state.training.itrChallans) if (c.pan && !set.has(c.pan)) set.set(c.pan, `${c.pan} — ${c.name}`);
  return [...set.entries()];
}

export function form26asData(pan, year) {
  const tans = state.training.tan;
  const deductorName = (tan) => tans.find((t) => t.tan === tan)?.name || '—';
  const tds = [];
  const tcs = [];
  for (const s of state.training.tdsStatements) {
    if (s.taxYear !== year || s.status !== 'Filed') continue;
    for (const d of s.deductees || []) {
      if ((d.pan || '').toUpperCase() !== pan) continue;
      const row = {
        deductor: deductorName(s.tan), tan: s.tan, form: s.form, code: d.code, quarter: s.quarter,
        amount: d.amount, tax: d.tax, date: d.date, section: d.section || tdsInfo(d.code)?.section || '',
      };
      (s.form === '143' ? tcs : tds).push(row);
    }
  }
  const challans = state.training.itrChallans.filter((c) => c.pan === pan && (c.ay === year || c.ay === year));
  const refunds = state.training.itrs.filter((r) => r.pan === pan && r.ay === year && r.status === 'Filed');
  const gstTurnover = state.training.gstReturns.gstr1.filter((r) => {
    const app = state.training.gstApplications.find((a) => a.gstin === r.gstin);
    return app && app.pan === pan;
  });
  return {
    tds, tcs, challans, refunds,
    tdsTotal: sumBy(tds, (r) => r.tax), tcsTotal: sumBy(tcs, (r) => r.tax),
    challanTotal: sumBy(challans, (c) => c.total), refundTotal: sumBy(refunds, (r) => r.refundAtFiling || 0),
    turnover: sumBy(gstTurnover, (r) => (r.summary || {}).totalTaxable || 0),
  };
}

function panName(pan) {
  const tp = state.training.taxpayers.find((t) => t.pan === pan);
  if (tp) return `${tp.firstName} ${tp.lastName}`.trim();
  for (const s of state.training.tdsStatements) {
    const d = (s.deductees || []).find((x) => (x.pan || '').toUpperCase() === pan);
    if (d) return d.name;
  }
  const ch = state.training.itrChallans.find((c) => c.pan === pan);
  return (ch && ch.name) || '';
}

function statementBody(pan, year, isOld) {
  const d = form26asData(pan, year);
  const name = panName(pan);
  const part = (no, title, content) => `<div class="card">
      <div class="card-title-row"><h2>${isOld ? `Part ${no}` : `Part ${no}`} — ${esc(title)}</h2>${badge(content.empty ? 'No entries' : 'Available')}</div>
      ${content.html}
    </div>`;

  return `
    <div class="card">
      <div class="card-title-row"><h2>${isOld ? 'Form 26AS — Tax Credit Statement' : 'Form 168 — Annual Statement'}</h2><span class="muted small">${esc(year)}</span></div>
      ${kvRows([
    ['PAN', `<span class="mono">${esc(pan)}</span>`], ['Name', esc(name || '—')], ['Year', esc(year)],
    ['Statement', isOld ? 'Form 26AS (Parts I to X, as available in practice data)' : 'Form 168 (tax year 2026-27)'],
    ['Generated on', esc(niceDate(todayISO()))],
  ])}
      <p class="muted small" style="margin-top:10px">${isOld ? 'Form 26AS is the tax credit statement for years before tax year 2026-27. In this practice build its Parts I to X show the practice data recorded in this browser.' : 'Form 168 is the annual statement for tax year 2026-27: TDS and TCS, financial transactions, taxes paid, demand and refund, and proceedings. It is drawn only from what has been filed in this browser.'}</p>
    </div>
    ${part('I', isOld ? 'TDS for the year' : 'TDS deducted', {
    empty: !d.tds.length,
    html: table(['Deductor', 'TAN', 'Section', 'Code', 'Quarter', 'Amount paid / credited', 'Tax deducted'], d.tds.map((r) => [
      esc(r.deductor), `<span class="mono">${esc(r.tan)}</span>`, esc(r.section || '—'), esc(r.code), esc(r.quarter), fmtINR(r.amount), fmtINR(r.tax),
    ]), 'No TDS of this PAN appears in the statements filed here. File a quarterly statement under TDS / TCS with this PAN as a deductee.'),
  })}
    ${part('II', isOld ? 'TCS for the year' : 'TCS collected', {
    empty: !d.tcs.length,
    html: table(['Collector', 'TAN', 'Section', 'Code', 'Quarter', 'Amount', 'Tax collected'], d.tcs.map((r) => [
      esc(r.deductor), `<span class="mono">${esc(r.tan)}</span>`, esc(r.section || '—'), esc(r.code), esc(r.quarter), fmtINR(r.amount), fmtINR(r.tax),
    ]), 'No TCS of this PAN appears in the statements filed here.'),
  })}
    ${part('III', 'Taxes paid by challan', {
    empty: !d.challans.length,
    html: table(['Challan', 'Nature', 'Tax', 'Surcharge', 'Cess', 'Interest / fee', 'Total', 'Paid on'], d.challans.map((c) => [
      `<span class="mono">${esc(c.challanNo)}</span>`, esc((c.kind || '').replace(/ \(.*/, '')), fmtINR(c.tax), fmtINR(c.surcharge), fmtINR(c.cess),
      fmtINR((c.interest || 0) + (c.fee || 0)), fmtINR(c.total), niceDate(c.paidOn),
    ]), 'No challan paid by this PAN for this year. Pay tax under Income Tax → e-Pay Tax.'),
  })}
    ${part('IV', 'Demand and refund', {
    empty: !d.refunds.length,
    html: table(['Return', 'Filed on', 'Regime', 'Total income', 'Tax liability', 'Taxes paid', 'Refund', 'Acknowledgement'], d.refunds.map((r) => {
      const res = (r.result || {})[r.regimeChosen || r.regime] || {};
      return [esc(r.form), niceDate(r.filedOn), esc((r.regimeChosen || r.regime) === 'old' ? 'Old' : 'New'), fmtINR(res.totalIncome || 0), fmtINR(res.totalLiability || 0),
        fmtINR(res.taxesPaid || 0), fmtINR(r.refundAtFiling || 0), `<span class="mono small">${esc(r.ack || '—')}</span>`];
    }), 'No return of this PAN for this year has been filed here.'),
  })}
    ${!isOld ? part('V', 'Financial transactions (SFT) and GST turnover', {
    empty: !d.turnover,
    html: `${d.turnover ? table(['Reported by', 'Nature', 'Amount'], [['GST common portal', 'Outward taxable turnover from filed GSTR-1', fmtINR(d.turnover)]]) : ''}
      <p class="muted small" style="margin-top:8px">Specified financial transactions (cash deposits, property, shares, etc.) are not modelled in this practice build. GST turnover is taken from GSTR-1 returns filed here for a GSTIN registered under this PAN.</p>`,
  }) : part('V', 'Specified financial transactions', {
    empty: true,
    html: '<p class="muted small">SFT entries (cash deposits, property, shares and other specified transactions) are not reported in this practice build.</p>',
  })}
    ${part(isOld ? 'VI' : 'VI', 'TDS / TCS defaults and proceedings', {
    empty: true,
    html: '<p class="muted small">No defaults, demands or proceedings are modelled in this practice build.</p>',
  })}
    <div class="card"><h3>Totals</h3>
      ${kvRows([
    ['TDS deducted', fmtINR(d.tdsTotal)], ['TCS collected', fmtINR(d.tcsTotal)], ['Challans paid', fmtINR(d.challanTotal)],
    ['Refund claimed in filed returns', fmtINR(d.refundTotal)], ['GST outward turnover', fmtINR(d.turnover)],
  ])}
      <p class="muted small" style="margin-top:8px">This statement is assembled from the practice records in this browser. It is not an official Form 168 or Form 26AS.</p>
    </div>`;
}

export function form26asPage(params) {
  ensureArrays();
  const choices = panChoices();
  if (!choices.length) {
    return {
      html: trainingShell(params, 'Form 168 / 26AS', `<div class="card">${emptyState('No PAN in your practice data yet. Register a taxpayer (Income Tax) or add a deductee in a TDS statement, and their Form 168 / 26AS appears here.',
        '<a class="btn" href="#training?tab=itax">Income Tax</a> <a class="btn ghost" href="#training?tab=tds">TDS / TCS</a>')}</div>`, { active: '26as' }),
    };
  }
  const pan = params.get('pan') && choices.some(([p]) => p === params.get('pan')) ? params.get('pan') : choices[0][0];
  const year = YEARS.includes(params.get('ty')) ? params.get('ty') : '2026-27';
  const isOld = year !== '2026-27';

  const selector = `<form id="f26-form" class="card"><div class="form-grid four">
      <div class="field"><label class="req">PAN</label><select name="pan">${choices.map(([p, label]) => `<option value="${esc(p)}" ${p === pan ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></div>
      <div class="field"><label class="req">Year</label><select name="ty">${YEARS.map((y) => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
      <div class="field full"><div class="toolbar"><button class="btn" type="submit">View statement</button><button class="btn ghost" type="button" data-print-26as>Print statement</button></div></div>
    </div>
    <p class="muted small" style="margin:8px 0 0">Tax year 2026-27 is shown as <b>Form 168</b>; earlier years are shown as <b>Form 26AS</b> with its parts. Both are built from the TDS statements, challans and returns recorded here.</p>
  </form>`;

  const body = `
    <div class="page-head" style="margin-bottom:12px"><div><div class="muted small">Income Tax › Form 168 and Form 26AS</div>
      <h2 style="margin-bottom:4px">Form 168 / 26AS</h2><p>The annual tax statement of a PAN, drawn from what has been filed in your practice books.</p></div>
      <div class="toolbar"><a class="btn ghost" href="#training?tab=tds">TDS / TCS</a><a class="btn ghost" href="#training?tab=itax">Income Tax</a></div></div>
    ${selector}
    ${statementBody(pan, year, isOld)}`;

  return {
    html: trainingShell(params, 'Form 168 / 26AS', body, { active: '26as' }),
    mount(root) {
      const f = $('#f26-form', root);
      if (!f) return;
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = formObject(f);
        go(`#training?tab=26as&pan=${encodeURIComponent(d.pan)}&ty=${d.ty}`);
      });
      f.querySelector('[name=pan]').addEventListener('change', () => f.requestSubmit());
      f.querySelector('[name=ty]').addEventListener('change', () => f.requestSubmit());
      $('[data-print-26as]', root)?.addEventListener('click', () => {
        printView(`Form ${isOld ? '26AS' : '168'} — ${pan} — ${year}`, statementBody(pan, year, isOld));
      });
    },
  };
}
