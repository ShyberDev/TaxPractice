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
const { SCENARIOS, scenarioById, hasStoredData } = await import('../src/scenarios.js');
const { computeProgress } = await import('../src/progress.js');

const KEY = 'taxpractice.state.v1';
const ACCOUNTS_KEY = 'taxpractice.accounts.v1';
const ACTIVE_KEY = 'taxpractice.session.v1';
const EMPTY_SETUP = { choice: '', scenarioId: '', loadedAt: '', decidedAt: '' };
const BOOK_KEYS = ['contacts', 'items', 'invoices', 'challans', 'notes', 'purchases', 'quotations',
  'purchaseOrders', 'requisitions', 'expenses', 'payments', 'journals', 'objects', 'tickets'];
const TRAINING_ARRAYS = ['gstApplications', 'taxpayers', 'itrs', 'itrChallans', 'tan', 'tdsChallans',
  'tdsStatements', 'establishments', 'employees', 'ecrReturns', 'esiReturns', 'fastds'];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

test('defaultState carries clean setup, neutral demo contact and fresh per-student company', () => {
  const demo = store.defaultState();
  assert.deepEqual(demo.setup, EMPTY_SETUP);
  assert.equal(demo.company.name, 'SAI TRADING CO');
  assert.equal(demo.company.phone, '9000000000');
  assert.notEqual(demo.company.phone, '9014644586');
  assert.equal(demo.company.gstin, '');

  const fresh = store.defaultState('NEW1', 'New Student');
  assert.deepEqual(fresh.setup, EMPTY_SETUP);
  assert.equal(fresh.company.name, 'NEW PRACTICE CO');
  assert.equal(fresh.company.legalName, 'NEW STUDENT');
  assert.equal(fresh.company.phone, '9000000000');
  assert.deepEqual(store.freshCompanyFor('NEW1', 'New Student'), fresh.company);
  // Every call returns fresh nested objects.
  const a = store.defaultState('NEW1', 'New Student');
  const b = store.defaultState('NEW1', 'New Student');
  assert.notEqual(a.company, b.company);
  assert.notEqual(a.setup, b.setup);
  assert.notEqual(a.training.gstReturns, b.training.gstReturns);
});

test('registering a student starts undecided with a fresh profile saved under their own key', async () => {
  await store.registerUser({ userId: 'new1', name: 'New Student', password: 'pass1234' });
  assert.equal(store.state.session.loggedIn, true);
  assert.equal(store.state.session.userId, 'NEW1');
  assert.deepEqual(store.state.setup, EMPTY_SETUP);
  assert.equal(store.state.company.name, 'NEW PRACTICE CO');
  assert.equal(store.state.company.legalName, 'NEW STUDENT');
  assert.equal(store.state.company.phone, '9000000000');
  assert.equal(hasStoredData(store.state), false);
  for (const key of BOOK_KEYS) assert.deepEqual(store.state[key], []);
  for (const key of TRAINING_ARRAYS) assert.deepEqual(store.state.training[key], []);
  assert.deepEqual(store.state.training.gstReturns, { gstr1: [], gstr3b: [], gstr9: [] });

  const stored = JSON.parse(localStorage.getItem(`${KEY}.NEW1`));
  assert.deepEqual(stored.setup, EMPTY_SETUP);
  assert.equal(JSON.parse(localStorage.getItem(KEY) || 'null')?.company?.name === 'NEW PRACTICE CO', false,
    'demo bucket must not hold NEW1 data');
  assert.equal(JSON.parse(localStorage.getItem(ACCOUNTS_KEY)).users.NEW1.name, 'New Student');
  assert.equal(localStorage.getItem(ACTIVE_KEY), 'NEW1');
});

test('startScenario rejects unknown ids without changing state', () => {
  const before = JSON.stringify(store.state);
  assert.throws(() => store.startScenario('not-a-scenario'), /Unknown starter scenario/);
  assert.equal(JSON.stringify(store.state), before);
});

