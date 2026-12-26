import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCENARIOS, scenarioById, buildScenario, hasStoredData,
} from '../src/scenarios.js';
import {
  invoiceTotals, computeItr, computePfEsi, fastDsPayable,
} from '../src/calc.js';

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/;
const BOOK_KEYS = ['contacts', 'items', 'invoices', 'challans', 'notes', 'purchases', 'quotations',
  'purchaseOrders', 'requisitions', 'expenses', 'payments', 'journals', 'objects', 'tickets'];

test('starter catalogue: four ordered, unique, complete scenarios', () => {
  assert.deepEqual(SCENARIOS.map((s) => s.id), [
    'gst-goods-trader', 'tds-payroll-services', 'income-tax-starter', 'fastds-investor',
  ]);
  assert.deepEqual(SCENARIOS.map((s) => s.title), [
    'GST Goods Trader', 'TDS & Payroll Services', 'Income Tax Starter', 'FAST-DS 2026',
  ]);
  assert.equal(new Set(SCENARIOS.map((s) => s.id)).size, 4);
  assert.equal(new Set(SCENARIOS.map((s) => s.title)).size, 4);
  for (const s of SCENARIOS) {
    assert.ok(s.business && s.summary.length > 20, `thin metadata on ${s.id}`);
    assert.ok(Array.isArray(s.included) && s.included.length >= 3, `included list on ${s.id}`);
    assert.ok(Array.isArray(s.practice) && s.practice.length >= 3, `practice list on ${s.id}`);
    assert.equal(scenarioById(s.id), s);
  }
  assert.equal(scenarioById('nope'), null);
  assert.throws(() => buildScenario('nope'), /Unknown starter scenario/);
});

test('scenario builders return fresh complete state slices every call', () => {
  for (const s of SCENARIOS) {
    const a = buildScenario(s.id);
    const b = buildScenario(s.id);
    assert.deepEqual(a, b);
    assert.notEqual(a, b);
    assert.notEqual(a.company, b.company);
    assert.notEqual(a.training, b.training);
    for (const key of BOOK_KEYS) {
      assert.ok(Array.isArray(a[key]), `${s.id} missing ${key}`);
      assert.notEqual(a[key], b[key], `${s.id} reused ${key}`);
    }
    assert.equal(a.training.gstReturns.gstr1.length, 0);
    assert.equal(a.training.gstReturns.gstr3b.length, 0);
    assert.equal(a.training.gstReturns.gstr9.length, 0);
    // No hidden state keys / no study or session data in the slice.
    for (const forbidden of ['session', 'learn', 'quiz', 'setup']) {
      assert.equal(forbidden in a, false, `${s.id} should not seed ${forbidden}`);
    }
    assert.equal(hasStoredData(a), true);
  }
});

test('seeded formats and unique identifiers across each scenario', () => {
  for (const s of SCENARIOS) {
    const d = buildScenario(s.id);
    const ids = [];
    const collect = (list) => (list || []).forEach((x) => { if (x && x.id) ids.push(x.id); });
    for (const key of BOOK_KEYS) collect(d[key]);
    collect(d.training.gstApplications);
    collect(d.training.taxpayers);
    collect(d.training.itrs);
    collect(d.training.itrChallans);
    collect(d.training.tan);
    collect(d.training.tdsChallans);
    collect(d.training.tdsStatements);
    collect(d.training.establishments);
    collect(d.training.employees);
    collect(d.training.ecrReturns);
    collect(d.training.esiReturns);
    collect(d.training.fastds);
    assert.equal(new Set(ids).size, ids.length, `${s.id} has duplicate ids`);
    assert.ok(ids.every((id) => id.length > 3), `${s.id} has a short id`);
    assert.match(d.company.pan, PAN_RE);
    assert.match(d.company.phone, /^\d{10}$/);
    assert.match(d.company.email, /^[^@\s]+@[^@\s]+$/);
    assert.match(d.company.ifsc, /^[A-Z]{4}0\d{6}$/);
    for (const c of d.contacts) {
      assert.match(c.phone, /^\d{10}$/, `bad contact phone ${c.id}`);
      assert.match(c.email, /^[^@\s]+@[^@\s]+$/, `bad contact email ${c.id}`);
      if (c.gstin) assert.match(c.gstin, GSTIN_RE, `bad contact GSTIN ${c.gstin}`);
    }
    for (const e of d.training.employees) {
      assert.match(e.uan, /^\d{12}$/, `bad UAN ${e.uan}`);
      assert.ok(e.joinDate < '2026-11-01', `join date ${e.joinDate} not before Nov 2026`);
    }
    for (const tp of d.training.taxpayers) {
      assert.match(tp.pan, PAN_RE, `bad taxpayer PAN ${tp.pan}`);
      assert.match(tp.mobile, /^\d{10}$/);
    }
  }
});

