import test from 'node:test';
import assert from 'node:assert/strict';
const wb = (await import('../src/training/tutor/labs/gst-practice-workbook.js')).default;
const exam = (await import('../src/training/tutor/labs/gst-exam-problems.js')).default;
const gstDrill = (await import('../src/training/tutor/labs/gst-registration-drill.js')).default;
const itrDrill = (await import('../src/training/tutor/labs/itr-portal-registration.js')).default;
const ais = (await import('../src/training/tutor/labs/ais-lab.js')).default;
const tds = await import('../src/training/tutor/labs/tds-calculator.js');
const comp = await import('../src/training/tutor/labs/compliance-checker.js');

test('GST practice workbook: 150 questions in three topics of 50', () => {
  assert.equal(wb.questions.length, 150);
  const byTopic = { supply: 0, pos: 0, blocked: 0 };
  const ids = new Set();
  for (const q of wb.questions) {
    assert.ok(!ids.has(q.id), `duplicate id ${q.id}`);
    ids.add(q.id);
    assert.ok(q.topic in byTopic, `bad topic ${q.topic}`);
    byTopic[q.topic] += 1;
    assert.ok(q.prompt && q.requirement && q.ref && q.topicLabel);
    assert.ok(Array.isArray(q.parts) && q.parts.length >= 2, `parts on ${q.id}`);
    assert.ok(Array.isArray(q.solution) && q.solution.length >= 1, `solution on ${q.id}`);
    for (const p of q.parts) {
      assert.ok(p.id && p.label && p.kind);
      if (p.kind === 'select') {
        assert.ok(Array.isArray(p.options) && p.options.includes(p.answer), `select answer ${q.id}.${p.id}`);
      } else if (p.kind === 'number') {
        assert.ok(Number.isFinite(p.answer), `numeric answer ${q.id}.${p.id}`);
      } else {
        assert.ok(typeof p.answer === 'string' && p.answer.length > 0);
      }
    }
  }
  assert.deepEqual(byTopic, { supply: 50, pos: 50, blocked: 50 });
  assert.equal(wb.questions.filter((q) => /^s\d{2}$/.test(q.id)).length, 50);
  assert.equal(wb.questions.filter((q) => /^p\d{2}$/.test(q.id)).length, 50);
  assert.equal(wb.questions.filter((q) => /^b\d{2}$/.test(q.id)).length, 50);
  assert.deepEqual(wb.topics.map((t) => t.id), ['supply', 'pos', 'blocked']);
  // Spot-check source logic.
  const s1 = wb.questions.find((q) => q.id === 's01');
  assert.equal(s1.parts.find((p) => p.id === 'class').answer, 'Goods');
  assert.equal(s1.parts.find((p) => p.id === 'split').answer, 'CGST + SGST');
  assert.equal(s1.parts.find((p) => p.id === 'tax').answer, 500);
  const s2 = wb.questions.find((q) => q.id === 's02');
  assert.equal(s2.parts.find((p) => p.id === 'split').answer, 'IGST');
  const p1 = wb.questions.find((q) => q.id === 'p01');
  assert.equal(p1.parts.find((p) => p.id === 'pos').answer, 'Maharashtra');
  const b1 = wb.questions.find((q) => q.id === 'b01');
  assert.equal(b1.parts.find((p) => p.id === 'status').answer, 'Blocked');
});

test('GST exam problems: 3 cases with computed GST payable and blocked ITC', () => {
  assert.deepEqual(exam.cases.map((c) => c.id), ['abc-ltd', 'delhi-consultancy', 'xyz-ltd']);
  for (const c of exam.cases) {
    assert.ok(c.title && c.background && c.documents.length >= 2 && c.sections.length >= 2 && c.solution.length >= 1);
    for (const s of c.sections) for (const f of s.fields) {
      assert.ok(f.id && f.label && f.expected !== undefined && f.explain);
    }
    assert.ok(!/<\/?[a-z][^>]*>/i.test(JSON.stringify(c)));
  }
  const fields = (c) => Object.fromEntries(c.sections.flatMap((s) => s.fields.map((f) => [f.id, f.expected])));
  const a = fields(exam.cases[0]);
  assert.equal(a.cgst, 0.09 * 2000000);
  assert.equal(a.sgst, 0.09 * 2000000);
  assert.equal(a.total, a.cgst + a.sgst - a.eligCgst - a.eligSgst);
  assert.equal(a.carTreatment, 'Blocked');
  const d = fields(exam.cases[1]);
  assert.equal(d.igst, 0.18 * 1000000);
  assert.equal(d.payable, d.igst - d.itc);
  assert.equal(d.taxType, 'IGST');
  const x = fields(exam.cases[2]);
  assert.equal(x.food, 'Blocked');
  assert.equal(x.netIgst, x.igst - x.itc);
  assert.equal(x.lateFee, 50 * 5);
});

