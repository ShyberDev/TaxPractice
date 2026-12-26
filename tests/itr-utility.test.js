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
const { itrUtilityPage } = await import('../src/training/itr-utility.js');
const { emptyItrData } = await import('../src/training/itr-schema.js');
const { ensureItrData } = await import('../src/training/itr-calc.js');
const { sampleByForm, presetByCase } = await import('../src/training/itr-samples.js');

const qs = (s) => new URLSearchParams(s);

test('ITR utility start screen shows banner, samples and draft form', () => {
  store.resetAll();
  const page = itrUtilityPage(qs(''));
  assert.ok(page.html.includes('TRAINING ONLY'));
  assert.ok(page.html.includes('Practice Portal'));
  assert.ok(page.html.includes('ITR Utility'));
  assert.ok(page.html.includes('Start a new practice return'));
  assert.ok(page.html.includes('Load a practice sample or case'));
  for (const f of ['ITR-1', 'ITR-2', 'ITR-3', 'ITR-4', 'ITR-5', 'ITR-6', 'ITR-7']) {
    assert.ok(page.html.includes(f), `form option ${f}`);
  }
  assert.ok(page.html.includes('ITR-1 Case P5'));
});

test('ITR utility workspace renders schema sections, summary and actions for a draft', () => {
  store.resetAll();
  const sample = sampleByForm('ITR-1');
  const itr = {
    id: 'itr_test1', form: 'ITR-1', ay: '2026-27', status: 'Draft', schemaVersion: 2,
    personal: { name: 'Meera Krishnan', pan: 'AAAPM1234A' },
    data: emptyItrData('ITR-1', sample.data), income: {}, createdAt: '2026-12-25',
  };
  ensureItrData(itr);
  store.state.training.itrs.push(itr);
  const page = itrUtilityPage(qs('r=itr_test1'));
  assert.ok(page.html.includes('TRAINING ONLY'));
  assert.ok(page.html.includes('Practice utility — not the official utility'));
  assert.ok(page.html.includes('id="sec-personal"'));
  assert.ok(page.html.includes('id="sec-schedule-s"'));
  assert.ok(page.html.includes('id="sec-schedule-hp"'));
  assert.ok(page.html.includes('id="sec-verification"'));
  assert.ok(page.html.includes('data-validate'));
  assert.ok(page.html.includes('data-save'));
  assert.ok(page.html.includes('data-json'));
  assert.ok(page.html.includes('data-reset-form'));
  assert.ok(page.html.includes('id="itr-summary"'));
  assert.ok(page.html.includes('Gross total income'));
  assert.ok(page.html.includes('Meera Krishnan'));
});

test('ITR utility renders core subset notes for ITR-6 and filed returns are read-only', () => {
  store.resetAll();
  const sample = sampleByForm('ITR-6');
  const itr = {
    id: 'itr_test6', form: 'ITR-6', ay: '2026-27', status: 'Filed', schemaVersion: 2,
    personal: { name: 'Practice Tech Private Limited', pan: 'AAAPC6789F' },
    data: emptyItrData('ITR-6', sample.data), income: {}, ack: 'ACKPRACTICE1', filedOn: '2026-12-25',
  };
  ensureItrData(itr);
  store.state.training.itrs.push(itr);
  const page = itrUtilityPage(qs('r=itr_test6'));
  assert.ok(page.html.includes('Core practice subset'));
  assert.ok(page.html.includes('Filed') && page.html.includes('read-only'));
  assert.ok(!page.html.includes('data-reset-form'), 'no reset for filed');
  assert.ok(!/data-save[\s>]/.test(page.html), 'no save for filed');
  assert.ok(page.html.includes('View acknowledgement'));
  assert.ok(page.html.includes('disabled'), 'inputs disabled for filed');
});

test('ITR utility ?form=ITR-4&new=1 creates a draft and unknown r gives a friendly card', () => {
  store.resetAll();
  const page = itrUtilityPage(qs('form=ITR-4&new=1'));
  assert.ok(page.html.includes('id="sec-schedule-bp"'));
  assert.ok(store.state.training.itrs.length === 1);
  assert.equal(store.state.training.itrs[0].form, 'ITR-4');
  assert.equal(store.state.training.itrs[0].origin, 'utility');

  const missing = itrUtilityPage(qs('r=does-not-exist'));
  assert.ok(missing.html.includes('Return not found'));
  assert.ok(missing.html.includes('#itr-utility'));
});

test('ITR utility ?case=p1 loads the ITR-1 case preset as a draft', () => {
  store.resetAll();
  const preset = presetByCase('p1');
  const page = itrUtilityPage(qs('case=p1'));
  assert.ok(page.html.includes('Meera Krishnan'));
  assert.equal(store.state.training.itrs.length, 1);
  assert.equal(store.state.training.itrs[0].data.personal.name, preset.data.personal.name);
});
