// Fictional practice samples for ITR-1 to ITR-7 and five ITR-1 case presets.
// Pure data only. All names, PANs and numbers are dummy practice values.

import { emptyItrData } from './itr-schema.js';

const AY = '2026-27';
const VERIFY = {
  capacity: 'Self', place: 'Hyderabad', date: '2026-12-31', declaration: true,
};

const person = (name, pan, extra = {}) => ({
  name, pan, dob: '1990-06-15', mobile: '9000000001', email: 'practice@example.com',
  address: '12 Practice Street', city: 'Hyderabad', state: 'Telangana', pincode: '500001',
  residentialStatus: 'Resident', filingSection: '139(1) - On or before due date',
  bankAccount: '123456789012', bankName: 'Practice Bank', ifsc: 'PRAC0001234',
  ...extra,
});

const entity = (name, pan, category, extra = {}) => ({
  name, pan, entityCategory: category, dob: '2015-04-01', mobile: '9000000002',
  email: 'entity@example.com', address: '4 Practice Avenue', city: 'Hyderabad',
  state: 'Telangana', pincode: '500001', residentialStatus: 'Resident',
  filingSection: '139(1) - On or before due date', bankAccount: '123456789012',
  bankName: 'Practice Bank', ifsc: 'PRAC0001234', ...extra,
});

const balancedBs = (fields) => ({
  ...fields,
  totalLiabilities: 0,
  totalAssets: 0,
});