test('Simulators: drill steps, patterns, dummy OTP and links', () => {
  for (const sim of [gstDrill, itrDrill, ais]) {
    assert.equal(sim.kind, 'simulator');
    assert.equal(sim.dummyOtp, '123456');
    assert.ok(Array.isArray(sim.steps) && sim.steps.length >= 2);
    for (const st of sim.steps) {
      assert.ok(st.id && st.title && st.intro);
      assert.ok(Array.isArray(st.fields) && st.fields.length >= 1);
      for (const f of st.fields) {
        assert.ok(f.id && f.label);
        if (f.pattern) assert.doesNotThrow(() => new RegExp(`^(?:${f.pattern})$`));
      }
    }
    for (const link of (sim.completion.links || [])) assert.ok(link.href.startsWith('#'), `bad link ${link.href}`);
    for (const p of (sim.profiles || [])) assert.ok(p.name && p.values && typeof p.values === 'object');
  }
  assert.ok(gstDrill.steps[0].fields.find((f) => f.id === 'pan').pattern.includes('[A-Z]{5}'));
  assert.equal(gstDrill.steps.find((s) => s.id === 'otp').fields[0].expected, '123456');
  assert.ok(itrDrill.completion.links.some((l) => l.href === '#itr-utility'));
  assert.ok(ais.entries.length >= 4);
  for (const e of ais.entries) assert.ok(e.type && e.amount > 0 && e.model && e.explain && e.source);
  assert.ok(ais.completion.links.some((l) => l.href.includes('topic=ais-26as')));
});

test('TDS calculator: thresholds, PAN, no-PAN, rent and late deposit', () => {
  const c = tds.computeTdsScenario({ section: '194C', payeeType: 'Individual / HUF', amount: 80000, panAvailable: true });
  assert.equal(c.rate, 1); assert.equal(c.tds, 800); assert.equal(c.thresholdCrossed, true);
  const cOther = tds.computeTdsScenario({ section: '194C', payeeType: 'Company / firm / other', amount: 30000 });
  assert.equal(cOther.rate, 2); assert.equal(cOther.tds, 600);
  const below = tds.computeTdsScenario({ section: '194C', payeeType: 'Individual / HUF', amount: 29999, annualAggregate: 60000 });
  assert.equal(below.thresholdCrossed, false); assert.equal(below.tds, 0);
  const annual = tds.computeTdsScenario({ section: '194C', payeeType: 'Individual / HUF', amount: 20000, annualAggregate: 120000 });
  assert.equal(annual.thresholdCrossed, true); assert.equal(annual.tds, 200);
  const noPan = tds.computeTdsScenario({ section: '194J', amount: 100000, panAvailable: false });
  assert.equal(noPan.rate, 20); assert.equal(noPan.tds, 20000);
  const prof = tds.computeTdsScenario({ section: '194J', amount: 60000 });
  assert.equal(prof.rate, 10); assert.equal(prof.tds, 6000);
  const tech = tds.computeTdsScenario({ section: '194J', jNature: 'Technical (specified)', amount: 60000 });
  assert.equal(tech.rate, 2); assert.equal(tech.tds, 1200);
  const rent = tds.computeTdsScenario({ section: '194I', amount: 50000, rentType: 'Land, building or furniture' });
  assert.equal(rent.rate, 10); assert.equal(rent.tds, 5000);
  const plant = tds.computeTdsScenario({ section: '194I', amount: 60000, rentType: 'Plant and machinery' });
  assert.equal(plant.rate, 2); assert.equal(plant.tds, 1200);
  const prop = tds.computeTdsScenario({ section: '194IA', amount: 5000000 });
  assert.equal(prop.rate, 1); assert.equal(prop.tds, 50000);
  const propBelow = tds.computeTdsScenario({ section: '194IA', amount: 4500000 });
  assert.equal(propBelow.tds, 0);
  const comm = tds.computeTdsScenario({ section: '194H', amount: 25000 });
  assert.equal(comm.rate, 5); assert.equal(comm.tds, 1250);
  const nr = tds.computeTdsScenario({ section: '194C', residentialStatus: 'non-resident', amount: 50000, panAvailable: false });
  assert.equal(nr.rate, 20);
  // Due date 7th next month, March => 30 April.
  assert.equal(tds.computeTdsScenario({ section: '194C', amount: 50000, deductionMonth: '2026-06' }).dueDate, '2026-07-07');
  assert.equal(tds.computeTdsScenario({ section: '194C', amount: 50000, deductionMonth: '2027-03' }).dueDate, '2027-04-30');
  const late = tds.computeTdsScenario({ section: '194C', amount: 50000, deductionMonth: '2026-06', depositDate: '2026-08-06' });
  assert.ok(late.daysLate > 0 && late.interest > 0);
  assert.equal(late.totalDeposit, late.tds + late.interest);
  assert.equal(tds.computeLab({ amount: 0 }).ok, false);
  assert.equal(tds.computeLab({ section: '194C', amount: 80000 }).ok, true);
  assert.equal(tds.computeTdsScenario(null).section, '194C');
  // Malformed input is safe.
  assert.equal(tds.computeTdsScenario({ section: 'bad', amount: 'abc' }).tds, 0);
});

