import test from 'node:test';
import assert from 'node:assert/strict';

// In-memory localStorage must exist before the store module initialises.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
};

const store = await import('../src/store.js');
const info = await import('../src/backup-info.js');

function fresh() {
  store.resetAll();
  return store.state;
}

test('exportBackup carries schemaVersion and lastBackupAt; recordBackup marks and persists', () => {
  fresh();
  assert.equal(store.state.schemaVersion, store.SCHEMA_VERSION);
  assert.equal(store.state.lastBackupAt, '');
  const parsed = JSON.parse(store.exportBackup());
  assert.equal(parsed.schemaVersion, 2);
  assert.equal(parsed.lastBackupAt, '');
  const stamp = store.recordBackup('2026-12-27T10:00:00.000Z');
  assert.equal(stamp, '2026-12-27T10:00:00.000Z');
  assert.equal(store.state.lastBackupAt, stamp);
  const saved = JSON.parse(globalThis.localStorage.getItem('taxpractice.state.v1'));
  assert.equal(saved.lastBackupAt, stamp);
  store.recordBackup('not-a-date');
  assert.match(store.state.lastBackupAt, /^\d{4}-\d{2}-\d{2}T/);
});

test('importBackup migrates legacy v1 backups without schemaVersion', () => {
  fresh();
  store.state.invoices.push({ id: 'inv_keep', no: 'INV-0001', status: 'Saved' });
  store.state.lastBackupAt = '2026-12-20T10:00:00.000Z';
  const legacy = JSON.parse(store.exportBackup());
  delete legacy.schemaVersion;
  legacy.company.name = 'LEGACY TRADING';
  fresh();
  assert.equal(store.state.company.name, 'SAI TRADING CO');
  store.importBackup(JSON.stringify(legacy));
  assert.equal(store.state.schemaVersion, 2);
  assert.equal(store.state.company.name, 'LEGACY TRADING');
  assert.equal(store.state.invoices[0].id, 'inv_keep');
  assert.equal(store.state.lastBackupAt, '2026-12-20T10:00:00.000Z');
});

test('importBackup refuses backups from a newer format and leaves current data untouched', () => {
  fresh();
  store.state.company.name = 'CURRENT BOOKS';
  store.state.invoices.push({ id: 'current_inv' });
  const newer = JSON.parse(store.exportBackup());
  newer.schemaVersion = 99;
  newer.company.name = 'FUTURE BOOKS';
  assert.throws(() => store.importBackup(JSON.stringify(newer)), /newer format \(v99\).*supports up to v2/i);
  assert.equal(store.state.company.name, 'CURRENT BOOKS');
  assert.equal(store.state.invoices.length, 1);
  assert.equal(store.state.invoices[0].id, 'current_inv');
  assert.equal(store.state.schemaVersion, 2);
});

test('importBackup rejects malformed JSON, arrays, missing company and bad schema versions', () => {
  fresh();
  store.state.company.name = 'KEEP ME';
  const badInputs = [
    ['{oops', /not valid JSON/i],
    ['[]', /Not a valid practice backup/i],
    ['null', /Not a valid practice backup/i],
    ['42', /Not a valid practice backup/i],
    [JSON.stringify({ invoices: [] }), /missing business profile/i],
    [JSON.stringify({ company: [] }), /missing business profile/i],
    [JSON.stringify({ company: {}, schemaVersion: 0 }), /unknown format version/i],
    [JSON.stringify({ company: {}, schemaVersion: 1.5 }), /unknown format version/i],
    [JSON.stringify({ company: {}, schemaVersion: '2' }), /unknown format version/i],
  ];
  for (const [text, pattern] of badInputs) {
    assert.throws(() => store.importBackup(text), pattern, `expected rejection for ${text.slice(0, 40)}`);
    assert.equal(store.state.company.name, 'KEEP ME');
  }
});

test('inspectBackup previews counts and version without mutating current state', () => {
  fresh();
  store.state.company.name = 'CURRENT';
  store.state.invoices.push({ id: 'inv1' }, { id: 'inv2' });
  store.state.training.itrs.push({ id: 'r1', form: 'ITR-1', ay: '2026-27', status: 'Draft' });
  store.state.learn.learned['itr-1'] = '2026-12-27';
  store.state.quiz.answered['q1'] = { chosen: 1, correct: true };
  store.state.gamification.xp = 42;
  const backup = JSON.parse(store.exportBackup());
  backup.schemaVersion = undefined;
  backup.company.name = 'BACKUP BOOKS';
  const preview = store.inspectBackup(JSON.stringify(backup));
  assert.equal(preview.schemaVersion, 1);
  assert.equal(preview.legacy, true);
  assert.equal(preview.student, store.state.session.name);
  assert.equal(preview.counts.invoices, 2);
  assert.equal(preview.counts.itrs, 1);
  assert.equal(preview.counts.guidesStudied, 1);
  assert.equal(preview.counts.quizAnswers, 1);
  assert.equal(preview.counts.xp, 42);
  assert.equal(store.state.company.name, 'CURRENT');

  const v2 = JSON.parse(store.exportBackup());
  const preview2 = store.inspectBackup(JSON.stringify(v2));
  assert.equal(preview2.schemaVersion, 2);
  assert.equal(preview2.legacy, false);
  assert.equal(preview2.counts.invoices, 2);

  const newer = { ...v2, schemaVersion: 5 };
  assert.throws(() => store.inspectBackup(JSON.stringify(newer)), /newer format/i);
});