test('startScenario replaces business data and pending drafts while keeping study progress', () => {
  // Seed study progress plus pending records/drafts that must be wiped.
  store.state.learn.learned['accounting-basics'] = '2026-12-25';
  store.state.learn.checks['gst-registration'] = '2026-12-25';
  store.state.quiz.answered['gst-3b-due'] = { chosen: 2, correct: true, at: '2026-12-25' };
  store.state.quiz.sessions.push({ id: 'qs1', total: 1 });
  store.state.contacts.push({ id: 'old_c', type: 'Customer', name: 'Old Customer' });
  store.state.training.gstApplications.push({ id: 'old_app', status: 'Pending' });
  store.state.training.tdsDrafts = { old: { id: 'draft' } };
  store.state.training.gstDrafts = { old: { id: 'draft' } };
  const sessionBefore = { ...store.state.session };

  const meta = store.startScenario('gst-goods-trader');
  assert.equal(meta, scenarioById('gst-goods-trader'));
  assert.equal(store.state.company.name, 'Ravi Traders');
  assert.equal(hasStoredData(store.state), true);
  // Books come from the scenario, not the old state.
  assert.equal(store.state.contacts.length, 4);
  assert.ok(store.state.contacts.every((c) => c.id.startsWith('gst_')));
  assert.equal(store.state.invoices.length, 2);
  assert.equal(store.state.training.gstApplications.length, 0);
  assert.equal(store.state.training.gstDrafts, undefined, 'old gst drafts map must be removed');
  assert.equal(store.state.training.tdsDrafts, undefined, 'old tds drafts map must be removed');
  // Session, learn and quiz survive untouched.
  assert.deepEqual(store.state.session, sessionBefore);
  assert.deepEqual(store.state.learn.learned, { 'accounting-basics': '2026-12-25' });
  assert.deepEqual(store.state.learn.checks, { 'gst-registration': '2026-12-25' });
  assert.deepEqual(store.state.quiz.answered, { 'gst-3b-due': { chosen: 2, correct: true, at: '2026-12-25' } });
  assert.equal(store.state.quiz.sessions.length, 1);
  // Setup records the choice with ISO dates.
  assert.equal(store.state.setup.choice, 'scenario');
  assert.equal(store.state.setup.scenarioId, 'gst-goods-trader');
  assert.match(store.state.setup.loadedAt, ISO_DATE);
  assert.match(store.state.setup.decidedAt, ISO_DATE);
  // Persisted to NEW1's own key.
  const stored = JSON.parse(localStorage.getItem(`${KEY}.NEW1`));
  assert.deepEqual(stored.setup, store.state.setup);
  assert.equal(stored.invoices.length, 2);
  assert.equal(stored.company.name, 'Ravi Traders');
  assert.equal(stored.training.gstDrafts, undefined);
  // Progress derives from the seeded slice without any seeded approvals/filings.
  const p = computeProgress(store.state);
  assert.equal(p.overall.done, 6, 'seeded books tick accounting/contact/item/invoice/purchase + saved invoice + accounting guide');
  assert.equal(p.nextStep.id, 'acc-quiz');
  assert.equal(p.tracks.find((t) => t.id === 'gst').steps.find((s) => s.id === 'gst-gstin').done, false);
});

test('switching scenarios replaces the previous starter books but keeps study progress', () => {
  store.startScenario('tds-payroll-services');
  assert.equal(store.state.company.name, 'Meera Services');
  assert.equal(store.state.training.establishments.length, 1);
  assert.equal(store.state.training.employees.length, 3);
  assert.equal(store.state.invoices.length, 2);
  assert.equal(store.state.contacts.length, 4);
  assert.equal(store.state.setup.scenarioId, 'tds-payroll-services');
  assert.equal(store.state.learn.learned['accounting-basics'], '2026-12-25');
  assert.equal(store.state.quiz.answered['gst-3b-due'].chosen, 2);

  store.startScenario('income-tax-starter');
  assert.equal(store.state.company.name, 'Ananya Rao');
  assert.equal(store.state.invoices.length, 0);
  assert.equal(store.state.training.establishments.length, 0);
  assert.equal(store.state.training.itrs.length, 1);
  assert.equal(store.state.setup.scenarioId, 'income-tax-starter');
  assert.equal(hasStoredData(store.state), true);
  assert.equal(store.state.learn.learned['accounting-basics'], '2026-12-25');
});

test('skipStarter marks the decision without touching existing records or study data', () => {
  store.startScenario('fastds-investor');
  store.state.learn.learned['tan-registration'] = '2026-12-25';
  const snapshot = {
    invoices: JSON.parse(JSON.stringify(store.state.invoices)),
    training: JSON.parse(JSON.stringify(store.state.training)),
    learn: JSON.parse(JSON.stringify(store.state.learn)),
    quiz: JSON.parse(JSON.stringify(store.state.quiz)),
    company: { ...store.state.company },
  };
  store.skipStarter();
  assert.deepEqual(store.state.setup, {
    choice: 'skip', scenarioId: '', loadedAt: '', decidedAt: store.state.setup.decidedAt,
  });
  assert.match(store.state.setup.decidedAt, ISO_DATE);
  assert.deepEqual(store.state.invoices, snapshot.invoices);
  assert.deepEqual(store.state.training, snapshot.training);
  assert.deepEqual(store.state.learn, snapshot.learn);
  assert.deepEqual(store.state.quiz, snapshot.quiz);
  assert.deepEqual(store.state.company, snapshot.company);
  assert.equal(JSON.parse(localStorage.getItem(`${KEY}.NEW1`)).setup.choice, 'skip');
});