test('gst-goods-trader seeds raw books only — no approvals or filings', () => {
  const d = buildScenario('gst-goods-trader');
  assert.equal(d.company.name, 'Ravi Traders');
  assert.equal(d.company.state, 'Telangana');
  assert.equal(d.company.gstin, '');
  assert.equal(d.contacts.filter((c) => c.type === 'Customer').length, 2);
  assert.equal(d.contacts.filter((c) => c.type === 'Supplier').length, 2);
  assert.equal(d.items.length, 5);
  const rates = new Set(d.items.map((i) => i.gstRate));
  assert.ok(rates.has(5) && rates.has(18));
  assert.equal(d.purchases.length, 1);
  assert.equal(d.expenses.length, 0);
  assert.equal(d.invoices.length, 2);
  assert.ok(d.invoices.every((i) => i.status === 'Saved' && i.date.startsWith('2026-11') && !i.genIrn && !i.genEway));
  const intra = d.invoices.find((i) => i.sameState);
  const inter = d.invoices.find((i) => !i.sameState);
  assert.ok(intra && inter, 'need one intra-state and one inter-state invoice');
  assert.ok(intra.cgst > 0 && intra.sgst > 0 && intra.igst === 0);
  assert.ok(inter.igst > 0 && inter.cgst === 0 && inter.sgst === 0);
  for (const inv of d.invoices) {
    const t = invoiceTotals(inv.lines, { sameState: inv.sameState });
    assert.equal(inv.taxable, t.taxable);
    assert.equal(inv.cgst, t.cgst);
    assert.equal(inv.sgst, t.sgst);
    assert.equal(inv.igst, t.igst);
    assert.equal(inv.total, t.total);
    assert.ok(inv.dueDate > inv.date);
  }
  const pur = d.purchases[0];
  const pt = invoiceTotals(pur.lines, { sameState: true });
  assert.equal(pur.status, 'Saved');
  assert.equal(pur.date.slice(0, 7), '2026-11');
  assert.equal(pur.total, pt.total);
  assert.ok(pur.lines.some((l) => l.gstRate === 18));
  // No achievements seeded.
  assert.equal(d.training.gstApplications.length, 0);
  assert.equal(d.training.taxpayers.length, 0);
  assert.equal(d.training.itrs.length, 0);
  assert.equal(d.training.tan.length, 0);
  assert.equal(d.training.tdsChallans.length, 0);
  assert.equal(d.training.tdsStatements.length, 0);
  assert.equal(d.training.establishments.length, 0);
  assert.equal(d.training.employees.length, 0);
  assert.equal(d.training.ecrReturns.length, 0);
  assert.equal(d.training.esiReturns.length, 0);
  assert.equal(d.training.fastds.length, 0);
});

test('tds-payroll-services seeds services, payroll and ESI coverage spread', () => {
  const d = buildScenario('tds-payroll-services');
  assert.equal(d.company.name, 'Meera Services');
  assert.equal(d.contacts.filter((c) => c.type === 'Customer').length, 2);
  assert.equal(d.contacts.filter((c) => c.type === 'Supplier').length, 2);
  assert.equal(d.items.length, 4);
  assert.ok(d.items.every((i) => i.gstRate === 18 && /^\d{6}$/.test(i.hsn)));
  assert.equal(d.invoices.length, 2);
  assert.ok(d.invoices.every((i) => i.status === 'Saved' && i.date.startsWith('2026-11')));
  assert.ok(d.invoices.some((i) => i.sameState) && d.invoices.some((i) => !i.sameState));
  for (const inv of d.invoices) assert.equal(inv.total, invoiceTotals(inv.lines, { sameState: inv.sameState }).total);
  assert.equal(d.training.establishments.length, 1);
  const est = d.training.establishments[0];
  assert.ok(est.pfCode.startsWith('APHYD') && est.pfCode.length >= 10);
  assert.ok(est.esiCode && est.pfCode);
  assert.equal(d.training.employees.length, 3);
  assert.ok(d.training.employees.every((e) => e.establishmentId === est.id));
  const coverage = d.training.employees.map((e) => computePfEsi({ ...e, month: '2026-11' }));
  assert.ok(coverage.some((r) => r.esiCovered), 'expected an ESI-covered employee');
  assert.ok(coverage.some((r) => !r.esiCovered), 'expected an employee above the ESI ceiling');
  for (const k of ['gstApplications', 'taxpayers', 'itrs', 'itrChallans', 'tan', 'tdsChallans',
    'tdsStatements', 'ecrReturns', 'esiReturns', 'fastds']) {
    assert.equal(d.training[k].length, 0, `${k} should not be seeded`);
  }
});

