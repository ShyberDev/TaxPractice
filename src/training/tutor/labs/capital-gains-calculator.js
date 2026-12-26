// Capital gains calculator lab data and pure calculation helpers (TY 2026-27).
// Pure module: no DOM or storage imports.

const num = (v) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

function monthsBetween(from, to) {
  if (!from || !to) return null;
  const a = new Date(from); const b = new Date(to);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) - (b.getDate() < a.getDate() ? 1 : 0);
}

const r2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;

export function computeCapitalGainAsset(input = {}) {
  const i = input && typeof input === 'object' ? input : {};
  const assetType = String(i.assetType || 'listed-equity');
  const listed = assetType === 'listed-equity' || assetType === 'equity-mf';
  const debt = assetType === 'debt-mf';
  const threshold = listed ? 12 : 24;
  const months = monthsBetween(i.acquisitionDate, i.transferDate);
  const longTerm = months == null ? !listed : months > threshold;
  const sale = num(i.saleConsideration);
  const expenses = num(i.transferExpenses);
  const netSale = Math.max(0, sale - expenses);
  const cost = num(i.cost);
  const preJuly2024 = Boolean(i.acquisitionDate) && String(i.acquisitionDate) < '2024-07-23';
  const useIndexation = Boolean(i.useIndexation) && !listed && !debt && longTerm && preJuly2024 && num(i.indexedCost) > 0;
  const costUsed = useIndexation ? num(i.indexedCost) : cost;
  const gainBefore = netSale - costUsed;

  let exemption = 0;
  const notes = [];
  // Section 198 (old 112A) automatic ₹1.25 lakh exemption on listed equity LTCG.
  let autoExemption = 0;
  if (listed && longTerm && gainBefore > 0) autoExemption = Math.min(125000, gainBefore);
  const section = String(i.exemptionSection || 'none');
  let userExemption = 0;
  if (section !== 'none' && gainBefore > 0) {
    const cap = section === '54EC' ? 5000000 : gainBefore;
    userExemption = Math.min(Math.max(0, num(i.exemptionAmount)), Math.max(0, gainBefore), cap);
    notes.push(`Section ${section} exemption allowed: ₹${Math.round(userExemption).toLocaleString('en-IN')}${section === '54EC' ? ' (maximum ₹50 lakh in a financial year)' : ''}.`);
  }
  exemption = Math.min(Math.max(0, gainBefore), autoExemption + userExemption);
  const taxable = r2(Math.max(0, gainBefore - exemption));

  let rate = null; let category = '';
  if (debt) { category = 'Slab rate (debt mutual fund)'; rate = null; notes.push('Debt mutual fund gains are taxed at the applicable slab rates without indexation.'); }
  else if (listed && longTerm) { category = 'Listed equity / equity MF — LTCG section 198 (old 112A)'; rate = 12.5; notes.push('₹1.25 lakh exemption and 12.5% rate apply to listed equity LTCG; indexation is not allowed.'); }
  else if (listed && !longTerm) { category = 'Listed equity / equity MF — STCG section 196 (old 111A)'; rate = 20; notes.push('STCG on listed equity is taxed at 20% under section 196 (old 111A).'); }
  else if (longTerm && useIndexation) { category = 'Other asset — LTCG with indexation (20%)'; rate = 20; notes.push('You opted for 20% with indexation for an acquisition before 23 July 2024; compare with 12.5% without indexation.'); }
  else if (longTerm) { category = 'Other asset — LTCG 12.5% without indexation'; rate = 12.5; notes.push('Land, building, gold and other unlisted assets are taxed at 12.5% without indexation for transfers in TY 2026-27. For acquisitions before 23 July 2024, a 20% indexation option may apply.'); }
  else { category = 'Other asset — STCG at slab rates'; rate = null; notes.push('Short-term gains on land, building, gold and unlisted assets are added to total income and taxed at slab rates.'); }

  const tax = rate == null ? 0 : r2(taxable * rate / 100);
  const cess = r2(tax * 0.04);
  const totalTax = r2(tax + cess);
  return {
    months, thresholdMonths: threshold, longTerm, category, rate, listed, debt,
    sale, expenses, netSale, costUsed, gainBefore: r2(gainBefore), exemption: r2(exemption), taxable, tax, cess, totalTax,
    grandfathered: false, notes,
  };
}