export const ITR_SAMPLES = [
  {
    id: 'sample-itr1', form: 'ITR-1', label: 'Meera Krishnan — Salaried (ITR-1)',
    description: 'Resident salaried individual with salary, savings interest, 80C deductions and TDS.',
    ay: AY,
    data: {
      personal: person('Meera Krishnan', 'AAAPM1234A', { regime: 'old' }),
      'schedule-s': {
        salaries: [{
          rid: 's1', employer: 'Practice Software Ltd', tan: 'HYDP12345A', grossSalary: 1200000,
          basicSalary: 600000, hraReceived: 240000, rentPaid: 216000, metro: false,
          professionalTax: 2400,
        }],
      },
      'schedule-os': { savingsInterest: 12000, depositInterest: 8000 },
      'schedule-via': { '80C': 150000, '80D': 25000 },
      'schedule-tds1': { salaries: [{ rid: 't1', deductorName: 'Practice Software Ltd', tan: 'HYDP12345A', amountPaid: 1200000, taxDeducted: 90000 }] },
      verification: VERIFY,
    },
  },
  {
    id: 'sample-itr2', form: 'ITR-2', label: 'Arjun Mehta — Salary, House Property & Equity (ITR-2)',
    description: 'Two house properties, equity mutual fund LTCG above the 112A exemption limit and TDS.',
    ay: AY,
    data: {
      personal: person('Arjun Mehta', 'AAAPA2345B', { regime: 'new' }),
      'schedule-s': {
        salaries: [{ rid: 's1', employer: 'Practice Manufacturing Ltd', grossSalary: 1800000, professionalTax: 2400 }],
      },
      'schedule-hp': {
        properties: [
          { rid: 'h1', type: 'let', address: 'Flat 2, Practice Towers', ownershipShare: 100, rentReceived: 360000, expectedRent: 340000, municipalTaxes: 12000, vacancyAllowance: 30000, interestOnLoan: 180000 },
          { rid: 'h2', type: 'self', address: 'House 7, Practice Colony', ownershipShare: 100, interestOnLoan: 120000 },
        ],
      },
      'schedule-112a': {
        equitySales: [{ rid: 'e1', scrip: 'Practice Index Fund', isin: 'INFPRAC00001', quantity: 500, saleValue: 700000, costOfAcquisition: 450000, sttPaid: 700 }],
      },
      'schedule-os': { savingsInterest: 20000, dividend: 15000 },
      'schedule-tds1': { salaries: [{ rid: 't1', deductorName: 'Practice Manufacturing Ltd', taxDeducted: 140000 }] },
      verification: VERIFY,
    },
  },
  {
    id: 'sample-itr3', form: 'ITR-3', label: 'Prakash Rao — Business & Capital Gains (ITR-3)',
    description: 'Proprietor with regular business income, land sale and salary income.',
    ay: AY,
    data: {
      personal: person('Prakash Rao', 'AAAPR3456C', { regime: 'new' }),
      'schedule-s': {
        salaries: [{ rid: 's1', employer: 'Practice Services', grossSalary: 600000 }],
      },
      'part-a-pl': {
        salesOrReceipts: 4500000, otherIncome: 50000, costOfGoods: 3000000,
        employeeBenefits: 400000, otherExpenses: 500000, depreciation: 150000,
      },
      'part-a-bs': balancedBs({
        capital: 1500000, reserves: 500000, borrowings: 700000,
        fixedAssets: 1800000, inventory: 500000, receivables: 300000, cashAndBank: 100000,
      }),
      'schedule-bp': { netProfit: 500000, addBacks: 50000, depreciationITAct: 120000, otherDeductions: 0 },
      'schedule-cg': {
        assets: [{
          rid: 'a1', assetType: 'land-building', description: 'Plot 14, Practice Layout',
          acquisitionDate: '2018-04-01', transferDate: '2026-06-01', saleConsideration: 2500000,
          cost: 1200000, improvement: 0, transferExpenses: 50000, exemptionSection: 'none', exemptionAmount: 0,
        }],
      },
      'schedule-dpm': {
        blocks: [{ rid: 'b1', blockOfAssets: 'Plant & machinery', ratePct: 15, openingWDV: 800000, additions: 100000, saleConsideration: 0 }],
      },
      'schedule-os': { savingsInterest: 15000 },
      'schedule-via': { '80C': 150000 },
      verification: VERIFY,
    },
  },
  {
    id: 'sample-itr4', form: 'ITR-4', label: 'Dr. Kavya Nair — Presumptive Profession (ITR-4)',
    description: 'Doctor with section 44ADA gross receipts, cash receipts below 5% and TDS on other income.',
    ay: AY,
    data: {
      personal: person('Kavya Nair', 'AAAPN4567D', { regime: 'new' }),
      'schedule-bp': {
        businessName: 'Practice Clinic', receipts44ADA: 6000000, cashReceipts44ADA: 120000,
        firmRemuneration: 0, firmInterest: 0,
      },
      'schedule-os': { savingsInterest: 18000 },
      'schedule-tds2': { others: [{ rid: 't1', deductorName: 'Practice Hospital', section: '194J', taxDeducted: 120000 }] },
      verification: VERIFY,
    },
  },
  {
    id: 'sample-itr5', form: 'ITR-5', label: 'Nair Associates — Partnership Firm (ITR-5)',
    description: 'Partnership firm with core P&L, balanced balance sheet and business income.',
    ay: AY,
    data: {
      personal: entity('Nair Associates', 'AAAFN5678E', 'Firm'),
      'part-a-pl': {
        salesOrReceipts: 9000000, otherIncome: 100000, costOfGoods: 6000000,
        employeeBenefits: 1200000, otherExpenses: 800000, depreciation: 200000,
      },
      'part-a-bs': balancedBs({
        capital: 2000000, reserves: 600000, borrowings: 700000,
        fixedAssets: 2100000, inventory: 800000, receivables: 300000, cashAndBank: 100000,
      }),
      'part-a-oi': { natureOfBusiness: 'Trading of practice goods', accountingMethod: 'Mercantile', booksMaintained: true, auditRequired: false, partnerCount: 2 },
      'part-a-qd': { openingStock: 600000, purchases: 5800000, closingStock: 800000, salesTurnover: 9000000 },
      'schedule-bp': { netProfit: 900000, adjustments: 0 },
      'schedule-os': { depositInterest: 50000 },
      verification: VERIFY,
    },
  },
  {
    id: 'sample-itr6', form: 'ITR-6', label: 'Practice Tech Private Limited — Company (ITR-6)',
    description: 'Domestic company with core P&L, balance sheet, business income and MAT book profit.',
    ay: AY,
    data: {
      personal: entity('Practice Tech Private Limited', 'AAAPC6789F', 'Domestic company'),
      'part-a-pl': {
        salesOrReceipts: 50000000, otherIncome: 500000, costOfGoods: 30000000,
        employeeBenefits: 8000000, otherExpenses: 6000000, depreciation: 1500000,
      },
      'part-a-bs': balancedBs({
        capital: 10000000, reserves: 5000000, borrowings: 2000000,
        fixedAssets: 12000000, inventory: 2000000, receivables: 2500000, cashAndBank: 500000,
      }),
      'part-a-oi': { natureOfBusiness: 'Software services', accountingMethod: 'Mercantile', booksMaintained: true, auditRequired: true },
      'schedule-bp': { netProfit: 5000000, adjustments: 0 },
      'schedule-mat': { bookProfit: 5000000, matCredit: 0 },
      'schedule-os': { depositInterest: 200000 },
      'schedule-tds': { deductors: [{ rid: 't1', deductorName: 'Practice Client Ltd', section: '194J', taxDeducted: 500000 }] },
      'schedule-it': { advanceTax: 1000000, selfAssessment: 0 },
      verification: { capacity: 'Director', place: 'Hyderabad', date: '2026-12-31', declaration: true },
    },
  },
  {
    id: 'sample-itr7', form: 'ITR-7', label: 'Practice Education Trust — Charitable Trust (ITR-7)',
    description: 'Trust with receipts applied to charitable purposes and exempt income under Schedule ER.',
    ay: AY,
    data: {
      personal: entity('Practice Education Trust', 'AAAPT7890G', 'Trust'),
      'part-a-pl': { salesOrReceipts: 0, otherIncome: 0, costOfGoods: 0, employeeBenefits: 0, otherExpenses: 0, depreciation: 0 },
      'part-a-bs': balancedBs({ capital: 3000000, reserves: 500000, fixedAssets: 3300000, cashAndBank: 200000 }),
      'part-a-oi': { natureOfBusiness: 'Educational activities', accountingMethod: 'Mercantile', booksMaintained: true, auditRequired: true },
      'part-a-qd': { openingStock: 0, purchases: 0, closingStock: 0, salesTurnover: 0 },
      'schedule-er': { totalReceipts: 4000000, incomeApplied: 3400000 },
      'schedule-ec': { donationsPaid: 100000, eligibleDonation: 100000 },
      'schedule-bp': { netProfit: 0, adjustments: 0 },
      'schedule-os': { depositInterest: 80000 },
      verification: { capacity: 'Trustee', place: 'Hyderabad', date: '2026-12-31', declaration: true },
    },
  },
];

