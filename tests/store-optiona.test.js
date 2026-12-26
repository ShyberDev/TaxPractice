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

function fresh() {
  store.resetAll();
  return store.state;
}

test('defaultState includes labs attempts map and resetAll clears it', () => {
  const d = store.defaultState();
  assert.deepEqual(d.labs, { attempts: {} });
  const a = store.defaultState();
  const b = store.defaultState();
  assert.notEqual(a.labs, b.labs);
  assert.notEqual(a.labs.attempts, b.labs.attempts);

  store.resetAll();
  store.state.labs.attempts['itr1-cases'] = {
    openedAt: '2026-12-25', updatedAt: '2026-12-25', completedAt: '2026-12-25',
    inputs: { a: 1 }, cases: { p1: { passed: true } }, progress: { correct: 2 },
  };
  store.save();
  store.resetAll();
  assert.deepEqual(store.state.labs, { attempts: {} });
});

test('importBackup normalises corrupt labs and keeps valid attempts', () => {
  fresh();
  const base = JSON.parse(store.exportBackup());
  for (const bad of ['oops', [], 42, null, { attempts: 'x' }, { attempts: [] }]) {
    const backup = { ...base, labs: bad };
    store.importBackup(JSON.stringify(backup));
    assert.deepEqual(store.state.labs, { attempts: {} });
  }
  const withValid = {
    ...base,
    labs: {
      attempts: {
        'itr1-cases': {
          openedAt: '2026-12-24', updatedAt: '2026-12-25', completedAt: '',
          inputs: { gross: 100 }, cases: { p1: { passed: true } }, progress: { checked: 3 },
        },
        junk: 'not-an-object',
        arr: [],
        badInner: { inputs: 'x', cases: [], progress: null },
      },
    },
  };
  store.importBackup(JSON.stringify(withValid));
  assert.deepEqual(Object.keys(store.state.labs.attempts).sort(), ['badInner', 'itr1-cases']);
  assert.equal(store.state.labs.attempts['itr1-cases'].inputs.gross, 100);
  assert.equal(store.state.labs.attempts['itr1-cases'].cases.p1.passed, true);
  assert.deepEqual(store.state.labs.attempts.badInner, {
    openedAt: '', updatedAt: '', completedAt: '', inputs: {}, cases: {}, progress: {},
  });
});

test('ITR records are normalised on import without touching legacy income', () => {
  fresh();
  const base = JSON.parse(store.exportBackup());
  const backup = {
    ...base,
    training: {
      ...base.training,
      itrs: [
        { id: 'a', form: 'BAD', ay: '', status: 'Weird', income: { grossSalary: 100 } },
        { id: 'b', form: 'ITR-3', ay: '2026-27', status: 'Filed', data: { personal: { name: 'X' } }, income: { grossSalary: 200 } },
        { id: 'c', form: 'ITR-2', ay: '2025-26', status: 'Draft', personal: { name: 'Y' } },
      ],
      taxpayers: [{ pan: 'AAAPA1234A', firstName: 'A', lastName: 'B', taxpayerType: 'Individual' }],
      itrChallans: [{ id: 'ch1', pan: 'AAAPA1234A', ay: '2026-27', total: 500, status: 'Paid', itrId: 'b' }],
    },
  };
  store.importBackup(JSON.stringify(backup));
  const itrs = store.state.training.itrs;
  assert.equal(itrs.length, 3);
  assert.equal(itrs[0].form, 'ITR-1');
  assert.equal(itrs[0].ay, '2026-27');
  assert.equal(itrs[0].status, 'Draft');
  assert.equal(itrs[0].data, undefined, 'missing data stays absent for lazy migration');
  assert.equal(itrs[0].income.grossSalary, 100);
  assert.equal(itrs[1].schemaVersion, 2);
  assert.equal(itrs[1].status, 'Filed');
  assert.equal(itrs[1].income.grossSalary, 200);
  assert.equal(itrs[2].schemaVersion, undefined);
  assert.equal(store.state.training.taxpayers.length, 1);
  assert.equal(store.state.training.taxpayers[0].taxpayerType, 'Individual');
  assert.equal(store.state.training.itrChallans[0].itrId, 'b');
});

