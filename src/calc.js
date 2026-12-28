// Pure calculation engine. Rules are practice/teaching rules — verify against
// official sources before any real-world filing. Shared rates live in rates.js.

import {
  NEW_REGIME_SLABS, oldRegimeSlabs, STANDARD_DEDUCTION, REBATE_87A, CESS_RATE,
  PF_RATES, ESI_RATES,
} from './rates.js';

export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export const ceilRupee = (n) => Math.ceil((Number(n) || 0) - 1e-9);

export function fmtINR(value, digits = 2) {
  const n = Number(value) || 0;
  return n.toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtNum(value, digits = 2) {
  return (Number(value) || 0).toLocaleString('en-IN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function niceDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).split('-');
  if (!y || !m || !d) return String(iso);
  return `${d}/${m}/${y}`;
}

// ---------------------------------------------------------------------------
// GST
// ---------------------------------------------------------------------------
export const GST_RATES = [0, 0.1, 0.25, 1.5, 3, 5, 18, 40];

export function gstSplit(taxable, ratePct, sameState = true) {
  const base = round2(num(taxable));
  const rate = num(ratePct) / 100;
  const tax = round2(base * rate);
  if (!sameState) return { taxable: base, cgst: 0, sgst: 0, igst: tax, cess: 0, total: round2(base + tax) };
  const half = round2(tax / 50);
  const cgst = round2(tax / 2);
  const sgst = round2(tax - cgst);
  return { taxable: base, cgst, sgst, igst: 0, cess: 0, total: round2(base + cgst + sgst), _half: half };
}

export function invoiceTotals(lines = [], { sameState = true, discount = 0 } = {}) {
  const totals = { taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0, total: 0 };
  for (const line of lines) {
    const qty = num(line.qty);
    const rate = num(line.rate);
    const gross = round2(qty * rate);
    const taxable = round2(gross - num(line.discount));
    const split = gstSplit(taxable, num(line.gstRate), sameState);
    totals.taxable = round2(totals.taxable + taxable);
    totals.cgst = round2(totals.cgst + split.cgst);
    totals.sgst = round2(totals.sgst + split.sgst);
    totals.igst = round2(totals.igst + split.igst);
    totals.total = round2(totals.total + split.total);
  }
  if (num(discount) > 0) totals.total = round2(Math.max(0, totals.total - num(discount)));
  return totals;
}

// GSTR-3B late fee (practice rule): for a nil return, Rs 20/day in all (Rs 10 CGST +
// Rs 10 SGST). Normal returns use Rs 100/day in all (Rs 50 + Rs 50).
export function gst3bLateFee(dueISO, asOfISO = todayISO(), { nil = true } = {}) {
  const due = new Date(dueISO + 'T00:00:00');
  const asOf = new Date(asOfISO + 'T00:00:00');
  const days = Math.max(0, Math.ceil((asOf - due) / 86400000));
  const perHead = days * (nil ? 10 : 50);
  return { days, cgst: perHead, sgst: perHead, total: perHead * 2 };
}

// ---------------------------------------------------------------------------
// Income Tax — AY 2026-27 (practice slabs for the dual-regime table)
// ---------------------------------------------------------------------------
export function slabTax(taxable, slabs) {
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of slabs) {
    if (taxable > lower) tax += (Math.min(taxable, upper) - lower) * rate;
    lower = upper;
    if (taxable <= upper) break;
  }
  return Math.max(0, tax);
}

const NEW_SLABS = NEW_REGIME_SLABS;

export function oldSlabs(age = 36) {
  return oldRegimeSlabs(age);
}

export function computeItr(input = {}) {
  const grossSalary = Math.max(0, num(input.grossSalary));
  const exemptAllowances = Math.max(0, num(input.exemptAllowances));
  const profTax = Math.max(0, num(input.profTax));
  const houseProperty = num(input.housePropertyIncome);
  const businessIncome = num(input.businessIncome);
  const capitalGains = num(input.capitalGains);
  const savingsInterest = Math.max(0, num(input.savingsInterest));
  const depositInterest = Math.max(0, num(input.depositInterest));
  const otherIncome = Math.max(0, num(input.otherIncome));
  const chapterVia = Math.max(0, num(input.chapterVia));
  const npsEmployer = Math.max(0, num(input.npsEmployer));
  const age = Math.max(0, num(input.age ?? 36));
  const tdsSalary = Math.max(0, num(input.tdsSalary));
  const tdsOther = Math.max(0, num(input.tdsOther));
  const advanceTax = Math.max(0, num(input.advanceTax));
  const selfAssessment = Math.max(0, num(input.selfAssessment));
  const otherSources = round2(savingsInterest + depositInterest + otherIncome);
  const taxesPaid = round2(tdsSalary + tdsOther + advanceTax + selfAssessment);

  function regime(kind) {
    const isNew = kind === 'new';
    const stdDeduction = Math.min(grossSalary, isNew ? STANDARD_DEDUCTION.new : STANDARD_DEDUCTION.old);
    const salaryIncome = round2(grossSalary - exemptAllowances - profTax - stdDeduction);
    const grossTotalIncome = round2(Math.max(0, salaryIncome) + houseProperty + businessIncome + capitalGains + otherSources);
    // Old regime also gets 80TTA on savings interest (Rs 5,000 auto in this practice build).
    const deduction87a = isNew ? 0 : Math.min(savingsInterest, 10000);
    const deductions = round2(isNew ? npsEmployer : chapterVia + npsEmployer + deduction87a);
    const totalIncomeRaw = Math.max(0, grossTotalIncome - deductions);
    // Section 288A: total income rounded off to the nearest Rs 10.
    const totalIncome = Math.round(totalIncomeRaw / 10) * 10;

    const taxBeforeRebate = isNew
      ? slabTax(totalIncome, NEW_SLABS)
      : slabTax(totalIncome, oldSlabs(age));

    let rebate = 0;
    if (isNew) {
      if (totalIncome <= REBATE_87A.new.limit) rebate = Math.min(taxBeforeRebate, REBATE_87A.new.max);
      else {
        const excess = totalIncome - REBATE_87A.new.limit;
        if (taxBeforeRebate > excess) rebate = Math.min(taxBeforeRebate, taxBeforeRebate - excess);
      }
    } else if (totalIncome <= REBATE_87A.old.limit) {
      rebate = Math.min(taxBeforeRebate, REBATE_87A.old.max);
    }

    const taxAfterRebate = round2(Math.max(0, taxBeforeRebate - rebate));
    const cess = round2(taxAfterRebate * CESS_RATE);
    const totalTax = round2(taxAfterRebate + cess);
    // Practice simplification: 234B at 1% a month for four months on the
    // unpaid tax (Rs 6,552 on Rs 1,63,800).
    const rawInterest234B = totalTax > 0 && taxesPaid < totalTax
      ? totalTax * 0.04 * (1 - Math.min(1, taxesPaid / totalTax))
      : 0;
    // Section 288B: interest rounded off to the nearest Rs 10 (6,552 -> 6,550).
    const interest234B = Math.round(rawInterest234B / 10) * 10;
    const totalLiability = round2(totalTax + interest234B);
    const payable = round2(Math.max(0, totalLiability - taxesPaid));
    const refund = round2(Math.max(0, taxesPaid - totalLiability));

    return {
      kind,
      grossSalary: round2(grossSalary),
      exemptAllowances: round2(exemptAllowances),
      stdDeduction: round2(stdDeduction),
      profTax: round2(profTax),
      salaryIncome,
      houseProperty: round2(houseProperty),
      businessIncome: round2(businessIncome),
      capitalGains: round2(capitalGains),
      otherSources,
      grossTotalIncome,
      deductions,
      totalIncome,
      taxBeforeRebate: round2(taxBeforeRebate),
      rebate: round2(rebate),
      cess,
      totalTax,
      interest234B,
      totalLiability,
      taxesPaid,
      payable,
      refund,
    };
  }

  const newR = regime('new');
  const oldR = regime('old');
  return {
    new: newR,
    old: oldR,
    lower: newR.totalLiability <= oldR.totalLiability ? 'new' : 'old',
    savings: round2(Math.abs(oldR.totalLiability - newR.totalLiability)),
    age,
  };
}

// ---------------------------------------------------------------------------
// TDS / TCS — rates and payment codes (tax year 2026-27, practice rules)
// ---------------------------------------------------------------------------
export const TDS_RATES = [
  { code: '1001', form: '138', nature: 'Salary: government employees other than of the Union', rate: null, limit: 'Above basic exemption', section: '392(1)' },
  { code: '1002', form: '138', nature: 'Salary: employees other than of a government', rate: null, limit: 'Above basic exemption', section: '392(1)' },
  { code: '1003', form: '138', nature: 'Salary: employees of the Union Government', rate: null, limit: 'Above basic exemption', section: '392(1)' },
  { code: '1023', form: '140', nature: 'Contract: contractor is an individual or HUF', rate: 1, limit: '₹30,000 a payment / ₹1,00,000 a year', section: '393(1) Sl. 6(i)' },
  { code: '1024', form: '140', nature: 'Contract: any other contractor', rate: 2, limit: '₹30,000 a payment / ₹1,00,000 a year', section: '393(1) Sl. 6(i)' },
  { code: '1026', form: '140', nature: 'Technical services, royalty on films, call centre', rate: 2, limit: '₹50,000 a year', section: '393(1) Sl. 6(iii)' },
  { code: '1027', form: '140', nature: 'Professional fees', rate: 10, limit: '₹50,000 a year', section: '393(1) Sl. 6(iii)' },
  { code: '1028', form: '140', nature: "Director's remuneration or fees", rate: 10, limit: 'No limit', section: '393(1) Sl. 6(iii)' },
  { code: '1006', form: '140', nature: 'Commission or brokerage', rate: 2, limit: '₹20,000 a year', section: '393(1) Sl. 1(ii)' },
  { code: '1008', form: '140', nature: 'Rent: plant and machinery', rate: 2, limit: '₹50,000 a month', section: '393(1) Sl. 2(ii)' },
  { code: '1009', form: '140', nature: 'Rent: land, building, furniture', rate: 10, limit: '₹50,000 a month', section: '393(1) Sl. 2(ii)' },
  { code: '1019', form: '140', nature: 'Interest on securities', rate: 10, limit: '₹10,000 a year', section: '393(1) Sl. 5(i)' },
  { code: '1020', form: '140', nature: 'Interest to senior citizen', rate: 10, limit: '₹1,00,000 a year', section: '393(1) Sl. 5(ii)' },
  { code: '1021', form: '140', nature: 'Interest by bank or post office', rate: 10, limit: '₹50,000 a year', section: '393(1) Sl. 5(ii)' },
  { code: '1022', form: '140', nature: 'Interest: others', rate: 10, limit: '₹10,000 a year', section: '393(1) Sl. 5(iii)' },
  { code: '1031', form: '140', nature: 'Purchase of goods', rate: 0.1, limit: 'Amount above ₹50 lakh a year', section: '393(1) Sl. 8(ii)' },
  { code: '1067', form: '140', nature: 'Salary, interest, bonus to a partner', rate: 10, limit: '₹20,000 a year', section: '393(3) Sl. 7' },
  { code: '1073', form: '143', nature: 'TCS: sale of scrap', rate: 2, limit: '—', section: '394(1) Sl. 4' },
  { code: '1068', form: '143', nature: 'TCS: sale of alcoholic liquor', rate: 2, limit: '—', section: '394(1) Sl. 1' },
  { code: '1069', form: '143', nature: 'TCS: sale of tendu leaves', rate: 2, limit: '—', section: '394(1) Sl. 2' },
  { code: '1074', form: '143', nature: 'TCS: sale of coal, lignite or iron ore', rate: 2, limit: '—', section: '394(1) Sl. 5' },
  { code: '1075', form: '143', nature: 'TCS: sale of motor vehicle above limit', rate: 1, limit: '—', section: '394(1) Sl. 6' },
  { code: '1087', form: '143', nature: 'TCS: foreign remittance (other than education/medical)', rate: 20, limit: 'Above ₹10 lakh', section: '394(1) Sl. 7' },
  { code: '1057', form: '144', nature: 'Non-resident: any other sum payable', rate: null, limit: 'No limit', section: '393(2) Sl. 17' },
  { code: '1039', form: '144', nature: 'Non-resident sportsperson, entertainer or sports association', rate: 20, limit: 'No limit', section: '393(2) Sl. 1' },
];

export function tdsInfo(code) {
  return TDS_RATES.find((r) => r.code === String(code)) || null;
}

export function computeTds(amount, code, { noPan = false } = {}) {
  const info = tdsInfo(code);
  const base = Math.max(0, num(amount));
  if (!info) return { tax: 0, rate: 0, info: null };
  let rate = info.rate;
  if (code === '1031') rate = noPan ? 5 : info.rate;
  else if (rate != null) rate = noPan ? 20 : rate;
  if (rate == null) return { tax: 0, rate: 0, info };
  return { tax: Math.round(base * rate) / 100, rate, info };
}

export function monthsLate(fromISO, toISO) {
  const from = new Date(fromISO + 'T00:00:00');
  const to = new Date(toISO + 'T00:00:00');
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) return 0;
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  if (to.getDate() > from.getDate()) months += 1;
  return Math.max(0, months);
}

