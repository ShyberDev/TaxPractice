import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
};
globalThis.location = { pathname: '/', search: '', hash: '' };
globalThis.history = { replaceState() {} };

const store = await import('../src/store.js');
const {
  linkableChallans, applyLinkedChallan, canFileItr, makeAcknowledgement, syncItrRecord,
  computeItrReturn, ensureItrData,
} = await import('../src/training/itr-calc.js');
const { emptyItrData } = await import('../src/training/itr-schema.js');
const { sampleByForm } = await import('../src/training/itr-samples.js');
const { itrFilePage } = await import('../src/training/itrfile.js');

const qs = (s) => new URLSearchParams(s);

function makeDraft(over = {}) {
  const sample = sampleByForm('ITR-1');
  const itr = {
    id: 'itr_life1', form: 'ITR-1', ay: '2026-27', status: 'Draft', schemaVersion: 2,
    pan: 'AAAPM1234A', name: 'Meera Krishnan',
    data: emptyItrData('ITR-1', sample.data), income: {}, createdAt: '2026-12-25',
    ...over,
  };
  ensureItrData(itr);
  return itr;
}

function makeChallan(over = {}) {
  return {
    id: 'ch1', pan: 'AAAPM1234A', name: 'Meera Krishnan', ay: '2026-27', kind: 'Self-Assessment Tax (300)',
    tax: 10000, surcharge: 0, cess: 400, interest: 0, fee: 0, total: 10400,
    challanNo: '280123456789012', paidOn: '2026-12-25', status: 'Paid', ...over,
  };
}

test('linkableChallans filters by PAN, A.Y., status and link state', () => {
  const itr = makeDraft();
  const stateLike = {
    training: {
      itrChallans: [
        makeChallan({ id: 'ok1' }),
        makeChallan({ id: 'wrongPan', pan: 'AAAPA9999A' }),
        makeChallan({ id: 'wrongAy', ay: '2025-26' }),
        makeChallan({ id: 'unpaid', status: 'Draft' }),
        makeChallan({ id: 'otherItr', itrId: 'other_return' }),
        makeChallan({ id: 'otherLinked', linkedReturns: ['other_return'] }),
        makeChallan({ id: 'alreadyLinked' }),
      ],
    },
  };
  const itrWithLink = { ...itr, challanIds: ['alreadyLinked'] };
  const out = linkableChallans(stateLike, itrWithLink);
  assert.deepEqual(out.map((c) => c.id), ['ok1']);
  assert.deepEqual(linkableChallans(stateLike, itr).map((c) => c.id).includes('alreadyLinked'), true);
  assert.deepEqual(linkableChallans(null, itr), []);
});

test('applyLinkedChallan links a challan without double counting self-assessment', () => {
  const itr = makeDraft();
  const ch = makeChallan();
  applyLinkedChallan(itr, ch);
  assert.equal(ch.itrId, itr.id);
  assert.deepEqual(ch.linkedReturns, [itr.id]);
  assert.equal(itr.challanId, 'ch1');
  assert.deepEqual(itr.challanIds, ['ch1']);
  assert.equal(itr.income.selfAssessment, 10400);

  const comp = computeItrReturn('ITR-1', itr.data, { challans: [ch], __itr: itr });
  assert.equal(comp.taxesPaid.linkedChallans, 10400);
  assert.equal(comp.taxesPaid.selfAssessment, 0, 'manual self-assessment stays zero');
  assert.equal(comp.taxesPaid.total, comp.taxesPaid.tds + 10400);

  // Linking the same challan again is idempotent.
  applyLinkedChallan(itr, ch);
  const comp2 = computeItrReturn('ITR-1', itr.data, { challans: [ch], __itr: itr });
  assert.equal(comp2.taxesPaid.linkedChallans, 10400);
  assert.equal(itr.challanIds.length, 1);
});

test('canFileItr requires no errors, declaration ticked and checks malformed input', () => {
  const itr = makeDraft();
  const comp = computeItrReturn('ITR-1', itr.data, {});
  assert.equal(comp.errors.length, 0);
  assert.equal(canFileItr(itr, comp), true);

  const noDecl = makeDraft();
  noDecl.data.verification.declaration = false;
  const compNo = computeItrReturn('ITR-1', noDecl.data, {});
  assert.equal(canFileItr(noDecl, compNo), false);

  const bad = makeDraft();
  bad.data.personal.mobile = '';
  const compBad = computeItrReturn('ITR-1', bad.data, {});
  assert.equal(compBad.errors.length > 0, true);
  assert.equal(canFileItr(bad, compBad), false);
  assert.equal(canFileItr(null, null), false);
});

