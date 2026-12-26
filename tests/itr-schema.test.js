import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ITR_SCHEMAS, ITR_FORM_CODES, AY_OPTIONS, formSchema, fieldById,
  emptyItrData, suggestItrForm, validateItrData,
} from '../src/training/itr-schema.js';

const FORM_CODES = ['ITR-1', 'ITR-2', 'ITR-3', 'ITR-4', 'ITR-5', 'ITR-6', 'ITR-7'];

test('seven ITR schemas exist in order with metadata and depths', () => {
  assert.deepEqual(ITR_SCHEMAS.map((s) => s.form), FORM_CODES);
  assert.deepEqual(ITR_FORM_CODES, FORM_CODES);
  assert.deepEqual(AY_OPTIONS, ['2026-27', '2025-26']);
  const depths = ITR_SCHEMAS.map((s) => s.depth);
  assert.deepEqual(depths, ['deep', 'deep', 'deep', 'deep', 'core', 'core', 'core']);
  for (const s of ITR_SCHEMAS) {
    assert.equal(s.ay, '2026-27');
    assert.ok(s.title.length > 4, `${s.form} title`);
    assert.ok(s.description.length > 40, `${s.form} description`);
    assert.ok(s.eligibilitySummary.length > 20, `${s.form} eligibility summary`);
    assert.ok(Array.isArray(s.sections) && s.sections.length >= 8, `${s.form} sections`);
    assert.ok(Array.isArray(s.subsetNotes), `${s.form} subsetNotes`);
    if (s.depth === 'core') {
      assert.ok(s.subsetNotes.length > 0, `${s.form} must list practice subset notes`);
      for (const note of s.subsetNotes) assert.ok(note.title && note.covers, `${s.form} subset note shape`);
    }
  }
  assert.equal(formSchema('ITR-1').form, 'ITR-1');
  assert.equal(formSchema('ITR-9'), null);
});

test('deep and core forms include their required authentic schedules', () => {
  const sectionsOf = (form) => formSchema(form).sections.map((s) => s.id);
  const base1 = ['personal', 'schedule-s', 'schedule-hp', 'schedule-os', 'schedule-via',
    'schedule-112a', 'schedule-tds1', 'schedule-tds2', 'schedule-tcs', 'schedule-it',
    'schedule-si', 'part-b-ti', 'part-b-tti', 'verification'];
  for (const id of base1) assert.ok(sectionsOf('ITR-1').includes(id), `ITR-1 missing ${id}`);

  const itr2 = sectionsOf('ITR-2');
  for (const id of [...base1, 'schedule-cg', 'schedule-ei', 'schedule-fa', 'schedule-al', 'schedule-di']) {
    assert.ok(itr2.includes(id), `ITR-2 missing ${id}`);
  }
  const itr3 = sectionsOf('ITR-3');
  for (const id of [...itr2, 'part-a-pl', 'part-a-bs', 'schedule-bp', 'schedule-dpm']) {
    assert.ok(itr3.includes(id), `ITR-3 missing ${id}`);
  }
  const itr4 = sectionsOf('ITR-4');
  for (const id of ['personal', 'schedule-s', 'schedule-hp', 'schedule-bp', 'schedule-os',
    'schedule-via', 'schedule-si', 'schedule-ei', 'schedule-tds1', 'schedule-tds2', 'schedule-tcs', 'schedule-it', 'part-b-ti', 'part-b-tti', 'verification']) {
    assert.ok(itr4.includes(id), `ITR-4 missing ${id}`);
  }
  const bpFields = formSchema('ITR-4').sections.find((s) => s.id === 'schedule-bp').fields.map((f) => f.id);
  const bpReps = formSchema('ITR-4').sections.find((s) => s.id === 'schedule-bp').repeaters.map((r) => r.id);
  for (const id of ['turnover44AD', 'receipts44ADA', 'businessName', 'presumptiveIncome44AD', 'presumptiveIncome44ADA']) {
    assert.ok(bpFields.includes(id), `ITR-4 BP missing field ${id}`);
  }
  assert.ok(bpReps.includes('vehicles44AE'), 'ITR-4 BP needs 44AE vehicles repeater');

  const core = ['personal', 'part-a-bs', 'part-a-pl', 'part-a-oi', 'part-a-qd', 'schedule-bp',
    'schedule-cg', 'schedule-os', 'schedule-via', 'schedule-si', 'schedule-tds', 'schedule-tcs',
    'schedule-it', 'part-b-ti', 'part-b-tti', 'verification'];
  for (const form of ['ITR-5', 'ITR-6', 'ITR-7']) {
    const ids = sectionsOf(form);
    for (const id of core) assert.ok(ids.includes(id), `${form} missing ${id}`);
  }
  assert.ok(sectionsOf('ITR-6').includes('schedule-mat'), 'ITR-6 needs Schedule MAT');
  assert.ok(sectionsOf('ITR-7').includes('schedule-er'), 'ITR-7 needs Schedule ER');
  assert.ok(sectionsOf('ITR-7').includes('schedule-ec'), 'ITR-7 needs Schedule EC');
});