// Interest for late deduction/deposit: 1.5% a month (part month counts).
export function tdsInterest(tax, fromISO, toISO) {
  const months = monthsLate(fromISO, toISO);
  return { months, interest: round2(num(tax) * 0.015 * months) };
}

// Fee under section 427 (practice rule): Rs 200 a day, not above the tax of statement.
export function tdsLateFee(tax, dueISO, filingISO) {
  const due = new Date(dueISO + 'T00:00:00');
  const filed = new Date(filingISO + 'T00:00:00');
  if (Number.isNaN(due.getTime()) || Number.isNaN(filed.getTime()) || filed <= due) return { days: 0, fee: 0 };
  const days = Math.ceil((filed - due) / 86400000);
  return { days, fee: Math.min(days * 200, Math.max(0, num(tax))) };
}

// ---------------------------------------------------------------------------
// PF / ESI
// ---------------------------------------------------------------------------
export function pfParams(monthISO = '2026-11') {
  // Higher PF ceiling for Sep 2026 onwards (with a split for September
  // itself); months from Oct 2026 use the new set.
  const [y, m] = String(monthISO).split('-').map(Number);
  const newSet = {
    ceiling: PF_RATES.ceilingNew, epsRate: PF_RATES.epsRate, epsCap: PF_RATES.epsCapNew,
    edliCap: PF_RATES.edliCapNew, old: false,
  };
  const [newY, newM] = PF_RATES.newFromMonth.split('-').map(Number);
  if (y > newY || (y === newY && m > newM)) return newSet;
  if (y === newY && m === newM) return { ...newSet, splitSep: true };
  return {
    ceiling: PF_RATES.ceilingOld, epsRate: PF_RATES.epsRate, epsCap: PF_RATES.epsCapOld,
    edliCap: PF_RATES.edliCapOld, old: true,
  };
}