export function computeLab(input = {}) {
  const i = input && typeof input === 'object' ? input : {};
  if (!String(i.assetType || '').trim()) return { ok: false, error: 'Choose the asset type.' };
  if (!(num(i.saleConsideration) > 0)) return { ok: false, error: 'Enter a sale consideration greater than zero.' };
  if (!(num(i.cost) > 0) && !(num(i.indexedCost) > 0)) return { ok: false, error: 'Enter the cost of acquisition.' };
  if (!String(i.transferDate || '').trim()) return { ok: false, error: 'Enter the transfer date.' };
  const r = computeCapitalGainAsset(i);
  const lines = [
    { label: 'Holding period', value: `${r.months} months — ${r.longTerm ? 'Long-term' : 'Short-term'}` },
    { label: 'Classification', value: r.category },
    { label: 'Net sale consideration', value: r.netSale, unit: '₹' },
    { label: 'Cost used', value: r.costUsed, unit: '₹' },
    { label: 'Capital gain before exemption', value: r.gainBefore, unit: '₹' },
    { label: 'Exemption', value: r.exemption, unit: '₹' },
    { label: 'Taxable capital gain', value: r.taxable, unit: '₹' },
    { label: r.rate == null ? 'Tax (slab rates — add to total income)' : `Tax at ${r.rate}%`, value: r.tax, unit: '₹' },
    { label: 'Health and education cess (4%)', value: r.cess, unit: '₹' },
    { label: 'Total tax on this gain', value: r.totalTax, unit: '₹' },
  ];
  const headline = r.rate == null ? `Taxable gain ${'₹' + r.taxable.toLocaleString('en-IN')} — taxed at slab rates` : `Total tax on gain: ₹${r.totalTax.toLocaleString('en-IN')}`;
  return { ok: true, result: { headline, lines, notes: r.notes } };
}

const LAB = {
  kind: 'calculator',
  note: 'Compute capital gain and tax (including 4% cess) for one asset. Resident individual; surcharge at very high income is not modelled.',
  inputs: [
    { id: 'assetType', label: 'Asset type', type: 'select', default: 'listed-equity', options: [
      { value: 'listed-equity', label: 'Listed equity shares' },
      { value: 'equity-mf', label: 'Equity-oriented mutual fund' },
      { value: 'debt-mf', label: 'Debt mutual fund' },
      { value: 'land-building', label: 'Land or building' },
      { value: 'gold', label: 'Gold or jewellery' },
      { value: 'other', label: 'Other unlisted asset' },
    ] },
    { id: 'acquisitionDate', label: 'Date of acquisition', type: 'date', default: '2022-05-01' },
    { id: 'transferDate', label: 'Date of transfer', type: 'date', default: '2026-06-01' },
    { id: 'saleConsideration', label: 'Sale consideration', type: 'money', default: 650000 },
    { id: 'cost', label: 'Cost of acquisition', type: 'money', default: 300000 },
    { id: 'transferExpenses', label: 'Transfer expenses (brokerage, exit load)', type: 'money', default: 0 },
    { id: 'exemptionSection', label: 'Exemption section', type: 'select', default: 'none', options: [
      { value: 'none', label: 'None' },
      { value: '54', label: 'Section 54 (house purchase)' },
      { value: '54F', label: 'Section 54F (any asset to house)' },
      { value: '54EC', label: 'Section 54EC (bonds, up to ₹50 lakh)' },
    ] },
    { id: 'exemptionAmount', label: 'Amount reinvested / exemption claimed', type: 'money', default: 0 },
    { id: 'useIndexation', label: 'Opt for 20% with indexation (land/building/gold acquired before 23 July 2024)', type: 'checkbox', default: false },
    { id: 'indexedCost', label: 'Indexed cost of acquisition (if indexation option used)', type: 'money', default: 0 },
  ],
  examples: [
    { label: 'Listed equity STCG', inputs: { assetType: 'listed-equity', acquisitionDate: '2025-10-01', transferDate: '2026-06-01', saleConsideration: 305000, cost: 240000, transferExpenses: 600, exemptionSection: 'none', exemptionAmount: 0, useIndexation: false, indexedCost: 0 }, note: 'Gain ₹64,400; tax at 20% ₹12,880 + cess ₹515 = ₹13,395.' },
    { label: 'Equity fund LTCG with exit load', inputs: { assetType: 'equity-mf', acquisitionDate: '2022-04-01', transferDate: '2026-06-01', saleConsideration: 510000, cost: 200000, transferExpenses: 1000, exemptionSection: 'none', exemptionAmount: 0, useIndexation: false, indexedCost: 0 }, note: 'Gain ₹3,09,000; less ₹1,25,000 exemption; tax 12.5% + cess.' },
    { label: 'Land with 54EC bonds', inputs: { assetType: 'land-building', acquisitionDate: '2014-04-01', transferDate: '2026-06-01', saleConsideration: 8000000, cost: 3000000, transferExpenses: 0, exemptionSection: '54EC', exemptionAmount: 500000, useIndexation: false, indexedCost: 0 }, note: 'Gain ₹50,00,000; exemption ₹5,00,000; tax at 12.5% + cess.' },
  ],
  notes: [
    'Listed equity LTCG: first ₹1.25 lakh exempt under section 198 (old 112A); tax 12.5%. STCG is 20% under section 196 (old 111A).',
    'Land, building and gold: LTCG 12.5% without indexation; a pre-23 July 2024 acquisition may opt for 20% with indexation.',
    'Debt funds and short-term gains on other assets are taxed at slab rates; this calculator shows the taxable gain only.',
    'Add surcharge separately where total income is above ₹50 lakh. Cess of 4% is included here.',
  ],
};

export default LAB;
