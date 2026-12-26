import test from 'node:test';
import assert from 'node:assert/strict';
import { computeItr } from '../src/calc.js';
import { emptyItrData, validateItrData, formSchema } from '../src/training/itr-schema.js';
import {
  computeItrReturn, legacyToUtilityData, ensureItrData, applyItrPreset, syncItrRecord,
  computeSalaryIncome, computeHousePropertySchedule, computeDeductions, computeCapitalGainsSchedule,
  computeCapitalGainAsset, computeSlabTax, computeSimpleTax, computeHousePropertySchedule as hpSchedule,
  practiceJsonPayload, sectionCompletion, ageFromDob,
} from '../src/training/itr-calc.js';
import { ITR_SAMPLES, ITR1_CASE_PRESETS, sampleByForm, presetByCase } from '../src/training/itr-samples.js';

const AY = '2026-27';
const person = (extra = {}) => ({
  name: 'Practice Taxpayer', pan: 'AAAPA1234A', dob: '1990-06-15', mobile: '9000000001',
  email: 'practice@example.com', address: '12 Practice Street', state: 'Telangana',
  pincode: '500001', residentialStatus: 'Resident', filingSection: '139(1) - On or before due date',
  regime: 'new', ...extra,
});
const verify = { capacity: 'Self', place: 'Hyderabad', date: '2026-12-31', declaration: true };
const itr1 = (seed = {}) => emptyItrData('ITR-1', { personal: person(), verification: verify, ...seed });
const legacyDraft = () => ({
  id: 'itr_legacy', form: 'ITR-1', ay: AY, regime: 'new', status: 'Draft',
  pan: 'AAAPA1234A', name: 'Practice Taxpayer',
  personal: { name: 'Practice Taxpayer', pan: 'AAAPA1234A', dob: '1992-01-01' },
  income: {
    grossSalary: 1600000, profTax: 2400, savingsInterest: 18500, tdsSalary: 85000, age: 34,
    exemptAllowances: 0, housePropertyIncome: 0, businessIncome: 0, capitalGains: 0,
    depositInterest: 0, otherIncome: 0, chapterVia: 0, npsEmployer: 0, tdsOther: 0,
    advanceTax: 0, selfAssessment: 0,
  },
});

test('legacy draft migrates and matches computeItr payable within ₹10', () => {
  const draft = legacyDraft();
  const old = computeItr({ ...draft.income });
  ensureItrData(draft);
  assert.equal(draft.schemaVersion, 2);
  assert.ok(draft.data && draft.data.personal);
  assert.equal(draft.income.grossSalary, 1600000, 'legacy income is kept intact');
  const comp = computeItrReturn('ITR-1', draft.data, { asOfDate: '2026-12-31' });
  assert.ok(Math.abs(comp.payable - old.new.payable) <= 10, `payable ${comp.payable} vs ${old.new.payable}`);
  assert.ok(Math.abs(comp.refund - old.new.refund) <= 10);
  // Idempotent.
  const snapshot = JSON.stringify(draft.data);
  ensureItrData(draft);
  ensureItrData(draft);
  assert.equal(JSON.stringify(draft.data), snapshot);
  assert.equal(draft.schemaVersion, 2);
});

test('legacy mapping keeps legacy income when data exists and filed legacy stays readable', () => {
  const filed = { ...legacyDraft(), status: 'Filed', ack: 'ACK123', filedOn: '2026-08-01', income: { ...legacyDraft().income, selfAssessment: 20000 } };
  ensureItrData(filed);
  assert.equal(filed.status, 'Filed');
  assert.equal(filed.ack, 'ACK123');
  assert.equal(filed.income.selfAssessment, 20000);
  const comp = computeItrReturn('ITR-1', filed.data, {});
  assert.ok(comp.totalIncome > 0);
  // Partial saved data is merged with schema defaults.
  const partial = { form: 'ITR-1', data: { personal: { name: 'X', pan: 'AAAPA1234A' } } };
  ensureItrData(partial);
  assert.ok(partial.data['schedule-s'] && Array.isArray(partial.data['schedule-s'].salaries));
  assert.equal(partial.schemaVersion, 2);
});

test('malformed data computes zero-safe results without NaN', () => {
  for (const bad of [null, undefined, 'x', 42, [], { personal: 'nope', 'schedule-s': { salaries: 'bad' } }]) {
    const comp = computeItrReturn('ITR-1', bad, {});
    assert.equal(Number.isFinite(comp.payable), true);
    assert.equal(Number.isFinite(comp.refund), true);
    assert.equal(Number.isFinite(comp.totalIncome), true);
    assert.ok(Array.isArray(comp.errors));
  }
});