test('Compliance checker: GST, TAN, PF, ESI and return triggers', () => {
  const goodsBig = comp.evaluateCompliance({ businessType: 'sole-proprietor', stateType: 'normal', turnoverGoods: 4500000, employees: 4 });
  assert.equal(goodsBig.summary.gstRequired, true);
  assert.ok(goodsBig.registrations.find((r) => r.name === 'GST registration').required);
  assert.equal(goodsBig.summary.tdsTriggered, false);
  assert.equal(goodsBig.summary.pfRequired, false);
  assert.equal(goodsBig.summary.esiRequired, false);
  assert.equal(goodsBig.summary.itrForm, 'ITR-3');
  assert.ok(goodsBig.returns.some((r) => r.name === 'GSTR-1' && r.dueDate.includes('11th')));
  assert.ok(goodsBig.returns.some((r) => r.name === 'GSTR-3B' && r.dueDate.includes('20th')));

  const goodsSmall = comp.evaluateCompliance({ businessType: 'sole-proprietor', turnoverGoods: 2500000, employees: 2 });
  assert.equal(goodsSmall.summary.gstRequired, false);
  const serviceSmall = comp.evaluateCompliance({ businessType: 'sole-proprietor', turnoverServices: 1500000, employees: 1 });
  assert.equal(serviceSmall.summary.gstRequired, false, '₹15 lakh services is below the ₹20 lakh threshold');
  const serviceBig = comp.evaluateCompliance({ businessType: 'sole-proprietor', turnoverServices: 2100000, employees: 1 });
  assert.equal(serviceBig.summary.gstRequired, true);
  const special = comp.evaluateCompliance({ businessType: 'sole-proprietor', stateType: 'special', turnoverGoods: 2500000, employees: 1 });
  assert.equal(special.summary.gstRequired, true);
  const interstate = comp.evaluateCompliance({ businessType: 'sole-proprietor', turnoverGoods: 100000, interState: true, employees: 1 });
  assert.equal(interstate.summary.gstRequired, true);
  const ecommerce = comp.evaluateCompliance({ businessType: 'sole-proprietor', turnoverServices: 100000, ecommerce: true, employees: 1 });
  assert.equal(ecommerce.summary.gstRequired, true);

  const twentyFive = comp.evaluateCompliance({ businessType: 'company', turnoverServices: 6000000, employees: 25, salaryTds: true });
  assert.equal(twentyFive.summary.pfRequired, true);
  assert.equal(twentyFive.summary.esiRequired, true);
  assert.equal(twentyFive.summary.tdsTriggered, true);
  assert.equal(twentyFive.summary.itrForm, 'ITR-6');
  assert.ok(twentyFive.returns.some((r) => r.name === 'Form 24Q (salary TDS)'));
  assert.ok(twentyFive.returns.some((r) => r.name === 'PF ECR'));
  assert.ok(twentyFive.returns.some((r) => r.name === 'ESI contribution'));
  assert.ok(twentyFive.returns.some((r) => r.name === 'AOC-4 and MGT-7'));

  const nine = comp.evaluateCompliance({ businessType: 'llp', turnoverServices: 100000, employees: 9 });
  assert.equal(nine.summary.pfRequired, false);
  assert.equal(nine.summary.esiRequired, false);
  assert.equal(nine.summary.itrForm, 'ITR-5');
  assert.ok(nine.returns.some((r) => r.name === 'LLP Form 8 and Form 11'));

  const contractor = comp.evaluateCompliance({ businessType: 'partnership', turnoverServices: 100000, employees: 3, tdsContractor: true });
  assert.equal(contractor.summary.tdsTriggered, true);
  assert.ok(contractor.returns.some((r) => r.name === 'Form 26Q (non-salary TDS)'));

  const presumptive = comp.evaluateCompliance({ businessType: 'sole-proprietor', turnoverServices: 3000000, employees: 1, presumptive: true });
  assert.equal(presumptive.summary.gstRequired, true);
  assert.equal(presumptive.summary.itrForm, 'ITR-4');

  assert.equal(comp.computeLab({}).ok, false);
  assert.equal(comp.computeLab({ businessType: 'sole-proprietor', turnoverGoods: 4500000 }).ok, true);
  // Unknown/missing inputs are safe.
  const empty = comp.evaluateCompliance(null);
  assert.equal(empty.registrations.length, 4);
  assert.ok(empty.returns.length >= 1);
  assert.equal(empty.summary.gstRequired, false);
});
