// Pure ITR computation engine for practice returns (AY 2026-27).
// New Act section numbers are used with old section numbers in brackets in
// labels/help text. No DOM, store or persistence imports.
// All rates are practice/teaching rules — verify against official sources.

import {
  ITR_SCHEMAS, formSchema, emptyItrData, validateItrData,
} from './itr-schema.js';

export const ROUNDING_STEP = 10;
export const AY_OPTIONS = ['2026-27', '2025-26'];
export const PAYMENT_LINK_AYS = ['2026-27', '2025-26'];
export const DEFAULT_AS_OF = '2026-12-31';

const val = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const arr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const round2 = (x) => Math.round((Number(x) || 0) * 100) / 100;
const round10 = (x) => Math.round((Number(x) || 0) / ROUNDING_STEP) * ROUNDING_STEP;
const sum = (list, fn) => round2(list.reduce((s, x) => s + n(fn ? fn(x) : x), 0));
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

const LIMIT_80C = 150000;
const LIMIT_NPS_EXTRA = 50000;
const LIMIT_HP_LOSS = 200000;
const LIMIT_112A = 125000;
const LIMIT_54EC = 1000000 * 50;

const NEW_SLABS = [
  [400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15],
  [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30],
];

export function oldSlabs(age = 36) {
  const exemption = age >= 80 ? 500000 : age >= 60 ? 300000 : 250000;
  return [
    [exemption, 0],
    [500000, 0.05],
    [1000000, 0.20],
    [Infinity, 0.30],
  ];
}

function rawSlabTax(taxable, slabs) {
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of slabs) {
    if (taxable > lower) tax += (Math.min(taxable, upper) - lower) * rate;
    lower = upper;
    if (taxable <= upper) break;
  }
  return Math.max(0, tax);
}

export function computeSlabTax(taxable, age = 36, regime = 'new') {
  const t = Math.max(0, n(taxable));
  const slabs = regime === 'old' ? oldSlabs(age) : NEW_SLABS;
  const tax = rawSlabTax(t, slabs);
  return { slabTax: round2(tax), slabs, regime: regime === 'old' ? 'old' : 'new' };
}

// ---------------------------------------------------------------------------
// Age and dates
// ---------------------------------------------------------------------------
export function ageFromDob(dob, asOf = DEFAULT_AS_OF) {
  if (!dob) return null;
  const d = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const ref = new Date(`${asOf}T00:00:00`);
  const at = Number.isNaN(ref.getTime()) ? new Date() : ref;
  let age = at.getFullYear() - d.getFullYear();
  if (at.getMonth() < d.getMonth() || (at.getMonth() === d.getMonth() && at.getDate() < d.getDate())) age -= 1;
  return Math.max(0, age);
}