export function esiEmployeeShareWaived(avgDailyWage) {
  return num(avgDailyWage) > 0 && num(avgDailyWage) <= ESI_RATES.waiverDailyWage;
}

// Compute monthly salary, PF ECR and ESI for one employee.
export function computePfEsi(input = {}) {
  const basic = Math.max(0, num(input.basic));
  const da = Math.max(0, num(input.da));
  const hra = Math.max(0, num(input.hra));
  const conveyance = Math.max(0, num(input.conveyance));
  const special = Math.max(0, num(input.special));
  const overtime = Math.max(0, num(input.overtime));
  const daysInMonth = Math.max(1, num(input.daysInMonth) || 30);
  const daysNotPaid = Math.min(daysInMonth, Math.max(0, num(input.daysNotPaid)));
  const paidDays = Math.max(0, daysInMonth - daysNotPaid);
  const ratio = paidDays / daysInMonth;
  const month = input.month || '2026-11';
  const applyAdminMinimum = Boolean(input.applyAdminMinimum);
  const disability = Boolean(input.disability);
  const opts = pfParams(month);

  const fullPay = basic + da + hra + conveyance + special + overtime;
  const pay = round2(fullPay * ratio);
  const core = (basic + da + special) * ratio;
  const excluded = (hra + conveyance + overtime) * ratio;
  const halfPay = pay / 2;
  const allowedExclusion = Math.min(excluded, halfPay);
  const wagesRaw = round2(core + (excluded - allowedExclusion));
  const wages = round2(Math.max(wagesRaw, halfPay));
  const pfWages = round2(Math.min(wages, opts.ceiling));

  let employeeEpf = Math.round(pfWages * PF_RATES.employeeRate);
  let employerEps = Math.min(Math.round(pfWages * opts.epsRate), opts.epsCap);
  let employerEpf = employeeEpf - employerEps;
  let edli = Math.min(Math.round(pfWages * PF_RATES.edliRate), opts.edliCap);
  let admin = Math.round(pfWages * PF_RATES.adminRate);
  if (applyAdminMinimum) admin = Math.max(PF_RATES.adminMinimum, admin);
  const pfTotal = employeeEpf + employerEpf + employerEps + edli + admin;

  const esiWages = wages;
  const esiCeiling = disability ? ESI_RATES.disabilityWageCeiling : ESI_RATES.wageCeiling;
  const esiCovered = esiWages > 0 && esiWages <= esiCeiling;
  const shareWaived = esiCovered && esiEmployeeShareWaived(pay / daysInMonth);
  const esiEmployee = esiCovered && !shareWaived ? ceilRupee(esiWages * ESI_RATES.employeeRate) : 0;
  const esiEmployer = esiCovered ? ceilRupee(esiWages * ESI_RATES.employerRate) : 0;
  const esiTotal = esiEmployee + esiEmployer;

  const grossEarned = round2(pay);
  const netPay = round2(grossEarned - employeeEpf - esiEmployee);
  const employerCost = round2(grossEarned + employerEpf + employerEps + edli + admin + esiEmployer);

  return {
    month, daysInMonth, paidDays, daysNotPaid, ratio,
    fullPay: round2(fullPay), pay: grossEarned, core: round2(core), excluded: round2(excluded),
    halfPay: round2(halfPay), allowedExclusion: round2(allowedExclusion),
    wages, ceiling: opts.ceiling, pfWages,
    employeeEpf, employerEps, employerEpf, edli, admin, pfTotal,
    esiWages, esiCeiling, esiCovered, esiEmployee, esiEmployer, esiTotal, shareWaived,
    netPay, employerCost,
    dueDate: nextMonth15(month),
  };
}