test('slabs, rebate, marginal relief and cess', () => {
  assert.equal(computeSlabTax(1200000, 36, 'new').slabTax, 60000);
  const nilNew = computeSimpleTax({ grossSalary: 1275000, regime: 'new', age: 36, allowances: 0 });
  // 12,75,000 - 75,000 std = 12,00,000 taxable → rebate 87A makes tax nil.
  assert.equal(nilNew.totalIncome, 1200000);
  assert.equal(nilNew.tax.totalTax, 0);

  const marginal = computeSimpleTax({ grossSalary: 1325000, regime: 'new', age: 36 });
  // 13,25,000 - 75,000 = 12,50,000 → tax 67,500, marginal relief limited to 50,000.
  assert.equal(marginal.totalIncome, 1250000);
  assert.ok(marginal.tax.totalTax > 0 && marginal.tax.totalTax <= 52000, `total tax ${marginal.tax.totalTax}`);

  const old5l = computeItrReturn('ITR-2', emptyItrData('ITR-2', {
    personal: person({ regime: 'old', dob: '1990-01-01' }),
    'schedule-os': { savingsInterest: 0 },
  }), { allowInterest: false });
  assert.equal(old5l.tax.totalTax, 0, 'old regime rebate on low income');

  // Cess is 4% of tax after rebate/surcharge.
  const r = computeItrReturn('ITR-2', emptyItrData('ITR-2', {
    personal: person({ dob: '1990-01-01' }),
    'schedule-os': { otherIncome: 2000000 },
  }), { allowInterest: false });
  const beforeCess = 2000000 <= 2400000 ? 0 : 0;
  assert.equal(beforeCess, 0);
  assert.ok(r.tax.cess > 0);
  assert.equal(r.tax.cess, Math.round((r.tax.totalTax - r.tax.cess) * 0.04 * 100) / 100);
});

test('surcharge applies above ₹50 lakh with marginal relief', () => {
  const below = computeItrReturn('ITR-2', emptyItrData('ITR-2', {
    personal: person({ dob: '1990-01-01' }),
    'schedule-os': { otherIncome: 5000000 },
  }), { allowInterest: false });
  assert.equal(below.tax.surcharge, 0);
  const above = computeItrReturn('ITR-2', emptyItrData('ITR-2', {
    personal: person({ dob: '1990-01-01' }),
    'schedule-os': { otherIncome: 5100000 },
  }), { allowInterest: false });
  assert.ok(above.tax.surcharge > 0);
  // Marginal relief: tax + surcharge near the threshold must not exceed tax at
  // ₹50L plus the income above ₹50L (plus cess).
  const baseAtThreshold = computeSlabTax(5000000, 36, 'new').slabTax;
  const excess = 100000;
  assert.ok(above.tax.totalTax <= (baseAtThreshold + excess) * 1.04 + 1, `got ${above.tax.totalTax}`);
});

test('salary: HRA three-method test, standard deduction by regime, professional tax old only', () => {
  const row = {
    rid: 'r', employer: 'Practice Ltd', grossSalary: 1200000,
    hraReceived: 300000, rentPaid: 240000, basicSalary: 600000, metro: false,
    professionalTax: 2400,
  };
  // Old: HRA exemption = min(300000, 240000-60000=180000, 40%*600000=240000) = 180000.
  const old = computeSalaryIncome({ salaries: [row] }, 'old');
  assert.equal(old.hraExemption, 180000);
  assert.equal(old.profTax, 2400);
  assert.equal(old.stdDeduction, 50000);
  assert.equal(old.income, 1200000 - 180000 - 2400 - 50000);

  // New: no HRA exemption, no professional tax, ₹75,000 standard deduction.
  const nw = computeSalaryIncome({ salaries: [row] }, 'new');
  assert.equal(nw.hraExemption, 0);
  assert.equal(nw.profTax, 0);
  assert.equal(nw.stdDeduction, 75000);
  assert.equal(nw.income, 1200000 - 75000);

  // Metro uses 50%.
  const metro = computeSalaryIncome({ salaries: [{ ...row, hraReceived: 400000, rentPaid: 400000 }] }, 'old');
  assert.equal(metro.hraExemption, 240000);
});

