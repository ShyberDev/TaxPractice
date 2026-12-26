import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
};

const itrfile = await import('../src/training/itrfile.js');
const { taxpayerName, taxpayerInitials, taxpayerKindLabel, registerTaxpayerFromForm, formEligibilityError } = itrfile;

const base = {
  taxpayerType: 'Individual', pan: 'AAAPA1234A', firstName: 'Meera', lastName: 'Krishnan',
  dob: '1990-06-15', gender: 'Female', residentialStatus: 'Resident', mobile: '9000000001',
  email: 'practice@example.com', address: '12 Practice Street', city: 'Hyderabad',
  state: 'Telangana', pincode: '500001',
};

test('taxpayerName / initials / kind fallback for legacy and entity records', () => {
  assert.equal(taxpayerName({ firstName: 'Meera', lastName: 'Krishnan' }), 'Meera Krishnan');
  assert.equal(taxpayerName({ entityName: 'Practice Tech Private Limited' }), 'Practice Tech Private Limited');
  assert.equal(taxpayerName({ firstName: 'Only' }), 'Only');
  assert.equal(taxpayerName({ name: 'Legacy Name' }), 'Legacy Name');
  assert.equal(taxpayerName(null), '');
  assert.equal(taxpayerInitials({ firstName: 'Meera', lastName: 'Krishnan' }), 'MK');
  assert.equal(taxpayerInitials({ entityName: 'Practice Tech Private Limited' }), 'PT');
  assert.equal(taxpayerKindLabel({ firstName: 'Legacy' }), 'Individual');
  assert.equal(taxpayerKindLabel({ taxpayerType: 'Company' }), 'Company');
});

test('registerTaxpayerFromForm validates each taxpayer type', () => {
  const ind = registerTaxpayerFromForm(base, []);
  assert.equal(ind.ok, true);
  assert.equal(ind.taxpayer.taxpayerType, 'Individual');
  assert.equal(ind.taxpayer.firstName, 'Meera');

  // Individual name relaxed: first name alone is accepted with DOB.
  const onlyFirst = registerTaxpayerFromForm({ ...base, lastName: '' }, []);
  assert.equal(onlyFirst.ok, true);

  const noName = registerTaxpayerFromForm({ ...base, firstName: '', lastName: '' }, []);
  assert.equal(noName.ok, false);

  for (const type of ['HUF', 'Firm', 'LLP', 'Company', 'Trust/AOP/Other']) {
    const missing = registerTaxpayerFromForm({ ...base, taxpayerType: type }, []);
    assert.equal(missing.ok, false, `${type} needs an entityName`);
    const ok = registerTaxpayerFromForm({ ...base, taxpayerType: type, entityName: 'Practice Entity', dob: '', incorporationDate: '2020-04-01' }, []);
    assert.equal(ok.ok, true, `${type} should register`);
    assert.equal(ok.taxpayer.entityName, 'Practice Entity');
    assert.equal(ok.taxpayer.incorporationDate, '2020-04-01');
    assert.equal(ok.taxpayer.firstName, '');
  }

  // Duplicate PAN rejected.
  const dup = registerTaxpayerFromForm(base, [ind.taxpayer]);
  assert.equal(dup.ok, false);
  assert.ok(dup.errors.some((e) => /already registered/i.test(e)));

  // Invalid formats rejected.
  assert.equal(registerTaxpayerFromForm({ ...base, pan: 'BADPAN' }, []).ok, false);
  assert.equal(registerTaxpayerFromForm({ ...base, email: 'not-an-email' }, []).ok, false);
  assert.equal(registerTaxpayerFromForm({ ...base, mobile: '12345' }, []).ok, false);
  assert.equal(registerTaxpayerFromForm({ ...base, pincode: '12' }, []).ok, false);
  assert.equal(registerTaxpayerFromForm({ ...base, dob: '' }, []).ok, false);
});

test('formEligibilityError blocks clear mismatches and allows valid choices', () => {
  const individual = { taxpayerType: 'Individual' };
  const company = { taxpayerType: 'Company' };
  const trust = { taxpayerType: 'Trust/AOP/Other' };
  const firm = { taxpayerType: 'Firm' };

  assert.ok(formEligibilityError(company, 'ITR-1'));
  assert.ok(formEligibilityError(company, 'ITR-4'));
  assert.equal(formEligibilityError(company, 'ITR-6'), '');
  assert.equal(formEligibilityError(trust, 'ITR-7'), '');
  assert.ok(formEligibilityError(trust, 'ITR-1'));
  assert.equal(formEligibilityError(firm, 'ITR-5'), '');
  assert.ok(formEligibilityError(firm, 'ITR-3'));

  assert.ok(formEligibilityError(individual, 'ITR-4', { business: true, presumptive: false }));
  assert.equal(formEligibilityError(individual, 'ITR-4', { business: true, presumptive: true }), '');
  assert.equal(formEligibilityError(individual, 'ITR-3', { business: true }), '');
  assert.ok(formEligibilityError(individual, 'ITR-1', { business: true }));
  assert.ok(formEligibilityError(individual, 'ITR-1', { nonResident: true }));
  assert.ok(formEligibilityError(individual, 'ITR-1', { otherCapitalGains: true }));
  assert.equal(formEligibilityError(individual, 'ITR-2', { otherCapitalGains: true }), '');
  assert.equal(formEligibilityError(individual, 'ITR-1', {}), '');
  assert.ok(formEligibilityError(individual, 'ITR-5'));
  assert.ok(formEligibilityError(individual, 'NOPE'));
});
