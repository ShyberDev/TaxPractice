import test from 'node:test';
import assert from 'node:assert/strict';
const itr1 = (await import('../src/training/tutor/labs/itr1-cases.js')).default;
const hp = (await import('../src/training/tutor/labs/house-property.js')).default;
const ded = (await import('../src/training/tutor/labs/deductions.js')).default;
const cg = (await import('../src/training/tutor/labs/capital-gains.js')).default;
const cgCalc = await import('../src/training/tutor/labs/capital-gains-calculator.js');
const taxCalc = await import('../src/training/tutor/labs/tax-calculator.js');
const hpCalc = await import('../src/training/tutor/labs/house-property-calculator.js');
const { computeHousePropertySchedule } = await import('../src/training/itr-calc.js');
const { ITR1_CASE_PRESETS } = await import('../src/training/itr-samples.js');

function checkCaseShape(c, where) {
  assert.ok(c.id && c.title && c.background, `case basics ${where}`);
  assert.ok(Array.isArray(c.documents) && c.documents.length >= 2, `documents ${where}`);
  for (const d of c.documents) assert.ok(d.title && (d.body || d.rows || d.table), `doc content ${where}`);
  assert.ok(Array.isArray(c.sections) && c.sections.length >= 2, `sections ${where}`);
  const fieldIds = new Set();
  let numeric = 0;
  for (const s of c.sections) {
    assert.ok(s.id && s.title && Array.isArray(s.fields) && s.fields.length >= 1, `section ${where}`);
    for (const f of s.fields) {
      assert.ok(f.id && f.label, `field basics ${where}`);
      assert.ok(!fieldIds.has(f.id), `duplicate field ${f.id} in ${c.id}`);
      fieldIds.add(f.id);
      assert.notEqual(f.expected, undefined, `expected missing ${f.id} in ${c.id}`);
      if (typeof f.expected === 'number' && String(f.expected).length >= 3) assert.ok(!String(f.label).includes(String(f.expected)), `answer value in label ${f.id} in ${c.id}`);
      if (typeof f.expected === 'number') { numeric += 1; assert.ok(f.explain && f.explain.length > 10, `explain missing on numeric ${f.id} in ${c.id}`); }
    }
  }
  assert.ok(numeric >= 2, `few numeric fields ${where}`);
  assert.ok(Array.isArray(c.solution) && c.solution.length >= 1 && c.solution[0].lines.length >= 1, `solution ${where}`);
  assert.ok(!/<\/?[a-z][^>]*>/i.test(JSON.stringify(c)), `html tag in ${where}`);
}
const fieldsOf = (c) => Object.fromEntries(c.sections.flatMap((s) => s.fields.map((f) => [f.id, f.expected])));

test('ITR-1 lab: 5 cases with exact ids and names, aligned with preset case IDs', () => {
  assert.deepEqual(itr1.cases.map((c) => c.id), ['p1', 'p2', 'p3', 'p4', 'p5']);
  assert.deepEqual(itr1.cases.map((c) => c.title), ['Meera Krishnan', 'Venkat Rao', 'Lakshmi Devi', 'Arif Khan', 'Divya Sharma']);
  for (const c of itr1.cases) checkCaseShape(c, `itr1 ${c.id}`);
  const presetIds = ITR1_CASE_PRESETS.map((p) => p.caseId || p.id);
  for (const c of itr1.cases) {
    assert.ok(presetIds.includes(c.id), `preset missing for ${c.id}`);
    assert.ok((c.actions || []).some((a) => a.href === `#itr-utility?case=${c.id}`));
  }
  // Independent arithmetic checks on key figures.
  const p1 = fieldsOf(itr1.cases[0]);
  assert.equal(p1.netSalary, 1275000 - 75000);
  assert.equal(p1.gti, p1.netSalary + 25000);
  // ₹12,25,000: slab 63,750, marginal relief caps at 25,000, cess 1,000, total 26,000.
  assert.equal(p1.slabTax, 20000 + 40000 + 0.15 * 25000);
  assert.equal(p1.taxAfterRelief, 25000);
  assert.equal(p1.totalTax, 25000 + 1000);
  const p2 = fieldsOf(itr1.cases[1]);
  assert.equal(p2.hraLimit, 0.5 * 750000);
  assert.equal(p2.rentLimit, 360000 - 75000);
  assert.equal(p2.hraExempt, Math.min(300000, p2.hraLimit, p2.rentLimit));
  assert.equal(p2.gross, 750000 + 300000 + 450000);
  assert.equal(p2.netSalary, 1500000 - 285000 - 50000 - 2400);
  assert.equal(p2.totalIncome, p2.netSalary - 150000 - 25000);
  assert.ok(Math.abs(p2.tax - 114421) <= 1);
  const p3 = fieldsOf(itr1.cases[2]);
  assert.equal(p3.nav, 600000 - 20000);
  assert.equal(p3.ded30, 0.3 * p3.nav);
  assert.equal(p3.hpIncome, p3.nav - p3.ded30 - 150000);
  assert.equal(p3.gti, 925000 + p3.hpIncome);
  assert.equal(p3.totalTax, 0);
  const p4 = fieldsOf(itr1.cases[3]);
  assert.equal(p4.gti, 1025000 + 300000);
  assert.equal(p4.ltcgTaxable, 300000 - 125000);
  assert.equal(p4.ltcgTax, 0.125 * 175000);
  assert.equal(p4.normalTax, 20000 + 0.1 * 225000);
  assert.ok(Math.abs(p4.totalTax - (42500 + 21875) * 1.04) <= 1);
  const p5 = fieldsOf(itr1.cases[4]);
  assert.equal(p5.netSalary, 1290000 - 75000);
  assert.equal(p5.slabTax, 20000 + 40000 + 0.15 * 15000);
  assert.equal(p5.relief, 15000);
  assert.equal(p5.totalTax, 15000 * 1.04);
});

