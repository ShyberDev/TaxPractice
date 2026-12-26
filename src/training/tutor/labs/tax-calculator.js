// Income tax calculator lab: compares old and new regime for a resident individual.
// Pure data plus computeLab; uses the shared ITR calculation engine.

import { computeSimpleTax } from '../../itr-calc.js';

const num = (v) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};
const r = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;

export function computeLab(input = {}) {
  const i = input && typeof input === 'object' ? input : {};
  const age = Math.max(0, num(i.age) || 36);
  if (!(num(i.grossSalary) > 0) && !(num(i.businessIncome) > 0) && !(num(i.housePropertyIncome) !== 0) && !(num(i.depositInterest) > 0) && !(num(i.savingsInterest) > 0)) {
    return { ok: false, error: 'Enter salary, business income, house property income or interest.' };
  }
  const base = {
    age,
    grossSalary: num(i.grossSalary), basicSalary: num(i.basicSalary), hraReceived: num(i.hraReceived),
    rentPaid: num(i.rentPaid), metro: Boolean(i.metro), profTax: num(i.profTax),
    housePropertyIncome: num(i.housePropertyIncome), businessIncome: num(i.businessIncome),
    savingsInterest: num(i.savingsInterest), depositInterest: num(i.depositInterest),
    dividend: num(i.dividend), otherIncome: num(i.otherIncome),
    '80C': num(i['80C']), '80D': num(i['80D']), '80CCD1B': num(i['80CCD1B']),
    '80CCD2Employer': num(i['80CCD2Employer']), '80E': num(i['80E']),
  };
  const newReg = computeSimpleTax({ ...base, regime: 'new' });
  // Self-occupied house property interest is allowed only in the old regime.
  const oldBase = { ...base };
  if (num(i.housePropertyIncome) < 0) oldBase.housePropertyIncome = num(i.housePropertyIncome);
  if (oldBase.housePropertyIncome > 0) oldBase.housePropertyIncome = num(i.housePropertyIncome);
  // House property loss is allowed in both regimes; for self-occupied interest the input
  // is treated as old-regime only when a negative house property income is entered.
  oldBase.housePropertyIncome = num(i.housePropertyIncome);
  const oldReg = computeSimpleTax({ ...oldBase, regime: 'old' });
  const newTax = r(newReg.tax.totalTax);
  const oldTax = r(oldReg.tax.totalTax);
  const better = newTax <= oldTax ? 'New regime' : 'Old regime';
  const lines = [
    { label: 'Age', value: `${age} years` },
    { label: 'Total income — new regime', value: r(newReg.totalIncome), unit: '₹' },
    { label: 'Tax payable — new regime (incl. cess)', value: newTax, unit: '₹' },
    { label: 'Total income — old regime', value: r(oldReg.totalIncome), unit: '₹' },
    { label: 'Tax payable — old regime (incl. cess)', value: oldTax, unit: '₹' },
    { label: 'Better regime', value: `${better}${newTax === oldTax ? ' (same tax)' : ` — saves ₹${Math.abs(newTax - oldTax).toLocaleString('en-IN')}`}` },
  ];
  const notes = [
    `New regime: standard deduction ₹75,000; slabs 4–8 L 5%, 8–12 L 10%, 12–16 L 15%, 16–20 L 20%, 20–24 L 25%, above 24 L 30%. Rebate under section 156 up to ₹60,000 where total income is up to ₹12,00,000; marginal relief applies above ₹12,00,000.`,
    `Old regime: basic exemption ₹2,50,000 (₹3,00,000 senior citizen, ₹5,00,000 super senior); chapter VI-A deductions are allowed only in this regime.`,
    'This is a study calculator. Capital gains, surcharge and special cases like foreign assets are not modelled here.',
  ];
  return { ok: true, result: { headline: `${better} gives the lower tax: ₹${Math.min(newTax, oldTax).toLocaleString('en-IN')}`, lines, notes } };
}

const LAB = {
  kind: 'calculator',
  note: 'Compare old and new regime tax for a resident individual (Tax Year 2026-27). House property loss is allowed in both regimes up to ₹2,00,000; enter self-occupied interest as a negative house property income only for a rough old-regime comparison.',
  inputs: [
    { id: 'age', label: 'Age (years)', type: 'number', default: 36 },
    { id: 'grossSalary', label: 'Gross salary', type: 'money', default: 1275000 },
    { id: 'basicSalary', label: 'Basic salary plus DA (for HRA)', type: 'money', default: 0 },
    { id: 'hraReceived', label: 'HRA received', type: 'money', default: 0 },
    { id: 'rentPaid', label: 'Rent paid', type: 'money', default: 0 },
    { id: 'metro', label: 'Metro city (Delhi, Mumbai, Kolkata, Chennai, Hyderabad)', type: 'checkbox', default: false },
    { id: 'profTax', label: 'Professional tax paid', type: 'money', default: 0 },
    { id: 'housePropertyIncome', label: 'House property income (negative for loss)', type: 'money', default: 0 },
    { id: 'businessIncome', label: 'Net business income', type: 'money', default: 0 },
    { id: 'savingsInterest', label: 'Savings bank interest', type: 'money', default: 0 },
    { id: 'depositInterest', label: 'FD and other interest', type: 'money', default: 0 },
    { id: 'dividend', label: 'Dividend income', type: 'money', default: 0 },
    { id: '80C', label: 'Section 123 (old 80C) investment', type: 'money', default: 0 },
    { id: '80D', label: 'Section 126 (old 80D) health insurance', type: 'money', default: 0 },
    { id: '80CCD1B', label: 'NPS self contribution (old 80CCD(1B))', type: 'money', default: 0 },
    { id: '80CCD2Employer', label: 'Employer NPS contribution', type: 'money', default: 0 },
  ],
  examples: [
    { label: 'Salary ₹12,75,000 (rebate)', inputs: { age: 28, grossSalary: 1275000 }, note: 'New regime tax is nil because income after standard deduction is ₹12,00,000.' },
    { label: 'Marginal relief ₹12,90,000', inputs: { age: 30, grossSalary: 1290000 }, note: 'New regime tax is ₹15,600 after marginal relief.' },
    { label: 'Salary ₹15,00,000 with old-regime investments', inputs: { age: 41, grossSalary: 1500000, basicSalary: 750000, hraReceived: 300000, rentPaid: 360000, metro: true, profTax: 2400, '80C': 150000, '80D': 25000 }, note: 'Compare the old regime with HRA exemption and deductions against the new regime.' },
  ],
  notes: [
    'Standard deduction: ₹75,000 new regime; ₹50,000 old regime.',
    'HRA exemption is old-regime only; from TY 2026-27 Hyderabad uses the 50% city rate.',
    'Section 156 rebate up to ₹60,000 applies to new-regime total income up to ₹12,00,000; marginal relief applies just above that limit.',
    '4% health and education cess is added to the tax.',
  ],
};

export default LAB;
