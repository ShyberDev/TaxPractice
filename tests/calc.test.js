import test from 'node:test';
import assert from 'node:assert/strict';
import {
  gstSplit, invoiceTotals, gst3bLateFee, computeItr, computeTds, tdsInterest,
  tdsLateFee, computePfEsi, ageingBuckets, monthsLate, gstDueDate, gst3bInterest,
  tdsQuarterDueDate, fastDsPayable, fastDsLateInterest, fpLabel,
} from '../src/calc.js';

test('GST split intra-state and inter-state', () => {
  const intra = gstSplit(100000, 18, true);
  assert.equal(intra.cgst, 9000);
  assert.equal(intra.sgst, 9000);
  assert.equal(intra.igst, 0);
  assert.equal(intra.total, 118000);
  const inter = gstSplit(100000, 18, false);
  assert.equal(inter.igst, 18000);
  assert.equal(inter.cgst, 0);
  assert.equal(inter.total, 118000);
});

test('Invoice totals with two lines', () => {
  const t = invoiceTotals([
    { qty: 2, rate: 5000, gstRate: 18, discount: 0 },
    { qty: 1, rate: 1000, gstRate: 5, discount: 0 },
  ], { sameState: true });
  assert.equal(t.taxable, 11000);
  assert.equal(t.cgst, 925);
  assert.equal(t.sgst, 925);
  assert.equal(t.total, 12850);
});

test('GSTR-3B nil late fee matches observed Rs 80 on 4 days late', () => {
  const f = gst3bLateFee('2026-12-20', '2026-12-24', { nil: true });
  assert.equal(f.days, 4);
  assert.equal(f.cgst, 40);
  assert.equal(f.sgst, 40);
  assert.equal(f.total, 80);
});

test('ITR dual-regime example matches observed reference values', () => {
  const r = computeItr({
    grossSalary: 1200000,
    savingsInterest: 5000,
    age: 36,
  });
  assert.equal(r.new.grossTotalIncome, 1130000);
  assert.equal(r.new.stdDeduction, 75000);
  assert.equal(r.new.taxBeforeRebate, 53000);
  assert.equal(r.new.rebate, 53000);
  assert.equal(r.new.totalTax, 0);
  assert.equal(r.new.payable, 0);

  assert.equal(r.old.grossTotalIncome, 1156000 - 1000); // 11,55,000 after std deduction shown by app
  assert.equal(r.old.grossTotalIncome, 1155000);
  assert.equal(r.old.stdDeduction, 50000);
  assert.equal(r.old.deductions, 5000);
  assert.equal(r.old.totalIncome, 1150000);
  assert.equal(r.old.taxBeforeRebate, 157500);
  assert.equal(r.old.cess, 6300);
  assert.equal(r.old.totalTax, 163800);
  assert.equal(r.old.interest234B, 6550);
  assert.equal(r.old.payable, 170350);
  assert.equal(r.lower, 'new');
});

test('ITR old-regime 87A rebate up to Rs 5 lakh', () => {
  const r = computeItr({ grossSalary: 600000, age: 30 });
  assert.equal(r.old.totalIncome, 550000);
  assert.equal(r.old.taxBeforeRebate, 22500);
  assert.equal(r.old.rebate, 0);
});

test('TDS professional fees 10% and no-PAN 20%', () => {
  assert.equal(computeTds(100000, '1027').tax, 10000);
  assert.equal(computeTds(100000, '1027', { noPan: true }).tax, 20000);
  assert.equal(computeTds(100000, '1023').tax, 1000);
});

test('TDS interest and late fee match observed Rs 750 and Rs 10,000', () => {
  assert.equal(monthsLate('2026-08-10', '2026-12-24'), 5);
  const int = tdsInterest(10000, '2026-08-10', '2026-12-24');
  assert.equal(int.months, 5);
  assert.equal(int.interest, 750);
  const fee = tdsLateFee(10000, '2026-10-31', '2026-12-24');
  assert.equal(fee.fee, 10000);
  assert.ok(fee.days >= 54);
});

test('PF / ESI salary calculation matches observed Rs 25,000 wages example', () => {
  const r = computePfEsi({
    basic: 20000, hra: 8000, conveyance: 2000, special: 5000,
    salaryMonth: '2026-11', month: '2026-11',
  });
  assert.equal(r.pay, 35000);
  assert.equal(r.wages, 25000);
  assert.equal(r.pfWages, 25000);
  assert.equal(r.employeeEpf, 3000);
  assert.equal(r.employerEps, 2083);
  assert.equal(r.employerEpf, 917);
  assert.equal(r.edli, 125);
  assert.equal(r.admin, 125);
  assert.equal(r.esiCovered, false);
  assert.equal(r.netPay, 32000);
  assert.equal(r.employerCost, 38250);
});

