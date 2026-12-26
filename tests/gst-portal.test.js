import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
};

const { gstDashboardSummary } = await import('../src/training/gst-summary.js');
const store = await import('../src/store.js');
const { gstPortalPage } = await import('../src/training/gstportal.js');
const { gstRetPage } = await import('../src/training/gstreturns.js');
const { gstRegPage } = await import('../src/training/gstreg.js');

const qs = (s) => new URLSearchParams(s);

test('gstDashboardSummary: none, pending and approved states', () => {
  const none = gstDashboardSummary({ company: {}, training: {} });
  assert.equal(none.approved, false);
  assert.equal(none.gstin, '');
  assert.deepEqual(none.pendingApps, []);
  assert.equal(none.returnStatuses.gstr1.status, 'Not started');
  assert.equal(none.returnStatuses.gstr3b.status, 'Not started');
  assert.equal(none.returnStatuses.gstr9.status, 'Not started');
  assert.equal(none.period, '2026-11');

  const pending = gstDashboardSummary({
    company: { gstin: '' },
    training: {
      gstApplications: [{ id: 'g1', tradeName: 'Practice Co', status: 'Pending', trn: 'TRN123', approvalDueAt: 12345 }],
      gstReturns: {},
    },
  });
  assert.equal(pending.approved, false);
  assert.equal(pending.pendingApps.length, 1);
  assert.equal(pending.pendingApps[0].trn, 'TRN123');

  const approved = gstDashboardSummary({
    company: { gstin: '36AAAPA1234A1Z5' },
    training: {
      gstApplications: [{ id: 'g1', tradeName: 'Practice Co', status: 'Approved', gstin: '36AAAPA1234A1Z5', arn: 'AA123' }],
      gstReturns: {
        gstr1: [
          { gstin: '36AAAPA1234A1Z5', fp: '102026', status: 'Filed', arn: 'ARN1', filedOn: '2026-11-10' },
          { gstin: '36AAAPA1234A1Z5', fp: '112026', status: 'Filed', arn: 'ARN2', filedOn: '2026-11-11' },
        ],
        gstr3b: [
          { gstin: '36AAAPA1234A1Z5', fp: '112026', status: 'Draft' },
        ],
        gstr9: [{ gstin: '36AAAPA1234A1Z5', fy: 2025, status: 'Filed', arn: 'ARNA' }],
      },
    },
  });
  assert.equal(approved.approved, true);
  assert.equal(approved.gstin, '36AAAPA1234A1Z5');
  assert.equal(approved.period, '112026');
  assert.equal(approved.returnStatuses.gstr1.status, 'Filed');
  assert.equal(approved.returnStatuses.gstr1.arn, 'ARN2');
  assert.equal(approved.returnStatuses.gstr3b.status, 'Draft');
  // 112026 → FY 2026-27, so FY2025 GSTR-9 is not for this period.
  assert.equal(approved.returnStatuses.gstr9.status, 'Not started');

  const withG9 = gstDashboardSummary({
    company: { gstin: '36AAAPA1234A1Z5' },
    training: { gstReturns: { gstr9: [{ gstin: '36AAAPA1234A1Z5', fy: 2026, status: 'Filed', arn: 'ARN9' }] } },
  }, '042026');
  assert.equal(withG9.returnStatuses.gstr9.status, 'Filed');
  assert.equal(withG9.returnStatuses.gstr9.arn, 'ARN9');
  assert.equal(withG9.returnStatuses.gstr1.status, 'Not started');

  // Malformed input never throws.
  assert.equal(gstDashboardSummary(null).approved, false);
  assert.equal(gstDashboardSummary({ training: { gstReturns: 'x', gstApplications: 'bad' } }).period, '2026-11');
});

test('GST portal dashboard renders inside portalShell with practice labels', () => {
  store.resetAll();
  const page = gstPortalPage(qs(''));
  assert.ok(page && typeof page.html === 'string', 'page route returns { html, mount }');
  assert.equal(typeof page.mount, 'function');
  const html = page.html;
  assert.ok(html.includes('GST — Practice Portal'));
  assert.ok(html.includes('Practice Portal'));
  assert.ok(html.includes('TRAINING ONLY'));
  assert.ok(html.includes('No GSTIN yet'));
  assert.ok(html.includes('Registered business'));
  assert.ok(html.includes('New Registration'));
  assert.ok(html.includes('GSTR-2A / 2B'));
  assert.ok(html.includes('Practice updates'));
  assert.ok(html.includes('Recent activity'));
  assert.ok(html.includes('#training?tab=gstreg'));
  assert.ok(html.includes('#training?tab=gstret'));
  assert.ok(html.includes('#training?tab=gst2'));
  assert.ok(html.includes('#training?tab=labs&cat=GST'));
});

test('GST registration and returns pages are wrapped in the GST portal shell', () => {
  store.resetAll();
  const reg = gstRegPage(qs('tab=gstreg'));
  assert.ok(reg.html.includes('GST — Practice Portal'));
  assert.ok(reg.html.includes('TRAINING ONLY'));
  const ret = gstRetPage(qs('tab=gstret'));
  assert.ok(ret.html.includes('GST — Practice Portal'));
  assert.ok(ret.html.includes('TRAINING ONLY'));
  const gst2 = gstRetPage(qs('tab=gst2'));
  assert.ok(gst2.html.includes('GST — Practice Portal'));
});
