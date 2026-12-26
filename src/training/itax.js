import { state } from '../store.js';
import { computeItr, fmtINR, niceDate } from '../calc.js';
import { esc, $, $$, badge, table, toast } from '../ui.js';
import { portalShell } from './portal.js';
import { trainingShell, ensureArrays, refresh } from './common.js';
import {
  itrFilePage, openRegisterModal, openWhichItrModal, openEpayPage, openNewItrModal,
  mountEpay, openEpayModal, taxpayerName, taxpayerKindLabel,
} from './itrfile.js';
import { computeItrReturn } from './itr-calc.js';

ensureArrays();

function draftPayable(itr) {
  if (itr.status === 'Filed') return { payable: 0, refund: 0, errors: 0, warnings: 0 };
  try {
    if (itr.data && typeof itr.data === 'object') {
      const comp = computeItrReturn(itr.form || 'ITR-1', itr.data, { allowInterest: false });
      return { payable: comp.payable || 0, refund: comp.refund || 0, errors: comp.errors.length, warnings: comp.warnings.length };
    }
    const res = computeItr({ ...(itr.income || {}), age: itr.income?.age ?? 36 });
    const r = res[itr.regime === 'old' ? 'old' : 'new'];
    return { payable: r.payable || 0, refund: r.refund || 0, errors: 0, warnings: 0 };
  } catch {
    return { payable: 0, refund: 0, errors: 0, warnings: 0 };
  }
}