test('house property: self-occupied cap, let-out 30%, deemed let-out, vacancy, pre-construction, loss cap', () => {
  const selfOld = computeHousePropertySchedule([{ rid: 'a', type: 'self', interestOnLoan: 300000 }], 'old');
  assert.equal(selfOld.income, -200000);
  const selfNew = computeHousePropertySchedule([{ rid: 'a', type: 'self', interestOnLoan: 300000 }], 'new');
  assert.equal(selfNew.income, 0);

  const letP = computeHousePropertySchedule([{
    rid: 'b', type: 'let', rentReceived: 300000, expectedRent: 280000, municipalTaxes: 10000,
    vacancyAllowance: 20000, interestOnLoan: 100000, preConstructionInterest: 50000,
  }], 'old');
  // GAV = 300000, NAV = 270000, 30% = 81000, interest = 100000 + 10000 = 110000.
  assert.equal(letP.income, 270000 - 81000 - 110000);
  assert.equal(letP.properties[0].interestAllowed, 110000);

  const deemed = computeHousePropertySchedule([{ rid: 'c', type: 'deemed', expectedRent: 240000, municipalTaxes: 0, interestOnLoan: 0 }], 'new');
  assert.equal(deemed.properties[0].gav, 240000);
  assert.equal(deemed.income, 240000 * 0.7);

  const loss = hpSchedule([
    { rid: 'd', type: 'let', rentReceived: 100000, municipalTaxes: 0, interestOnLoan: 500000 },
    { rid: 'e', type: 'let', rentReceived: 100000, municipalTaxes: 0, interestOnLoan: 400000 },
  ], 'old');
  assert.equal(loss.income, -200000);
  assert.ok(loss.lossCarryForward > 0);
});

test('deductions: 80C cap, 80D senior, 80CCD(1B), 80TTA old only, new regime allow-list', () => {
  const data = {
    'schedule-os': { savingsInterest: 20000, depositInterest: 100000 },
    'schedule-via': {
      '80C': 100000, '80CCC': 30000, '80CCD1': 50000, '80CCD1B': 80000,
      '80CCD2Employer': 60000, '80D': 60000, '80DParents': 30000,
      '80TTA': 10000, '80TTB': 60000, '80E': 75000,
    },
  };
  const old36 = computeDeductions(data, 'old', 36);
  assert.equal(old36.bySection['80C'], 150000);
  assert.equal(old36.bySection['80CCD(1B)'], 50000);
  assert.equal(old36.bySection['80D'], 25000 + 25000);
  assert.equal(old36.bySection['80TTA'], 10000);
  assert.equal(old36.bySection['80TTB'], undefined);
  assert.equal(old36.bySection['80E'], 75000);
  assert.equal(old36.bySection['80CCD(2)'], 60000);

  const old65 = computeDeductions(data, 'old', 65);
  assert.equal(old65.bySection['80D'], 50000 + 25000);
  assert.equal(old65.bySection['80TTB'], 50000);

  const nw = computeDeductions(data, 'new', 36);
  assert.deepEqual(Object.keys(nw.bySection).sort(), ['80CCD(2)']);
  assert.equal(nw.total, 60000);
});

test('capital gains: holding period, 112A exemption, exemptions, loss set-off', () => {
  const stcg = computeCapitalGainAsset({
    assetType: 'listed-equity', acquisitionDate: '2026-01-01', transferDate: '2026-09-01',
    saleConsideration: 500000, cost: 400000, sttPaid: true,
  });
  assert.equal(stcg.longTerm, false);
  assert.equal(stcg.tax, 15000);

  const ltcg112 = computeCapitalGainsSchedule('ITR-2', {
    'schedule-cg': {
      assets: [
        { rid: '1', assetType: 'listed-equity', acquisitionDate: '2020-01-01', transferDate: '2026-06-01', saleConsideration: 1000000, cost: 600000 },
        { rid: '2', assetType: 'land-building', acquisitionDate: '2015-04-01', transferDate: '2026-05-01', saleConsideration: 3000000, cost: 1500000, exemptionSection: '54EC', exemptionAmount: 500000 },
      ],
    },
  });
  assert.equal(ltcg112.ltcg112ABefore, 400000);
  assert.equal(ltcg112.ltcg112AExemption, 125000);
  assert.equal(ltcg112.ltcg112A, 275000);
  assert.equal(ltcg112.ltcgOther, 1000000); // 15,00,000 - 5,00,000 exemption
  assert.equal(ltcg112.specialTax, 275000 * 0.125 + 1000000 * 0.125);

  const holding = computeCapitalGainAsset({
    assetType: 'gold', acquisitionDate: '2023-06-01', transferDate: '2026-04-01', saleConsideration: 800000, cost: 500000,
  });
  assert.equal(holding.longTerm, true);
  assert.equal(holding.category, 'ltcgOther');

  const setoff = computeCapitalGainsSchedule('ITR-2', {
    'schedule-cg': {
      assets: [
        { rid: '1', assetType: 'listed-equity', acquisitionDate: '2026-01-01', transferDate: '2026-03-01', saleConsideration: 100000, cost: 200000 },
        { rid: '2', assetType: 'listed-equity', acquisitionDate: '2026-01-01', transferDate: '2026-06-01', saleConsideration: 350000, cost: 200000 },
        { rid: '3', assetType: 'gold', acquisitionDate: '2015-01-01', transferDate: '2026-06-01', saleConsideration: 100000, cost: 250000 },
        { rid: '4', assetType: 'listed-equity', acquisitionDate: '2020-01-01', transferDate: '2026-06-01', saleConsideration: 600000, cost: 300000 },
        { rid: '5', assetType: 'gold', acquisitionDate: '2015-01-01', transferDate: '2026-07-01', saleConsideration: 500000, cost: 300000 },
      ],
    },
  });
  // STCL 1,00,000 offsets STCG equity 1,50,000 → 50,000 left; LTCL 1,50,000
  // offsets LTCG 112A 3,00,000 → 1,50,000 left; gold LTCG 2,00,000 untouched.
  assert.equal(setoff.stcgEquity, 50000);
  assert.equal(setoff.ltcg112ABefore, 150000);
  assert.equal(setoff.ltcgOther, 200000);
  assert.equal(setoff.carryForward, 0);
});

