import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
};

const { portalShell, PORTAL_NAV, portalActiveKey } = await import('../src/training/portal.js');

const allowed = new Set([
  '#it-portal', '#it-portal?view=list', '#it-portal?view=pay', '#itr-utility', '#gst-portal', '#training?tab=gstreg', '#training?tab=gstret',
  '#training?tab=gst2', '#training?tab=itax',
  '#training?tab=labs&cat=Income%20Tax', '#training?tab=labs&cat=GST',
]);

test('portalShell renders monogram, Practice Portal label, TRAINING ONLY banner and aria-current', () => {
  for (const portal of ['it', 'gst']) {
    const html = portalShell({ portal, title: 'Practice title', eyebrow: 'Eyebrow', actions: '<a href="#x">Act</a>', body: '<p>Body</p>', active: 'dashboard' });
    assert.ok(html.includes('Practice Portal'));
    assert.ok(html.includes('TRAINING ONLY'));
    assert.ok(html.includes('aria-current="page"'));
    assert.ok(html.includes('portal-mono'));
    assert.ok(html.includes('portal-' + portal));
    assert.ok(html.includes('<h1>Practice title</h1>'));
    assert.ok(html.includes('Body'));
    assert.ok(!/https?:\/\//.test(html));
    assert.ok(!/www\./i.test(html));
  }
  const it = portalShell({ portal: 'it', title: 'T', body: '' });
  assert.ok(it.includes('e-Filing — Practice Portal'));
  assert.ok(it.includes('No taxpayer selected'));
  const gst = portalShell({ portal: 'gst', title: 'T', body: '' });
  assert.ok(gst.includes('GST — Practice Portal'));
  assert.ok(gst.includes('No GSTIN yet'));
});

test('PORTAL_NAV links are hash routes from the allowed set and active keys resolve', () => {
  for (const portal of ['it', 'gst']) {
    assert.ok(PORTAL_NAV[portal].length >= 5);
    for (const item of PORTAL_NAV[portal]) {
      assert.ok(item.key && item.label, 'nav item has key and label');
      assert.ok(item.href.startsWith('#'), `${item.href} must be a hash route`);
      assert.ok(allowed.has(item.href), `${item.href} should be an allowed route`);
      assert.ok(!/https?:\/\/|www\./i.test(item.href));
    }
    assert.ok(portalActiveKey(portal, PORTAL_NAV[portal][0].key));
    assert.equal(portalActiveKey(portal, 'unknown-key'), '');
  }
});