function dashboard(params) {
  const t = ensureArrays();
  const tps = t.taxpayers;
  const itrs = t.itrs;
  const filed = itrs.filter((r) => r.status === 'Filed');
  const drafts = itrs.filter((r) => r.status !== 'Filed');
  const challans = t.itrChallans;
  const attention = drafts.map((r) => ({ itr: r, ...draftPayable(r) }));
  const payableCount = attention.filter((a) => a.payable > 0.004).length;
  const errorsCount = attention.filter((a) => a.errors > 0).length;

  const tpRows = tps.map((tp) => [
    `<span class="mono">${esc(tp.pan)}</span>`, esc(taxpayerName(tp)), esc(taxpayerKindLabel(tp)),
    esc(tp.email), esc(tp.mobile), niceDate(tp.createdOn),
    `<button class="btn xs ghost" data-file-for="${esc(tp.pan)}">File ITR</button>`,
  ]);
  const itrRows = itrs.map((r) => {
    const done = r.status === 'Filed';
    const action = done
      ? `<a class="btn xs ghost" href="#it-portal?view=view&r=${esc(r.id)}">View</a>`
      : `<a class="btn xs ghost" href="#itr-utility?r=${esc(r.id)}">Continue</a>`;
    return [
      `<b>${esc(r.form)}</b>`, `<span class="mono">${esc(r.pan)}</span><br><span class="muted small">${esc(r.name || '')}</span>`,
      esc(r.ay), r.status === 'Filed' ? badge('Filed') : badge('Draft'),
      r.filedOn ? niceDate(r.filedOn) : '—', `<span class="mono small">${esc(r.ack || '—')}</span>`, action,
    ];
  });
  const chRows = challans.slice().reverse().map((c) => [
    esc(c.pan), esc(c.ay), esc((c.kind || '').replace(/ \(.*/, '')), fmtINR(c.total),
    `<span class="mono small">${esc(c.challanNo)}</span>`, niceDate(c.paidOn),
  ]);

  const attentionHtml = (tps.length || itrs.length)
    ? `<div class="portal-card">
        <div class="portal-section-title"><h2>Pending actions</h2><span class="muted small">At a glance</span></div>
        <div class="portal-tile-grid">
          <div class="portal-tile"><b>${drafts.length} draft${drafts.length === 1 ? '' : 's'}</b><span>Continue where you left off</span></div>
          <div class="portal-tile"><b>${payableCount} awaiting payment</b><span>Drafts with tax payable</span></div>
          <div class="portal-tile"><b>${errorsCount} need details</b><span>Drafts with validation errors</span></div>
          <div class="portal-tile"><b>${filed.length} filed</b><span>Practice acknowledgements ready</span></div>
        </div>
      </div>`
    : `<div class="portal-card portal-empty">
        <b>Welcome to the Income Tax practice portal.</b>
        <p class="small muted" style="margin:6px 0 10px">Register a taxpayer or open a practice sample to start. Nothing here is filed with the Income Tax Department.</p>
        <div class="toolbar" style="justify-content:center">
          <button class="btn" data-reg-tp>Register Taxpayer</button>
          <a class="btn ghost" href="#itr-utility">Open ITR Utility</a>
        </div>
      </div>`;

  const body = `
    <div class="portal-card" style="margin-top:0">
      <div class="card-title-row"><h2>What would you like to do?</h2><span class="muted small">Practice portal</span></div>
      <div class="portal-tile-grid">
        <button class="portal-tile" data-reg-tp type="button"><b>Register Taxpayer</b><span>Individual, HUF, firm, LLP, company or trust</span></button>
        <a class="portal-tile" href="#it-portal?view=list"><b>File Income Tax Return</b><span>Choose ITR-1 to ITR-7 and start a draft</span></a>
        <a class="portal-tile" href="#itr-utility"><b>ITR Utility</b><span>Schema-driven form with live computation</span></a>
        <a class="portal-tile" href="#it-portal?view=pay"><b>e-Pay Tax</b><span>Practice challan ITNS 280</span></a>
        <button class="portal-tile" data-which-itr type="button"><b>Which ITR Form?</b><span>Guided helper for ITR-1 to ITR-7</span></button>
        <a class="portal-tile" href="#it-portal?view=list"><b>View Returns</b><span>Drafts and filed practice returns</span></a>
      </div>
    </div>
    ${attentionHtml}
    <div class="portal-card">
      <div class="portal-section-title"><h2>Registered taxpayers</h2><span class="muted small">${tps.length} PAN${tps.length === 1 ? '' : 's'}</span></div>
      ${table(['PAN', 'Name / Entity', 'Type', 'Email', 'Mobile', 'Registered on', ''], tpRows, 'No taxpayers yet. Press “Register Taxpayer” to add one.')}
    </div>
    <div class="portal-card">
      <div class="portal-section-title"><h2>Income Tax Returns</h2><a class="small" href="#it-portal?view=list">Open returns →</a></div>
      ${table(['Form', 'PAN / Name', 'A.Y.', 'Status', 'Filed on', 'Acknowledgement', ''], itrRows, 'No returns prepared yet. Register a taxpayer, then File Income Tax Return.')}
    </div>
    ${challans.length ? `<div class="portal-card"><div class="portal-section-title"><h2>Challans paid</h2><a class="small" href="#it-portal?view=pay">e-Pay Tax →</a></div>
      ${table(['PAN', 'A.Y.', 'Nature', 'Amount', 'Challan No.', 'Paid on'], chRows)}</div>` : ''}
    <div class="portal-card">
      <div class="portal-section-title"><h2>Practice &amp; learn</h2><span class="muted small">Study material</span></div>
      <div class="portal-tile-grid">
        <a class="portal-tile" href="#training?tab=learn&topic=itr-choose"><b>Which ITR form? — guide</b><span>ITR-1 to ITR-7 conditions</span></a>
        <a class="portal-tile" href="#training?tab=learn&topic=itr-1"><b>ITR-1 guide</b><span>Salary, house property and other sources</span></a>
        <a class="portal-tile" href="#training?tab=labs&lab=itr1-cases"><b>ITR-1 case lab</b><span>Five fictional case files</span></a>
        <a class="portal-tile" href="#training?tab=quiz&paper=itr-forms-20"><b>ITR forms questions</b><span>20-question practice paper</span></a>
        <a class="portal-tile" href="#training?tab=quiz&paper=salaried-20"><b>Salaried questions</b><span>20-question practice paper</span></a>
      </div>
      <p class="muted small" style="margin:10px 0 0">Training only: nothing is sent to the e-filing portal. Slabs, rebate, interest and rounding are practice rules — verify against the current Act and portal before any real filing.</p>
    </div>`;

  const actions = `<button class="btn ghost" data-which-itr>Which ITR form?</button><button class="btn" data-reg-tp>Register Taxpayer</button>`;
  return portalShell({ portal: 'it', params, title: 'Income Tax Portal', eyebrow: 'e-File › Dashboard', actions, body });
}

export function itaxPage(params) {
  ensureArrays();
  const view = params.get('view') || '';
  if (view === 'pay') {
    return { html: openEpayPage(params), mount: (root) => mountEpay(root, params) };
  }
  if (view === 'list' || view === 'file' || view === 'view' || view === 'review') {
    return itrFilePage(params);
  }
  const html = dashboard(params);
  return {
    html,
    mount(root) {
      $$('[data-reg-tp]', root).forEach((b) => b.addEventListener('click', () => openRegisterModal()));
      $$('[data-which-itr]', root).forEach((b) => b.addEventListener('click', openWhichItrModal));
      $$('[data-file-for]', root).forEach((b) => b.addEventListener('click', () => {
        const tp = (state.training.taxpayers || []).find((x) => x.pan === b.dataset.fileFor);
        if (tp) openNewItrModal(tp);
      }));
    },
  };
}
