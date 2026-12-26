// Business compliance checker lab: registrations, returns and due dates from
// business profile inputs. Pure rules based on the classroom flow chart.

const num = (v) => (typeof v === 'number' ? (Number.isFinite(v) ? v : 0) : (Number.isFinite(Number(v)) && String(v).trim() !== '' ? Number(v) : 0));
const yes = (v) => v === true || v === 'true' || v === 'on' || v === 'Yes';

const BUSINESS_TYPES = {
  'sole-proprietor': { label: 'Sole proprietorship', itr: 'ITR-3', itrPresumptive: 'ITR-4', auditNote: 'Tax audit may apply where turnover crosses the prescribed limits.' },
  partnership: { label: 'Partnership firm', itr: 'ITR-5', itrPresumptive: 'ITR-4', auditNote: 'Partnership firm files ITR-5; a firm cannot use ITR-4 after opting out of presumptive taxation.' },
  llp: { label: 'LLP', itr: 'ITR-5', itrPresumptive: 'ITR-5', auditNote: 'LLP files Form 8 (statement of account and solvency) and Form 11 (annual return).' },
  company: { label: 'Company', itr: 'ITR-6', itrPresumptive: 'ITR-6', auditNote: 'Company files AOC-4 (financial statements) and MGT-7 (annual return) and must audit its accounts.' },
};