test('schema structure: unique ids, valid field types, options, patterns and repeaters', () => {
  const validTypes = new Set(['text', 'number', 'money', 'date', 'select', 'radio', 'checkbox', 'table', 'computed', 'note']);
  for (const schema of ITR_SCHEMAS) {
    const sectionIds = new Set();
    for (const sec of schema.sections) {
      assert.ok(sec.id && !sectionIds.has(sec.id), `${schema.form} duplicate section ${sec.id}`);
      sectionIds.add(sec.id);
      assert.ok(sec.label && sec.group, `${schema.form}/${sec.id} label/group`);
      assert.ok(Array.isArray(sec.fields), `${schema.form}/${sec.id} fields array`);
      const fieldIds = new Set();
      for (const f of sec.fields) {
        assert.ok(f.id && !fieldIds.has(f.id), `${schema.form}/${sec.id} duplicate field ${f.id}`);
        fieldIds.add(f.id);
        assert.ok(validTypes.has(f.type), `${schema.form}/${f.id} bad type ${f.type}`);
        assert.ok(f.label && f.label.length > 1, `${schema.form}/${f.id} label`);
        if (f.type === 'select' || f.type === 'radio') {
          assert.ok(Array.isArray(f.options) && f.options.length >= 2, `${schema.form}/${f.id} needs >=2 options`);
        }
        if (f.pattern) assert.doesNotThrow(() => new RegExp(f.pattern), `${schema.form}/${f.id} pattern`);
        if (f.min !== undefined) assert.equal(typeof f.min, 'number', `${schema.form}/${f.id} min`);
        if (f.max !== undefined) assert.equal(typeof f.max, 'number', `${schema.form}/${f.id} max`);
        if (f.when !== undefined) assert.equal(typeof f.when, 'function', `${schema.form}/${f.id} when`);
      }
      for (const rep of sec.repeaters || []) {
        assert.ok(rep.id && !fieldIds.has(rep.id), `${schema.form}/${sec.id} duplicate repeater ${rep.id}`);
        fieldIds.add(rep.id);
        assert.ok(rep.rowLabel, `${schema.form}/${rep.id} rowLabel`);
        assert.ok(Array.isArray(rep.columns) && rep.columns.length >= 2, `${schema.form}/${rep.id} columns`);
        const colIds = new Set();
        for (const col of rep.columns) {
          assert.ok(col.id && !colIds.has(col.id), `${schema.form}/${rep.id} duplicate column ${col.id}`);
          colIds.add(col.id);
          assert.ok(validTypes.has(col.type), `${schema.form}/${rep.id}.${col.id} bad type`);
          assert.ok(col.label, `${schema.form}/${rep.id}.${col.id} label`);
          if (col.type === 'select' || col.type === 'radio') {
            assert.ok(Array.isArray(col.options) && col.options.length >= 2, `${schema.form}/${rep.id}.${col.id} options`);
          }
          if (col.pattern) assert.doesNotThrow(() => new RegExp(col.pattern));
        }
        if (rep.min !== undefined) assert.equal(typeof rep.min, 'number');
        if (rep.max !== undefined) assert.equal(typeof rep.max, 'number');
      }
      if (sec.subset) assert.equal(schema.depth, 'core', `${schema.form}/${sec.id} subset only on core forms`);
    }
    assert.equal(fieldById(schema.form, 'pan', 'personal')?.id, 'pan');
    assert.equal(fieldById(schema.form, 'nope'), null);
    assert.equal(fieldById('ITR-9', 'pan'), null);
  }
});

