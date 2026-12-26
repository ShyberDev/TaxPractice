// TDS calculator lab: common sections, thresholds, PAN and no-PAN rates,
// deposit due dates and late deposit interest. Pure data + helpers.

const num = (v) => (typeof v === 'number' ? (Number.isFinite(v) ? v : 0) : (Number.isFinite(Number(v)) && String(v).trim() !== '' ? Number(v) : 0));
const r2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;

const SECTIONS = {
  '194C': { name: 'Contractor payments', single: 30000, annual: 100000, thresholdNote: '₹30,000 for a single payment or ₹1,00,000 in a financial year' },
  '194J': { name: 'Professional or technical fees', single: 50000, annual: null, thresholdNote: '₹50,000 in a financial year' },
  '194I': { name: 'Rent of land, building, furniture or plant', single: 50000, annual: null, thresholdNote: '₹50,000 per month or part of a month' },
  '194IA': { name: 'Transfer of immovable property', single: 5000000, annual: null, thresholdNote: '₹50 lakh sale consideration' },
  '194H': { name: 'Commission or brokerage', single: 20000, annual: null, thresholdNote: '₹20,000 in a financial year' },
};

function nextDueDate(month) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(month || ''));
  if (!m) return '';
  let y = Number(m[1]); let mo = Number(m[2]);
  if (mo === 3) return `${y}-04-30`;
  mo += 1;
  if (mo > 12) { mo = 1; y += 1; }
  return `${y}-${String(mo).padStart(2, '0')}-07`;
}

export function computeTdsScenario(input = {}) {
  const i = input && typeof input === 'object' ? input : {};
  const section = SECTIONS[i.section] ? i.section : '194C';
  const cfg = SECTIONS[section];
  const amount = Math.max(0, num(i.amount));
  const payeeType = i.payeeType === 'Company / firm / other' ? 'other' : 'individual';
  const panAvailable = i.panAvailable !== false && i.panAvailable !== 'false';
  const nonResident = i.residentialStatus === 'non-resident';
  const annualAggregate = Math.max(amount, num(i.annualAggregate) || amount);

  let base = 20;
  if (section === '194C') base = payeeType === 'individual' ? 1 : 2;
  else if (section === '194J') base = String(i.jNature || '').toLowerCase().startsWith('technical') ? 2 : 10;
  else if (section === '194I') base = i.rentType === 'Plant and machinery' ? 2 : 10;
  else if (section === '194IA') base = 1;
  else if (section === '194H') base = 5;

  let rate = base;
  const notes = [];
  if (!panAvailable) {
    rate = Math.max(base, 20);
    notes.push(`PAN not furnished: tax is deducted at the higher of the normal rate (${base}%) and 20% — ${rate}% under section 206AA.`);
  }
  if (nonResident) {
    notes.push('Non-resident payee: check the rate in force and any DTAA benefit before deducting in a real case. This practice calculator applies the base rate with PAN and 20% without PAN.');
  }

  let thresholdCrossed = amount >= cfg.single;
  if (section === '194C' && !thresholdCrossed && annualAggregate >= cfg.annual) thresholdCrossed = true;
  if (section === '194J' || section === '194H') thresholdCrossed = false || amount >= cfg.single || (annualAggregate >= cfg.single && amount > 0);
  if (section === '194J' || section === '194H') thresholdCrossed = annualAggregate >= cfg.single;
  if (section === '194I' || section === '194IA') thresholdCrossed = amount >= cfg.single;

  let tds = 0;
  if (amount <= 0) {
    notes.push('Enter a payment amount greater than zero.');
  } else if (!thresholdCrossed) {
    notes.push(`Threshold not crossed (${cfg.thresholdNote}). No TDS is required.`);
  } else {
    tds = r2(amount * rate / 100);
  }

  const dueDate = nextDueDate(i.deductionMonth || '2026-06');
  let daysLate = 0; let interest = 0;
  if (i.depositDate && dueDate && tds > 0) {
    const due = new Date(`${dueDate}T00:00:00`); const dep = new Date(`${String(i.depositDate)}T00:00:00`);
    if (!Number.isNaN(due.getTime()) && !Number.isNaN(dep.getTime()) && dep > due) {
      daysLate = Math.round((dep - due) / 86400000);
      // 1.5% per month or part of a month, simplified to 18% per annum for the practice calculator.
      const months = Math.ceil(daysLate / 30);
      interest = r2(tds * 0.015 * months);
      notes.push(`Late deposit: ${daysLate} days late (${months} month${months === 1 ? '' : 's'} or part). Interest at 1.5% per month = ₹${interest.toLocaleString('en-IN')}.`);
    }
  }
  if (section === '194J' && payeeType === 'individual') notes.push('194J professional fees: 10% (2% for specified technical services).');
  if (section === '194IA') notes.push('194IA: 1% of sale consideration where sale value is ₹50 lakh or more.');
  if (section === '194C') notes.push('194C: 1% for individual or HUF payees and 2% for other payees.');
  if (tds > 0) notes.push('TDS must be deposited by the 7th of the next month; March deductions are due by 30 April.');

  return {
    section, sectionName: cfg.name, rate, baseRate: base, threshold: cfg.single,
    thresholdNote: cfg.thresholdNote, thresholdCrossed, amount, tds,
    surcharge: 0, cess: 0, dueDate, daysLate, interest,
    totalDeposit: r2(tds + interest), panAvailable, nonResident, notes,
  };
}

