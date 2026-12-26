// House property schedule calculator: up to three properties, old vs new regime.
// Pure data plus computeLab; uses the shared house property schedule function.

import { computeHousePropertySchedule } from '../../itr-calc.js';

const num = (v) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};
const r2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;

const inputs = [
  { id: 'regime', label: 'Regime', type: 'select', default: 'new', options: [
    { value: 'new', label: 'New regime (section 202)' },
    { value: 'old', label: 'Old regime' },
  ] },
];
for (let n = 1; n <= 3; n += 1) {
  inputs.push(
    { id: `p${n}type`, label: `Property ${n} — type`, type: 'select', default: n === 1 ? 'let' : 'self', options: [
      { value: 'self', label: 'Self-occupied' },
      { value: 'let', label: 'Let-out' },
      { value: 'deemed', label: 'Deemed let-out' },
    ] },
    { id: `p${n}expectedRent`, label: `Property ${n} — expected rent (fair rent)`, type: 'money', default: n === 1 ? 480000 : 0 },
    { id: `p${n}rentReceived`, label: `Property ${n} — actual rent received`, type: 'money', default: n === 1 ? 480000 : 0 },
    { id: `p${n}municipalTaxes`, label: `Property ${n} — municipal taxes paid`, type: 'money', default: n === 1 ? 20000 : 0 },
    { id: `p${n}vacancyAllowance`, label: `Property ${n} — vacancy allowance`, type: 'money', default: 0 },
    { id: `p${n}interestOnLoan`, label: `Property ${n} — interest on loan`, type: 'money', default: n === 1 ? 200000 : 0 },
    { id: `p${n}preConstructionInterest`, label: `Property ${n} — pre-construction interest (annual claim)`, type: 'money', default: 0 },
    { id: `p${n}ownershipShare`, label: `Property ${n} — ownership share %`, type: 'number', default: 100 },
  );
}

function buildProperties(i) {
  const props = [];
  for (let n = 1; n <= 3; n += 1) {
    const type = ['self', 'let', 'deemed'].includes(i[`p${n}type`]) ? i[`p${n}type`] : 'self';
    const p = {
      rid: `p${n}`, type,
      expectedRent: num(i[`p${n}expectedRent`]), rentReceived: num(i[`p${n}rentReceived`]),
      municipalTaxes: num(i[`p${n}municipalTaxes`]), vacancyAllowance: num(i[`p${n}vacancyAllowance`]),
      interestOnLoan: num(i[`p${n}interestOnLoan`]), preConstructionInterest: num(i[`p${n}preConstructionInterest`]),
      ownershipShare: num(i[`p${n}ownershipShare`]) || 100,
    };
    const touched = p.expectedRent || p.rentReceived || p.municipalTaxes || p.vacancyAllowance || p.interestOnLoan || p.preConstructionInterest || p.type === 'let' || p.type === 'deemed';
    if (touched) props.push(p);
  }
  return props;
}

export function computeLab(input = {}) {
  const i = input && typeof input === 'object' ? input : {};
  const regime = i.regime === 'old' ? 'old' : 'new';
  const props = buildProperties(i);
  if (!props.length) return { ok: false, error: 'Enter rent, interest or a house type for at least one property.' };
  const chosen = computeHousePropertySchedule(props, regime);
  const other = computeHousePropertySchedule(props, regime === 'new' ? 'old' : 'new');
  const lines = [];
  chosen.properties.forEach((p, idx) => {
    lines.push({ label: `Property ${idx + 1} (${p.type}) — GAV`, value: p.gav, unit: '₹' });
    if (p.type !== 'self') {
      lines.push({ label: `Property ${idx + 1} — municipal taxes`, value: p.municipalTaxes, unit: '₹' });
      lines.push({ label: `Property ${idx + 1} — 30% deduction`, value: p.standardDeduction, unit: '₹' });
    }
    lines.push({ label: `Property ${idx + 1} — interest allowed`, value: p.interestAllowed, unit: '₹' });
    lines.push({ label: `Property ${idx + 1} — income`, value: p.income, unit: '₹' });
  });
  lines.push({ label: `House property income — ${regime === 'new' ? 'new' : 'old'} regime (after set-off limit)`, value: chosen.income, unit: '₹' });
  lines.push({ label: 'Loss carried forward', value: chosen.lossCarryForward, unit: '₹' });
  lines.push({ label: `House property income — ${regime === 'new' ? 'old' : 'new'} regime`, value: other.income, unit: '₹' });
  const notes = [];
  const hasSelf = props.some((p) => p.type === 'self' && (p.interestOnLoan > 0 || p.preConstructionInterest > 0));
  if (hasSelf && regime === 'new') notes.push('Self-occupied house interest is not allowed in the new regime.');
  if (hasSelf && regime === 'old') notes.push('Self-occupied interest is capped at ₹2,00,000 per year in the old regime.');
  for (let idx = 0; idx < props.length; idx += 1) {
    const p = props[idx];
    if (p.type === 'let' && p.expectedRent > p.rentReceived) notes.push(`Property ${idx + 1}: expected rent is higher than actual rent. Check whether the house should be treated as deemed let-out.`);
  }
  if (chosen.lossCarryForward > 0) notes.push(`Loss above ₹2,00,000 is carried forward: ₹${chosen.lossCarryForward.toLocaleString('en-IN')}.`);
  return {
    ok: true,
    result: {
      headline: `House property income: ₹${r2(chosen.income).toLocaleString('en-IN')}`,
      lines, notes,
    },
  };
}

const LAB = {
  kind: 'calculator',
  note: 'Build a house property schedule for up to three properties. Leave unused properties empty. Deemed let-out uses the higher of expected and actual rent.',
  inputs,
  examples: [
    { label: 'Let-out flat — new regime', inputs: { regime: 'new', p1type: 'let', p1expectedRent: 480000, p1rentReceived: 480000, p1municipalTaxes: 20000, p1vacancyAllowance: 0, p1interestOnLoan: 250000, p1preConstructionInterest: 0, p1ownershipShare: 100 }, note: 'Net annual value ₹4,60,000; 30% ₹1,38,000; interest ₹2,50,000; income ₹72,000.' },
    { label: 'Self-occupied old vs new', inputs: { regime: 'old', p1type: 'self', p1interestOnLoan: 250000, p1ownershipShare: 100 }, note: 'Old regime allows ₹2,00,000; new regime allows nil.' },
    { label: 'Let-out loss with set-off limit', inputs: { regime: 'new', p1type: 'let', p1expectedRent: 240000, p1rentReceived: 240000, p1municipalTaxes: 12000, p1vacancyAllowance: 0, p1interestOnLoan: 500000, p1preConstructionInterest: 0, p1ownershipShare: 100 }, note: 'Loss limited to ₹2,00,000 against other income; balance carried forward.' },
  ],
  notes: [
    'Gross annual value is the higher of expected rent and actual rent received or receivable; municipal taxes actually paid are deducted.',
    '30% standard deduction is allowed from net annual value for let-out and deemed let-out houses.',
    'House property loss set off against other income is limited to ₹2,00,000 in the same year; the balance is carried forward for up to 8 years.',
  ],
};

export default LAB;