test('resetBusinessData clears profile, books, training and drafts, keeps study data, and sets skip', () => {
  store.startScenario('gst-goods-trader');
  store.state.learn.learned['gst-registration'] = '2026-12-25';
  store.state.learn.checks['itr-1'] = '2026-12-25';
  store.state.quiz.answered['gst-3b-due'] = { chosen: 2, correct: true, at: '2026-12-25' };
  store.state.quiz.sessions.push({ id: 'qs2', total: 1 });
  store.state.contacts.push({ id: 'extra', type: 'Customer', name: 'Extra' });
  store.state.training.gstApplications = [{ id: 'pending', status: 'Pending' }];
  store.state.training.tdsDrafts = { a: { id: 'a' } };
  store.state.training.gstDrafts = { b: { id: 'b' } };

  store.resetBusinessData();
  assert.equal(store.state.company.name, 'NEW PRACTICE CO');
  assert.equal(store.state.company.legalName, 'NEW STUDENT');
  assert.equal(store.state.company.phone, '9000000000');
  assert.equal(store.state.company.state, 'Telangana');
  assert.equal(store.state.company.stateCode, '36');
  assert.equal(store.state.company.gstin, '');
  for (const key of BOOK_KEYS) assert.deepEqual(store.state[key], [], `${key} should be empty`);
  for (const key of TRAINING_ARRAYS) assert.deepEqual(store.state.training[key], [], `${key} should be empty`);
  assert.deepEqual(store.state.training.gstReturns, { gstr1: [], gstr3b: [], gstr9: [] });
  assert.equal(store.state.training.gstDrafts, undefined);
  assert.equal(store.state.training.tdsDrafts, undefined);
  assert.deepEqual(store.state.learn.learned, {
    'accounting-basics': '2026-12-25', 'tan-registration': '2026-12-25', 'gst-registration': '2026-12-25',
  });
  assert.deepEqual(store.state.learn.checks, {
    'gst-registration': '2026-12-25', 'itr-1': '2026-12-25',
  });
  assert.equal(store.state.quiz.answered['gst-3b-due'].chosen, 2);
  assert.equal(store.state.quiz.sessions.length, 2);
  assert.equal(store.state.session.loggedIn, true);
  assert.equal(store.state.session.userId, 'NEW1');
  assert.equal(store.state.setup.choice, 'skip');
  assert.equal(store.state.setup.scenarioId, '');
  assert.equal(store.state.setup.loadedAt, '');
  assert.match(store.state.setup.decidedAt, ISO_DATE);
  assert.equal(hasStoredData(store.state), false);
  const stored = JSON.parse(localStorage.getItem(`${KEY}.NEW1`));
  assert.equal(stored.setup.choice, 'skip');
  assert.equal(stored.invoices.length, 0);
  assert.equal(stored.learn.learned['gst-registration'], '2026-12-25');
  // Progress now derives only from the kept study records.
  assert.deepEqual(computeProgress(store.state).overall, { done: 3, total: 29, pct: 10 });
});

test('resetBusinessData on the demo account restores the demo starting profile', async () => {
  await store.loginUser(store.DEMO_USER, store.DEMO_PASSWORD);
  assert.equal(store.state.session.userId, 'SHYAMSAI');
  store.startScenario('income-tax-starter');
  store.resetBusinessData();
  assert.equal(store.state.company.name, 'SAI TRADING CO');
  assert.equal(store.state.company.legalName, 'SAI KRISHNA');
  assert.equal(store.state.company.phone, '9000000000');
  assert.equal(store.state.setup.choice, 'skip');
  assert.equal(hasStoredData(store.state), false);
  await store.loginUser('NEW1', 'pass1234');
  assert.equal(store.state.company.name, 'NEW PRACTICE CO');
});