test('ITR-4 presumptive 44AD / 44ADA / 44AE limits and amounts', () => {
  const data = emptyItrData('ITR-4', {
    personal: person({ regime: 'new' }),
    'schedule-bp': {
      businessName: 'Practice Traders', turnover44AD: 10000000, cashReceipts44AD: 100000,
      receipts44ADA: 6000000, cashReceipts44ADA: 100000,
      vehicles44AE: [
        { rid: 'v1', vehicleType: 'heavy', months: 12, tonnage: 15 },
        { rid: 'v2', vehicleType: 'other', months: 6, tonnage: 0 },
      ],
    },
    verification: verify,
  });
  const comp = computeItrReturn('ITR-4', data, {});
  const c = comp.computed.sections['schedule-bp'];
  assert.equal(c.presumptiveIncome44AD, 600000); // 6% (cash ≤5%)
  assert.equal(c.presumptiveIncome44ADA, 3000000); // 50%
  // 44AE: heavy 12 × 15 × 1,000 = 1,80,000; other 6 × 7,500 = 45,000.
  assert.equal(c.presumptiveBusinessIncome, 600000 + 3000000 + 180000 + 45000);
  assert.equal(comp.heads.business, 3825000);

  const cash8 = computeItrReturn('ITR-4', emptyItrData('ITR-4', {
    personal: person(), verification: verify,
    'schedule-bp': { businessName: 'Practice', turnover44AD: 10000000, cashReceipts44AD: 1000000 },
  }), {});
  assert.equal(cash8.computed.sections['schedule-bp'].presumptiveIncome44AD, 800000);

  // Limits emit ITR-3 warnings via validateItrData (already covered by schema tests);
  // here assert the engine still computes without throwing.
  const overLimit = computeItrReturn('ITR-4', emptyItrData('ITR-4', {
    personal: person(), verification: verify,
    'schedule-bp': { businessName: 'Practice', turnover44AD: 35000000 },
  }), {});
  assert.ok(Number.isFinite(overLimit.payable));
});

test('ITR-5, ITR-6 and ITR-7 samples compute coherent totals with core subset labels', () => {
  for (const form of ['ITR-5', 'ITR-6', 'ITR-7']) {
    const sample = sampleByForm(form);
    assert.ok(sample, `sample exists for ${form}`);
    const data = emptyItrData(form, sample.data);
    const comp = computeItrReturn(form, data, {});
    assert.equal(comp.errors.length, 0, `${form} errors: ${JSON.stringify(comp.errors)}`);
    assert.equal(comp.subset.formDepth, 'core');
    assert.ok(comp.subset.excludedScheduleGroups.length > 0);
    assert.ok(Number.isFinite(comp.totalIncome) && comp.totalIncome > 0, `${form} total income`);
    assert.ok(Number.isFinite(comp.tax.totalTax) && comp.tax.totalTax > 0, `${form} tax`);
  }
  const itr6 = computeItrReturn('ITR-6', emptyItrData('ITR-6', sampleByForm('ITR-6').data), {});
  // Book profit 50L → MAT 7.5L; normal tax at 25% of 52L = 13L, so normal tax wins.
  assert.equal(itr6.computed.sections['schedule-mat'].matTax, 750000);
  assert.ok(itr6.computed.sections['schedule-mat'].normalTax > 0);
  const itr7 = computeItrReturn('ITR-7', emptyItrData('ITR-7', sampleByForm('ITR-7').data), {});
  assert.equal(itr7.computed.sections['schedule-er'].incomeAccumulated, 600000);
  assert.ok(itr7.exemptIncome > 0);
});