test('House property lab: 10 exact cases and internally consistent figures', () => {
  assert.deepEqual(hp.cases.map((c) => c.id), ['hp1', 'hp2', 'hp3', 'hp4', 'hp5', 'hp6', 'hp7', 'hp8', 'hp9', 'hp10']);
  assert.deepEqual(hp.cases.map((c) => c.title), ['Ravi Teja', 'Sunitha Reddy', 'Prakash Rao', 'Kavya Nair', 'Mohan Krishna', 'Anil Kumar', 'Lalitha Raman', 'Rajesh Shetty', 'Srinivas Naidu', 'Deepa Kulkarni']);
  for (const c of hp.cases) checkCaseShape(c, `hp ${c.id}`);
  const expectations = { hp1: -200000, hp2: 63600, hp3: 72000, hp4: 25000, hp5: 0, hp6: 91500, hp7: -117600, hp8: -340400, hp9: -140000, hp10: 283200 };
  for (const c of hp.cases) {
    const f = fieldsOf(c);
    assert.equal(f.income, expectations[c.id]);
    assert.equal(f.nav, f.gav - f.municipal);
    assert.equal(f.income, f.nav - f.ded30 - f.interest);
    assert.ok((c.actions || []).some((a) => a.href.includes('house-property-calculator')));
  }
  // Cross-check three cases through the shared schedule engine.
  const eng1 = computeHousePropertySchedule([{ type: 'self', interestOnLoan: 250000 }], 'old');
  assert.equal(fieldsOf(hp.cases.find((c) => c.id === 'hp1')).income, eng1.income);
  const eng2 = computeHousePropertySchedule([{ type: 'let', expectedRent: 480000, rentReceived: 480000, municipalTaxes: 20000, interestOnLoan: 250000 }], 'new');
  assert.equal(fieldsOf(hp.cases.find((c) => c.id === 'hp3')).income, eng2.income);
  const eng3 = computeHousePropertySchedule([{ type: 'let', expectedRent: 240000, rentReceived: 240000, municipalTaxes: 12000, interestOnLoan: 500000 }], 'old');
  assert.equal(eng3.lossCarryForward, 140400);
});

test('Deductions lab: 5 cases comparing old and new regime', () => {
  assert.deepEqual(ded.cases.map((c) => c.id), ['d1', 'd2', 'd3', 'd4', 'd5']);
  assert.deepEqual(ded.cases.map((c) => c.title), ['Arjun', 'Kamala', 'Ramesh', 'Swathi', 'Neha']);
  for (const c of ded.cases) checkCaseShape(c, `ded ${c.id}`);
  const expected = { d1: [675000, 585000, 0, 30680], d2: [1125000, 925000, 0, 101400], d3: [1425000, 1075000, 97500, 140400], d4: [1955000, 1745000, 198640, 349440], d5: [1175000, 950000, 0, 104000] };
  for (const c of ded.cases) {
    const f = fieldsOf(c);
    const e = expected[c.id];
    assert.ok(Math.abs(f.newTI - e[0]) <= 1, `${c.id} new TI`);
    assert.ok(Math.abs(f.oldTI - e[1]) <= 1, `${c.id} old TI`);
    assert.ok(Math.abs(f.newTax - e[2]) <= 1, `${c.id} new tax`);
    assert.ok(Math.abs(f.oldTax - e[3]) <= 2, `${c.id} old tax`);
    assert.equal(f.better, f.newTax <= f.oldTax ? 'New regime' : 'Old regime');
  }
});