test('resetAll clears books, training, study data and setup decision', () => {
  store.startScenario('tds-payroll-services');
  store.state.learn.learned['pf-registration'] = '2026-12-25';
  store.state.quiz.answered['gst-3b-due'] = { chosen: 2, correct: true, at: '2026-12-25' };
  store.state.quiz.sessions.push({ id: 'qs3', total: 1 });
  store.state.learn.checks['gst-registration'] = '2026-12-25';
  store.resetAll();
  assert.deepEqual(store.state.setup, EMPTY_SETUP);
  assert.equal(store.state.company.name, 'NEW PRACTICE CO');
  assert.equal(store.state.company.legalName, 'NEW STUDENT');
  assert.equal(store.state.session.loggedIn, true);
  assert.equal(store.state.session.userId, 'NEW1');
  assert.deepEqual(store.state.learn, { learned: {}, checks: {}, lastTopic: '' });
  assert.deepEqual(store.state.quiz, { answered: {}, sessions: [] });
  for (const key of BOOK_KEYS) assert.deepEqual(store.state[key], []);
  for (const key of TRAINING_ARRAYS) assert.deepEqual(store.state.training[key], []);
  assert.equal(hasStoredData(store.state), false);
  assert.deepEqual(JSON.parse(localStorage.getItem(`${KEY}.NEW1`)).setup, EMPTY_SETUP);
  assert.equal(store.state.session.name, 'New Student');
});

test('exportBackup and importBackup round-trip setup, scenario records and derived progress', () => {
  for (const scenario of SCENARIOS) {
    store.resetAll();
    store.startScenario(scenario.id);
    store.state.learn.learned['accounting-basics'] = '2026-12-25';
    store.state.learn.checks['itr-1'] = '2026-12-25';
    store.state.quiz.answered['gst-3b-due'] = { chosen: 2, correct: true, at: '2026-12-25' };
    store.save();
    const progressBefore = computeProgress(store.state);
    const backup = store.exportBackup();
    const parsed = JSON.parse(backup);
    assert.equal(parsed.setup.choice, 'scenario');
    assert.equal(parsed.setup.scenarioId, scenario.id);
    assert.equal('learn' in parsed && 'quiz' in parsed, true);
    const expectedCompany = parsed.company.name;
    const expectedInvoices = parsed.invoices.length;

    store.resetAll();
    assert.deepEqual(store.state.setup, EMPTY_SETUP);
    store.importBackup(backup);
    assert.deepEqual(store.state.setup, parsed.setup);
    assert.equal(store.state.company.name, expectedCompany);
    assert.equal(store.state.invoices.length, expectedInvoices);
    assert.deepEqual(computeProgress(store.state), progressBefore);
    assert.equal(store.state.session.userId, 'NEW1');
    assert.equal(store.state.session.loggedIn, true);
    assert.equal(store.state.session.name, 'New Student');
    assert.deepEqual(JSON.parse(localStorage.getItem(`${KEY}.NEW1`)).setup, parsed.setup);
  }
});

test('importBackup normalises old, missing and corrupt setup records', () => {
  store.resetAll();
  store.startScenario('gst-goods-trader');
  const backup = JSON.parse(store.exportBackup());
  const tryImport = (mutate) => {
    const copy = JSON.parse(JSON.stringify(backup));
    mutate(copy);
    store.importBackup(JSON.stringify(copy));
    return store.state.setup;
  };

  // Pre-feature backup with no setup key at all.
  const legacy = tryImport((b) => { delete b.setup; });
  assert.deepEqual(legacy, EMPTY_SETUP);
  assert.equal(hasStoredData(store.state), true, 'legacy records still exist');
  assert.ok(computeProgress(store.state).overall.done > 0);

  assert.deepEqual(tryImport((b) => { b.setup = null; }), EMPTY_SETUP);
  assert.deepEqual(tryImport((b) => { b.setup = 'skip'; }), EMPTY_SETUP);
  assert.deepEqual(tryImport((b) => { b.setup = []; }), EMPTY_SETUP);
  assert.deepEqual(tryImport((b) => {
    b.setup = { choice: 'other', scenarioId: 'gst-goods-trader', loadedAt: '2026-12-25', decidedAt: '2026-12-25' };
  }), EMPTY_SETUP);
  assert.deepEqual(tryImport((b) => {
    b.setup = { choice: 7, scenarioId: 9, loadedAt: {}, decidedAt: [] };
  }), EMPTY_SETUP);
  // Scenario choice with missing or unknown scenario id falls back to undecided.
  assert.deepEqual(tryImport((b) => {
    b.setup = { choice: 'scenario', scenarioId: '', loadedAt: '2026-12-25', decidedAt: '2026-12-25' };
  }), EMPTY_SETUP);
  assert.deepEqual(tryImport((b) => {
    b.setup = { choice: 'scenario', scenarioId: 'unknown-scenario', loadedAt: '2026-12-25', decidedAt: '2026-12-25' };
  }), EMPTY_SETUP);
  assert.deepEqual(tryImport((b) => {
    b.setup = { choice: 'scenario', scenarioId: 'gst-goods-trader', loadedAt: 42, decidedAt: '2026-12-24' };
  }), { choice: 'scenario', scenarioId: 'gst-goods-trader', loadedAt: '', decidedAt: '2026-12-24' });

  // Skip clears any leftover scenario fields, keeping only the decision date.
  assert.deepEqual(tryImport((b) => {
    b.setup = { choice: 'skip', scenarioId: 'gst-goods-trader', loadedAt: '2026-12-25', decidedAt: '2026-12-24', extra: true };
  }), { choice: 'skip', scenarioId: '', loadedAt: '', decidedAt: '2026-12-24' });
  assert.deepEqual(tryImport((b) => {
    b.setup = { choice: 'skip', scenarioId: 5, loadedAt: null, decidedAt: 99 };
  }), { choice: 'skip', scenarioId: '', loadedAt: '', decidedAt: '' });

  // Valid skip and valid scenario round-trip.
  assert.deepEqual(tryImport((b) => {
    b.setup = { choice: 'skip', scenarioId: '', loadedAt: '', decidedAt: '2026-12-25' };
  }), { choice: 'skip', scenarioId: '', loadedAt: '', decidedAt: '2026-12-25' });
  assert.deepEqual(tryImport((b) => {
    b.setup = { choice: 'scenario', scenarioId: 'fastds-investor', loadedAt: '2026-12-25', decidedAt: '2026-12-25' };
  }), { choice: 'scenario', scenarioId: 'fastds-investor', loadedAt: '2026-12-25', decidedAt: '2026-12-25' });
});