test('PF ECR example with admin minimum Rs 500 and ESI coverage', () => {
  const r = computePfEsi({
    basic: 18000, hra: 6000, conveyance: 1000, special: 2000,
    month: '2026-11', applyAdminMinimum: true,
  });
  assert.equal(r.pay, 27000);
  assert.equal(r.wages, 20000);
  assert.equal(r.employeeEpf, 2400);
  assert.equal(r.employerEps, 1666);
  assert.equal(r.employerEpf, 734);
  assert.equal(r.edli, 100);
  assert.equal(r.admin, 500);
  assert.equal(r.pfTotal, 5400);
  assert.equal(r.esiCovered, true);
  assert.equal(r.esiEmployee, 150);
  assert.equal(r.esiEmployer, 650);
  assert.equal(r.esiTotal, 800);
  assert.equal(r.dueDate, '2026-12-15');
});

test('PF ceiling for old month and ESI disabled person ceiling', () => {
  const old = computePfEsi({ basic: 15000, month: '2026-08' });
  assert.equal(old.ceiling, 15000);
  assert.equal(old.employeeEpf, 1800);
  assert.equal(old.employerEps, 1250);
  assert.equal(old.employerEpf, 550);
  assert.equal(old.edli, 75);
  const disabled = computePfEsi({ basic: 24000, month: '2026-11', disability: true });
  assert.equal(disabled.esiCovered, true);
  assert.equal(disabled.esiCeiling, 25000);
});

test('Ageing buckets for credit invoices', () => {
  const b = ageingBuckets([
    { paymentMode: 'Credit', total: 11800, paid: 0, date: '2026-10-01', dueDate: '2026-10-31', status: 'Saved' },
    { paymentMode: 'Cash', total: 5000, paid: 0, date: '2026-12-01', status: 'Saved' },
  ], '2026-12-24');
  assert.equal(b.count, 1);
  assert.equal(b.b60, 11800);
  assert.equal(b.total, 11800);
});

test('ITR business and capital gains income are included in GTI', () => {
  const r = computeItr({ grossSalary: 0, businessIncome: 800000, capitalGains: 100000, otherIncome: 0 });
  assert.equal(r.new.grossTotalIncome, 900000);
  assert.equal(r.new.businessIncome, 800000);
  assert.equal(r.new.capitalGains, 100000);
  assert.equal(r.new.stdDeduction, 0);
});

test('GST due dates and period labels', () => {
  assert.equal(gstDueDate('112026', 'gstr1'), '2026-12-11');
  assert.equal(gstDueDate('112026', 'gstr3b'), '2026-12-20');
  assert.equal(fpLabel('112026'), 'November 2026');
  const int = gst3bInterest(10000, '2026-12-20', '2026-12-30');
  assert.equal(int.days, 10);
  assert.equal(int.interest, 49.32);
});

test('TDS quarter due dates for tax year 2026-27', () => {
  assert.equal(tdsQuarterDueDate('2026-27', 'Q1'), '2026-07-31');
  assert.equal(tdsQuarterDueDate('2026-27', 'Q2'), '2026-10-31');
  assert.equal(tdsQuarterDueDate('2026-27', 'Q3'), '2027-01-31');
  assert.equal(tdsQuarterDueDate('2026-27', 'Q4'), '2027-05-31');
});

test('FAST-DS 2026 computes 60% for Type 1/2 and Rs 1 lakh fee for Type 3/4', () => {
  const a = fastDsPayable([{ type: 1, value: 5000000 }]);
  assert.equal(a.tax, 1500000);
  assert.equal(a.equalAmount, 1500000);
  assert.equal(a.fee, 0);
  assert.equal(a.total, 3000000);
  assert.equal(a.withinLimits, true);

  const b = fastDsPayable([{ type: 3, value: 2500000 }, { type: 4, value: 1000000 }]);
  assert.equal(b.tax, 0);
  assert.equal(b.fee, 100000);
  assert.equal(b.total, 100000);
  assert.equal(b.withinLimits, true);

  const c = fastDsPayable([{ type: 1, value: 6000000 }, { type: 2, value: 5000000 }]);
  assert.equal(c.exceedsSl1, true);
  assert.equal(c.withinLimits, false);

  const late = fastDsLateInterest(100000, '2027-03-31', '2027-05-05');
  assert.equal(late.months, 2);
  assert.equal(late.interest, 2000);
});
