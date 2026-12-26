// GST practice portal dashboard and the shared GST portal shell wrapper.
// Practice only: no government emblems, logos or real portal assets.

import { state } from '../store.js';
import { niceDate, fpToISO, monthLabel } from '../calc.js';
import { esc, badge } from '../ui.js';
import { portalShell } from './portal.js';
import { ensureArrays } from './common.js';
import { gstDashboardSummary } from './gst-summary.js';

// Wraps an existing GST training page inside the GST practice portal shell.
// Keeps the page body and its mount handlers unchanged.
export function gstShell(params, title, body, opts = {}) {
  let active = 'returns';
  const tab = params && typeof params.get === 'function' ? params.get('tab') : '';
  const view = params && typeof params.get === 'function' ? params.get('view') : '';
  if (title === 'GST Registration') active = 'registration';
  else if (title === 'GSTR-2A / 2B' || tab === 'gst2' || view === '2a' || view === '2b') active = 'gst2';
  else if (view === 'annual' || tab === 'gstr1' || tab === 'gstr3b') active = 'returns';
  return portalShell({
    portal: 'gst', params, title, body, active, wide: Boolean(opts.wide),
  });
}

function periodLabel(fp) {
  const iso = fpToISO(fp);
  return iso ? monthLabel(iso) : String(fp || '—');
}