export function nextMonth15(monthISO = '2026-11') {
  const [y, m] = String(monthISO).split('-').map(Number);
  if (!y || !m) return '—';
  const d = new Date(y, m - 1, 15);
  d.setMonth(d.getMonth() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-15`;
}

// ---------------------------------------------------------------------------
// Accounting helpers
// ---------------------------------------------------------------------------
export function sumBy(list, fn) {
  return round2((list || []).reduce((acc, item) => acc + (Number(fn(item)) || 0), 0));
}

export function inFY(dateISO, fyStartYear = 2026) {
  if (!dateISO) return false;
  const start = `${fyStartYear}-04-01`;
  const end = `${fyStartYear + 1}-03-31`;
  return dateISO >= start && dateISO <= end;
}

export function fyFromDate(dateISO = todayISO()) {
  const [y, m] = String(dateISO).split('-').map(Number);
  return !y || !m ? new Date().getFullYear() : (m >= 4 ? y : y - 1);
}

export function ageingBuckets(invoices, asOfISO = todayISO()) {
  const buckets = { current: 0, b30: 0, b60: 0, b90: 0, over90: 0, count: 0 };
  const asOf = new Date(asOfISO + 'T00:00:00');
  for (const inv of invoices || []) {
    if (inv.paymentMode !== 'Credit' || inv.status === 'Cancelled') continue;
    const total = num(inv.total);
    const paid = num(inv.paid || 0);
    const due = total - paid;
    if (due <= 0.004) continue;
    buckets.count += 1;
    const dueDate = new Date((inv.dueDate || inv.date) + 'T00:00:00');
    const days = Math.max(0, Math.floor((asOf - dueDate) / 86400000));
    if (days <= 30) buckets.b30 += due;
    else if (days <= 60) buckets.b60 += due;
    else if (days <= 90) buckets.b90 += due;
    else buckets.over90 += due;
  }
  for (const k of ['b30', 'b60', 'b90', 'over90']) buckets[k] = round2(buckets[k]);
  buckets.total = round2(buckets.b30 + buckets.b60 + buckets.b90 + buckets.over90);
  return buckets;
}

// ---------------------------------------------------------------------------
// Return periods, due dates and training-scheme helpers
// ---------------------------------------------------------------------------
export function monthLabel(monthISO) {
  const [y, m] = String(monthISO).split('-').map(Number);
  if (!y || !m) return String(monthISO || '—');
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function fpToISO(fp) {
  const s = String(fp || '');
  if (!/^\d{6}$/.test(s)) return '';
  return `${s.slice(2, 6)}-${s.slice(0, 2)}`;
}

export function isoToFp(iso) {
  const [y, m] = String(iso || '').split('-');
  return y && m ? `${m}${y}` : '';
}

export function fpLabel(fp) {
  return monthLabel(fpToISO(fp));
}

// Monthly GST return due date: GSTR-1 on the 11th and GSTR-3B on the 20th of
// the following month (practice calendar; extended dates by notification are
// not modelled).
export function gstDueDate(fp, kind = 'gstr1') {
  const iso = fpToISO(fp);
  const [y, m] = iso.split('-').map(Number);
  if (!y || !m) return '';
  const day = kind === 'gstr3b' ? 20 : 11;
  const d = new Date(y, m, day); // JS month m = next calendar month
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function daysBetween(fromISO, toISO) {
  const from = new Date(fromISO + 'T00:00:00');
  const to = new Date(toISO + 'T00:00:00');
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return 0;
  return Math.max(0, Math.ceil((to - from) / 86400000));
}

export function gst3bInterest(taxPayable, dueISO, asOfISO = todayISO()) {
  const days = daysBetween(dueISO, asOfISO);
  const base = Math.max(0, num(taxPayable));
  return { days, interest: round2(base * 0.18 * days / 365) };
}

// Quarter-end due dates for TDS/TCS statements (tax year 2026-27).
export function tdsQuarterDueDate(taxYear = '2026-27', quarter = 'Q1') {
  const start = Number(String(taxYear).slice(0, 4)) || 2026;
  const dates = {
    Q1: `${start}-07-31`,
    Q2: `${start}-10-31`,
    Q3: `${start + 1}-01-31`,
    Q4: `${start + 1}-05-31`,
  };
  return dates[quarter] || dates.Q1;
}

// FAST-DS 2026 (Finance Act, 2026 Chapter IV; practice rules).
// Type 1/2: 30% tax + an equal amount (60% in all), limit Rs 1 crore.
// Type 3/4: fee of Rs 1,00,000 for all such assets together, limit Rs 5 crore.
export function fastDsPayable(entries = []) {
  const byType = (t) => round2(sumBy(entries.filter((e) => Number(e.type) === t), (e) => e.value));
  const type1 = byType(1);
  const type2 = byType(2);
  const type3 = byType(3);
  const type4 = byType(4);
  const limit1 = 10000000;
  const limit2 = 50000000;
  const sl1Total = round2(type1 + type2);
  const sl2Total = round2(type3 + type4);
  const tax = round2(sl1Total * 0.30);
  const equalAmount = tax;
  const fee = sl2Total > 0 ? 100000 : 0;
  return {
    type1, type2, type3, type4,
    sl1Total, sl2Total, limit1, limit2,
    tax, equalAmount, fee,
    total: round2(tax + equalAmount + fee),
    withinLimits: sl1Total <= limit1 + 1e-9 && sl2Total <= limit2 + 1e-9,
    exceedsSl1: sl1Total > limit1 + 1e-9,
    exceedsSl2: sl2Total > limit2 + 1e-9,
  };
}

// One month, or part of a month, of simple interest at 1% a month.
export function fastDsLateInterest(amount, dueISO, paidISO = todayISO()) {
  const extraMonths = Math.max(0, monthsLate(dueISO, paidISO));
  return { months: extraMonths, interest: round2(Math.max(0, num(amount)) * 0.01 * extraMonths) };
}