test('stored legacy state without setup loads undecided and keeps its records', async () => {
  await store.registerUser({ userId: 'legacy1', name: 'Legacy Learner', password: 'pass1234' });
  const legacy = JSON.parse(localStorage.getItem(`${KEY}.LEGACY1`));
  delete legacy.setup;
  legacy.contacts = [{ id: 'legacy_c', type: 'Customer', name: 'Legacy Customer' }];
  localStorage.setItem(`${KEY}.LEGACY1`, JSON.stringify(legacy));
  // A fresh module instance simulates a page reload reading LEGACY1's old save.
  const freshStore = await import('../src/store.js?legacy-reload=1');
  assert.equal(freshStore.state.session.userId, 'LEGACY1');
  assert.equal(freshStore.state.session.loggedIn, true);
  assert.deepEqual(freshStore.state.setup, EMPTY_SETUP);
  assert.equal(freshStore.state.contacts.length, 1);
  assert.equal(freshStore.state.contacts[0].name, 'Legacy Customer');
  assert.equal(freshStore.state.company.name, 'LEGACY PRACTICE CO');
  assert.equal(hasStoredData(freshStore.state), true);
});

function legacyPass(text) {
  const s = `taxpractice:${String(text ?? '')}`;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(36)}${(h1 >>> 0).toString(36)}`;
}

test('passwords are stored as salted PBKDF2 hashes and weak legacy hashes upgrade', async () => {
  await assert.rejects(
    () => store.registerUser({ userId: 'short1', name: 'Short Pass', password: '1234567' }),
    /at least 8/,
  );
  await store.registerUser({ userId: 'hash1', name: 'Hash One', password: 'strongpass1' });
  await store.registerUser({ userId: 'hash2', name: 'Hash Two', password: 'strongpass1' });
  const accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY));
  const h1 = accounts.users.HASH1.passwordHash;
  const h2 = accounts.users.HASH2.passwordHash;
  assert.equal(h1.algo, 'PBKDF2-SHA-256');
  assert.equal(h1.iterations, 210000);
  assert.notEqual(h1.salt, h2.salt);
  assert.notEqual(h1.hash, h2.hash);
  assert.ok(!JSON.stringify(accounts).includes('strongpass1'));
  await assert.rejects(() => store.loginUser('HASH1', 'wrongpass1'), /Incorrect password/);
  await store.loginUser('HASH1', 'strongpass1');
  assert.equal(store.state.session.userId, 'HASH1');

  // Simulate an account made by an old build with the small non-crypto hash.
  accounts.users.OLD1 = { userId: 'OLD1', name: 'Old Student', passwordHash: legacyPass('oldpass1'), createdAt: '2026-12-01' };
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  await store.loginUser('old1', 'oldpass1');
  assert.equal(store.state.session.userId, 'OLD1');
  const upgraded = JSON.parse(localStorage.getItem(ACCOUNTS_KEY)).users.OLD1.passwordHash;
  assert.equal(upgraded.algo, 'PBKDF2-SHA-256');
});