test('Capital gains lab: 8 cases and arithmetic checks', () => {
  assert.deepEqual(cg.cases.map((c) => c.id), ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8']);
  const names = ['Ravi Teja', 'Sunitha Reddy', 'Prakash Rao', 'Kavya Nair', 'Mohan Krishna', 'Anand Rao', 'Lakshmi Devi', 'Deepa Kulkarni'];
  assert.deepEqual(cg.cases.map((c) => c.title), names);
  for (const c of cg.cases) checkCaseShape(c, `cg ${c.id}`);
  const rateFor = { c1: 0.20, c2: 0.125, c3: 0.125, c4: 0.125, c5: 0.20, c6: 0.125, c7: 0.125, c8: 0.125 };
  for (const c of cg.cases) {
    const f = fieldsOf(c);
    assert.ok(Math.abs(f.gain - (f.sale - f.cost)) <= 1, `${c.id} gain`);
    assert.ok(Math.abs(f.taxable - (f.gain - f.exemption)) <= 1, `${c.id} taxable`);
    if (c.id === 'c3') assert.equal(f.tax, 16875);
    else assert.ok(Math.abs(f.tax - f.taxable * rateFor[c.id]) <= 2, `${c.id} tax`);
    assert.ok(Math.abs(f.cess - f.tax * 0.04) <= 2, `${c.id} cess`);
    assert.ok(Math.abs(f.totalTax - (f.tax + f.cess)) <= 2, `${c.id} total`);
  }
  const f1 = fieldsOf(cg.cases[0]);
  assert.equal(f1.totalTax, 13395);
  const f7 = fieldsOf(cg.cases[6]);
  assert.equal(f7.taxable, 4500000);
  assert.equal(f7.totalTax, 585000);
});

test('Calculators: capital gains, tax and house property compute and validate', () => {
  const cgRes = cgCalc.computeCapitalGainAsset({ assetType: 'listed-equity', acquisitionDate: '2025-10-01', transferDate: '2026-06-01', saleConsideration: 305000, cost: 240000, transferExpenses: 600 });
  assert.equal(cgRes.longTerm, false);
  assert.equal(cgRes.rate, 20);
  assert.equal(cgRes.gainBefore, 64400);
  assert.ok(Math.abs(cgRes.totalTax - 13395) <= 1);
  const ltc = cgCalc.computeLab({ assetType: 'listed-equity', acquisitionDate: '2022-05-01', transferDate: '2026-06-01', saleConsideration: 650000, cost: 300000, transferExpenses: 1500 });
  assert.equal(ltc.ok, true);
  assert.ok(ltc.result.lines.some((l) => /30,226|29,055|29,0/.test(String(l.value)) || l.label === 'Exemption'));
  assert.equal(cgCalc.computeLab({ assetType: 'listed-equity', saleConsideration: 0 }).ok, false);
  assert.equal(cgCalc.computeCapitalGainAsset({ assetType: 'land-building', acquisitionDate: '2014-04-01', transferDate: '2026-06-01', saleConsideration: 8000000, cost: 3000000, exemptionSection: '54EC', exemptionAmount: 500000 }).totalTax, 585000);

  const t = taxCalc.computeLab({ age: 30, grossSalary: 1290000 });
  assert.equal(t.ok, true);
  assert.ok(t.result.headline.includes('15,600'));
  assert.equal(taxCalc.computeLab({}).ok, false);
  const tOld = taxCalc.computeLab({ age: 41, grossSalary: 1500000, basicSalary: 750000, hraReceived: 300000, rentPaid: 360000, metro: true, profTax: 2400, '80C': 150000, '80D': 25000 });
  assert.equal(tOld.ok, true);
  assert.ok(tOld.result.lines.some((l) => l.label === 'Better regime' && /regime/.test(String(l.value))));

  const h = hpCalc.computeLab({ regime: 'new', p1type: 'let', p1expectedRent: 480000, p1rentReceived: 480000, p1municipalTaxes: 20000, p1interestOnLoan: 250000, p1ownershipShare: 100 });
  assert.equal(h.ok, true);
  assert.ok(h.result.headline.includes('72,000'));
  const hOld = hpCalc.computeLab({ regime: 'old', p1type: 'self', p1interestOnLoan: 250000, p1ownershipShare: 100 });
  assert.ok(hOld.result.lines.some((l) => l.label.includes('income') && l.value === -200000));
  assert.equal(hpCalc.computeLab({}).ok, false);
  const hLoss = hpCalc.computeLab({ regime: 'new', p1type: 'let', p1expectedRent: 240000, p1rentReceived: 240000, p1municipalTaxes: 12000, p1interestOnLoan: 500000, p1ownershipShare: 100 });
  assert.ok(hLoss.result.notes.some((n) => n.includes('carried forward')));
});