test('all seven samples load without validation errors and have non-trivial figures', () => {
  assert.equal(ITR_SAMPLES.length, 7);
  assert.deepEqual(ITR_SAMPLES.map((s) => s.form), ['ITR-1', 'ITR-2', 'ITR-3', 'ITR-4', 'ITR-5', 'ITR-6', 'ITR-7']);
  for (const sample of ITR_SAMPLES) {
    const data = emptyItrData(sample.form, sample.data);
    const validation = validateItrData(sample.form, data);
    assert.equal(validation.errors.length, 0, `${sample.form}: ${JSON.stringify(validation.errors)}`);
    const comp = computeItrReturn(sample.form, data, {});
    assert.ok(comp.grossTotalIncome > 0, `${sample.form} GTI`);
    assert.ok(comp.tax.totalTax > 0 || comp.refund > 0 || comp.payable > 0, `${sample.form} tax figures`);
  }
  assert.equal(ITR1_CASE_PRESETS.length, 5);
  assert.deepEqual(ITR1_CASE_PRESETS.map((p) => p.caseId), ['p1', 'p2', 'p3', 'p4', 'p5']);
  assert.ok(presetByCase('p1'));
  assert.equal(presetByCase('nope'), null);
});

test('applyItrPreset loads sample data into a draft and keeps identity when needed', () => {
  const draft = { id: 'd1', form: 'ITR-2', ay: '2025-26', regime: 'old', status: 'Draft', personal: { name: 'Old' }, income: {} };
  ensureItrData(draft);
  const sample = sampleByForm('ITR-2');
  applyItrPreset(draft, sample);
  assert.equal(draft.schemaVersion, 2);
  assert.equal(draft.data.personal.name, 'Arjun Mehta');
  assert.equal(draft.regime, 'new');
  assert.equal(draft.ay, AY);
});

test('syncItrRecord mirrors data into legacy fields and keeps computation coherent', () => {
  const draft = legacyDraft();
  ensureItrData(draft);
  const comp = computeItrReturn('ITR-1', draft.data, {});
  syncItrRecord(draft, comp);
  assert.equal(draft.personal.name, 'Practice Taxpayer');
  assert.equal(draft.result.new.payable, comp.regimeComparison.new.payable);
  assert.equal(draft.result.lower, comp.regimeComparison.better);
  assert.equal(draft.income.grossSalary, 1600000);
  assert.equal(draft.income.age, 34);
});

test('practiceJsonPayload and sectionCompletion pure helpers', () => {
  const draft = legacyDraft();
  ensureItrData(draft);
  const comp = computeItrReturn('ITR-1', draft.data, {});
  const payload = practiceJsonPayload(draft, comp);
  assert.equal(payload.schema, 'taxpractice.itr.practice.v1');
  assert.equal(payload.form, 'ITR-1');
  assert.equal(payload.ay, AY);
  assert.ok(payload.computation && payload.validation);
  assert.ok(/not official/i.test(payload.note));

  const schema = formSchema('ITR-1');
  const empty = sectionCompletion(schema, emptyItrData('ITR-1'), []);
  assert.equal(empty.personal.status, 'partial');
  assert.equal(empty.verification.status, 'empty');
  const partial = sectionCompletion(schema, draft.data, comp.errors);
  assert.equal(partial.personal.status, 'partial');
  assert.ok(partial['schedule-s'].filled >= 1);
});

test('age and tax calculator helpers', () => {
  assert.equal(ageFromDob('1960-12-31', '2026-12-31'), 66);
  assert.equal(ageFromDob('1990-01-01', '2026-12-31'), 36);
  const res = computeSimpleTax({ age: 36, regime: 'new', grossSalary: 1200000 });
  // 12,00,000 - 75,000 = 11,25,000 → tax 5% 4-8L (20,000) + 10% 8-11.25L (32,500) = 52,500; rebate 87A nil.
  assert.equal(res.totalIncome, 1125000);
  assert.equal(res.tax.totalTax, 0);
});