test('emptyItrData returns fresh deep data with every schedule and repeater initialised', () => {
  const a = emptyItrData('ITR-1');
  const b = emptyItrData('ITR-1');
  assert.equal(a.personal.regime, 'new');
  assert.equal(a.personal.residentialStatus, 'Resident');
  assert.equal(a.personal.filingSection, '139(1) - On or before due date');
  assert.equal(a.personal.state, 'Telangana');
  assert.deepEqual(a['schedule-s'].salaries, []);
  assert.deepEqual(a['schedule-hp'].properties, []);
  assert.deepEqual(a['schedule-via']['80C'], 0);
  assert.deepEqual(a.verification.declaration, false);
  assert.notEqual(a.personal, b.personal);
  a['schedule-s'].salaries.push({ rid: 'r1', grossSalary: 500000 });
  assert.equal(b['schedule-s'].salaries.length, 0);
  const c = emptyItrData('ITR-1', { personal: { name: 'Test Person', pan: 'AAAPA1234A' } });
  assert.equal(c.personal.name, 'Test Person');
  assert.equal(c.personal.regime, 'new');
  assert.equal(emptyItrData('NOPE'), null);
  // Every repeater in every schema defaults to an array.
  for (const schema of ITR_SCHEMAS) {
    const d = emptyItrData(schema.form);
    for (const sec of schema.sections) {
      for (const rep of sec.repeaters || []) {
        assert.ok(Array.isArray(d[sec.id][rep.id]), `${schema.form}/${sec.id}/${rep.id} array`);
      }
    }
  }
});

test('suggestItrForm follows the ITR Forms Guide rules', () => {
  const f = (ans) => suggestItrForm(ans).form;
  assert.equal(f({}), 'ITR-1');
  assert.equal(f(null), 'ITR-1');
  assert.equal(f({ income: 1200000, salary: true }), 'ITR-1');
  assert.equal(f({ income: 6000000, salary: true }), 'ITR-2');
  assert.equal(f({ houseProperties: 2 }), 'ITR-2');
  assert.equal(f({ ltcg112A: 125000 }), 'ITR-1');
  assert.equal(f({ ltcg112A: 125001 }), 'ITR-2');
  assert.equal(f({ otherCapitalGains: 10000 }), 'ITR-2');
  assert.equal(f({ agriculturalIncome: 5000 }), 'ITR-1');
  assert.equal(f({ agriculturalIncome: 10000 }), 'ITR-2');
  assert.equal(f({ residential: 'Non-Resident' }), 'ITR-2');
  assert.equal(f({ foreignAssets: true }), 'ITR-2');
  assert.equal(f({ director: true }), 'ITR-2');
  assert.equal(f({ unlistedShares: true }), 'ITR-2');
  assert.equal(f({ businessType: 'regular' }), 'ITR-3');
  assert.equal(f({ businessIncome: 500000 }), 'ITR-3');
  assert.equal(f({ profession: true }), 'ITR-3');
  assert.equal(f({ presumptive44AD: true, turnover: 15000000 }), 'ITR-4');
  assert.equal(f({ presumptive44AD: true, turnover: 30000000, cashReceiptsPct: 3 }), 'ITR-4');
  assert.equal(f({ presumptive44AD: true, turnover: 25000000, cashReceiptsPct: 10 }), 'ITR-3');
  assert.equal(f({ presumptive44ADA: true, profession: true, turnover: 6000000 }), 'ITR-4');
  assert.equal(f({ presumptive44ADA: true, turnover: 7600000 }), 'ITR-3');
  assert.equal(f({ presumptive44AE: true, goodsVehicles: 8 }), 'ITR-4');
  assert.equal(f({ presumptive44AE: true, goodsVehicles: 12 }), 'ITR-3');
  assert.equal(f({ presumptive44ADA: true, ltcg112A: 300000 }), 'ITR-3');
  assert.equal(f({ presumptive44AD: true, residential: 'Non-Resident' }), 'ITR-3');
  assert.equal(f({ company: true }), 'ITR-6');
  assert.equal(f({ entityType: 'company' }), 'ITR-6');
  assert.equal(f({ trust: true }), 'ITR-7');
  assert.equal(f({ entityType: 'trust' }), 'ITR-7');
  assert.equal(f({ firm: true }), 'ITR-5');
  assert.equal(f({ llp: true }), 'ITR-5');
  assert.equal(f({ entityType: 'llp' }), 'ITR-5');
  assert.equal(f({ partnersRemuneration: true }), 'ITR-3');

  for (const ans of [{}, { company: true }, { presumptive44ADA: true, turnover: 6000000 }, { ltcg112A: 200000 }]) {
    const res = suggestItrForm(ans);
    assert.ok(Array.isArray(res.reasons) && res.reasons.length >= 1);
    assert.ok(Array.isArray(res.warnings));
    assert.ok(res.reasons.every((r) => typeof r === 'string' && r.length > 5));
  }
  assert.ok(suggestItrForm({ company: true }).reasons.some((r) => /company/i.test(r)));
  assert.ok(suggestItrForm({ trust: true }).reasons.some((r) => /trust|association|society/i.test(r)));
  assert.ok(suggestItrForm({ presumptive44ADA: true, turnover: 6000000 }).reasons.some((r) => /44ADA/i.test(r)));
  assert.ok(suggestItrForm({ ltcg112A: 200000 }).reasons.some((r) => /112A|capital gain/i.test(r)));
});

