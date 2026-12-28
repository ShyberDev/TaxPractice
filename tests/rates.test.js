import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rates = await import('../src/rates.js');
const calc = await import('../src/calc.js');
const contentMeta = await import('../src/content-meta.js');
const itrCalc = await import('../src/training/itr-calc.js');

const ROOT = new URL('../', import.meta.url);
const read = (rel) => fs.readFileSync(new URL(rel, ROOT), 'utf8');

test('shared rate rows are complete, unique and tied to the content snapshot', () => {
  assert.ok(Array.isArray(rates.RATE_ROWS) && rates.RATE_ROWS.length >= 8);
  const ids = new Set();
  for (const row of rates.RATE_ROWS) {
    assert.ok(row.id && !ids.has(row.id), `rate id must be unique: ${row.id}`);
    ids.add(row.id);
    assert.ok(row.area && row.label, `rate ${row.id} needs an area and label`);
    assert.ok(row.value !== undefined && row.value !== null, `rate ${row.id} needs a value`);
    assert.ok(row.display && row.display.length > 2, `rate ${row.id} needs a display text`);
    assert.ok(row.source && row.source.length > 15, `rate ${row.id} needs a source basis`);
  }
  assert.equal(rates.RATES_REVIEWED_ON, contentMeta.CONTENT_SNAPSHOT.reviewedOn);
  assert.equal(rates.rateById('cess').value, rates.CESS_RATE);
  assert.equal(rates.rateById('missing-rate'), null);
});

test('income tax slabs and rebate figures are consistent', () => {
  const slabs = rates.NEW_REGIME_SLABS;
  assert.equal(slabs[slabs.length - 1][0], Infinity);
  for (let i = 0; i < slabs.length; i += 1) {
    assert.ok(slabs[i][1] >= 0 && slabs[i][1] <= 0.3);
    if (i) {
      assert.ok(slabs[i][0] > slabs[i - 1][0], 'slab limits must increase');
      assert.ok(slabs[i][1] >= slabs[i - 1][1], 'slab rates must not fall');
    }
  }
  assert.equal(rates.oldRegimeSlabs(36)[0][0], 250000);
  assert.equal(rates.oldRegimeSlabs(65)[0][0], 300000);
  assert.equal(rates.oldRegimeSlabs(80)[0][0], 500000);
  assert.equal(rates.STANDARD_DEDUCTION.new, 75000);
  assert.equal(rates.REBATE_87A.new.limit, 1200000);
  assert.equal(rates.REBATE_87A.new.max, 60000);
});

test('study calculators read the shared rate values', () => {
  // Slab tax from the ITR engine follows the shared slabs.
  assert.equal(itrCalc.computeSlabTax(1200000, 36, 'new').slabTax, 60000);
  assert.equal(itrCalc.computeSlabTax(500000, 36, 'old').slabTax, 12500);
  assert.deepEqual(itrCalc.oldSlabs(36), rates.oldRegimeSlabs(36));
  assert.equal(itrCalc.oldSlabs(65)[0][0], 300000);

  // PF and ESI follow the shared payroll figures.
  assert.equal(calc.pfParams('2026-11').ceiling, rates.PF_RATES.ceilingNew);
  assert.equal(calc.pfParams('2026-09').splitSep, true);
  assert.equal(calc.pfParams('2026-08').ceiling, rates.PF_RATES.ceilingOld);
  const atCeiling = calc.computePfEsi({ basic: 21000, month: '2026-11', daysInMonth: 30 });
  assert.equal(atCeiling.esiCovered, true);
  assert.equal(atCeiling.pfWages, 21000);
  const above = calc.computePfEsi({ basic: 21001, month: '2026-11', daysInMonth: 30 });
  assert.equal(above.esiCovered, false);
  const disabled = calc.computePfEsi({ basic: 25000, disability: true, month: '2026-11', daysInMonth: 30 });
  assert.equal(disabled.esiCovered, true);
  assert.equal(disabled.esiCeiling, rates.ESI_RATES.disabilityWageCeiling);
  assert.equal(calc.esiEmployeeShareWaived(rates.ESI_RATES.waiverDailyWage), true);
  assert.equal(calc.esiEmployeeShareWaived(rates.ESI_RATES.waiverDailyWage + 1), false);
});

test('calculators import the shared rates file instead of repeating figures', () => {
  const calcSrc = read('src/calc.js');
  const itrSrc = read('src/training/itr-calc.js');
  assert.match(calcSrc, /from '\.\/rates\.js'/);
  assert.match(calcSrc, /NEW_REGIME_SLABS/);
  assert.match(calcSrc, /PF_RATES/);
  assert.match(calcSrc, /ESI_RATES/);
  assert.match(itrSrc, /from '\.\.\/rates\.js'/);
  assert.match(itrSrc, /REBATE_87A/);
  assert.match(itrSrc, /CESS_RATE/);
});

test('content review is not overdue — update CONTENT_SNAPSHOT.reviewedOn when due', () => {
  const today = new Date().toISOString().slice(0, 10);
  const status = contentMeta.contentReviewStatus(today);
  assert.notEqual(
    status.status,
    'overdue',
    `content review was due on ${status.dueOn}. Update CONTENT_SNAPSHOT.reviewedOn and run the checklist in CONTENT-REVIEW.md.`,
  );
  assert.notEqual(status.status, 'unknown', 'content review date must parse');
});