export function gstPortalPage(params) {
  ensureArrays();
  const summary = gstDashboardSummary(state, params.get('fp') || '');
  const company = state.company || {};
  const statusClass = (s) => (s === 'Filed' ? 'ok' : s === 'Draft' ? 'warn' : '');
  const retLink = (kind) => {
    const base = `#training?tab=gstret&fp=${encodeURIComponent(summary.period)}`;
    if (kind === 'gstr1') return `${base}&tab=gstr1`;
    if (kind === 'gstr3b') return `${base}&tab=gstr3b`;
    return `#training?tab=gstret&view=annual`;
  };
  const pendingHtml = summary.pendingApps.length
    ? summary.pendingApps.map((p) => `<div class="inline-note warn-note">Registration <b>${esc(p.tradeName || 'Practice business')}</b> is pending auto-approval (30-second countdown). <a href="#training?tab=gstreg&id=${encodeURIComponent(p.id)}">View application →</a></div>`).join('')
    : '';

  const tiles = [
    { label: 'New Registration', desc: 'Apply in Form GST REG-01 (auto-approved in 30 seconds)', href: '#training?tab=gstreg' },
    { label: 'Returns Dashboard', desc: 'Choose the period and file GSTR-1 / GSTR-3B', href: '#training?tab=gstret', needsGstin: true },
    { label: 'GSTR-1', desc: 'Outward supplies — file the statement', href: retLink('gstr1'), needsGstin: true },
    { label: 'GSTR-3B', desc: 'Monthly summary, ITC set-off and payment', href: retLink('gstr3b'), needsGstin: true },
    { label: 'GSTR-9', desc: 'Annual return built from filed returns', href: retLink('gstr9'), needsGstin: true },
    { label: 'GSTR-2A / 2B', desc: 'Auto-drafted ITC statements', href: '#training?tab=gst2', needsGstin: true },
    { label: 'Practice Labs', desc: 'GST workbook, exam problems and registration drill', href: '#training?tab=labs&cat=GST' },
    { label: 'Learning Hub', desc: 'GST study guides', href: '#training?tab=learn&cat=GST' },
  ];
  const tilesHtml = tiles.map((t) => {
    if (t.needsGstin && !summary.approved) {
      return `<div class="portal-tile" aria-disabled="true"><b>${esc(t.label)}</b><span>${esc(t.desc)}</span><span class="small">Needs an approved practice GSTIN — complete registration first.</span><a class="small" href="#training?tab=gstreg">Go to GST Registration →</a></div>`;
    }
    return `<a class="portal-tile" href="${esc(t.href)}"><b>${esc(t.label)}</b><span>${esc(t.desc)}</span></a>`;
  }).join('');

  const statusRow = (label, key, link) => {
    const st = summary.returnStatuses[key];
    return `<tr><td><b>${esc(label)}</b></td><td><span class="portal-status ${statusClass(st.status)}">${esc(st.status)}</span></td><td class="mono small">${esc(st.arn || '—')}</td><td><a class="btn xs ghost" href="${esc(link)}">${st.status === 'Filed' ? 'View' : 'Open'}</a></td></tr>`;
  };
  const pendingActivity = summary.recentApplications.length
    ? summary.recentApplications.map((a) => `<div class="between" style="display:flex;gap:8px;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)">
        <span class="small"><b>${esc(a.tradeName || 'Registration')}</b><br><span class="muted">${esc(a.gstin || a.trn || 'Application')}</span></span>
        <span class="small">${badge(a.status)}${a.id ? ` <a href="#training?tab=gstreg&id=${encodeURIComponent(a.id)}">View</a>` : ''}</span></div>`).join('')
    : '<p class="small muted" style="margin:0">No registration applications yet.</p>';
  const recentReturns = summary.recentReturns.length
    ? summary.recentReturns.slice(0, 6).map((r) => `<tr><td>${esc(r.type)}</td><td>${esc(r.type === 'GSTR-9' ? `FY ${r.fy}-${String((r.fy + 1) % 100).padStart(2, '0')}` : periodLabel(r.fp))}</td><td class="mono small">${esc(r.arn || '—')}</td><td>${esc(niceDate(r.filedOn))}</td></tr>`).join('')
    : '<tr><td colspan="4" class="muted small">No GST returns filed yet.</td></tr>';

  const body = `
    <div class="portal-card" style="margin-top:0">
      <div class="portal-section-title"><h2>Registered business</h2><span class="portal-status ${summary.approved ? 'ok' : 'warn'}">${summary.approved ? 'GSTIN active' : 'No GSTIN yet'}</span></div>
      <div class="kv">
        <span class="k">Trade name</span><span class="v"><b>${esc(company.name || 'Practice business')}</b></span>
        <span class="k">Legal name</span><span class="v">${esc(company.legalName || '—')}</span>
        <span class="k">PAN</span><span class="v mono">${esc(company.pan || '—')}</span>
        <span class="k">State</span><span class="v">${esc(company.state || '—')}</span>
        <span class="k">GSTIN</span><span class="v mono">${esc(summary.gstin || 'Not issued yet')}</span>
      </div>
      ${pendingHtml}
      ${!summary.approved ? '<div class="inline-note warn-note">No approved practice GSTIN yet. Apply in Form GST REG-01 — the practice officer auto-approves in 30 seconds. <a href="#training?tab=gstreg">New Registration →</a></div>' : ''}
      <div class="toolbar" style="margin-top:10px"><a class="btn sm" href="#training?tab=gstreg">${summary.approved ? 'New Registration' : 'Start Registration'}</a><a class="btn sm ghost" href="#training?tab=gstret">GST Returns</a></div>
    </div>

    <div class="portal-card">
      <div class="portal-section-title"><h2>What would you like to do?</h2><span class="muted small">Practice portal</span></div>
      <div class="portal-tile-grid">${tilesHtml}</div>
    </div>

    <div class="portal-card">
      <div class="portal-section-title"><h2>Returns status — ${esc(periodLabel(summary.period))}</h2><a class="small" href="#training?tab=gstret&fp=${encodeURIComponent(summary.period)}">Open Returns Dashboard →</a></div>
      <div class="table-wrap"><table class="itable"><thead><tr><th>Return</th><th>Status</th><th>ARN</th><th></th></tr></thead><tbody>
        ${summary.approved ? statusRow('GSTR-1', 'gstr1', retLink('gstr1')) : '<tr><td colspan="4" class="muted small">Approved GSTIN needed to see return status.</td></tr>'}
        ${summary.approved ? statusRow('GSTR-3B', 'gstr3b', retLink('gstr3b')) : ''}
        ${summary.approved ? statusRow('GSTR-9 (annual)', 'gstr9', retLink('gstr9')) : ''}
      </tbody></table></div>
      <p class="small muted" style="margin:8px 0 0">Practice period: ${esc(periodLabel(summary.period))}. Change the filing period inside GST Returns.</p>
    </div>

    <div class="portal-card">
      <div class="portal-section-title"><h2>Practice updates</h2><span class="muted small">Study notices only</span></div>
      <ul class="small" style="margin:0 0 0 18px;line-height:1.9">
        <li>GSTR-1 is due on the <b>11th</b> of the next month; GSTR-3B is due on the <b>20th</b> (practice calendar).</li>
        <li>GSTR-9 annual return: due date shown as <b>31 December</b> after the financial year (practice calendar).</li>
        <li>Practice labs added: GST workbook, GST exam problems and the GST registration drill — see <a href="#training?tab=labs&cat=GST">Practice Labs</a>.</li>
      </ul>
    </div>

    <div class="portal-card">
      <div class="portal-section-title"><h2>Recent activity</h2><span class="muted small">Registrations and filed returns</span></div>
      <h3 style="margin:4px 0 6px">Registration applications</h3>
      ${pendingActivity}
      <h3 style="margin:12px 0 6px">Filed returns</h3>
      <div class="table-wrap"><table class="itable"><thead><tr><th>Return</th><th>Period</th><th>ARN</th><th>Filed on</th></tr></thead><tbody>${recentReturns}</tbody></table></div>
    </div>`;

  const actions = '<a class="btn sm ghost" href="#training?tab=gstreg">New Registration</a><a class="btn sm" href="#training?tab=gstret">GST Returns</a>';
  return {
    html: portalShell({
      portal: 'gst', params, title: 'GST Portal', eyebrow: 'Dashboard', actions, body, active: 'dashboard',
    }),
    mount() {},
  };
}