export function evaluateCompliance(input = {}) {
  const i = input && typeof input === 'object' ? input : {};
  const typeKey = BUSINESS_TYPES[i.businessType] ? i.businessType : 'sole-proprietor';
  const bt = BUSINESS_TYPES[typeKey];
  const special = i.stateType === 'special';
  const goods = num(i.turnoverGoods);
  const services = num(i.turnoverServices);
  const employees = Math.max(0, Math.floor(num(i.employees)));
  const interState = yes(i.interState);
  const ecommerce = yes(i.ecommerce);
  const exportsFlag = yes(i.exports);
  const salaryTds = yes(i.salaryTds);
  const tdsContractor = yes(i.tdsContractor);
  const tdsProfessional = yes(i.tdsProfessional);
  const tdsRent = yes(i.tdsRent);
  const presumptive = yes(i.presumptive) && (typeKey === 'sole-proprietor' || typeKey === 'partnership');

  const goodsLimit = special ? 2000000 : 4000000;
  const servicesLimit = special ? 1000000 : 2000000;
  const gstRequired = goods > goodsLimit || services > servicesLimit || interState || ecommerce;
  const gstReasons = [];
  if (goods > goodsLimit) gstReasons.push(`Goods turnover ₹${goods.toLocaleString('en-IN')} is above the ₹${goodsLimit.toLocaleString('en-IN')} threshold.`);
  if (services > servicesLimit) gstReasons.push(`Services turnover ₹${services.toLocaleString('en-IN')} is above the ₹${servicesLimit.toLocaleString('en-IN')} threshold.`);
  if (interState) gstReasons.push('Inter-state outward supplies require registration regardless of turnover.');
  if (ecommerce) gstReasons.push('E-commerce supplies require registration regardless of turnover.');
  const gstReason = gstReasons.length ? gstReasons.join(' ') : `Turnover is within the GST threshold (goods ₹${goodsLimit.toLocaleString('en-IN')}, services ₹${servicesLimit.toLocaleString('en-IN')}).`;

  const tdsTriggered = salaryTds || tdsContractor || tdsProfessional || tdsRent;
  const pfRequired = employees >= 20;
  const esiRequired = employees >= 10;
  const itrForm = presumptive ? bt.itrPresumptive : bt.itr;

  const registrations = [
    { name: 'GST registration', required: gstRequired, reason: gstReason, form: 'Form GST REG-01', link: '#training?tab=gstreg' },
    { name: 'TAN registration', required: tdsTriggered, reason: tdsTriggered ? 'TDS is deducted on salary or specified payments, so a TAN is required.' : 'No TDS trigger selected (salary, contractor, professional fees or rent).', form: 'Form 49A', link: '#training?tab=tds' },
    { name: 'PF (EPFO) registration', required: pfRequired, reason: pfRequired ? `${employees} employees — 20 or more employees requires PF registration.` : `${employees} employees — below the 20-employee PF threshold.`, form: 'EPFO establishment registration', link: '#training?tab=pfesi' },
    { name: 'ESI registration', required: esiRequired, reason: esiRequired ? `${employees} employees — 10 or more employees within the wage ceiling requires ESI registration.` : `${employees} employees — below the 10-employee ESI threshold.`, form: 'ESIC registration', link: '#training?tab=pfesi' },
  ];

  const returns = [];
  if (gstRequired) {
    returns.push({ name: 'GSTR-1', frequency: 'Monthly', dueDate: '11th of the next month', applies: true, note: exportsFlag ? 'Export invoices are reported in the export table; zero-rated exports need an LUT or IGST payment.' : 'Report outward supplies.' });
    returns.push({ name: 'GSTR-3B', frequency: 'Monthly', dueDate: '20th of the next month', applies: true, note: 'Pay tax after setting off eligible ITC.' });
    returns.push({ name: 'GSTR-9', frequency: 'Annual', dueDate: '31 December after the year', applies: true, note: 'Annual return built from filed monthly returns.' });
  }
  if (tdsTriggered) {
    returns.push({ name: salaryTds ? 'Form 24Q (salary TDS)' : 'Form 26Q (non-salary TDS)', frequency: 'Quarterly', dueDate: '31 July, 31 October, 31 January, 31 May', applies: true, note: 'Deposit TDS by the 7th of the next month; March deductions by 30 April.' });
  }
  if (pfRequired) returns.push({ name: 'PF ECR', frequency: 'Monthly', dueDate: '15th of the next month', applies: true, note: 'Electronic challan cum return for PF contributions.' });
  if (esiRequired) returns.push({ name: 'ESI contribution', frequency: 'Monthly', dueDate: '15th of the next month', applies: true, note: 'Pay employee and employer ESI contributions.' });
  returns.push({ name: itrForm, frequency: 'Annual', dueDate: typeKey === 'company' ? '31 October (with audit)' : '31 July (non-audit)', applies: true, note: `Income tax return for a ${bt.label.toLowerCase()}. ${bt.auditNote}` });
  if (typeKey === 'company') {
    returns.push({ name: 'AOC-4 and MGT-7', frequency: 'Annual', dueDate: 'Within 30 and 60 days of the annual general meeting', applies: true, note: 'Company financial statements and annual return with the Registrar of Companies.' });
  }
  if (typeKey === 'llp') {
    returns.push({ name: 'LLP Form 8 and Form 11', frequency: 'Annual', dueDate: 'Form 8 by 30 October; Form 11 by 31 May', applies: true, note: 'LLP annual filings with the Registrar of Companies.' });
  }

  const notes = ['Practice compliance checker based on the classroom flow chart. Verify current thresholds and due dates before relying on it for a real business.'];
  if (presumptive) notes.push('Presumptive taxation requested: confirm that the business qualifies for section 58 (old 44AD/44ADA) and total income is within ₹50 lakh for ITR-4.');
  if (exportsFlag && gstRequired) notes.push('For zero-rated exports, file a Letter of Undertaking (Form RFD-11) or pay IGST and claim a refund.');
  return { businessType: typeKey, registrations, returns, notes, summary: { gstRequired, tdsTriggered, pfRequired, esiRequired, itrForm } };
}

export function computeLab(input = {}) {
  const i = input && typeof input === 'object' ? input : {};
  if (!i.businessType && !(num(i.turnoverGoods) > 0) && !(num(i.turnoverServices) > 0) && !(num(i.employees) > 0)) {
    return { ok: false, error: 'Choose a business type and enter turnover or employee count.' };
  }
  const r = evaluateCompliance(i);
  const lines = [];
  lines.push({ label: 'GST registration', value: r.summary.gstRequired ? 'Required' : 'Not required' });
  lines.push({ label: 'TAN registration', value: r.summary.tdsTriggered ? 'Required' : 'Not required' });
  lines.push({ label: 'PF registration', value: r.summary.pfRequired ? 'Required' : 'Not required' });
  lines.push({ label: 'ESI registration', value: r.summary.esiRequired ? 'Required' : 'Not required' });
  lines.push({ label: 'Income tax return form', value: r.summary.itrForm });
  for (const ret of r.returns) lines.push({ label: ret.name, value: `${ret.frequency} — due ${ret.dueDate}` });
  const requiredCount = r.registrations.filter((x) => x.required).length;
  return {
    ok: true,
    result: {
      headline: `${requiredCount} of 4 core registrations required · ${r.summary.itrForm}`,
      lines,
      notes: [...r.notes, ...r.registrations.filter((x) => x.required).map((x) => `${x.name}: ${x.reason}`)],
    },
  };
}

