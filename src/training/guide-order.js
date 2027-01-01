// Ordered guide ids per category. This tiny module is the single source of
// truth for guide order so progression.js can load it without pulling the
// whole curriculum or graph data into the first screen.

export const GUIDE_ORDER = {
  Accounting: [
    'accounting-basics', 'tally-vouchers', 'bank-vouchers', 'final-accounts', 'gst-accounting',
  ],
  'Income Tax': [
    'income-tax-act-2025', 'salary-hra', 'house-property', 'deductions-old-new',
    'slab-scenarios', 'ais-26as', 'itr-choose', 'itr-forms-compare',
    'itr-1', 'itr-1-provisions', 'itr-2', 'itr-3', 'itr-4', 'itr-5', 'itr-u',
  ],
  'TDS & TCS': ['tan-registration', 'tds-payer'],
  GST: [
    'gst-registration', 'gst-returns', 'gst-composition', 'gst-e-invoicing',
    'gst-e-way-bill', 'gst-exports', 'gst-supply-pos', 'gst-itc-blocked',
    'gst-practice-guide', 'gst-registration-drill',
  ],
  'Capital Gains': [
    'capital-gains-basics', 'capital-gains-rates', 'capital-gains-exemptions', 'capital-gains-setoff',
  ],
  'Payroll & Social Security': ['pf-registration', 'esi-registration', 'professional-tax'],
  Registrations: [
    'sole-proprietorship', 'partnership-firm', 'llp', 'pan-card', 'msme-udyam',
    'startup-india', 'trust-registration', 'society-registration', '12a-80g', 'itr-registration-login',
  ],
  Compliance: ['business-compliance'],
};
