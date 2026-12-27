import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const meta = await import('../src/content-meta.js');
const ROOT = new URL('../', import.meta.url);
const read = (rel) => fs.readFileSync(new URL(rel, ROOT), 'utf8');

test('content snapshot has valid dates, review cycle and public changelog', () => {
  const s = meta.CONTENT_SNAPSHOT;
  assert.match(s.reviewedOn, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(s.snapshotDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(s.assessmentYear && s.financialYear && s.taxYearLabel);
  assert.ok(Number.isInteger(s.reviewCycleDays) && s.reviewCycleDays >= 365);
  assert.ok(Array.isArray(meta.CONTENT_CHANGELOG) && meta.CONTENT_CHANGELOG.length >= 3);
  const versions = new Set();
  for (const c of meta.CONTENT_CHANGELOG) {
    assert.match(c.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(c.version && !versions.has(c.version), `duplicate changelog version ${c.version}`);
    versions.add(c.version);
    assert.ok(c.title.length > 10 && c.details.length > 30);
    assert.ok(Array.isArray(c.areas) && c.areas.length >= 1);
  }
  const dates = meta.CONTENT_CHANGELOG.map((c) => c.date);
  assert.deepEqual(dates, [...dates].sort().reverse(), 'changelog should be newest first');
  assert.ok(dates[0] <= s.reviewedOn, 'snapshot review date should not precede the latest entry');
  assert.ok(Array.isArray(meta.CONTENT_REVIEW_CHECKLIST) && meta.CONTENT_REVIEW_CHECKLIST.length >= 6);
});

test('content review status computes current, due-soon and overdue states', () => {
  const snap = { reviewedOn: '2026-12-27', reviewCycleDays: 365 };
  assert.equal(meta.addDaysISO('2026-12-27', 365), '2027-12-27');
  assert.equal(meta.formatContentDate('2026-12-27'), '27 Dec 2026');
  const current = meta.contentReviewStatus('2027-06-01', snap);
  assert.equal(current.status, 'current');
  assert.equal(current.dueOn, '2027-12-27');
  assert.equal(current.daysUntilDue, 209);
  assert.equal(meta.contentReviewStatus('2027-12-10', snap).status, 'due-soon');
  assert.equal(meta.contentReviewStatus('2027-12-27', snap).status, 'due-soon');
  const overdue = meta.contentReviewStatus('2028-01-05', snap);
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.label, 'Review overdue');
  const unknown = meta.contentReviewStatus('not-a-date', snap);
  assert.equal(unknown.status, 'unknown');
  assert.equal(meta.contentReviewStatus('2026-12-27', snap).status, 'current');
  assert.equal(meta.contentReviewStatus('2027-12-20', snap).status, 'due-soon');
});

test('content meta line and badge expose reviewed date and status', () => {
  const line = meta.contentMetaLine();
  assert.match(line, /Content snapshot TY 2026-27/);
  assert.match(line, /Last reviewed 27 Dec 2026/);
  assert.match(line, /Next review 27 Dec 2027/);
  const html = meta.contentMetaHtml('2027-06-01');
  assert.match(html, /data-review-status="current"/);
  assert.match(html, /Current snapshot/);
  assert.match(meta.contentMetaHtml('2028-02-01'), /data-review-status="overdue"/);
  assert.match(meta.contentMetaHtml('2028-02-01'), /Review overdue/);
  assert.equal(meta.latestChangelog(2).length, 2);
  assert.equal(meta.latestChangelog(0).length, 1);
});

test('Right to Know, Learning and Help pages render content snapshot metadata', () => {
  for (const file of ['src/training/right-to-know.js', 'src/training/learning.js', 'src/accounting.js']) {
    const text = read(file);
    assert.match(text, /contentMetaHtml/, `${file} should render the shared content metadata`);
    assert.match(text, /data-content-meta/, `${file} should mark the content metadata block`);
  }
  const rtk = read('src/training/right-to-know.js');
  assert.match(rtk, /Content snapshot|contentMetaHtml/);
  const learning = read('src/training/learning.js');
  assert.match(learning, /data-content-meta/);
});

test('CONTENT-REVIEW.md documents the snapshot, checklist, changelog and annual process', () => {
  const doc = read('CONTENT-REVIEW.md');
  assert.match(doc, /TRAINING ONLY/);
  assert.match(doc, /27 Dec 2026/);
  assert.match(doc, /Annual review process/i);
  assert.match(doc, /CONTENT-SNAPSHOT|Content snapshot/i);
  assert.match(doc, new RegExp(meta.CONTENT_SNAPSHOT.reviewedOn));
  for (const item of meta.CONTENT_REVIEW_CHECKLIST) {
    assert.ok(doc.includes(item), `CONTENT-REVIEW.md should include checklist item: ${item.slice(0, 42)}…`);
  }
  for (const c of meta.CONTENT_CHANGELOG) {
    assert.ok(doc.includes(c.title), `CONTENT-REVIEW.md should include changelog entry ${c.version}`);
  }
  assert.match(doc, /Right to Know/);
  assert.match(doc, /Learning Hub/);
  const banned = [/cadurganjali/i, /durganjali/i, /balusu/i, /whatsapp/i, /wa\.me/i, /9014644586/, /@gmail\.com/i, /https?:\/\//i, /www\./i, /google\s+drive/i];
  for (const re of banned) assert.ok(!re.test(doc), `CONTENT-REVIEW.md contains banned reference ${re}`);
});