export function computeLab(input = {}) {
  const i = input && typeof input === 'object' ? input : {};
  if (!(num(i.amount) > 0)) return { ok: false, error: 'Enter a payment amount greater than zero.' };
  const r = computeTdsScenario(i);
  const lines = [
    { label: 'Section', value: `${r.section} — ${r.sectionName}` },
    { label: 'Applicable rate', value: `${r.rate}%` },
    { label: 'Threshold', value: r.thresholdNote },
    { label: 'Threshold crossed', value: r.thresholdCrossed ? 'Yes' : 'No' },
    { label: 'Amount subject to TDS', value: r.amount, unit: '₹' },
    { label: 'TDS to deduct', value: r.tds, unit: '₹' },
    { label: 'Surcharge and cess on TDS', value: 0, unit: '₹' },
    { label: 'Deposit due date', value: r.dueDate || '—' },
    { label: 'Late deposit interest', value: r.interest, unit: '₹' },
    { label: 'Total to deposit', value: r.totalDeposit, unit: '₹' },
  ];
  const headline = r.thresholdCrossed ? `TDS to deduct: ₹${r.tds.toLocaleString('en-IN')} at ${r.rate}%` : 'Threshold not crossed — no TDS';
  return { ok: true, result: { headline, lines, notes: r.notes } };
}

const LAB = {
  kind: 'calculator',
  note: 'Practice TDS calculator for common sections 194C, 194J, 194I, 194IA and 194H. Resident and non-resident payees; all amounts are fictional.',
  inputs: [
    { id: 'section', label: 'Nature of payment (section)', type: 'select', default: '194C', options: [
      { value: '194C', label: '194C — Contractor payments' },
      { value: '194J', label: '194J — Professional or technical fees' },
      { value: '194I', label: '194I — Rent of property' },
      { value: '194IA', label: '194IA — Transfer of immovable property' },
      { value: '194H', label: '194H — Commission or brokerage' },
    ] },
    { id: 'payeeType', label: 'Payee type', type: 'select', default: 'Individual / HUF', options: ['Individual / HUF', 'Company / firm / other'] },
    { id: 'residentialStatus', label: 'Payee residential status', type: 'select', default: 'resident', options: [
      { value: 'resident', label: 'Resident' }, { value: 'non-resident', label: 'Non-resident' },
    ] },
    { id: 'jNature', label: 'For 194J — nature of service', type: 'select', default: 'Professional', options: ['Professional', 'Technical (specified)'] },
    { id: 'rentType', label: 'For 194I — property type', type: 'select', default: 'Land, building or furniture', options: ['Land, building or furniture', 'Plant and machinery'] },
    { id: 'amount', label: 'Payment amount (for 194I use the monthly rent)', type: 'money', default: 80000 },
    { id: 'annualAggregate', label: 'Annual aggregate payments to this payee (for 194C / 194J / 194H)', type: 'money', default: 80000 },
    { id: 'panAvailable', label: 'Payee PAN available', type: 'checkbox', default: true },
    { id: 'deductionMonth', label: 'Month of deduction', type: 'select', default: '2026-06', options: [
      { value: '2026-06', label: 'June 2026' }, { value: '2026-07', label: 'July 2026' }, { value: '2027-03', label: 'March 2027' },
    ] },
    { id: 'depositDate', label: 'Actual deposit date (optional, for late interest)', type: 'date', default: '' },
  ],
  examples: [
    { label: '194C contractor ₹80,000 individual', inputs: { section: '194C', payeeType: 'Individual / HUF', residentialStatus: 'resident', amount: 80000, annualAggregate: 80000, panAvailable: true, deductionMonth: '2026-06' }, note: '1% = ₹800; due 7 July 2026.' },
    { label: '194C no PAN', inputs: { section: '194C', payeeType: 'Individual / HUF', residentialStatus: 'resident', amount: 80000, annualAggregate: 80000, panAvailable: false, deductionMonth: '2026-06' }, note: 'No PAN → 20% = ₹16,000.' },
    { label: '194I shop rent ₹60,000', inputs: { section: '194I', payeeType: 'Company / firm / other', residentialStatus: 'resident', rentType: 'Land, building or furniture', amount: 60000, annualAggregate: 60000, panAvailable: true, deductionMonth: '2026-06' }, note: '10% = ₹6,000.' },
    { label: '194J technical fees ₹1,00,000', inputs: { section: '194J', payeeType: 'Company / firm / other', residentialStatus: 'resident', jNature: 'Technical (specified)', amount: 100000, annualAggregate: 100000, panAvailable: true, deductionMonth: '2026-06' }, note: '2% = ₹2,000.' },
  ],
  notes: [
    'Section 206AA: if the payee does not furnish PAN, tax is deducted at the higher of the normal rate and 20%.',
    'TDS is deposited by the 7th of the next month; March deductions are due by 30 April.',
    'Late deposit interest is 1.5% per month or part of a month on the tax not deposited.',
    'Non-resident payments can have special rates under the Act or a DTAA; confirm before deducting in a real case.',
  ],
};

export default LAB;