test('startScenario and resetBusinessData preserve labs, learn and quiz; resetAll clears all', () => {
  fresh();
  store.state.labs.attempts['itr1-cases'] = { openedAt: '2026-12-25', updatedAt: '2026-12-25', completedAt: '', inputs: {}, cases: { p1: { passed: true } }, progress: {} };
  store.state.learn.learned['itr-1'] = '2026-12-25';
  store.state.learn.checks['itr-1'] = ['docs'];
  store.state.quiz.answered['q1'] = { chosen: 1, correct: true, at: '2026-12-25' };
  store.state.training.itrs = [{ id: 'r1', form: 'ITR-1', ay: '2026-27', status: 'Draft', income: {} }];
  store.save();

  store.startScenario('income-tax-starter');
  assert.ok(store.state.labs.attempts['itr1-cases']);
  assert.equal(store.state.learn.learned['itr-1'], '2026-12-25');
  assert.equal(store.state.quiz.answered.q1.correct, true);
  assert.ok(Array.isArray(store.state.training.itrs), 'scenario replaces training records');

  store.resetBusinessData();
  assert.ok(store.state.labs.attempts['itr1-cases'], 'resetBusinessData keeps labs');
  assert.equal(store.state.learn.learned['itr-1'], '2026-12-25');
  assert.equal(store.state.quiz.answered.q1.correct, true);
  assert.deepEqual(store.state.training.itrs, []);

  store.resetAll();
  assert.deepEqual(store.state.labs, { attempts: {} });
  assert.deepEqual(store.state.learn.learned, {});
  assert.deepEqual(store.state.quiz.answered, {});
});

test('backup round-trips labs, enriched ITR data, entity taxpayers and challans', () => {
  fresh();
  store.state.labs.attempts['capital-gains-calculator'] = {
    openedAt: '2026-12-25', updatedAt: '2026-12-25', completedAt: '2026-12-25',
    inputs: { sale: 100 }, cases: {}, progress: { result: { tax: 10 } },
  };
  store.state.training.itrs = [{
    id: 'r1', form: 'ITR-2', ay: '2026-27', status: 'Draft', schemaVersion: 2,
    personal: { name: 'Practice', pan: 'AAAPA1234A' },
    data: { personal: { name: 'Practice', pan: 'AAAPA1234A', regime: 'new' } },
    income: { grossSalary: 100 },
  }];
  store.state.training.taxpayers = [{
    pan: 'AAAPA1234A', taxpayerType: 'Company', entityName: 'Practice Co', incorporationDate: '2020-04-01',
  }];
  store.state.training.itrChallans = [{
    id: 'ch1', pan: 'AAAPA1234A', ay: '2026-27', status: 'Paid', total: 1000, itrId: 'r1', linkedReturns: ['r1'],
  }];
  store.save();
  const backup = store.exportBackup();
  store.resetAll();
  assert.deepEqual(store.state.labs, { attempts: {} });
  assert.deepEqual(store.state.training.itrs, []);
  store.importBackup(backup);
  assert.equal(store.state.labs.attempts['capital-gains-calculator'].completedAt, '2026-12-25');
  assert.equal(store.state.training.itrs[0].schemaVersion, 2);
  assert.equal(store.state.training.itrs[0].data.personal.regime, 'new');
  assert.equal(store.state.training.itrs[0].income.grossSalary, 100);
  assert.equal(store.state.training.taxpayers[0].taxpayerType, 'Company');
  assert.equal(store.state.training.taxpayers[0].entityName, 'Practice Co');
  assert.deepEqual(store.state.training.itrChallans[0].linkedReturns, ['r1']);
});

test('old backup without new fields imports cleanly', () => {
  fresh();
  const legacyBackup = {
    company: { name: 'OLD CO' },
    training: { itrs: [{ id: 'old', form: 'ITR-1', ay: '2026-27', status: 'Filed', income: { grossSalary: 100 } }] },
  };
  store.importBackup(JSON.stringify(legacyBackup));
  assert.deepEqual(store.state.labs, { attempts: {} });
  assert.equal(store.state.training.itrs[0].status, 'Filed');
  assert.equal(store.state.training.itrs[0].schemaVersion, undefined);
});