test('backup-age info and reminder helpers handle never, fresh and stale backups', () => {
  const now = Date.parse('2026-12-27T10:00:00.000Z');
  assert.deepEqual(info.backupAgeInfo('', now), { hasBackup: false, lastAt: '', daysAgo: null, stale: true });
  assert.deepEqual(info.backupAgeInfo('garbage', now), { hasBackup: false, lastAt: '', daysAgo: null, stale: true });
  const freshInfo = info.backupAgeInfo('2026-12-25T10:00:00.000Z', now);
  assert.equal(freshInfo.hasBackup, true);
  assert.equal(freshInfo.daysAgo, 2);
  assert.equal(freshInfo.stale, false);
  const staleInfo = info.backupAgeInfo('2026-12-19T10:00:00.000Z', now);
  assert.equal(staleInfo.daysAgo, 8);
  assert.equal(staleInfo.stale, true);
  const future = info.backupAgeInfo('2026-12-30T10:00:00.000Z', now);
  assert.equal(future.daysAgo, 0);
  assert.equal(future.stale, false);

  assert.equal(info.backupReminder('', { hasRecords: false, nowMs: now }), null);
  const never = info.backupReminder('', { hasRecords: true, nowMs: now });
  assert.equal(never.tone, 'warn');
  assert.match(never.title, /No backup yet/);
  assert.match(never.message, /only in this browser/);
  assert.equal(info.backupReminder('2026-12-25T10:00:00.000Z', { hasRecords: true, nowMs: now }), null);
  const stale = info.backupReminder('2026-12-19T10:00:00.000Z', { hasRecords: true, nowMs: now });
  assert.equal(stale.tone, 'warn');
  assert.match(stale.message, /8 days ago/);
  const custom = info.backupReminder('2026-12-25T10:00:00.000Z', { hasRecords: true, nowMs: now, staleDays: 2 });
  assert.ok(custom && /2 days ago/.test(custom.message));
});

test('byte formatting, storage usage and meter helpers', () => {
  assert.equal(info.formatBytes(0), '0 B');
  assert.equal(info.formatBytes(-5), '0 B');
  assert.equal(info.formatBytes(512), '512 B');
  assert.equal(info.formatBytes(1536), '1.50 KB');
  assert.equal(info.formatBytes(10 * 1024 * 1024), '10.0 MB');
  assert.equal(info.formatBytes(2 * 1024 * 1024 * 1024), '2.00 GB');
  const entries = [
    ['taxpractice.state.v1', 'x'.repeat(100)],
    ['other', 'y'.repeat(1000)],
    ['taxpractice.accounts.v1', 'z'.repeat(200)],
  ];
  // key + value length, times 2 bytes (UTF-16).
  assert.equal(info.storageUsageFromEntries(entries), (('taxpractice.state.v1'.length + 100) + ('taxpractice.accounts.v1'.length + 200)) * 2);
  const map = new Map(entries);
  const fakeStorage = {
    get length() { return [...map.keys()].length; },
    key(i) { return [...map.keys()][i] ?? null; },
    getItem(k) { return map.get(k) ?? null; },
  };
  assert.equal(info.storageUsageBytes(fakeStorage), info.storageUsageFromEntries(entries));
  assert.equal(info.storageUsageBytes(null), 0);
  const meter = info.storageMeterInfo(1024, 1024 * 1024);
  assert.equal(meter.pct, 0.1);
  assert.match(meter.label, /1\.00 KB of about 1\.00 MB/);
  const tiny = info.storageMeterInfo(10, 1024 * 1024);
  assert.equal(tiny.pct, 0);
  assert.equal(tiny.widthPct, 1);
  const noQuota = info.storageMeterInfo(2048);
  assert.equal(noQuota.total, 0);
  assert.match(noQuota.label, /Using 2\.00 KB/);
  const empty = info.storageMeterInfo(null, null);
  assert.equal(empty.used, 0);
  assert.match(empty.label, /Using 0 B/);
});