function validItr1() {
  const data = emptyItrData('ITR-1');
  Object.assign(data.personal, {
    name: 'Practice Taxpayer', pan: 'AAAPA1234A', dob: '1990-01-01',
    mobile: '9876543210', email: 'practice@example.com', address: '1 Practice Street',
    city: 'Hyderabad', state: 'Telangana', pincode: '500001',
    residentialStatus: 'Resident', filingSection: '139(1) - On or before due date', regime: 'new',
  });
  data['schedule-s'].salaries.push({
    rid: 'r1', employer: 'Practice Employer', tan: 'HYDP12345A', grossSalary: 1000000,
    exemptAllowances: 0, hraReceived: 0, rentPaid: 0, basicSalary: 0, metro: false,
    ltaExempt: 0, perquisites: 0, profitsInLieu: 0, retirementExempt: 0, professionalTax: 0,
  });
  Object.assign(data.verification, {
    capacity: 'Self', place: 'Hyderabad', date: '2026-12-25', declaration: true,
  });
  return data;
}

test('validateItrData checks identity, patterns, conditional fields and verification', () => {
  const ok = validItr1();
  const clean = validateItrData('ITR-1', ok, { form: 'ITR-1' });
  assert.ok(Array.isArray(clean.errors) && Array.isArray(clean.warnings));
  assert.equal(clean.errors.length, 0, JSON.stringify(clean.errors));
  assert.equal(clean.warnings.length, 0, JSON.stringify(clean.warnings));

  const missing = validItr1();
  missing.personal.name = '';
  missing.personal.pan = '';
  missing.personal.email = 'not-an-email';
  missing.personal.mobile = '12345';
  missing.personal.pincode = '5000';
  missing.verification.declaration = false;
  const res = validateItrData('ITR-1', missing);
  const errs = res.errors;
  assert.ok(errs.some((e) => e.fieldId === 'name' && e.sectionId === 'personal'));
  assert.ok(errs.some((e) => e.fieldId === 'pan'));
  assert.ok(errs.some((e) => e.fieldId === 'email'));
  assert.ok(errs.some((e) => e.fieldId === 'mobile'));
  assert.ok(errs.some((e) => e.fieldId === 'pincode'));
  assert.ok(errs.some((e) => e.fieldId === 'declaration' && e.sectionId === 'verification'));
  for (const e of errs) {
    assert.equal(e.severity, 'error');
    assert.ok(e.message.length > 4);
    assert.deepEqual(e.jump, { sectionId: e.sectionId, fieldId: e.fieldId });
  }
  assert.ok(errs.some((e) => /PAN/i.test(e.message)));
  for (const e of res.warnings) assert.equal(e.severity, 'warning');

  // Invalid optional field errors only when provided; hidden fields never block.
  const optional = validItr1();
  optional.personal.ifsc = 'BAD';
  assert.ok(validateItrData('ITR-1', optional).errors.some((e) => e.fieldId === 'ifsc'));
  const blankOptional = validItr1();
  blankOptional.personal.ifsc = '';
  assert.equal(validateItrData('ITR-1', blankOptional).errors.length, 0);
  blankOptional.personal.aadhaar = '123';
  // Aadhaar is optional but validated when present.
  assert.ok(validateItrData('ITR-1', blankOptional).errors.some((e) => e.fieldId === 'aadhaar'));

  // Negative money values fail min bound.
  const neg = validItr1();
  neg['schedule-s'].salaries[0].grossSalary = -50;
  assert.ok(validateItrData('ITR-1', neg).errors.some((e) => e.fieldId === 'grossSalary'));

  // Conditional required field: ITR-4 businessName only required when turnover/receipts exist.
  const itr4 = emptyItrData('ITR-4');
  Object.assign(itr4.personal, validItr1().personal);
  Object.assign(itr4.verification, validItr1().verification);
  const noBiz = validateItrData('ITR-4', itr4);
  assert.ok(!noBiz.errors.some((e) => e.fieldId === 'businessName'));
  itr4['schedule-bp'].turnover44AD = 1000000;
  const withBiz = validateItrData('ITR-4', itr4);
  assert.ok(withBiz.errors.some((e) => e.fieldId === 'businessName' && e.sectionId === 'schedule-bp'));

  // Unknown/garbage data never throws and returns structured errors.
  for (const bad of [null, undefined, 'x', 42, [], { personal: 'nope' }]) {
    const r = validateItrData('ITR-1', bad);
    assert.ok(Array.isArray(r.errors) && r.errors.length > 0);
    assert.ok(Array.isArray(r.warnings));
  }
  assert.deepEqual(validateItrData('NOPE', {}), { errors: [], warnings: [] });
});