function monthsBetween(from, to) {
  const a = new Date(`${from}T00:00:00`);
  const b = new Date(`${to}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  if (b <= a) return 0;
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) m -= 1;
  return Math.max(0, m);
}

function resolveAge(personal, ctx) {
  if (Number.isFinite(Number(personal.age))) return Math.max(0, Number(personal.age));
  const a = ageFromDob(personal.dob, ctx.asOfDate || DEFAULT_AS_OF);
  return a == null ? 36 : a;
}

// ---------------------------------------------------------------------------
// Salary
// ---------------------------------------------------------------------------
export function computeSalaryIncome(scheduleS, regime = 'new', ctx = {}) {
  const sec = plain(scheduleS);
  const rows = arr(sec.salaries);
  const isNew = regime !== 'old';
  const details = [];
  let income = 0;
  let gross = 0;
  let exempt = 0;
  let profTax = 0;
  let stdDeduction = 0;
  let hraExemption = 0;
  for (const r of rows) {
    const g = n(r.grossSalary) + n(r.perquisites) + n(r.profitsInLieu);
    let hra = 0;
    const hraRecv = n(r.hraReceived);
    const rent = n(r.rentPaid);
    const basic = n(r.basicSalary);
    if (!isNew && hraRecv > 0 && rent > 0 && basic > 0) {
      const fraction = r.metro ? 0.5 : 0.4;
      hra = Math.max(0, Math.min(hraRecv, rent - 0.1 * basic, fraction * basic));
    }
    const ex = n(r.exemptAllowances) + hra + n(r.ltaExempt) + n(r.retirementExempt);
    const pt = isNew
      ? (r.legacyProfTax ? Math.min(n(r.professionalTax), 2500) : 0)
      : Math.min(n(r.professionalTax), 2500);
    const std = Math.min(Math.max(0, g), isNew ? 75000 : 50000);
    const rowIncome = g - ex - pt - std;
    details.push({
      rid: r.rid || '', employer: String(r.employer || ''),
      gross: round2(g), exempt: round2(ex), hraExemption: round2(hra), profTax: round2(pt),
      stdDeduction: round2(std), income: round2(rowIncome),
    });
    gross += g; exempt += ex; profTax += pt; stdDeduction += std; hraExemption += hra;
    income += rowIncome;
  }
  return {
    income: round2(income), gross: round2(gross), exempt: round2(exempt),
    profTax: round2(profTax), stdDeduction: round2(stdDeduction),
    hraExemption: round2(hraExemption), details,
  };
}

// ---------------------------------------------------------------------------
// House property
// ---------------------------------------------------------------------------
export function computeHousePropertySchedule(properties, regime = 'new', ctx = {}) {
  const isNew = regime !== 'old';
  const rows = arr(properties);
  const details = [];
  let total = 0;
  for (const p of rows) {
    const share = n(p.ownershipShare) > 0 ? clamp(n(p.ownershipShare), 0, 100) / 100 : 1;
    const type = ['self', 'let', 'deemed'].includes(p.type) ? p.type : 'self';
    let income = 0;
    let gav = 0;
    let deduction30 = 0;
    let interest = 0;
    let annual = 0;
    if (type === 'self') {
      const cap = isNew ? 0 : LIMIT_HP_LOSS;
      interest = Math.min(n(p.interestOnLoan) + n(p.preConstructionInterest) / 5, cap);
      income = -interest * share;
    } else {
      const expected = n(p.expectedRent);
      const rent = n(p.rentReceived);
      gav = type === 'deemed' ? Math.max(expected, rent) : Math.max(rent, expected);
      const vacancy = type === 'let' ? n(p.vacancyAllowance) : 0;
      const nav = Math.max(0, gav - n(p.municipalTaxes) - vacancy);
      deduction30 = nav * 0.3;
      interest = n(p.interestOnLoan) + n(p.preConstructionInterest) / 5;
      annual = n(p.arrears);
      income = (nav - deduction30 - interest + annual) * share;
    }
    total += income;
    details.push({
      rid: p.rid || '', type,
      gav: round2(gav * share), municipalTaxes: round2(n(p.municipalTaxes) * share),
      standardDeduction: round2(deduction30 * share), interestAllowed: round2(interest * share),
      arrears: round2(annual * share), income: round2(income), share,
    });
  }
  let included = round2(total);
  let carryForward = 0;
  if (included < -LIMIT_HP_LOSS) {
    carryForward = round2(Math.abs(included) - LIMIT_HP_LOSS);
    included = -LIMIT_HP_LOSS;
  }
  return { properties: details, income: included, lossCarryForward: carryForward, grossLoss: round2(total) };
}

// ---------------------------------------------------------------------------
// Capital gains
// ---------------------------------------------------------------------------
export function computeCapitalGainAsset(input = {}, rules = null) {
  const r = plain(input);
  const assetType = String(r.assetType || 'other');
  const listed = assetType === 'listed-equity' || assetType === 'equity-mf';
  const threshold = listed ? 12 : 24;
  const months = monthsBetween(r.acquisitionDate, r.transferDate);
  const longTerm = months == null ? !listed : months > threshold;
  const sale = n(r.saleConsideration);
  const cost = n(r.cost);
  const gainBefore = sale - cost - n(r.improvement) - n(r.transferExpenses);
  let exemption = 0;
  if (r.exemptionSection && r.exemptionSection !== 'none') {
    const cap = r.exemptionSection === '54EC' ? LIMIT_54EC : Infinity;
    exemption = clamp(n(r.exemptionAmount), 0, Math.min(Math.max(0, gainBefore), cap));
  }
  const gain = round2(gainBefore - exemption);
  let rate = 0;
  let category = '';
  if (listed && longTerm) {
    category = 'ltcg112a'; rate = 12.5;
  } else if (listed && !longTerm) {
    category = 'stcgEquity'; rate = 15;
  } else if (longTerm) {
    category = 'ltcgOther'; rate = 12.5;
  } else {
    category = 'stcgSlab'; rate = null;
  }
  const tax = rate == null ? 0 : round2(Math.max(0, gain) * rate / 100);
  return {
    holdingMonths: months, longTerm, thresholdMonths: threshold, category, rate,
    gainBeforeExemption: round2(gainBefore), exemption: round2(exemption), gain, tax,
    notes: [
      listed ? 'Listed equity / equity-oriented fund: 12 months holding period; section 112A LTCG has a ₹1.25 lakh aggregate exemption at 12.5%. STCG is 15%.' : 'Other assets: 24 months holding period; LTCG 12.5% without indexation (land/building acquired before 23 July 2024 may opt for 20% with indexation in the official utility).',
    ],
  };
}

export function computeCapitalGainsSchedule(form, data, ctx = {}) {
  const d = plain(data);
  let ltcg112A = 0;
  let stcgEquity = 0;
  let stcgSlab = 0;
  let ltcgOther = 0;
  let stcl = 0;
  let ltcl = 0;
  let otherGains = 0;
  const details = [];
  if (form === 'ITR-1') {
    const s112 = plain(d['schedule-112a']);
    for (const r of arr(s112.equitySales)) {
      const gain = n(r.saleValue) - n(r.costOfAcquisition);
      if (gain >= 0) ltcg112A += gain; else stcl += -gain;
      details.push({ rid: r.rid || '', assetType: 'listed-equity', category: gain >= 0 ? 'ltcg112a' : 'stcl', gain: round2(gain) });
    }
    otherGains = n(s112.otherGains);
  } else {
    const cg = plain(d['schedule-cg']);
    otherGains = n(cg.otherGains);
    for (const r of arr(cg.assets)) {
      const info = computeCapitalGainAsset(r);
      const g = info.gain;
      if (info.category === 'ltcg112a') {
        if (g >= 0) ltcg112A += g; else stcl += -g;
      } else if (info.category === 'stcgEquity') {
        if (g >= 0) stcgEquity += g; else stcl += -g;
      } else if (info.category === 'ltcgOther') {
        if (g >= 0) ltcgOther += g; else ltcl += -g;
      } else if (g >= 0) stcgSlab += g; else stcl += -g;
      details.push({ rid: r.rid || '', assetType: r.assetType, category: info.category, holdingMonths: info.holdingMonths, longTerm: info.longTerm, gain: g, exemption: info.exemption });
    }
    const s112 = plain(d['schedule-112a']);
    for (const r of arr(s112.equitySales)) {
      const gain = n(r.saleValue) - n(r.costOfAcquisition);
      if (gain >= 0) ltcg112A += gain; else stcl += -gain;
    }
  }
  // Loss set-off: STCL against STCG first, then LTCG; LTCL against LTCG only.
  let loss = stcl;
  const use = (amount) => {
    const used = Math.min(loss, Math.max(0, amount));
    loss -= used;
    return amount - used;
  };
  stcgEquity = use(stcgEquity);
  stcgSlab = use(stcgSlab);
  ltcg112A = use(ltcg112A);
  ltcgOther = use(ltcgOther);
  let ltLoss = ltcl;
  const useLt = (amount) => {
    const used = Math.min(ltLoss, Math.max(0, amount));
    ltLoss -= used;
    return amount - used;
  };
  ltcg112A = useLt(ltcg112A);
  ltcgOther = useLt(ltcgOther);
  const carryForward = round2(loss + ltLoss);

  const ltcg112ABefore = Math.max(0, ltcg112A);
  const exemption112A = Math.min(ltcg112ABefore, LIMIT_112A);
  const taxable112A = Math.max(0, ltcg112ABefore - exemption112A);
  const taxableLtcgOther = Math.max(0, ltcgOther);
  const taxableStcgEquity = Math.max(0, stcgEquity);
  const totalGains = round2(ltcg112ABefore + taxableLtcgOther + taxableStcgEquity + Math.max(0, stcgSlab) + otherGains);
  const specialIncome = round2(taxable112A + taxableLtcgOther + taxableStcgEquity);
  const specialTax = round2(taxable112A * 0.125 + taxableLtcgOther * 0.125 + taxableStcgEquity * 0.15);
  const slabGains = round2(Math.max(0, stcgSlab) + otherGains);
  return {
    totalGains, slabGains, specialIncome, specialTax,
    stcgEquity: round2(taxableStcgEquity), stcgSlab: round2(Math.max(0, stcgSlab)),
    ltcg112ABefore: round2(ltcg112ABefore), ltcg112AExemption: round2(exemption112A),
    ltcg112A: round2(taxable112A), ltcgOther: round2(taxableLtcgOther),
    otherGains: round2(otherGains), carryForward, details,
  };
}

// ---------------------------------------------------------------------------
// Deductions (Chapter VI-A / new Act Chapter VIII)
// ---------------------------------------------------------------------------
export function computeDeductions(data, regime = 'new', age = 36, ctx = {}) {
  const d = plain(data);
  const via = plain(d['schedule-via']);
  const os = plain(d['schedule-os']);
  const old = regime === 'old';
  const bySection = {};
  const add = (k, v) => {
    const x = round2(Math.max(0, n(v)));
    if (x > 0) bySection[k] = round2((bySection[k] || 0) + x);
  };
  const savings = Math.max(0, n(os.savingsInterest));
  const deposits = Math.max(0, n(os.depositInterest));

  if (old) {
    const c80 = Math.min(LIMIT_80C, n(via['80C']) + n(via['80CCC']) + n(via['80CCD1']));
    add('80C', c80);
    add('80CCD(1B)', Math.min(LIMIT_NPS_EXTRA, n(via['80CCD1B'])));
    add('80CCD(2)', n(via['80CCD2Employer']));
    const selfLimit = age >= 60 ? 50000 : 25000;
    const parentsLimit = n(via['80DParentsSenior']) ? 50000 : 25000;
    add('80D', Math.min(selfLimit, n(via['80D'])) + Math.min(parentsLimit, n(via['80DParents'])));
    add('80DD', Math.min(75000, n(via['80DD'])));
    add('80DDB', Math.min(age >= 60 ? 100000 : 40000, n(via['80DDB'])));
    add('80E', n(via['80E']));
    add('80EE', Math.min(50000, n(via['80EE'])));
    add('80EEA', Math.min(150000, n(via['80EEA'])));
    add('80EEB', Math.min(150000, n(via['80EEB'])));
    add('80G', n(via['80G']));
    add('80GGA', n(via['80GGA']));
    add('80GGC', n(via['80GGC']));
    add('80TTA', Math.min(savings, 10000));
    if (age >= 60) add('80TTB', Math.min(50000, Math.max(n(via['80TTB']), 0)));
    add('80U', Math.min(75000, n(via['80U'])));
    add('80CCH', n(via['80CCH']));
    add('80JJAA', n(via['80JJAA']));
    // Legacy aggregate fields (old practice engine) — taken as entered.
    add('Legacy Chapter VI-A', n(via['legacyChapterVia']));
    add('Legacy 80CCD(2)', n(via['legacyNpsEmployer']));
  } else {
    // New regime allow-list.
    add('80CCD(2)', n(via['80CCD2Employer']) + n(via['legacyNpsEmployer']));
    add('80CCH', n(via['80CCH']));
    add('80JJAA', n(via['80JJAA']));
  }
  const total = round2(Object.values(bySection).reduce((s, x) => s + x, 0));
  return { bySection, total: round2(total) };
}

// ---------------------------------------------------------------------------
// Business income
// ---------------------------------------------------------------------------
function computeBusiness(form, data) {
  const d = plain(data);
  const bp = plain(d['schedule-bp']);
  const computed = { section: {}, rows: {} };
  let income = 0;
  let bpComputed = {};
  if (form === 'ITR-4') {
    const turnover = Math.max(0, n(bp.turnover44AD));
    const cashPct = turnover > 0 ? (n(bp.cashReceipts44AD) / turnover) * 100 : 0;
    const ad = turnover > 0 ? turnover * (cashPct > 5 ? 0.08 : 0.06) : 0;
    const receipts = Math.max(0, n(bp.receipts44ADA));
    const ada = receipts > 0 ? receipts * 0.5 : 0;
    const rows = [];
    let ae = 0;
    for (const v of arr(bp.vehicles44AE)) {
      const months = clamp(n(v.months), 0, 12);
      const heavy = v.vehicleType === 'heavy' && n(v.tonnage) > 12;
      const amount = heavy ? months * n(v.tonnage) * 1000 : 7500 * months;
      ae += amount;
      rows.push({ ...v, presumptiveIncome: round2(amount) });
    }
    income = ad + ada + ae + n(bp.firmRemuneration) + n(bp.firmInterest) + n(bp.legacyBusinessIncome);
    bpComputed = {
      presumptiveIncome44AD: round2(ad),
      presumptiveIncome44ADA: round2(ada),
      presumptiveBusinessIncome: round2(income),
    };
    computed.rows['schedule-bp'] = { vehicles44AE: rows };
  } else if (form === 'ITR-3') {
    income = n(bp.netProfit) + n(bp.addBacks) - n(bp.depreciationITAct) - n(bp.otherDeductions) + n(bp.legacyBusinessIncome);
    bpComputed = { businessIncome: round2(income) };
  } else {
    income = n(bp.netProfit) + n(bp.adjustments) + n(bp.legacyBusinessIncome);
    bpComputed = { businessIncome: round2(income) };
  }
  // P&L, balance sheet and quantitative details.
  const pl = plain(d['part-a-pl']);
  const bs = plain(d['part-a-bs']);
  const qd = plain(d['part-a-qd']);
  computed.section = {
    'schedule-bp': bpComputed,
    'part-a-pl': {
      profitBeforeTax: round2(n(pl.salesOrReceipts) + n(pl.otherIncome) - n(pl.costOfGoods) - n(pl.employeeBenefits) - n(pl.otherExpenses) - n(pl.depreciation)),
    },
    'part-a-bs': {
      totalLiabilities: round2(n(bs.capital) + n(bs.reserves) + n(bs.borrowings) + n(bs.otherLiabilities)),
      totalAssets: round2(n(bs.fixedAssets) + n(bs.inventory) + n(bs.receivables) + n(bs.cashAndBank) + n(bs.otherAssets)),
    },
    'part-a-qd': {
      grossProfitEstimate: round2(n(qd.openingStock) + n(qd.purchases) - n(qd.closingStock)),
    },
  };
  // Depreciation blocks.
  const blocks = arr(plain(d['schedule-dpm']).blocks).map((b) => {
    const wdv = Math.max(0, n(b.openingWDV) + n(b.additions) - n(b.saleConsideration));
    const dep = wdv * n(b.ratePct) / 100;
    return { ...b, depreciation: round2(dep) };
  });
  computed.rows['schedule-dpm'] = { blocks };
  return { income: round2(income), computed };
}

// ---------------------------------------------------------------------------
// Other sources, exempt income and trust computation
// ---------------------------------------------------------------------------
function computeOtherSources(data) {
  const os = plain(plain(data)['schedule-os']);
  const income = round2(n(os.savingsInterest) + n(os.depositInterest) + n(os.dividend) + n(os.otherIncome));
  const agriculturalIncome = n(os.agriculturalIncome);
  const ei = plain(plain(data)['schedule-ei']);
  const exemptIncome = round2(
    agriculturalIncome + n(ei.agriculturalIncome)
    + n(ei.ppfInterest) + n(ei.epfInterest) + n(ei.gratuityExempt) + n(ei.otherExempt),
  );
  return { income, agriculturalIncome, exemptIncome, savingsInterest: n(os.savingsInterest), depositInterest: n(os.depositInterest), dividend: n(os.dividend), otherIncome: n(os.otherIncome) };
}

function computeTrust(form, data) {
  if (form !== 'ITR-7') return { taxable: 0, exempt: 0, computed: {} };
  const er = plain(plain(data)['schedule-er']);
  const receipts = Math.max(0, n(er.totalReceipts));
  const applied = Math.max(0, n(er.incomeApplied));
  const accumulated = round2(receipts * 0.15);
  const exempt = round2(Math.max(0, Math.min(receipts, applied + accumulated)));
  const taxable = round2(Math.max(0, receipts - exempt));
  return {
    taxable, exempt,
    computed: {
      'schedule-er': { incomeAccumulated: accumulated, exemptIncome: exempt },
    },
  };
}

// ---------------------------------------------------------------------------
// Taxes paid
// ---------------------------------------------------------------------------
function challanTaxPart(ch) {
  return round2(n(ch.tax) + n(ch.surcharge) + n(ch.cess));
}

function computeTaxesPaid(form, data, itr, ctx) {
  const d = plain(data);
  const tds1 = sum(arr(plain(d['schedule-tds1']).salaries), (r) => r.taxDeducted);
  const tds2 = sum(arr(plain(d['schedule-tds2']).others), (r) => r.taxDeducted);
  const tdsEnt = sum(arr(plain(d['schedule-tds']).deductors), (r) => r.taxDeducted);
  const tds = round2(tds1 + tds2 + tdsEnt);
  const tcsEntries = arr(plain(d['schedule-tcs']).entries);
  const tcs = sum(tcsEntries, (r) => r.taxCollected);
  const it = plain(d['schedule-it']);
  const advanceTax = round2(n(it.advanceTax));
  const selfAssessment = round2(n(it.selfAssessment));
  const linked = [];
  const pan = String(plain(d.personal).pan || (itr && itr.pan) || '').toUpperCase();
  const ay = String((itr && itr.ay) || ctx.ay || '2026-27');
  const id = itr && itr.id;
  for (const c of Array.isArray(ctx.challans) ? ctx.challans : []) {
    if (!c || c.status !== 'Paid') continue;
    if (String(c.pan || '').toUpperCase() !== pan) continue;
    if (String(c.ay || '') !== ay) continue;
    const linkedToThis = (c.itrId && id && c.itrId === id) || (Array.isArray(c.linkedReturns) && id && c.linkedReturns.includes(id));
    if (!linkedToThis) continue;
    linked.push({ id: c.id || '', challanNo: c.challanNo || '', amount: challanTaxPart(c) });
  }
  const linkedChallans = round2(linked.reduce((s, c) => s + c.amount, 0));
  const total = round2(tds + tcs + advanceTax + selfAssessment + linkedChallans);
  return { tds, tcs, advanceTax, selfAssessment, linkedChallans, linked, total };
}

// ---------------------------------------------------------------------------
// Tax on individual income for one regime
// ---------------------------------------------------------------------------
function rebate87A(baseTax, totalIncome, regime, age) {
  if (baseTax <= 0 || totalIncome <= 0) return 0;
  if (regime !== 'old') {
    if (totalIncome <= 1200000) return Math.min(baseTax, 60000);
    const excess = totalIncome - 1200000;
    if (baseTax > excess) return Math.min(baseTax, baseTax - excess);
    return 0;
  }
  const cap = age >= 60 ? 10000 : 12500;
  if (totalIncome <= 500000) return Math.min(baseTax, cap);
  return 0;
}

function surchargeRate(taxableIncome, regime) {
  if (taxableIncome > 50000000) return regime === 'old' ? 0.37 : 0.25;
  if (taxableIncome > 20000000) return 0.25;
  if (taxableIncome > 10000000) return 0.15;
  if (taxableIncome > 5000000) return 0.10;
  return 0;
}

function surchargeWithRelief(baseTax, totalIncome, age, regime) {
  const rate = surchargeRate(totalIncome, regime);
  if (rate <= 0 || baseTax <= 0) return { surcharge: 0, rate: 0 };
  let surcharge = baseTax * rate;
  const threshold = totalIncome > 50000000 ? 50000000
    : totalIncome > 20000000 ? 20000000
      : totalIncome > 10000000 ? 10000000 : 5000000;
  const slabs = regime === 'old' ? oldSlabs(age) : NEW_SLABS;
  const taxAtThreshold = rawSlabTax(threshold, slabs);
  const maxTotal = taxAtThreshold + (totalIncome - threshold);
  if (baseTax + surcharge > maxTotal) surcharge = Math.max(0, maxTotal - baseTax);
  return { surcharge: round2(surcharge), rate };
}

function computeIndividualRegime(regime, model) {
  const isNew = regime !== 'old';
  const age = model.age;
  const salaryIncome = round2(model.salaryIncome);
  const hpIncome = round2(model.hpIncome);
  const businessIncome = round2(model.businessIncome);
  const otherSources = round2(model.otherSources);
  const slabGains = round2(model.slabGains);
  const specialIncome = round2(model.specialIncome);
  const specialTaxRaw = round2(model.specialTax);
  const gti = round2(Math.max(0, Math.max(0, salaryIncome) + hpIncome + businessIncome + otherSources + slabGains + specialIncome));
  const deductions = computeDeductions(model.data, regime, age, model.ctx);
  const rawTotal = Math.max(0, gti - deductions.total);
  const totalIncome = round10(rawTotal);
  const specialTaxable = Math.min(specialIncome, totalIncome);
  const specialRateTax = specialIncome > 0 && specialTaxable < specialIncome
    ? round2(specialTaxRaw * (specialTaxable / specialIncome)) : specialTaxRaw;
  const slabTaxable = Math.max(0, totalIncome - specialTaxable);
  const slabs = isNew ? NEW_SLABS : oldSlabs(age);
  const slabTax = round2(rawSlabTax(slabTaxable, slabs));
  const taxBeforeRebate = round2(slabTax + specialRateTax);
  const rebate = round2(rebate87A(taxBeforeRebate, totalIncome, regime, age));
  const taxAfterRebate = round2(Math.max(0, taxBeforeRebate - rebate));
  const marginalReliefNote = !isNew && totalIncome <= 500000 && taxBeforeRebate > rebate && totalIncome > 400000 ? 'Marginal relief considered through rebate 87A.' : '';
  const sur = surchargeWithRelief(taxAfterRebate, totalIncome, age, regime);
  const cess = round2((taxAfterRebate + sur.surcharge) * 0.04);
  const totalTax = round2(taxAfterRebate + sur.surcharge + cess);

  const taxesPaid = model.taxesPaid;
  const allowInterest = model.ctx.allowInterest !== false;
  let interest234B = 0;
  if (allowInterest && totalTax > 0 && taxesPaid.total < totalTax) {
    interest234B = round10(totalTax * 0.04 * (1 - Math.min(1, taxesPaid.total / totalTax)));
    interest234B = Math.max(0, interest234B);
  }
  const filing = String(plain(model.data.personal).filingSection || '');
  const late = Boolean(model.ctx.lateFiling) || /139\(4\)/.test(filing);
  const fee = late && totalIncome > 0 ? (totalIncome <= 500000 ? 1000 : 5000) : 0;
  const totalLiability = round2(totalTax + interest234B + fee);
  let payable = round10(Math.max(0, totalLiability - taxesPaid.total));
  let refund = round10(Math.max(0, taxesPaid.total - totalLiability));
  if (refund > 0 && refund < 10) refund = 0;

  const headSalary = round2(salaryIncome);
  // Legacy-compatible rich summary (used by old wizard views and tests).
  const summary = {
    kind: regime,
    grossSalary: round2(model.salary.gross),
    exemptAllowances: round2(model.salary.exempt),
    stdDeduction: round2(model.salary.stdDeduction),
    profTax: round2(model.salary.profTax),
    salaryIncome: headSalary,
    houseProperty: hpIncome,
    businessIncome,
    capitalGains: round2(specialIncome + slabGains),
    otherSources,
    grossTotalIncome: gti,
    deductions: deductions.total,
    totalIncome,
    taxBeforeRebate,
    slabTax,
    specialRateTax,
    rebate,
    surcharge: sur.surcharge,
    marginalRelief: sur.rate > 0 && sur.surcharge < round2(taxAfterRebate * sur.rate) ? round2(taxAfterRebate * sur.rate - sur.surcharge) : 0,
    marginalReliefNote,
    cess,
    totalTax,
    interest234B,
    fee,
    totalLiability,
    taxesPaid: taxesPaid.total,
    payable,
    refund,
    headSalary,
  };
  return {
    summary, deductions,
    heads: {
      salary: model.salary,
      houseProperty: model.hp,
      capitalGains: model.cg,
      businessIncome,
      otherSources: model.os,
    },
  };
}

// ---------------------------------------------------------------------------
// Entity tax (ITR-5 / ITR-6 / ITR-7) — practice approximation
// ---------------------------------------------------------------------------
function computeEntityTax(form, data, model) {
  const d = plain(data);
  const gti = round2(Math.max(0, model.businessIncome + model.otherSources + model.slabGains + model.specialIncome + model.trustTaxable));
  const deductions = computeDeductions(d, 'old', 36, model.ctx);
  const totalIncome = round10(Math.max(0, gti - deductions.total));
  const specialIncome = round2(model.specialIncome);
  const specialRateTax = round2(model.specialTax);
  const slabTaxable = Math.max(0, totalIncome - Math.min(specialIncome, totalIncome));
  let baseTax = 0;
  let matComputed = {};
  let surchargeRatePct = 0;
  if (form === 'ITR-5') {
    baseTax = round2(slabTaxable * 0.30) + specialRateTax;
    surchargeRatePct = totalIncome > 10000000 ? 0.12 : 0;
  } else if (form === 'ITR-6') {
    const pl = plain(d['part-a-pl']);
    const turnover = n(pl.salesOrReceipts);
    const foreign = String(plain(d.personal).entityCategory || '') === 'Foreign company';
    const rate = foreign ? 0.35 : (turnover > 0 && turnover <= 4000000000 ? 0.25 : 0.30);
    const normalTax = round2(slabTaxable * rate) + specialRateTax;
    const mat = plain(d['schedule-mat']);
    const bookProfit = Math.max(0, n(mat.bookProfit));
    const matTax = round2(bookProfit * 0.15);
    const matCredit = Math.max(0, n(mat.matCredit));
    const useMat = bookProfit > 0 && matTax > normalTax;
    baseTax = useMat ? round2(Math.max(0, matTax - matCredit)) : normalTax;
    surchargeRatePct = totalIncome > 100000000 ? 0.12 : totalIncome > 10000000 ? 0.07 : 0;
    matComputed = { normalTax, matTax, taxPayable: round2(baseTax) };
  } else {
    baseTax = round2(slabTaxable * 0.30) + specialRateTax;
    surchargeRatePct = totalIncome > 10000000 ? 0.12 : 0;
  }
  const surchargeR = surchargeWithRelief(baseTax, totalIncome, 36, 'new');
  const surcharge = form === 'ITR-6' && surchargeRatePct > 0
    ? round2(baseTax * surchargeRatePct) : surchargeR.surcharge;
  const cess = round2((baseTax + surcharge) * 0.04);
  const totalTax = round2(baseTax + surcharge + cess);
  const taxesPaid = model.taxesPaid;
  const allowInterest = model.ctx.allowInterest !== false;
  let interest234B = 0;
  if (allowInterest && totalTax > 0 && taxesPaid.total < totalTax) {
    interest234B = Math.max(0, round10(totalTax * 0.04 * (1 - Math.min(1, taxesPaid.total / totalTax))));
  }
  const fee = 0;
  const totalLiability = round2(totalTax + interest234B + fee);
  let payable = round10(Math.max(0, totalLiability - taxesPaid.total));
  let refund = round10(Math.max(0, taxesPaid.total - totalLiability));
  if (refund > 0 && refund < 10) refund = 0;
  const summary = {
    kind: 'entity', grossSalary: 0, exemptAllowances: 0, stdDeduction: 0, profTax: 0,
    salaryIncome: 0, houseProperty: 0, businessIncome: model.businessIncome,
    capitalGains: round2(specialIncome + model.slabGains), otherSources: model.otherSources,
    grossTotalIncome: gti, deductions: deductions.total, totalIncome,
    taxBeforeRebate: baseTax, slabTax: Math.max(0, round2(baseTax - specialRateTax)), specialRateTax,
    rebate: 0, surcharge, marginalRelief: 0, cess, totalTax, interest234B, fee, totalLiability,
    taxesPaid: taxesPaid.total, payable, refund, headSalary: 0,
  };
  return { summary, deductions, matComputed };
}

// ---------------------------------------------------------------------------
// Legacy mapping and migration
// ---------------------------------------------------------------------------
function normalizeLegacySection(section) {
  const s = String(section || '');
  const opts = ['139(1) - On or before due date', '139(4) - Belated return', '139(5) - Revised return', '142(1) - In response to notice'];
  if (opts.includes(s)) return s;
  if (/^139\(1\)/.test(s)) return opts[0];
  if (/^139\(4\)/.test(s)) return opts[1];
  if (/^139\(5\)/.test(s)) return opts[2];
  return opts[0];
}

export function legacyToUtilityData(itr = {}) {
  const form = formSchema(itr.form) ? itr.form : 'ITR-1';
  const inc = plain(itr.income);
  const p = plain(itr.personal);
  const seed = {
    personal: {
      name: String(p.name || itr.name || '').trim(),
      pan: String(p.pan || itr.pan || '').trim().toUpperCase(),
      dob: p.dob || '',
      mobile: p.mobile || '',
      email: p.email || '',
      address: p.address || '',
      city: p.city || '',
      state: p.state && p.state.length > 1 ? p.state : 'Telangana',
      pincode: p.pincode || '500001',
      residentialStatus: p.residentialStatus || 'Resident',
      filingSection: normalizeLegacySection(p.section),
      regime: itr.regime === 'old' ? 'old' : 'new',
      age: Number.isFinite(Number(inc.age)) ? Number(inc.age) : undefined,
    },
    verification: {},
  };
  const schema = formSchema(form);
  const hasSec = (id) => schema.sections.some((s) => s.id === id);

  if (hasSec('schedule-s') && (n(inc.grossSalary) > 0 || n(inc.profTax) > 0 || n(inc.exemptAllowances) > 0)) {
    seed['schedule-s'] = {
      salaries: [{
        rid: 'legacy-sal', employer: String(p.employer || 'Employer (legacy)').trim() || 'Employer (legacy)',
        grossSalary: n(inc.grossSalary), exemptAllowances: n(inc.exemptAllowances),
        professionalTax: n(inc.profTax), legacyProfTax: true,
      }],
    };
  }
  if (hasSec('schedule-hp')) seed['schedule-hp'] = { legacyIncome: n(inc.housePropertyIncome), properties: [] };
  if (hasSec('schedule-os')) {
    seed['schedule-os'] = {
      savingsInterest: n(inc.savingsInterest), depositInterest: n(inc.depositInterest),
      otherIncome: n(inc.otherIncome), dividend: n(inc.dividend),
    };
  }
  if (hasSec('schedule-via')) {
    seed['schedule-via'] = { legacyChapterVia: n(inc.chapterVia), legacyNpsEmployer: n(inc.npsEmployer) };
  }
  if (hasSec('schedule-112a') && n(inc.capitalGains) !== 0) {
    seed['schedule-112a'] = { otherGains: n(inc.capitalGains) };
  } else if (hasSec('schedule-cg') && n(inc.capitalGains) !== 0) {
    seed['schedule-cg'] = { otherGains: n(inc.capitalGains) };
  } else if (n(inc.capitalGains) !== 0 && hasSec('schedule-os')) {
    // ITR-4 does not carry a capital-gains schedule; keep the value visible.
    seed['schedule-os'] = { ...(seed['schedule-os'] || {}), otherIncome: n(inc.otherIncome) + n(inc.capitalGains) };
  }
  if (n(inc.businessIncome) !== 0) {
    if (hasSec('schedule-bp')) seed['schedule-bp'] = { legacyBusinessIncome: n(inc.businessIncome) };
    else if (hasSec('schedule-os')) {
      seed['schedule-os'] = { ...(seed['schedule-os'] || {}), otherIncome: n(inc.otherIncome) + n(inc.businessIncome) };
    }
  }
  if (hasSec('schedule-tds1') && n(inc.tdsSalary) > 0) {
    seed['schedule-tds1'] = { salaries: [{ rid: 'legacy-tds1', deductorName: 'Employer (legacy)', taxDeducted: n(inc.tdsSalary) }] };
  }
  if (hasSec('schedule-tds2') && n(inc.tdsOther) > 0) {
    seed['schedule-tds2'] = { others: [{ rid: 'legacy-tds2', deductorName: 'Deductor (legacy)', taxDeducted: n(inc.tdsOther) }] };
  }
  if (hasSec('schedule-it')) {
    seed['schedule-it'] = { advanceTax: n(inc.advanceTax), selfAssessment: n(inc.selfAssessment) };
  }
  return emptyItrData(form, seed);
}

export function ensureItrData(itr) {
  if (!itr || typeof itr !== 'object') return itr;
  const form = formSchema(itr.form) ? itr.form : 'ITR-1';
  if (!formSchema(itr.form)) itr.form = form;
  if (!itr.ay) itr.ay = '2026-27';
  if (itr.schemaVersion === 2 && itr.data && typeof itr.data === 'object' && !Array.isArray(itr.data)) {
    if (!itr.personal || typeof itr.personal !== 'object') itr.personal = { ...plain(itr.data.personal) };
    return itr;
  }
  const base = itr.data && typeof itr.data === 'object' && !Array.isArray(itr.data)
    ? emptyItrData(form, itr.data)
    : legacyToUtilityData(itr);
  // Mirror any saved name/PAN into the schema data when the legacy record lacks data.
  if (!itr.data) {
    const p = plain(itr.personal);
    if (!base.personal.name && (p.name || itr.name)) base.personal.name = p.name || itr.name;
    if (!base.personal.pan && (p.pan || itr.pan)) base.personal.pan = String(p.pan || itr.pan).toUpperCase();
  }
  itr.data = base;
  itr.personal = { ...(plain(itr.personal)), ...plain(base.personal) };
  itr.schemaVersion = 2;
  return itr;
}

export function applyItrPreset(itr, preset) {
  if (!itr || typeof itr !== 'object') return itr;
  if (!preset || typeof preset !== 'object') return itr;
  const form = formSchema(itr.form) ? itr.form : 'ITR-1';
  const data = emptyItrData(form, preset.data && typeof preset.data === 'object' ? preset.data : {});
  itr.data = data;
  itr.personal = { ...(plain(itr.personal)), ...plain(data.personal) };
  if (preset.ay) itr.ay = preset.ay;
  if (data.personal.regime === 'old' || data.personal.regime === 'new') itr.regime = data.personal.regime;
  itr.schemaVersion = 2;
  if (itr.personal.name) itr.name = itr.personal.name;
  if (itr.personal.pan) itr.pan = itr.personal.pan;
  return itr;
}

// ---------------------------------------------------------------------------
// Main computation
// ---------------------------------------------------------------------------
export function computeItrReturn(form, data, ctx = {}) {
  const safeForm = formSchema(form) ? form : 'ITR-1';
  const schema = formSchema(safeForm);
  const context = ctx && typeof ctx === 'object' ? ctx : {};
  const d = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const isEntity = ['ITR-5', 'ITR-6', 'ITR-7'].includes(safeForm);
  const personal = plain(d.personal);
  const age = resolveAge(personal, context);
  const chosenRegime = personal.regime === 'old' ? 'old' : 'new';

  const validation = validateItrData(safeForm, d, { ...context, form: safeForm });
  const errors = validation.errors.slice();
  const warnings = validation.warnings.slice();

  if (isEntity) {
    const business = computeBusiness(safeForm, d);
    const os = computeOtherSources(d);
    const cg = computeCapitalGainsSchedule(safeForm, d, context);
    const trust = computeTrust(safeForm, d);
    const taxesPaid = computeTaxesPaid(safeForm, d, context.__itr || null, context);
    const model = {
      age: 36, ctx: context, data: d,
      salary: computeSalaryIncome(d['schedule-s'], 'new', context),
      salaryIncome: 0,
      hp: computeHousePropertySchedule(plain(d['schedule-hp']).properties, 'new', context),
      hpIncome: 0,
      cg, slabGains: cg.slabGains, specialIncome: cg.specialIncome, specialTax: cg.specialTax,
      businessIncome: business.income,
      os: os, otherSources: round2(os.income + trust.taxable),
      trustTaxable: trust.taxable,
      taxesPaid,
    };
    const chosen = computeEntityTax(safeForm, d, model);
    const computed = buildComputed(schema, safeForm, d, business, cg, trust, chosen, model, taxesPaid);
    const summary = chosen.summary;
    const comp = {
      heads: {
        salary: model.salary,
        houseProperty: model.hp.properties,
        capitalGains: cg,
        business: business.income,
        otherSources: os.income + trust.taxable,
      },
      exemptIncome: round2(os.exemptIncome + trust.exempt + cg.ltcg112AExemption),
      grossTotalIncome: summary.grossTotalIncome,
      deductions: chosen.deductions,
      totalIncome: summary.totalIncome,
      tax: {
        slabTax: summary.slabTax, specialRateTax: summary.specialRateTax, rebate: 0,
        surcharge: summary.surcharge, marginalRelief: 0, cess: summary.cess,
        totalTax: summary.totalTax, interest234B: summary.interest234B, fee: summary.fee,
        totalLiability: summary.totalLiability,
      },
      taxesPaid,
      payable: summary.payable,
      refund: summary.refund,
      regimeComparison: { new: summary, old: summary, better: chosenRegime === 'old' ? 'old' : 'new' },
      computed,
      errors,
      warnings,
      subset: { formDepth: schema.depth, excludedScheduleGroups: (schema.subsetNotes || []).map((x) => x.id) },
    };
    return comp;
  }

  // Individual / HUF forms.
  const salary = computeSalaryIncome(d['schedule-s'], 'new', context);
  const salaryData = d['schedule-s'];
  const properties = plain(d['schedule-hp']).properties;
  const legacyHp = plain(d['schedule-hp']).legacyIncome;
  const cg = computeCapitalGainsSchedule(safeForm, d, context);
  const business = computeBusiness(safeForm, d);
  const os = computeOtherSources(d);
  const trust = { taxable: 0, exempt: 0, computed: {} };
  const taxesPaid = computeTaxesPaid(safeForm, d, context.__itr || null, context);

  const buildModel = (regime) => {
    const sal = computeSalaryIncome(salaryData, regime, context);
    let hp;
    if (arr(properties).length === 0 && n(legacyHp) !== 0) {
      hp = { properties: [], income: round2(n(legacyHp)), lossCarryForward: 0, grossLoss: round2(n(legacyHp)) };
    } else {
      hp = computeHousePropertySchedule(properties, regime, context);
    }
    return {
      age, ctx: context, data: d, regime,
      salary: sal, salaryIncome: sal.income,
      hp, hpIncome: hp.income,
      cg, slabGains: cg.slabGains, specialIncome: cg.specialIncome, specialTax: cg.specialTax,
      businessIncome: business.income,
      os, otherSources: os.income,
      trustTaxable: 0,
      taxesPaid,
    };
  };

  const newModel = buildModel('new');
  const oldModel = buildModel('old');
  const results = {
    new: computeIndividualRegime('new', newModel),
    old: computeIndividualRegime('old', oldModel),
  };
  const chosen = results[chosenRegime];
  const summary = chosen.summary;
  const better = results.new.summary.totalLiability <= results.old.summary.totalLiability ? 'new' : 'old';
  if (chosen.summary.payable === 0 && chosen.summary.refund === 0 && summary.totalLiability > 0) {
    // no note needed; kept for clarity
  }
  if (chosen.deductions && chosenRegime === 'new' && chosen.deductions.total > 0) {
    warnings.push({
      sectionId: 'schedule-via', fieldId: '', severity: 'warning',
      message: 'Under the new regime only specified deductions (such as employer NPS 80CCD(2), 80CCH and 80JJAA) are allowed.',
      jump: { sectionId: 'schedule-via', fieldId: '' },
    });
  }
  const hpChosen = chosen.heads.houseProperty || {};
  if (hpChosen.lossCarryForward > 0) {
    warnings.push({
      sectionId: 'schedule-hp', fieldId: 'properties', severity: 'warning',
      message: `House-property loss above ₹2,00,000 (₹${Math.round(hpChosen.lossCarryForward)}) is carried forward for set-off against future house-property income.`,
      jump: { sectionId: 'schedule-hp', fieldId: 'properties' },
    });
  }
  if (taxesPaid.total > summary.totalLiability && summary.refund >= 10) {
    // refund case — no extra warning
  }
  if (cg.carryForward > 0) {
    warnings.push({
      sectionId: safeForm === 'ITR-1' ? 'schedule-112a' : 'schedule-cg',
      fieldId: safeForm === 'ITR-1' ? 'equitySales' : 'assets', severity: 'warning',
      message: `Unadjusted capital loss of ₹${Math.round(cg.carryForward)} is carried forward.`,
      jump: { sectionId: safeForm === 'ITR-1' ? 'schedule-112a' : 'schedule-cg', fieldId: safeForm === 'ITR-1' ? 'equitySales' : 'assets' },
    });
  }
  const computed = buildComputed(schema, safeForm, d, business, cg, trust, chosen, chosen, taxesPaid, results, chosenRegime);
  const comp = {
    heads: {
      salary: chosen.heads.salary,
      houseProperty: chosen.heads.houseProperty.properties,
      capitalGains: cg,
      business: business.income,
      otherSources: os.income,
    },
    exemptIncome: round2(os.exemptIncome + cg.ltcg112AExemption),
    grossTotalIncome: summary.grossTotalIncome,
    deductions: chosen.deductions,
    totalIncome: summary.totalIncome,
    tax: {
      slabTax: summary.slabTax, specialRateTax: summary.specialRateTax, rebate: summary.rebate,
      surcharge: summary.surcharge, marginalRelief: summary.marginalRelief, cess: summary.cess,
      totalTax: summary.totalTax, interest234B: summary.interest234B, fee: summary.fee,
      totalLiability: summary.totalLiability,
    },
    taxesPaid,
    payable: summary.payable,
    refund: summary.refund,
    regimeComparison: {
      new: results.new.summary, old: results.old.summary, better,
    },
    computed,
    errors,
    warnings,
    subset: { formDepth: schema.depth, excludedScheduleGroups: (schema.subsetNotes || []).map((x) => x.id) },
  };
  return comp;
}

function buildComputed(schema, form, data, business, cg, trust, chosen, model, taxesPaid, results = null, chosenRegime = 'new') {
  const sections = {};
  const rows = {};
  const put = (sec, field, value) => {
    if (!sections[sec]) sections[sec] = {};
    sections[sec][field] = value;
  };
  // Business and financial statement computed fields.
  for (const [sec, vals] of Object.entries(business.computed.section || {})) {
    for (const [k, v] of Object.entries(vals)) put(sec, k, v);
  }
  for (const [sec, reps] of Object.entries(business.computed.rows || {})) {
    rows[sec] = { ...(rows[sec] || {}), ...reps };
  }
  // Trust.
  for (const [sec, vals] of Object.entries(trust.computed || {})) {
    for (const [k, v] of Object.entries(vals)) put(sec, k, v);
  }
  const shows112a = schema.sections.some((s) => s.id === 'schedule-112a');
  if (shows112a) {
    put('schedule-112a', 'otherGains', cg.otherGains);
  }
  const hasSI = schema.sections.some((s) => s.id === 'schedule-si');
  if (hasSI) {
    put('schedule-si', 'specialIncome112A', cg.ltcg112A);
    put('schedule-si', 'specialTax112A', round2(cg.ltcg112A * 0.125));
    put('schedule-si', 'specialIncomeOther', round2(cg.ltcgOther + cg.stcgEquity));
    put('schedule-si', 'specialTaxOther', round2(cg.ltcgOther * 0.125 + cg.stcgEquity * 0.15));
  }
  const summary = chosen.summary;
  const hasTI = schema.sections.some((s) => s.id === 'part-b-ti');
  if (hasTI) {
    put('part-b-ti', 'gti', summary.grossTotalIncome);
    put('part-b-ti', 'deductions', summary.deductions);
    put('part-b-ti', 'totalIncome', summary.totalIncome);
  }
  const hasTTI = schema.sections.some((s) => s.id === 'part-b-tti');
  if (hasTTI) {
    put('part-b-tti', 'slabTax', summary.slabTax);
    put('part-b-tti', 'rebate', summary.rebate);
    put('part-b-tti', 'surcharge', summary.surcharge);
    put('part-b-tti', 'cess', summary.cess);
    put('part-b-tti', 'totalTax', summary.totalTax);
    put('part-b-tti', 'interest', summary.interest234B);
    put('part-b-tti', 'fee', summary.fee);
    put('part-b-tti', 'totalLiability', summary.totalLiability);
    put('part-b-tti', 'taxesPaid', taxesPaid.total);
    put('part-b-tti', 'payable', summary.payable);
    put('part-b-tti', 'refund', summary.refund);
  }
  if (form === 'ITR-6' && chosen.matComputed) {
    for (const [k, v] of Object.entries(chosen.matComputed)) put('schedule-mat', k, v);
  }
  if (results && results[chosenRegime]) {
    // expose head values for tools that read from computed
    put('part-b-ti', 'hpHolder', summary.houseProperty);
  }
  return { sections, rows };
}

// ---------------------------------------------------------------------------
// Record sync, JSON payload, section completion
// ---------------------------------------------------------------------------
export function syncItrRecord(itr, computation) {
  if (!itr || typeof itr !== 'object' || !computation) return itr;
  ensureItrData(itr);
  const d = plain(itr.data);
  const p = plain(d.personal);
  itr.personal = { ...(plain(itr.personal)), ...p };
  if (p.name) itr.name = p.name;
  if (p.pan) itr.pan = String(p.pan).toUpperCase();
  if (p.regime === 'old' || p.regime === 'new') itr.regime = p.regime;
  const rc = computation.regimeComparison || {};
  const reg = itr.regime === 'old' ? 'old' : 'new';
  const summary = rc[reg] || rc.new || {};
  const mk = (s) => ({
    kind: s.kind || reg, grossSalary: s.grossSalary || 0, exemptAllowances: s.exemptAllowances || 0,
    stdDeduction: s.stdDeduction || 0, profTax: s.profTax || 0, salaryIncome: s.salaryIncome || 0,
    houseProperty: s.houseProperty || 0, businessIncome: s.businessIncome || 0,
    capitalGains: s.capitalGains || 0, otherSources: s.otherSources || 0,
    grossTotalIncome: s.grossTotalIncome || 0, deductions: s.deductions || 0,
    totalIncome: s.totalIncome || 0, taxBeforeRebate: s.taxBeforeRebate || 0,
    rebate: s.rebate || 0, cess: s.cess || 0, totalTax: s.totalTax || 0,
    interest234B: s.interest234B || 0, totalLiability: s.totalLiability || 0,
    taxesPaid: s.taxesPaid || 0, payable: s.payable || 0, refund: s.refund || 0,
  });
  const nSum = mk(rc.new || summary);
  const oSum = mk(rc.old || summary);
  itr.result = {
    new: nSum, old: oSum,
    lower: rc.better || (nSum.totalLiability <= oSum.totalLiability ? 'new' : 'old'),
    savings: round2(Math.abs(oSum.totalLiability - nSum.totalLiability)),
    age: resolveAge(p, {}),
  };
  const sal = computation.heads?.salary || {};
  const hpIncome = summary.houseProperty || 0;
  const os = plain(d['schedule-os']);
  const via = plain(d['schedule-via']);
  const it = plain(d['schedule-it']);
  const taxes = computation.taxesPaid || {};
  itr.income = {
    ...(plain(itr.income)),
    grossSalary: sal.gross ?? summary.grossSalary ?? 0,
    exemptAllowances: sal.exempt ?? summary.exemptAllowances ?? 0,
    profTax: sal.profTax ?? summary.profTax ?? 0,
    housePropertyIncome: hpIncome,
    businessIncome: computation.heads?.business ?? summary.businessIncome ?? 0,
    capitalGains: summary.capitalGains ?? 0,
    savingsInterest: n(os.savingsInterest), depositInterest: n(os.depositInterest),
    otherIncome: n(os.otherIncome),
    chapterVia: round2((computation.deductions?.bySection?.['80C'] || 0) + (via.legacyChapterVia || 0) + Object.entries(computation.deductions?.bySection || {}).filter(([k]) => !['80C', '80CCD(2)', 'Legacy 80CCD(2)', '80TTA'].includes(k)).reduce((s, [, v]) => s + v, 0)),
    npsEmployer: round2(computation.deductions?.bySection?.['80CCD(2)'] || 0),
    age: resolveAge(p, {}),
    tdsSalary: round2(taxes.tds || 0),
    tdsOther: 0,
    advanceTax: n(it.advanceTax),
    selfAssessment: round2((taxes.selfAssessment || n(it.selfAssessment) || 0) + (taxes.linkedChallans || 0)),
  };
  itr.result = { ...itr.result, chosen: summary };
  return itr;
}

// ---------------------------------------------------------------------------
// Portal return lifecycle helpers (pure, also unit-tested)
// ---------------------------------------------------------------------------
export function linkableChallans(stateLike, itr) {
  const list = Array.isArray(stateLike?.training?.itrChallans)
    ? stateLike.training.itrChallans
    : Array.isArray(stateLike?.itrChallans) ? stateLike.itrChallans : [];
  const pan = String(itr?.pan || plain(itr?.data?.personal).pan || '').toUpperCase();
  const ay = String(itr?.ay || '2026-27');
  const id = itr?.id || '';
  const linkedIds = new Set(Array.isArray(itr?.challanIds) ? itr.challanIds : (itr?.challanId ? [itr.challanId] : []));
  return list.filter((c) => {
    if (!c || c.status !== 'Paid') return false;
    if (String(c.pan || '').toUpperCase() !== pan) return false;
    if (String(c.ay || '') !== ay) return false;
    if (linkedIds.has(c.id)) return false;
    const linkedToOther = (c.itrId && c.itrId !== id)
      || (Array.isArray(c.linkedReturns) && c.linkedReturns.some((x) => x && x !== id));
    if (linkedToOther) return false;
    return true;
  });
}

export function applyLinkedChallan(itr, challan) {
  if (!itr || typeof itr !== 'object' || !challan || typeof challan !== 'object') return itr;
  ensureItrData(itr);
  const id = itr.id || '';
  const cid = challan.id;
  const already = Array.isArray(itr.challanIds) && challan && itr.challanIds.includes(cid);
  if (!Array.isArray(challan.linkedReturns)) challan.linkedReturns = [];
  if (id && !challan.linkedReturns.includes(id)) challan.linkedReturns.push(id);
  if (id) challan.itrId = id;
  challan.used = true;
  if (!already) {
    itr.challanId = cid;
    itr.challanIds = [...new Set([...(Array.isArray(itr.challanIds) ? itr.challanIds : []), cid])];
  }
  itr.challanLinks = { ...(plain(itr.challanLinks)), [cid]: challanTaxPart(challan) };
  const selfManual = n(plain(plain(itr.data)['schedule-it']).selfAssessment);
  const linkedTotal = round2((Array.isArray(itr.challanIds) ? itr.challanIds : [])
    .reduce((s, x) => s + n(itr.challanLinks[x]), 0));
  itr.income = {
    ...(plain(itr.income)),
    selfAssessment: round2(selfManual + linkedTotal),
  };
  return itr;
}

export function canFileItr(itr, computation) {
  if (!itr || typeof itr !== 'object') return false;
  ensureItrData(itr);
  const data = plain(itr.data);
  const validation = validateItrData(itr.form || 'ITR-1', data, {});
  const compErrors = computation && Array.isArray(computation.errors) ? computation.errors : null;
  const errors = compErrors && compErrors.length ? compErrors : validation.errors;
  if (errors.length > 0) return false;
  const decl = plain(data.verification).declaration === true;
  return decl;
}

export function makeAcknowledgement(itr, computation, nowISO = DEFAULT_AS_OF) {
  const form = itr?.form || 'ITR-1';
  const pan = String(itr?.pan || plain(itr?.data?.personal).pan || '').toUpperCase();
  const day = String(nowISO || DEFAULT_AS_OF).replace(/-/g, '');
  const seed = `${itr?.id || ''}|${pan}|${form}|${day}`;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  }
  const num = String((h >>> 0) % 1000000).padStart(6, '0');
  const ack = `ACK${day}${num}`;
  const regime = itr?.regimeChosen === 'old' || itr?.regime === 'old' ? 'old' : 'new';
  const snapshot = {
    form, ay: itr?.ay || '2026-27', regime,
    grossTotalIncome: round2(computation?.grossTotalIncome || 0),
    totalIncome: round2(computation?.totalIncome || 0),
    totalTax: round2(computation?.tax?.totalTax || 0),
    totalLiability: round2(computation?.tax?.totalLiability || 0),
    taxesPaid: round2(computation?.taxesPaid?.total || 0),
    payable: round2(computation?.payable || 0),
    refund: round2(computation?.refund || 0),
  };
  const ackData = {
    ack, filedOn: nowISO, verifiedOn: nowISO,
    capacity: plain(itr?.data?.verification).capacity || 'Self',
    ackRef: `PRAC-${num}`,
    hash: `PRAC${(h >>> 0).toString(16).toUpperCase().padStart(8, '0')}`,
    practice: true,
    note: 'Practice acknowledgement — not filed with the Income Tax Department.',
    computation: snapshot,
  };
  return { ack, ackData };
}

export function practiceJsonPayload(itr, computation) {
  const form = itr?.form || 'ITR-1';
  const ay = itr?.ay || '2026-27';
  return {
    schema: 'taxpractice.itr.practice.v1',
    form, ay,
    note: 'Practice data — not official utility JSON. Nothing is filed or uploaded.',
    data: itr?.data || {},
    computation: computation || null,
    validation: validateItrData(form, itr?.data || {}, {}),
  };
}

export function sectionCompletion(schema, data, errors = []) {
  const out = {};
  if (!schema || !Array.isArray(schema.sections)) return out;
  const d = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const errList = Array.isArray(errors) ? errors : [];
  for (const sec of schema.sections) {
    const secData = plain(d[sec.id]);
    const errs = errList.filter((e) => e && e.sectionId === sec.id && e.severity !== 'warning').length;
    const warns = errList.filter((e) => e && e.sectionId === sec.id && e.severity === 'warning').length;
    if (sec.subset) {
      out[sec.id] = { status: 'empty', errors: 0, warnings: 0, filled: 0, total: 0 };
      continue;
    }
    let total = 0; let filled = 0;
    for (const f of sec.fields || []) {
      if (f.type === 'computed' || f.type === 'note' || f.type === 'legacy' || f.legacy) continue;
      if (typeof f.when === 'function' && !f.when(d, {}, null)) continue;
      total += 1;
      const v = secData[f.id];
      if (f.type === 'checkbox') { if (v === true) filled += 1; continue; }
      if (v !== undefined && v !== null && String(v).trim() !== '' && !(f.type === 'money' || f.type === 'number' ? Number(v) === 0 : false)) filled += 1;
    }
    for (const rep of sec.repeaters || []) {
      if (typeof rep.when === 'function' && !rep.when(d, {}, null)) continue;
      total += 1;
      if (arr(secData[rep.id]).length > 0) filled += 1;
    }
    let status = 'empty';
    if (filled > 0) status = total > 0 && filled >= total && errs === 0 ? 'done' : 'partial';
    out[sec.id] = { status, errors: errs, warnings: warns, filled, total };
  }
  return out;
}

// ---------------------------------------------------------------------------
// Simple tax calculator helper (labs)
// ---------------------------------------------------------------------------
export function computeSimpleTax(input = {}) {
  const i = plain(input);
  const age = Math.max(0, n(i.age ?? 36));
  const regime = i.regime === 'old' ? 'old' : 'new';
  const hasSpecificVia = ['80C', '80CCC', '80CCD1', '80CCD1B', '80D', '80DParents', '80E', '80TTA', '80TTB', '80G']
    .some((k) => n(i[k]) > 0);
  const data = emptyItrData('ITR-2', {
    personal: {
      name: 'Practice Taxpayer', pan: 'AAAPA1234A', dob: '', mobile: '', email: '', address: '',
      state: 'Telangana', pincode: '500001', residentialStatus: 'Resident',
      filingSection: '139(1) - On or before due date', regime, age,
    },
    'schedule-s': {
      salaries: n(i.grossSalary) > 0 ? [{
        rid: 'calc', employer: 'Practice employer', grossSalary: n(i.grossSalary),
        exemptAllowances: n(i.exemptAllowances), professionalTax: n(i.profTax),
        hraReceived: n(i.hraReceived), rentPaid: n(i.rentPaid), basicSalary: n(i.basicSalary),
        metro: Boolean(i.metro), ltaExempt: n(i.ltaExempt),
      }] : [],
    },
    'schedule-os': {
      savingsInterest: n(i.savingsInterest), depositInterest: n(i.depositInterest),
      dividend: n(i.dividend), otherIncome: n(i.otherIncome),
    },
    'schedule-via': {
      '80C': n(i['80C'] ?? i.chapterVia), '80CCC': n(i['80CCC']), '80CCD1': n(i['80CCD1']),
      '80CCD1B': n(i['80CCD1B']), '80CCD2Employer': n(i['80CCD2Employer'] ?? i.npsEmployer),
      '80D': n(i['80D']), '80DParents': n(i['80DParents']), '80E': n(i['80E']),
      '80TTA': n(i['80TTA']), '80TTB': n(i['80TTB']), '80G': n(i['80G']),
      legacyChapterVia: hasSpecificVia ? 0 : n(i.chapterVia), legacyNpsEmployer: 0,
    },
    'schedule-cg': { otherGains: n(i.capitalGains), assets: [] },
    'schedule-it': { advanceTax: n(i.advanceTax), selfAssessment: n(i.selfAssessment) },
  });
  if (n(i.housePropertyIncome) !== 0) {
    data['schedule-hp'].legacyIncome = n(i.housePropertyIncome);
  }
  if (n(i.businessIncome) !== 0 && data['schedule-bp']) {
    data['schedule-bp'].legacyBusinessIncome = n(i.businessIncome);
  }
  const res = computeItrReturn('ITR-2', data, { asOfDate: i.asOfDate || DEFAULT_AS_OF, allowInterest: i.allowInterest === true });
  return { ...res, data, regime };
}

export { ITR_SCHEMAS };