test('income-tax-starter seeds one taxpayer and payable draft ITR-1', () => {
  const d = buildScenario('income-tax-starter');
  assert.equal(d.company.name, 'Ananya Rao');
  assert.ok(BOOK_KEYS.every((k) => d[k].length === 0));
  assert.equal(d.training.taxpayers.length, 1);
  assert.equal(d.training.itrs.length, 1);
  const tp = d.training.taxpayers[0];
  const itr = d.training.itrs[0];
  assert.equal(itr.taxpayerId, tp.pan);
  assert.equal(itr.pan, tp.pan);
  assert.equal(itr.form, 'ITR-1');
  assert.equal(itr.ay, '2026-27');
  assert.equal(itr.regime, 'new');
  assert.equal(itr.status, 'Draft');
  assert.equal(itr.step, 2);
  assert.ok(itr.personal.name && itr.personal.dob && itr.personal.mobile && itr.personal.email);
  assert.equal(itr.income.grossSalary, 1600000);
  assert.equal(itr.income.profTax, 2400);
  assert.equal(itr.income.savingsInterest, 18500);
  assert.equal(itr.income.tdsSalary, 85000);
  assert.equal(itr.income.otherIncome, 0);
  const calc = computeItr({ ...itr.income, age: itr.income.age });
  assert.ok(calc.new.payable > 0, 'new-regime ITR draft should have tax payable');
  assert.equal(d.training.itrChallans.length, 0);
  for (const k of ['gstApplications', 'tan', 'tdsChallans', 'tdsStatements', 'establishments',
    'employees', 'ecrReturns', 'esiReturns', 'fastds']) {
    assert.equal(d.training[k].length, 0, `${k} should not be seeded`);
  }
});

test('fastds-investor seeds one draft Form 1 within limits with a payable amount', () => {
  const d = buildScenario('fastds-investor');
  assert.equal(d.company.name, 'Arjun Mehta');
  assert.ok(BOOK_KEYS.every((k) => d[k].length === 0));
  assert.equal(d.training.taxpayers.length, 1);
  assert.equal(d.training.taxpayers[0].residentialStatus, 'Non-Resident');
  assert.equal(d.training.fastds.length, 1);
  const f = d.training.fastds[0];
  assert.equal(f.status, 'Draft');
  assert.equal(f.declaration, false);
  assert.equal(f.pan, d.training.taxpayers[0].pan);
  assert.equal(f.entries.length, 2);
  assert.ok(f.entries.every((e) => e.acquiredDate < '2026-12-25'));
  assert.ok(f.entries.some((e) => e.type === 1 && e.value === 3500000 && /United Kingdom/i.test(e.location)));
  assert.ok(f.entries.some((e) => e.type === 4 && e.value === 800000 && /United States/i.test(e.location)));
  const calc = fastDsPayable(f.entries);
  assert.equal(calc.total, 2200000);
  assert.equal(calc.withinLimits, true);
  for (const key of ['orderDate', 'orderNo', 'paidOn', 'challanNo', 'form3On', 'form3Ack', 'certDate', 'certNo', 'filedOn']) {
    assert.equal(Boolean(f[key]), false, `draft should not have ${key}`);
  }
  for (const k of ['gstApplications', 'itrs', 'itrChallans', 'tan', 'tdsChallans', 'tdsStatements',
    'establishments', 'employees', 'ecrReturns', 'esiReturns']) {
    assert.equal(d.training[k].length, 0, `${k} should not be seeded`);
  }
});

test('hasStoredData detects books, training, drafts and GSTIN safely', () => {
  const empty = {
    company: { gstin: '' },
    contacts: [], items: [], invoices: [], challans: [], notes: [], purchases: [], quotations: [],
    purchaseOrders: [], requisitions: [], expenses: [], payments: [], journals: [], objects: [], tickets: [],
    training: {
      gstApplications: [], gstReturns: { gstr1: [], gstr3b: [], gstr9: [] }, taxpayers: [], itrs: [],
      itrChallans: [], tan: [], tdsChallans: [], tdsStatements: [], establishments: [], employees: [],
      ecrReturns: [], esiReturns: [], fastds: [], gstDrafts: {}, tdsDrafts: {},
    },
  };
  assert.equal(hasStoredData(empty), false);
  assert.equal(hasStoredData(null), false);
  assert.equal(hasStoredData(undefined), false);
  assert.equal(hasStoredData({}), false);
  assert.equal(hasStoredData({ company: null, training: 'bad' }), false);

  assert.equal(hasStoredData({ ...empty, contacts: [{ id: 'c1' }] }), true);
  assert.equal(hasStoredData({ ...empty, training: { ...empty.training, taxpayers: [{ pan: 'x' }] } }), true);
  assert.equal(hasStoredData({ ...empty, training: { ...empty.training, gstReturns: { gstr1: [{ id: 'g1' }], gstr3b: [], gstr9: [] } } }), true);
  assert.equal(hasStoredData({ ...empty, training: { ...empty.training, gstDrafts: { key: {} } } }), true);
  assert.equal(hasStoredData({ ...empty, training: { ...empty.training, tdsDrafts: { key: {} } } }), true);
  assert.equal(hasStoredData({ ...empty, company: { gstin: '36AAAPA0000A1Z5' } }), true);
  assert.equal(hasStoredData({ ...empty, training: { ...empty.training, fastds: [{ id: 'f1' }] } }), true);
});