export const ITR1_CASE_PRESETS = [
  {
    id: 'p1', caseId: 'p1', label: 'Meera Krishnan — Salaried with HRA', ay: AY,
    data: {
      personal: person('Meera Krishnan', 'AAAPM1234A', { regime: 'new' }),
      'schedule-s': {
        salaries: [{
          rid: 'c1', employer: 'Practice Software Ltd', grossSalary: 1200000, basicSalary: 600000,
          hraReceived: 240000, rentPaid: 180000, metro: true, professionalTax: 2400,
        }],
      },
      'schedule-os': { savingsInterest: 12500 },
      'schedule-via': { '80C': 150000, '80CCD1B': 50000 },
      'schedule-tds1': { salaries: [{ rid: 't1', deductorName: 'Practice Software Ltd', taxDeducted: 95000 }] },
    },
  },
  {
    id: 'p2', caseId: 'p2', label: 'Venkat Rao — Salary and House Property', ay: AY,
    data: {
      personal: person('Venkat Rao', 'AAAPV2234A', { regime: 'old' }),
      'schedule-s': {
        salaries: [{ rid: 'c1', employer: 'Practice Bank Ltd', grossSalary: 900000, basicSalary: 450000, hraReceived: 180000, rentPaid: 144000, metro: false, professionalTax: 2400 }],
      },
      'schedule-hp': {
        properties: [{ rid: 'h1', type: 'let', address: 'Flat 5, Practice Residency', ownershipShare: 100, rentReceived: 240000, expectedRent: 220000, municipalTaxes: 6000, vacancyAllowance: 0, interestOnLoan: 180000 }],
      },
      'schedule-os': { savingsInterest: 10000, depositInterest: 15000 },
      'schedule-via': { '80C': 120000, '80D': 25000 },
    },
  },
  {
    id: 'p3', caseId: 'p3', label: 'Lakshmi Devi — Senior Citizen', ay: AY,
    data: {
      personal: person('Lakshmi Devi', 'AAAPL3234A', { dob: '1958-05-10', regime: 'old' }),
      'schedule-s': {
        salaries: [{ rid: 'c1', employer: 'Practice Pension Dept', grossSalary: 480000, professionalTax: 0 }],
      },
      'schedule-os': { savingsInterest: 30000, depositInterest: 350000 },
      'schedule-via': { '80TTA': 10000, '80TTB': 50000, '80D': 50000 },
    },
  },
  {
    id: 'p4', caseId: 'p4', label: 'Arif Khan — Salary and Equity LTCG', ay: AY,
    data: {
      personal: person('Arif Khan', 'AAAPA4234A', { regime: 'new' }),
      'schedule-s': {
        salaries: [{ rid: 'c1', employer: 'Practice Exports Ltd', grossSalary: 1650000, professionalTax: 2400 }],
      },
      'schedule-112a': {
        equitySales: [{ rid: 'e1', scrip: 'Practice Bluechip Fund', quantity: 1000, saleValue: 900000, costOfAcquisition: 600000 }],
      },
      'schedule-os': { savingsInterest: 14000 },
    },
  },
  {
    id: 'p5', caseId: 'p5', label: 'Divya Sharma — Salary with Deductions', ay: AY,
    data: {
      personal: person('Divya Sharma', 'AAAPD5234A', { regime: 'old' }),
      'schedule-s': {
        salaries: [{ rid: 'c1', employer: 'Practice Design Studio', grossSalary: 850000, basicSalary: 420000, hraReceived: 168000, rentPaid: 180000, metro: true, professionalTax: 2400 }],
      },
      'schedule-os': { savingsInterest: 9000, dividend: 6000 },
      'schedule-via': { '80C': 150000, '80CCD1B': 50000, '80D': 25000, '80E': 40000 },
      'schedule-tds1': { salaries: [{ rid: 't1', deductorName: 'Practice Design Studio', taxDeducted: 45000 }] },
    },
  },
];

export function sampleByForm(form) {
  return ITR_SAMPLES.find((s) => s.form === form) || null;
}

export function sampleById(id) {
  return ITR_SAMPLES.find((s) => s.id === id) || null;
}

export function presetByCase(caseId) {
  return ITR1_CASE_PRESETS.find((p) => p.caseId === caseId || p.id === caseId) || null;
}

export function sampleData(sample) {
  if (!sample) return null;
  const form = sample.form || 'ITR-1';
  return emptyItrData(form, sample.data);
}
