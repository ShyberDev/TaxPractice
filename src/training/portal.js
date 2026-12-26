// Practice portal shell for the Income Tax e-Filing and GST portal pages.
// This is a training-only wrapper: no government emblems, logos or real portal
// assets are used. Monograms are text only ("IT", "GST").

import { state } from '../store.js';
import { esc } from '../ui.js';
import { TRAINING_BANNER } from './common.js';

export const PORTAL_NAV = {
  it: [
    { key: 'dashboard', label: 'Dashboard', href: '#it-portal' },
    { key: 'list', label: 'File Returns', href: '#it-portal?view=list' },
    { key: 'pay', label: 'e-Pay Tax', href: '#it-portal?view=pay' },
    { key: 'utility', label: 'ITR Utility', href: '#itr-utility' },
    { key: 'learn', label: 'Practice & Learn', href: '#training?tab=labs&cat=Income%20Tax' },
  ],
  gst: [
    { key: 'dashboard', label: 'Dashboard', href: '#gst-portal' },
    { key: 'registration', label: 'Registration', href: '#training?tab=gstreg' },
    { key: 'returns', label: 'Returns', href: '#training?tab=gstret' },
    { key: 'gst2', label: 'GSTR-2A / 2B', href: '#training?tab=gst2' },
    { key: 'learn', label: 'Practice & Learn', href: '#training?tab=labs&cat=GST' },
  ],
};

const PORTAL_META = {
  it: {
    mono: 'IT',
    title: 'e-Filing — Practice Portal',
    navLabel: 'Income Tax practice portal navigation',
  },
  gst: {
    mono: 'GST',
    title: 'GST — Practice Portal',
    navLabel: 'GST practice portal navigation',
  },
};

function taxpayerLabel() {
  const tps = Array.isArray(state.training?.taxpayers) ? state.training.taxpayers : [];
  if (!tps.length) return 'No taxpayer selected';
  const tp = tps[0];
  const name = tp.entityName || `${tp.firstName || ''} ${tp.lastName || ''}`.trim() || tp.name || '';
  return `${tp.pan || '—'}${name ? ` — ${name}` : ''}`;
}

function approvedGstinLabel() {
  const apps = Array.isArray(state.training?.gstApplications) ? state.training.gstApplications : [];
  const app = apps.find((a) => a.gstin && a.status === 'Approved' && !a.cancelled);
  if (app) return app.gstin;
  if (state.company?.gstin) return state.company.gstin;
  return 'No GSTIN yet';
}

function sessionChip(portal) {
  if (portal === 'gst') return `GSTIN: ${approvedGstinLabel()}`;
  return `Taxpayer: ${taxpayerLabel()}`;
}

function monogramInner(meta) {
  // Text monogram built as plain elements; avoids any logo/emblem imagery.
  if (meta.mono === 'IT') return '<span class="portal-mono-it">I</span><span class="portal-mono-it">T</span>';
  return '<span class="portal-mono-gst">G</span><span class="portal-mono-gst">S</span><span class="portal-mono-gst">T</span>';
}

export function portalShell({
  portal = 'it', params = null, title = '', eyebrow = '', actions = '', body = '', wide = false, active = '',
} = {}) {
  const kind = portal === 'gst' ? 'gst' : 'it';
  const meta = PORTAL_META[kind];
  const nav = PORTAL_NAV[kind] || [];
  const activeKey = active || (kind === 'it' ? 'dashboard' : 'dashboard');
  const navHtml = nav.map((item) => `<a class="portal-nav-link ${item.key === activeKey ? 'active' : ''}" href="${esc(item.href)}" ${item.key === activeKey ? 'aria-current="page"' : ''}>${esc(item.label)}</a>`).join('');
  const eyebrowHtml = eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : '';
  return `<div class="portal-wrap portal-${kind} portal-shell">
    <header class="portal-masthead">
      <div class="portal-brand">
        <span class="portal-mono" aria-hidden="true">${monogramInner(meta)}</span>
        <div class="portal-brand-text">
          <b class="portal-title">${esc(meta.title)}</b>
          <span class="portal-practice-badge">Practice Portal</span>
        </div>
      </div>
      <div class="portal-chip" title="Session context">${esc(sessionChip(kind))}</div>
    </header>
    <nav class="portal-nav" aria-label="${esc(meta.navLabel)}">${navHtml}</nav>
    <div class="training-banner" role="note"><b>TRAINING ONLY.</b> ${esc(TRAINING_BANNER.replace('TRAINING ONLY. ', ''))}</div>
    <div class="portal-page-head page-head">
      <div>${eyebrowHtml}<h1>${esc(title)}</h1></div>
      ${actions ? `<div class="toolbar">${actions}</div>` : ''}
    </div>
    <div class="portal-body ${wide ? 'training-wide' : ''}">${body}</div>
  </div>`;
}

export function portalActiveKey(portal, value) {
  const nav = PORTAL_NAV[portal === 'gst' ? 'gst' : 'it'] || [];
  return nav.some((n) => n.key === value) ? value : '';
}