const LAB = {
  kind: 'calculator',
  note: 'Enter a fictional business profile to see registrations, returns and due dates. Based on the classroom compliance flow chart; not legal advice.',
  inputs: [
    { id: 'businessType', label: 'Business type', type: 'select', default: 'sole-proprietor', options: [
      { value: 'sole-proprietor', label: 'Sole proprietorship' },
      { value: 'partnership', label: 'Partnership firm' },
      { value: 'llp', label: 'LLP' },
      { value: 'company', label: 'Company' },
    ] },
    { id: 'stateType', label: 'State category', type: 'select', default: 'normal', options: [
      { value: 'normal', label: 'Normal category state (for example Telangana)' },
      { value: 'special', label: 'Special category state' },
    ] },
    { id: 'turnoverGoods', label: 'Annual turnover — goods', type: 'money', default: 2500000 },
    { id: 'turnoverServices', label: 'Annual turnover — services', type: 'money', default: 0 },
    { id: 'employees', label: 'Number of employees', type: 'number', default: 4 },
    { id: 'interState', label: 'Inter-state outward supplies', type: 'checkbox', default: false },
    { id: 'ecommerce', label: 'Sells through e-commerce', type: 'checkbox', default: false },
    { id: 'exports', label: 'Exports goods or services', type: 'checkbox', default: false },
    { id: 'salaryTds', label: 'Deducts TDS on salary', type: 'checkbox', default: false },
    { id: 'tdsContractor', label: 'Pays contractors above the 194C threshold', type: 'checkbox', default: false },
    { id: 'tdsProfessional', label: 'Pays professional fees above the 194J threshold', type: 'checkbox', default: false },
    { id: 'tdsRent', label: 'Pays rent above ₹50,000 a month', type: 'checkbox', default: false },
    { id: 'presumptive', label: 'Opts for presumptive taxation (proprietor or firm)', type: 'checkbox', default: false },
  ],
  examples: [
    { label: 'Proprietor goods ₹25L, Telangana', inputs: { businessType: 'sole-proprietor', stateType: 'normal', turnoverGoods: 2500000, turnoverServices: 0, employees: 4 }, note: 'Below the ₹40 lakh goods threshold in a normal state, so GST registration is not required unless another trigger applies.' },
    { label: 'Proprietor goods ₹45L, Telangana', inputs: { businessType: 'sole-proprietor', stateType: 'normal', turnoverGoods: 4500000, turnoverServices: 0, employees: 4, tdsContractor: true }, note: 'GST required; TAN required for contractor TDS.' },
    { label: 'Service business ₹15L', inputs: { businessType: 'sole-proprietor', stateType: 'normal', turnoverGoods: 0, turnoverServices: 1500000, employees: 2 }, note: 'GST not required (services threshold ₹20 lakh).' },
    { label: 'Company with 25 employees', inputs: { businessType: 'company', stateType: 'normal', turnoverGoods: 0, turnoverServices: 5000000, employees: 25, salaryTds: true }, note: 'GST, TAN, PF, ESI required; ITR-6 and company filings.' },
  ],
  notes: [
    'Normal category state GST thresholds: goods ₹40 lakh, services ₹20 lakh. Special category state: goods ₹20 lakh, services ₹10 lakh.',
    'PF applies at 20 or more employees; ESI applies at 10 or more employees within the wage ceiling.',
    'TAN is needed when TDS is deducted on salary or specified payments such as contractor, professional fees or rent.',
    'Presumptive ITR-4 is for a resident individual, HUF or firm (not LLP) with total income up to ₹50 lakh; a company files ITR-6.',
  ],
};

export default LAB;