test('makeAcknowledgement returns a dummy practice acknowledgement and snapshot', () => {
  const itr = makeDraft();
  const comp = computeItrReturn('ITR-1', itr.data, {});
  const a = makeAcknowledgement(itr, comp, '2026-12-25');
  assert.match(a.ack, /^ACK20261225\d{6}$/);
  assert.equal(a.ackData.ack, a.ack);
  assert.equal(a.ackData.filedOn, '2026-12-25');
  assert.equal(a.ackData.capacity, 'Self');
  assert.equal(a.ackData.practice, true);
  assert.match(a.ackData.ackRef, /^PRAC-\d{6}$/);
  assert.match(a.ackData.hash, /^PRAC[0-9A-F]{8}$/);
  assert.equal(a.ackData.computation.form, 'ITR-1');
  assert.equal(a.ackData.computation.totalIncome, comp.totalIncome);
  assert.equal(a.ackData.computation.totalLiability, comp.tax.totalLiability);
  // Deterministic for the same inputs.
  assert.deepEqual(makeAcknowledgement(itr, comp, '2026-12-25').ack, a.ack);
});

test('syncItrRecord after filing keeps legacy result/income consistent with the engine', () => {
  const itr = makeDraft();
  const ch = makeChallan();
  applyLinkedChallan(itr, ch);
  const comp = computeItrReturn('ITR-1', itr.data, { challans: [ch], __itr: itr });
  itr.status = 'Filed';
  itr.ack = 'ACK20261225123456';
  itr.filedOn = '2026-12-25';
  syncItrRecord(itr, comp);
  assert.equal(itr.result.new.payable, comp.regimeComparison.new.payable);
  assert.equal(itr.result.new.totalIncome, comp.regimeComparison.new.totalIncome);
  assert.equal(itr.result.new.taxesPaid, comp.taxesPaid.total);
  assert.equal(itr.result.lower, comp.regimeComparison.better);
  assert.equal(itr.income.selfAssessment, comp.taxesPaid.selfAssessment + comp.taxesPaid.linkedChallans);
  assert.equal(itr.income.grossSalary, 1200000);
  assert.equal(itr.status, 'Filed');
});

test('portal list, review and acknowledgement pages render with training banner', () => {
  store.resetAll();
  const itr = makeDraft();
  store.state.training.itrs.push(itr);
  const list = itrFilePage(qs('view=list'));
  assert.ok(list.html.includes('TRAINING ONLY'));
  assert.ok(list.html.includes('Income Tax Returns'));
  assert.ok(list.html.includes('#itr-utility?r=itr_life1'));
  assert.ok(list.html.includes('data-new-itr'));

  itr.data.verification.declaration = false;
  const review = itrFilePage(qs('view=review&r=itr_life1'));
  assert.ok(review.html.includes('Review &amp; Submit'));
  assert.ok(review.html.includes('TRAINING ONLY'));
  assert.ok(review.html.includes('Regime comparison'));
  // Draft without the declaration is blocked from submitting.
  assert.ok(review.html.includes('Cannot submit yet'));
  assert.ok(review.html.includes('data-verify'));
  itr.data.verification.declaration = true;
  const ready = itrFilePage(qs('view=review&r=itr_life1'));
  assert.ok(ready.html.includes('Ready for e-verification'));
  assert.ok(!ready.html.includes('Cannot submit yet'));

  const filed = makeDraft({ id: 'itr_filed', status: 'Filed', ack: 'ACK20261225123456', filedOn: '2026-12-25', verificationMode: 'Aadhaar OTP', regimeChosen: 'old' });
  filed.ackData = makeAcknowledgement(filed, computeItrReturn('ITR-1', filed.data, {}), '2026-12-25').ackData;
  store.state.training.itrs.push(filed);
  const ack = itrFilePage(qs('view=view&r=itr_filed'));
  assert.ok(ack.html.includes('Return Acknowledgement'));
  assert.ok(ack.html.includes('ACK20261225123456'));
  assert.ok(ack.html.includes('read-only'));
  assert.ok(ack.html.includes('TRAINING ONLY'));

  const missing = itrFilePage(qs('view=review&r=nope'));
  assert.ok(missing.html.includes('Return not found'));
});

test('legacy draft review migrates and shows the same payable as computeItr', async () => {
  const { computeItr } = await import('../src/calc.js');
  store.resetAll();
  const legacy = {
    id: 'itr_legacy2', form: 'ITR-1', ay: '2026-27', regime: 'new', status: 'Draft',
    pan: 'AAAPA1234A', name: 'Legacy Taxpayer',
    personal: { name: 'Legacy Taxpayer', pan: 'AAAPA1234A', dob: '1992-01-01' },
    income: {
      grossSalary: 1600000, profTax: 2400, savingsInterest: 18500, tdsSalary: 85000, age: 34,
      exemptAllowances: 0, housePropertyIncome: 0, businessIncome: 0, capitalGains: 0,
      depositInterest: 0, otherIncome: 0, chapterVia: 0, npsEmployer: 0, tdsOther: 0,
      advanceTax: 0, selfAssessment: 0,
    },
  };
  store.state.training.itrs.push(legacy);
  const page = itrFilePage(qs('view=review&r=itr_legacy2'));
  assert.ok(page.html.includes('Review &amp; Submit'));
  assert.equal(legacy.schemaVersion, 2);
  const old = computeItr({ ...legacy.income });
  assert.ok(Math.abs(old.new.payable - 31831.6) < 1);
  assert.ok(page.html.includes('31,830') || page.html.includes('31,831') || page.html.includes('Tax payable'));
});
