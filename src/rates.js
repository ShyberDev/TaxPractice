// Shared statutory rates and thresholds for study calculators (TY 2026-27).
// Every figure is a learning note for practice only — verify against the
// current Act, Rules, Finance Act and official notifications before real use.
// Keep this file as the single source so the annual content review checks one
// list. Bump CONTENT_SNAPSHOT.reviewedOn in content-meta.js when it changes.

import { CONTENT_SNAPSHOT } from './content-meta.js';

export const RATES_TAX_YEAR = 'TY 2026-27';
export const RATES_REVIEWED_ON = CONTENT_SNAPSHOT.reviewedOn;

// Income tax — new regime slabs (upper limit, rate).
export const NEW_REGIME_SLABS = [
  [400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15],
  [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30],
];

export const OLD_REGIME_BASIC_EXEMPTION = 250000;
export const OLD_REGIME_SENIOR_EXEMPTION = 300000;
export const OLD_REGIME_SUPER_SENIOR_EXEMPTION = 500000;

// Old regime slabs for an age in years.
export function oldRegimeSlabs(age = 36) {
  const exemption = age >= 80
    ? OLD_REGIME_SUPER_SENIOR_EXEMPTION
    : age >= 60 ? OLD_REGIME_SENIOR_EXEMPTION : OLD_REGIME_BASIC_EXEMPTION;
  return [
    [exemption, 0],
    [500000, 0.05],
    [1000000, 0.20],
    [Infinity, 0.30],
  ];
}

export const STANDARD_DEDUCTION = { new: 75000, old: 50000 };
export const REBATE_87A = {
  new: { limit: 1200000, max: 60000 },
  old: { limit: 500000, max: 12500, seniorMax: 10000 },
};
export const CESS_RATE = 0.04;

// PF (Code on Social Security) and ESI practice figures.
export const PF_RATES = {
  ceilingNew: 25000,
  ceilingOld: 15000,
  newFromMonth: '2026-09',
  employeeRate: 0.12,
  epsRate: 0.0833,
  epsCapNew: 2083,
  epsCapOld: 1250,
  edliRate: 0.005,
  edliCapNew: 125,
  edliCapOld: 75,
  adminRate: 0.005,
  adminMinimum: 500,
};

export const ESI_RATES = {
  wageCeiling: 21000,
  disabilityWageCeiling: 25000,
  employeeRate: 0.0075,
  employerRate: 0.0325,
  waiverDailyWage: 176,
};

// Plain list used by the review checklist and the rates tests. Each row names
// its source basis so a reviewer can re-check it in one pass.
export const RATE_ROWS = [
  {
    id: 'new-regime-slabs', area: 'Income Tax', label: 'New regime slabs',
    value: NEW_REGIME_SLABS, display: 'Nil up to ₹4L, then 5%, 10%, 15%, 20%, 25% and 30% above ₹24L',
    source: 'Finance Act rates for TY 2026-27 as used in the study notes',
  },
  {
    id: 'old-regime-slabs', area: 'Income Tax', label: 'Old regime slabs',
    value: oldRegimeSlabs(36), display: 'Nil up to ₹2.5L (₹3L senior, ₹5L super senior), then 5%, 20% and 30%',
    source: 'Finance Act rates for TY 2026-27 as used in the study notes',
  },
  {
    id: 'standard-deduction', area: 'Income Tax', label: 'Salary standard deduction',
    value: STANDARD_DEDUCTION, display: '₹75,000 new regime · ₹50,000 old regime',
    source: 'Finance Act salary standard deduction for TY 2026-27',
  },
  {
    id: 'rebate-87a', area: 'Income Tax', label: 'Rebate 87A',
    value: REBATE_87A, display: 'New: ₹60,000 up to ₹12L · Old: ₹12,500 up to ₹5L',
    source: 'Finance Act rebate provisions for TY 2026-27 as used in the study notes',
  },
  {
    id: 'cess', area: 'Income Tax', label: 'Health and education cess',
    value: CESS_RATE, display: '4% of tax plus surcharge',
    source: 'Finance Act cess rate',
  },
  {
    id: 'pf-ceiling-new', area: 'Payroll', label: 'PF wage ceiling from 17 September 2026',
    value: PF_RATES.ceilingNew, display: '₹25,000 per month',
    source: 'Code on Social Security ceiling used in the practice payroll engine; check the latest EPFO notification',
  },
  {
    id: 'pf-ceiling-old', area: 'Payroll', label: 'PF wage ceiling before 17 September 2026',
    value: PF_RATES.ceilingOld, display: '₹15,000 per month',
    source: 'Earlier PF wage ceiling used in the practice payroll engine',
  },
  {
    id: 'pf-rates', area: 'Payroll', label: 'EPF contribution rates and caps',
    value: PF_RATES, display: 'EPF 12% · EPS 8.33% capped · EDLI 0.5% capped · admin 0.5%',
    source: 'EPFO practice rules used in the study notes',
  },
  {
    id: 'esi-wage-ceiling', area: 'Payroll', label: 'ESI wage ceiling',
    value: ESI_RATES.wageCeiling, display: '₹21,000 per month (₹25,000 for a person with disability)',
    source: 'ESIC coverage limit as used in the study notes',
  },
  {
    id: 'esi-rates', area: 'Payroll', label: 'ESI contribution rates',
    value: ESI_RATES, display: 'Employee 0.75% · Employer 3.25%',
    source: 'ESIC contribution rates as used in the study notes',
  },
];

export function rateById(id) {
  return RATE_ROWS.find((row) => row.id === id) || null;
}