test('validateItrData emits ITR-1 and ITR-4 eligibility warnings and ITR-5-7 balance-sheet warnings', () => {
  const rich = validItr1();
  rich['schedule-s'].salaries[0].grossSalary = 6000000;
  rich['schedule-hp'].properties.push({ rid: 'h1', type: 'let', rentReceived: 300000, municipalTaxes: 0, interestOnLoan: 0 });
  rich['schedule-hp'].properties.push({ rid: 'h2', type: 'self', interestOnLoan: 0 });
  rich['schedule-112a'].equitySales.push({ rid: 'e1', scrip: 'Practice Ltd', saleValue: 500000, costOfAcquisition: 250000 });
  rich['schedule-os'].agriculturalIncome = 20000;
  const res = validateItr1Warnings(rich);
  const text = res.warnings.map((w) => w.message).join(' | ');
  assert.ok(/ITR-2/.test(text), `expected ITR-2 guidance, got: ${text}`);
  assert.ok(/50/.test(text), 'expected 50 lakh warning');
  assert.ok(/house property/i.test(text), 'expected house property warning');
  assert.ok(/112A|capital gain/i.test(text), 'expected 112A warning');
  assert.ok(/agricultural/i.test(text), 'expected agricultural income warning');
  assert.equal(res.errors.length, 0, JSON.stringify(res.errors));

  const nonRes = validItr1();
  nonRes.personal.residentialStatus = 'Non-Resident';
  assert.ok(validateItrData('ITR-1', nonRes).warnings.some((w) => /ITR-2/.test(w.message)));

  const itr4 = emptyItrData('ITR-4');
  Object.assign(itr4.personal, validItr1().personal);
  Object.assign(itr4.verification, validItr1().verification);
  itr4['schedule-bp'].businessName = 'Practice Traders';
  itr4['schedule-bp'].turnover44AD = 15000000;
  const right = validateItrData('ITR-4', itr4);
  assert.equal(right.errors.length, 0, JSON.stringify(right.errors));
  assert.ok(!right.warnings.some((w) => /44AD/.test(w.message)));
  itr4['schedule-bp'].turnover44AD = 25000000;
  itr4['schedule-bp'].cashReceipts44AD = 5000000;
  assert.ok(validateItrData('ITR-4', itr4).warnings.some((w) => /ITR-3/.test(w.message) && /44AD/.test(w.message)));
  itr4['schedule-bp'].turnover44AD = 0;
  itr4['schedule-bp'].receipts44ADA = 9000000;
  assert.ok(validateItrData('ITR-4', itr4).warnings.some((w) => /ITR-3/.test(w.message) && /44ADA/.test(w.message)));
  itr4['schedule-bp'].receipts44ADA = 0;
  itr4['schedule-bp'].vehicles44AE = Array.from({ length: 11 }, (_, i) => ({ rid: `v${i}`, vehicleType: 'other', months: 12 }));
  assert.ok(validateItrData('ITR-4', itr4).warnings.some((w) => /ITR-3/.test(w.message) && /44AE/.test(w.message)));

  const itr5 = emptyItrData('ITR-5');
  Object.assign(itr5.personal, { ...validItr1().personal, regime: undefined });
  Object.assign(itr5.verification, validItr1().verification);
  itr5['part-a-bs'].fixedAssets = 1000000;
  itr5['part-a-bs'].capital = 800000;
  assert.ok(validateItrData('ITR-5', itr5).warnings.some((w) => /balance sheet/i.test(w.message)));
});

function validateItr1Warnings(data) {
  return validateItrData('ITR-1', data, { form: 'ITR-1' });
}
