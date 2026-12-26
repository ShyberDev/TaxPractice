// Pure ITR-1 to ITR-7 schema definitions and validation rules.
// No DOM, store or persistence imports. Tax Year 2026-27 / AY 2026-27 practice.

export const AY_OPTIONS = ['2026-27', '2025-26'];
export const ITR_FORM_CODES = ['ITR-1', 'ITR-2', 'ITR-3', 'ITR-4', 'ITR-5', 'ITR-6', 'ITR-7'];

const STATES = [
  'Andhra Pradesh', 'Telangana', 'Delhi', 'Tamil Nadu', 'Karnataka', 'Maharashtra', 'Gujarat',
  'Uttar Pradesh', 'West Bengal', 'Rajasthan', 'Kerala', 'Bihar', 'Madhya Pradesh', 'Haryana',
  'Punjab', 'Odisha', 'Assam', 'Chhattisgarh', 'Jharkhand', 'Uttarakhand', 'Himachal Pradesh',
  'Goa', 'Arunachal Pradesh', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Sikkim', 'Tripura',
  'Jammu and Kashmir', 'Ladakh', 'Chandigarh', 'Puducherry', 'Andaman and Nicobar Islands',
  'Dadra and Nagar Haveli and Daman and Diu', 'Lakshadweep',
];

const PATTERN = {
  pan: '^[A-Z]{5}[0-9]{4}[A-Z]$',
  aadhaar: '^[0-9]{12}$',
  mobile: '^[6-9][0-9]{9}$',
  email: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$',
  pin: '^[0-9]{6}$',
  ifsc: '^[A-Z]{4}0[A-Z0-9]{6}$',
  tan: '^[A-Z]{4}[0-9]{5}[A-Z]$',
  bankAccount: '^[0-9]{9,18}$',
};

const val = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

function field(id, label, type, extra = {}) {
  return { id, label, type, ...extra };
}
const money = (id, label, extra = {}) => field(id, label, 'money', { unit: '₹', min: 0, ...extra });
const text = (id, label, extra = {}) => field(id, label, 'text', extra);
const number = (id, label, extra = {}) => field(id, label, 'number', { min: 0, ...extra });
const date = (id, label, extra = {}) => field(id, label, 'date', extra);
const select = (id, label, options, extra = {}) => field(id, label, 'select', { options, ...extra });
const radio = (id, label, options, extra = {}) => field(id, label, 'radio', { options, ...extra });
const checkbox = (id, label, extra = {}) => field(id, label, 'checkbox', extra);
const computed = (id, label, extra = {}) => field(id, label, 'computed', { unit: '₹', ...extra });
const note = (id, label, help) => field(id, label, 'note', { help });

// ---------------------------------------------------------------------------
// Section builders
// ---------------------------------------------------------------------------
function personalSection(code) {
  const entity = ['ITR-5', 'ITR-6', 'ITR-7'].includes(code);
  const fields = [
    text('name', entity ? 'Entity name (as on PAN)' : 'Full name (as on PAN)', { required: true }),
    text('pan', 'PAN', { required: true, pattern: PATTERN.pan, help: 'Ten-character PAN, e.g. AAAPA1234A (practice PAN).', uppercase: true }),
    text('aadhaar', 'Aadhaar (optional)', { pattern: PATTERN.aadhaar, help: '12 digits — optional, practice value only.' }),
    date('dob', entity ? 'Date of incorporation / formation' : 'Date of birth', { required: !entity }),
    text('mobile', 'Primary mobile number', { required: true, pattern: PATTERN.mobile }),
    text('email', 'Primary email address', { required: true, pattern: PATTERN.email }),
    text('address', 'Flat / door / building / street', { required: true }),
    text('city', 'Town / city / district'),
    select('state', 'State', STATES, { required: true, default: 'Telangana' }),
    text('pincode', 'PIN code', { required: true, pattern: PATTERN.pin }),
    select('residentialStatus', 'Residential status', ['Resident', 'Resident but Not Ordinarily Resident', 'Non-Resident'], { required: true, default: 'Resident' }),
    select('filingSection', 'Return filed under section', [
      '139(1) - On or before due date',
      '139(4) - Belated return',
      '139(5) - Revised return',
      '142(1) - In response to notice',
      '148 - In response to notice u/s 148',
    ], { required: true, default: '139(1) - On or before due date' }),
    text('bankAccount', 'Bank account number (refund)', { pattern: PATTERN.bankAccount }),
    text('bankName', 'Bank name'),
    text('ifsc', 'IFSC', { pattern: PATTERN.ifsc, uppercase: true }),
  ];
  if (!entity) {
    fields.splice(12, 0, radio('regime', 'Tax regime', [
      { value: 'new', label: 'New tax regime (default)' },
      { value: 'old', label: 'Old tax regime' },
    ], { required: true, default: 'new' }));
  } else {
    const cats = code === 'ITR-5'
      ? ['Firm', 'LLP', 'AOP', 'BOI', 'Other']
      : code === 'ITR-6'
        ? ['Domestic company', 'Foreign company']
        : ['Trust', 'Society', 'Association', 'Other'];
    fields.splice(2, 0, select('entityCategory', 'Entity category', cats, { required: true, default: cats[0] }));
  }
  return {
    id: 'personal', label: 'Part A — General', group: 'Part A',
    description: 'Identity, contact, filing status, bank details and regime.',
    fields,
  };
}

function scheduleS() {
  return {
    id: 'schedule-s', label: 'Schedule S — Income from Salary', group: 'Income',
    description: 'Salary, allowances, perquisites, retirement exemptions and standard deduction. Standard deduction is applied automatically.',
    fields: [note('salaryNote', 'How HRA is worked out', 'Where HRA received, rent paid and basic salary are entered, the exemption is the least of HRA received, rent paid minus 10% of basic salary, and 50% (metro) or 40% (other) of basic salary. Enter any exempt allowance other than HRA in exempt allowances.')],
    repeaters: [{
      id: 'salaries', label: 'Salary income', rowLabel: 'Employer', min: 0, max: 20, autoWhen: () => true,
      columns: [
        text('employer', 'Employer name', { required: true }),
        text('tan', 'Employer TAN', { pattern: PATTERN.tan }),
        money('grossSalary', 'Gross salary', { required: true }),
        money('exemptAllowances', 'Exempt allowances (other than HRA)'),
        money('hraReceived', 'HRA received'),
        money('rentPaid', 'Rent paid'),
        money('basicSalary', 'Basic salary + DA (for HRA)'),
        checkbox('metro', 'Metro city (Delhi / Mumbai / Kolkata / Chennai)'),
        money('ltaExempt', 'LTA exemption'),
        money('perquisites', 'Perquisites'),
        money('profitsInLieu', 'Profits in lieu of salary'),
        money('retirementExempt', 'Retirement exemptions (gratuity, leave encashment, etc.)'),
        money('professionalTax', 'Professional tax'),
      ],
    }],
  };
}

function scheduleHp(code) {
  const max = code === 'ITR-1' ? 2 : 10;
  return {
    id: 'schedule-hp', label: 'Schedule HP — Income from House Property', group: 'Income',
    description: 'Self-occupied, let-out and deemed let-out properties. Interest caps and 30% standard deduction are applied in computation.',
    fields: [note('hpNote', 'House property computation', 'Gross annual value less municipal taxes, vacancy and 30% standard deduction, less interest on borrowed capital. Pre-construction interest is allowed in five equal instalments.'), money('legacyIncome', 'Legacy house-property income', { legacy: true })],
    repeaters: [{
      id: 'properties', label: 'Properties', rowLabel: 'Property', min: 0, max,
      columns: [
        select('type', 'Property type', [
          { value: 'self', label: 'Self-occupied' },
          { value: 'let', label: 'Let-out' },
          { value: 'deemed', label: 'Deemed let-out' },
        ], { required: true }),
        text('address', 'Address / description'),
        number('ownershipShare', 'Ownership share (%)', { min: 0, max: 100 }),
        money('rentReceived', 'Rent received / receivable'),
        money('expectedRent', 'Expected rent (municipal value)'),
        money('municipalTaxes', 'Municipal taxes paid'),
        money('vacancyAllowance', 'Vacancy allowance'),
        money('interestOnLoan', 'Interest on borrowed capital'),
        money('preConstructionInterest', 'Pre-construction interest'),
        money('arrears', 'Arrears / unrealised rent recovered'),
      ],
    }],
  };
}

function scheduleOS() {
  return {
    id: 'schedule-os', label: 'Schedule OS — Income from Other Sources', group: 'Income',
    description: 'Savings and deposit interest, dividend and other income. Agricultural income is exempt but reported for rate purposes.',
    fields: [
      money('savingsInterest', 'Interest on savings accounts'),
      money('depositInterest', 'Interest on deposits / bonds'),
      money('dividend', 'Dividend income'),
      money('otherIncome', 'Any other income'),
      money('agriculturalIncome', 'Agricultural income (exempt, reported)'),
      text('otherNature', 'Nature of other income'),
    ],
  };
}

function scheduleVIA() {
  return {
    id: 'schedule-via', label: 'Schedule VIA — Deductions (Chapter VI-A)', group: 'Deductions',
    description: 'Deductions under sections 80C to 80U (new Act Chapter VIII). Caps and regime restrictions apply automatically.',
    fields: [
      note('viaNote', 'Regime rules', 'The new regime allows only specified deductions (for example employer NPS 80CCD(2)). Most Chapter VI-A deductions are available only in the old regime.'),
      money('80C', '80C — LIC, PPF, ELSS, tuition fees, housing loan principal', { help: 'Combined 80C / 80CCC / 80CCD(1) cap ₹1,50,000.' }),
      money('80CCC', '80CCC — Pension fund contribution'),
      money('80CCD1', '80CCD(1) — Employee NPS contribution'),
      money('80CCD1B', '80CCD(1B) — Additional NPS', { help: 'Up to ₹50,000 over and above 80CCD(1).' }),
      money('80CCD2Employer', '80CCD(2) — Employer NPS contribution'),
      money('80D', '80D — Health insurance (self / family)'),
      money('80DParents', '80D — Health insurance (parents)'),
      money('80DD', '80DD — Disabled dependant'),
      money('80DDB', '80DDB — Specified disease treatment'),
      money('80E', '80E — Interest on education loan'),
      money('80EE', '80EE — Interest on housing loan (first-time buyer)'),
      money('80EEA', '80EEA — Affordable housing loan interest'),
      money('80EEB', '80EEB — Electric vehicle loan interest'),
      money('80G', '80G — Donations'),
      money('80GGA', '80GGA — Scientific research donation'),
      money('80GGC', '80GGC — Political contribution'),
      money('80TTA', '80TTA — Savings account interest'),
      money('80TTB', '80TTB — Interest to senior citizens'),
      money('80U', '80U — Person with disability'),
      money('80CCH', '80CCH — Agnipath scheme contribution'),
      money('80JJAA', '80JJAA — Additional employee cost'),
      money('legacyChapterVia', 'Legacy Chapter VI-A deduction', { legacy: true }),
      money('legacyNpsEmployer', 'Legacy employer NPS deduction', { legacy: true }),
    ],
  };
}

function schedule112A() {
  return {
    id: 'schedule-112a', label: 'Schedule 112A — LTCG on Listed Equity', group: 'Capital Gains',
    description: 'Long-term capital gains on listed equity shares and equity-oriented funds chargeable at 12.5% above the ₹1.25 lakh exemption.',
    fields: [money('otherGains', 'Other capital gains (reported here on ITR-1 / legacy import)'), note('s112Note', 'Holding period', 'Listed equity shares and equity-oriented funds held for more than 12 months are long-term (section 112A).')],
    repeaters: [{
      id: 'equitySales', label: 'Equity / equity fund sales', rowLabel: 'Sale', min: 0, max: 50,
      columns: [
        text('scrip', 'Company / fund name', { required: true }),
        text('isin', 'ISIN'),
        number('quantity', 'Quantity'),
        money('saleValue', 'Sale consideration'),
        money('costOfAcquisition', 'Cost of acquisition'),
        money('sttPaid', 'Securities transaction tax paid'),
      ],
    }],
  };
}

function scheduleCG() {
  return {
    id: 'schedule-cg', label: 'Schedule CG — Capital Gains', group: 'Capital Gains',
    description: 'Asset-wise capital gains: classification, holding period, exemptions (54, 54F, 54EC and others), set-off and rates.',
    fields: [money('otherGains', 'Other capital gains taxed at slab rates'), note('cgNote', 'Reporting', 'Enter one row per asset or sale transaction. The engine classifies short-term and long-term gains and applies section 112A and other rates.')],
    repeaters: [{
      id: 'assets', label: 'Capital asset transactions', rowLabel: 'Asset', min: 0, max: 50,
      columns: [
        select('assetType', 'Asset type', [
          { value: 'listed-equity', label: 'Listed equity shares (STT paid)' },
          { value: 'equity-mf', label: 'Equity-oriented mutual fund' },
          { value: 'debt-mf', label: 'Debt mutual fund / bonds' },
          { value: 'land-building', label: 'Land or building' },
          { value: 'gold', label: 'Gold / jewellery' },
          { value: 'other', label: 'Other asset' },
        ], { required: true }),
        text('description', 'Asset description'),
        date('acquisitionDate', 'Date of acquisition'),
        date('transferDate', 'Date of transfer'),
        money('saleConsideration', 'Sale consideration'),
        money('cost', 'Cost of acquisition'),
        money('improvement', 'Cost of improvement'),
        money('transferExpenses', 'Transfer expenses'),
        select('exemptionSection', 'Exemption section', ['none', '54', '54B', '54D', '54EC', '54F', '54G', '54GA', '54GB'], { default: 'none' }),
        money('exemptionAmount', 'Exemption amount'),
        checkbox('sttPaid', 'STT paid'),
      ],
    }],
  };
}

function scheduleSI() {
  return {
    id: 'schedule-si', label: 'Schedule SI — Special Rates of Tax', group: 'Computation',
    description: 'Income chargeable at special rates (for example section 112A) and tax on it — auto-calculated.',
    fields: [
      computed('specialIncome112A', 'Income under section 112A'),
      computed('specialTax112A', 'Tax on section 112A income'),
      computed('specialIncomeOther', 'Other special-rate income'),
      computed('specialTaxOther', 'Tax on other special-rate income'),
    ],
  };
}

function scheduleEI() {
  return {
    id: 'schedule-ei', label: 'Schedule EI — Exempt Income', group: 'Income',
    description: 'Exempt income reported for information and rate purposes.',
    fields: [
      money('ppfInterest', 'PPF interest'),
      money('epfInterest', 'EPF interest'),
      money('gratuityExempt', 'Exempt gratuity'),
      money('agriculturalIncome', 'Agricultural income'),
      money('otherExempt', 'Other exempt income'),
    ],
  };
}

function scheduleFA() {
  return {
    id: 'schedule-fa', label: 'Schedule FA — Foreign Assets and Income', group: 'Income',
    description: 'Foreign bank accounts, financial interests, entities and other foreign assets with peak and closing values.',
    fields: [checkbox('hasForeignAssets', 'I held foreign assets or foreign income during the year'), money('foreignIncome', 'Total foreign-source income')],
    repeaters: [{
      id: 'assets', label: 'Foreign assets', rowLabel: 'Foreign asset', min: 0, max: 50,
      when: (data) => Boolean(plain(data['schedule-fa']).hasForeignAssets),
      columns: [
        text('country', 'Country / jurisdiction', { required: true }),
        select('assetType', 'Asset type', ['Bank account', 'Financial interest', 'Entity', 'Immovable property', 'Other'], { required: true }),
        money('peakValue', 'Peak value during the year'),
        money('closingValue', 'Closing value'),
        money('income', 'Income from asset'),
      ],
    }],
  };
}

function scheduleAL() {
  return {
    id: 'schedule-al', label: 'Schedule AL — Assets and Liabilities', group: 'Income',
    description: 'Statement of assets and liabilities where total income exceeds ₹50 lakh (₹1 crore for ITR-3 where applicable).',
    fields: [checkbox('applicable', 'Schedule AL applies (total income above the threshold)')],
    repeaters: [
      {
        id: 'assets', label: 'Assets', rowLabel: 'Asset', min: 0, max: 50,
        when: (data) => Boolean(plain(data['schedule-al']).applicable),
        columns: [
          select('type', 'Asset type', ['Immovable property', 'Movable property', 'Financial asset', 'Other'], { required: true }),
          text('description', 'Description', { required: true }),
          money('value', 'Value'),
        ],
      },
      {
        id: 'liabilities', label: 'Liabilities', rowLabel: 'Liability', min: 0, max: 50,
        when: (data) => Boolean(plain(data['schedule-al']).applicable),
        columns: [
          select('type', 'Liability type', ['Housing loan', 'Other loan', 'Other liability'], { required: true }),
          text('description', 'Description', { required: true }),
          money('value', 'Value'),
        ],
      },
    ],
  };
}

function scheduleDI() {
  return {
    id: 'schedule-di', label: 'Schedule DI — Director Details', group: 'Income',
    description: 'Directorships held in companies during the year.',
    fields: [checkbox('isDirector', 'I was a director in a company during the year')],
    repeaters: [{
      id: 'directorships', label: 'Directorships', rowLabel: 'Company', min: 0, max: 30,
      when: (data) => Boolean(plain(data['schedule-di']).isDirector),
      columns: [
        text('companyName', 'Company name', { required: true }),
        text('din', 'Director Identification Number (DIN)', { pattern: '^[0-9]{8}$' }),
        number('sharesHeld', 'Shares held'),
      ],
    }],
  };
}

function scheduleTds1() {
  return {
    id: 'schedule-tds1', label: 'Schedule TDS1 — TDS on Salary', group: 'Taxes Paid',
    description: 'Tax deducted by employers from salary.',
    fields: [],
    repeaters: [{
      id: 'salaries', label: 'Employer TDS entries', rowLabel: 'Employer', min: 0, max: 20,
      columns: [
        text('deductorName', 'Deductor / employer name', { required: true }),
        text('tan', 'TAN', { pattern: PATTERN.tan }),
        money('amountPaid', 'Amount paid'),
        money('taxDeducted', 'TDS deducted', { required: true }),
      ],
    }],
  };
}

function scheduleTds2() {
  return {
    id: 'schedule-tds2', label: 'Schedule TDS2 — TDS on Other Income', group: 'Taxes Paid',
    description: 'Tax deducted by banks, tenants and other deductors.',
    fields: [],
    repeaters: [{
      id: 'others', label: 'Other TDS entries', rowLabel: 'Deductor', min: 0, max: 50,
      columns: [
        text('deductorName', 'Deductor name', { required: true }),
        text('tan', 'TAN', { pattern: PATTERN.tan }),
        text('section', 'Section', { placeholder: '194A' }),
        money('amountPaid', 'Amount paid'),
        money('taxDeducted', 'TDS deducted', { required: true }),
      ],
    }],
  };
}

function scheduleTcs() {
  return {
    id: 'schedule-tcs', label: 'Schedule TCS — Tax Collected at Source', group: 'Taxes Paid',
    description: 'Tax collected by sellers or collectors.',
    fields: [],
    repeaters: [{
      id: 'entries', label: 'TCS entries', rowLabel: 'Collector', min: 0, max: 30,
      columns: [
        text('collectorName', 'Collector name', { required: true }),
        text('tan', 'TAN', { pattern: PATTERN.tan }),
        text('section', 'Section'),
        money('amount', 'Amount on which collected'),
        money('taxCollected', 'TCS collected', { required: true }),
      ],
    }],
  };
}

function scheduleTds() {
  return {
    id: 'schedule-tds', label: 'Schedule TDS — Tax Deducted at Source', group: 'Taxes Paid',
    description: 'TDS credit claimed by the entity against its own tax liability.',
    fields: [],
    repeaters: [{
      id: 'deductors', label: 'TDS entries', rowLabel: 'Deductor', min: 0, max: 60,
      columns: [
        text('deductorName', 'Deductor name', { required: true }),
        text('tan', 'TAN', { pattern: PATTERN.tan }),
        text('section', 'Section'),
        money('amountPaid', 'Amount paid'),
        money('taxDeducted', 'TDS deducted', { required: true }),
      ],
    }],
  };
}

function scheduleIt() {
  return {
    id: 'schedule-it', label: 'Schedule IT — Advance Tax and Self-Assessment Tax', group: 'Taxes Paid',
    description: 'Advance tax and self-assessment tax paid. Paid challans linked to this return are added separately.',
    fields: [
      money('advanceTax', 'Advance tax paid'),
      money('selfAssessment', 'Self-assessment tax paid (manual entry)'),
    ],
  };
}

function partBTI() {
  return {
    id: 'part-b-ti', label: 'Part B-TI — Total Income', group: 'Computation',
    description: 'Summary of gross total income, deductions and total income — auto-calculated.',
    fields: [
      computed('gti', 'Gross total income'),
      computed('deductions', 'Total deductions'),
      computed('totalIncome', 'Total income (rounded to nearest ₹10)'),
    ],
  };
}

function partBTTI() {
  return {
    id: 'part-b-tti', label: 'Part B-TTI — Tax Liability', group: 'Computation',
    description: 'Tax on total income, rebate, surcharge, cess, interest, fees and taxes paid — auto-calculated.',
    fields: [
      computed('totalTax', 'Tax after rebate, surcharge and cess'),
      computed('slabTax', 'Tax on total income'),
      computed('rebate', 'Rebate'),
      computed('surcharge', 'Surcharge'),
      computed('cess', 'Health and education cess'),
      computed('interest', 'Interest'),
      computed('fee', 'Late filing fee'),
      computed('totalLiability', 'Total tax liability'),
      computed('taxesPaid', 'Taxes paid (TDS, TCS, advance, self-assessment, challans)'),
      computed('payable', 'Tax payable'),
      computed('refund', 'Refund due'),
    ],
  };
}

function verificationSection() {
  return {
    id: 'verification', label: 'Verification', group: 'Verification',
    description: 'Declaration by the taxpayer. This is a practice declaration — nothing is filed.',
    fields: [
      select('capacity', 'Signed in the capacity of', ['Self', 'Representative assessee', 'Authorised signatory', 'Karta', 'Partner', 'Director', 'Trustee'], { required: true }),
      text('place', 'Place', { required: true }),
      date('date', 'Date', { required: true }),
      checkbox('declaration', 'I declare that the information given is correct and complete to the best of my knowledge (practice declaration).', { required: true }),
    ],
  };
}

function partAPL() {
  return {
    id: 'part-a-pl', label: 'Part A-P&L — Profit and Loss Account', group: 'Financial Statements',
    description: 'Core profit and loss extract used with Schedule BP.',
    fields: [
      money('salesOrReceipts', 'Sales / gross receipts'),
      money('otherIncome', 'Other business income'),
      money('costOfGoods', 'Cost of goods sold / direct expenses'),
      money('employeeBenefits', 'Employee benefit expenses'),
      money('otherExpenses', 'Other operating expenses'),
      money('depreciation', 'Depreciation as per books'),
      computed('profitBeforeTax', 'Profit before tax'),
    ],
  };
}

function partABS() {
  return {
    id: 'part-a-bs', label: 'Part A-BS — Balance Sheet Summary', group: 'Financial Statements',
    description: 'Core balance sheet extract. Total assets should equal total capital and liabilities.',
    fields: [
      money('capital', 'Capital / partners’ capital / share capital'),
      money('reserves', 'Reserves and surplus'),
      money('borrowings', 'Borrowings'),
      money('otherLiabilities', 'Other liabilities and provisions'),
      money('fixedAssets', 'Fixed assets'),
      money('inventory', 'Inventories'),
      money('receivables', 'Trade receivables'),
      money('cashAndBank', 'Cash and bank balances'),
      money('otherAssets', 'Other assets'),
      computed('totalLiabilities', 'Total capital and liabilities'),
      computed('totalAssets', 'Total assets'),
    ],
  };
}

function partAOI() {
  return {
    id: 'part-a-oi', label: 'Part A-OI — Other Information', group: 'Other Information',
    description: 'Nature of business, method of accounting and audit/book-keeping flags.',
    fields: [
      text('natureOfBusiness', 'Nature of business or profession'),
      select('accountingMethod', 'Method of accounting', ['Mercantile', 'Cash'], { default: 'Mercantile' }),
      checkbox('booksMaintained', 'Books of account maintained'),
      checkbox('auditRequired', 'Tax audit applicable'),
      number('partnerCount', 'Number of partners / members'),
    ],
  };
}

function partAQD() {
  return {
    id: 'part-a-qd', label: 'Part A-QD — Quantitative Details', group: 'Other Information',
    description: 'Core quantitative details of stock and turnover.',
    fields: [
      money('openingStock', 'Opening stock'),
      money('purchases', 'Purchases'),
      money('closingStock', 'Closing stock'),
      money('salesTurnover', 'Sales / turnover'),
      computed('grossProfitEstimate', 'Opening stock + purchases − closing stock (indicative)'),
    ],
  };
}

function scheduleBP(code) {
  if (code === 'ITR-4') {
    return {
      id: 'schedule-bp', label: 'Schedule BP — Presumptive Business Income', group: 'Business Income',
      description: 'Sections 44AD (business), 44ADA (profession) and 44AE (goods vehicles). Presumptive income is computed from turnover or receipts and vehicle months.',
      fields: [
        text('businessName', 'Trade name (44AD / 44ADA)', {
          when: (d) => val(plain(d['schedule-bp']).turnover44AD) > 0 || val(plain(d['schedule-bp']).receipts44ADA) > 0 || (plain(d['schedule-bp']).vehicles44AE || []).length > 0,
          required: true,
        }),
        money('turnover44AD', '44AD — Turnover / gross receipts'),
        money('cashReceipts44AD', '44AD — Cash receipts (to test the 5% condition)'),
        computed('presumptiveIncome44AD', '44AD — Presumptive income (6% if cash ≤5%, else 8%)'),
        money('receipts44ADA', '44ADA — Gross professional receipts'),
        money('cashReceipts44ADA', '44ADA — Cash receipts (to test the 5% condition)'),
        computed('presumptiveIncome44ADA', '44ADA — Presumptive income (50%)'),
        money('firmRemuneration', 'Remuneration from firm (if any)'),
        money('firmInterest', 'Interest from firm (if any)'),
        computed('presumptiveBusinessIncome', 'Total business / profession income'),
        money('legacyBusinessIncome', 'Legacy business income', { legacy: true }),
      ],
      repeaters: [{
        id: 'vehicles44AE', label: '44AE — Goods vehicles', rowLabel: 'Vehicle', min: 0, max: 99,
        columns: [
          select('vehicleType', 'Vehicle type', [
            { value: 'heavy', label: 'Heavy goods vehicle (above 12 MT)' },
            { value: 'other', label: 'Other goods vehicle' },
          ], { required: true }),
          number('months', 'Months owned (1–12)', { min: 1, max: 12, required: true }),
          number('tonnage', 'Tonnage (MT, heavy vehicles only)', { min: 0 }),
          computed('presumptiveIncome', 'Presumptive income'),
        ],
      }],
    };
  }
  if (code === 'ITR-3') {
    return {
      id: 'schedule-bp', label: 'Schedule BP — Business and Profession Income', group: 'Business Income',
      description: 'Profit as per profit and loss account adjusted for depreciation, disallowances and other deductions. Tax audit and ICDS detail are a practice subset.',
      fields: [
        money('netProfit', 'Net profit as per profit and loss account'),
        money('addBacks', 'Add: disallowances / inadmissible expenses'),
        money('depreciationITAct', 'Less: depreciation as per Income-tax Act'),
        money('otherDeductions', 'Less: other allowable deductions'),
        money('legacyBusinessIncome', 'Legacy business income', { legacy: true }),
        computed('businessIncome', 'Income from business or profession'),
      ],
    };
  }
  return {
    id: 'schedule-bp', label: 'Schedule BP — Business and Profession Income', group: 'Business Income',
    description: 'Profit as per profit and loss account adjusted for book-tax differences. Advanced audit/ICDS schedules are a practice subset.',
    fields: [
      money('netProfit', 'Net profit as per profit and loss account'),
      field('adjustments', 'Additions less deductions (signed)', 'number', { unit: '₹', help: 'Positive adds to income, negative reduces it.' }),
      money('legacyBusinessIncome', 'Legacy business income', { legacy: true }),
      computed('businessIncome', 'Income from business or profession'),
    ],
  };
}

function scheduleDPM() {
  return {
    id: 'schedule-dpm', label: 'Schedule DPM — Depreciation on Plant and Machinery', group: 'Business Income',
    description: 'Block-wise written-down value and depreciation roll-up (core block summary).',
    fields: [note('dpmNote', 'Depreciation roll-up', 'Depreciation is computed on the written-down value of each block at the given rate. Individual asset registers are outside this practice set.')],
    repeaters: [{
      id: 'blocks', label: 'Depreciation blocks', rowLabel: 'Block of assets', min: 0, max: 30,
      columns: [
        text('blockOfAssets', 'Block of assets', { required: true }),
        number('ratePct', 'Rate (%)', { min: 0, max: 100, required: true }),
        money('openingWDV', 'Opening written-down value'),
        money('additions', 'Additions during the year'),
        money('saleConsideration', 'Sale consideration'),
        computed('depreciation', 'Depreciation'),
      ],
    }],
  };
}

function scheduleMAT() {
  return {
    id: 'schedule-mat', label: 'Schedule MAT — Minimum Alternate Tax', group: 'Tax Computation',
    description: 'Core book-profit and MAT computation for companies. Full MAT credit, Ind AS reconciliation and deferred tax are a practice subset.',
    fields: [
      money('bookProfit', 'Book profit under section 115JB'),
      computed('normalTax', 'Normal tax on total income'),
      computed('matTax', 'MAT at 15% of book profit'),
      money('matCredit', 'MAT credit utilised'),
      computed('taxPayable', 'Tax payable (higher of normal tax and MAT, less credit)'),
    ],
  };
}

function scheduleER() {
  return {
    id: 'schedule-er', label: 'Schedule ER — Income Applied to Charitable Purposes', group: 'Trust Income',
    description: 'Receipts and income applied to charitable or religious purposes. Simplified practice computation of exemption.',
    fields: [
      money('totalReceipts', 'Total receipts during the year'),
      money('incomeApplied', 'Income applied to charitable / religious purposes'),
      computed('incomeAccumulated', 'Permitted accumulation (15%)'),
      computed('exemptIncome', 'Income exempt under sections 11 to 13 (practice)'),
    ],
  };
}

function scheduleEC() {
  return {
    id: 'schedule-ec', label: 'Schedule EC — Donations and Expenditure', group: 'Trust Income',
    description: 'Donations and expenditure relevant to the trust computation.',
    fields: [
      money('donationsPaid', 'Donations paid'),
      money('eligibleDonation', 'Eligible donation (practice)'),
    ],
  };
}

function subsetSection(schema) {
  return {
    id: 'practice-subset', label: 'Practice subset — advanced schedules not included', group: 'Reference',
    subset: true,
    description: 'The advanced schedules below are listed for awareness and are not part of this practice set. They never block validation.',
    fields: [note('subsetNote', 'Practice subset — not included', schema.subset ? '' : '')],
  };
}

function makeSubsetNotes(form) {
  if (form === 'ITR-2') {
    return [
      { id: 'ftc', title: 'Foreign tax credit and uncommon special-rate schedules', covers: 'Detailed Form 67 foreign tax credit, 115AD and portfolio income detail are outside the core practice set.' },
    ];
  }
  if (form === 'ITR-3') {
    return [
      { id: 'audit', title: 'Tax audit and ICDS statements', covers: 'Form 3CB/3CD, ICDS adjustments and detailed GST/receivable ageing statements are outside the core practice subset.' },
    ];
  }
  if (form === 'ITR-5') {
    return [
      { id: 'audit', title: 'Tax audit, audit detail and partner remuneration schedules', covers: 'Audit reports, partner-wise remuneration and balance sheet detail beyond the core fields are practice subsets.' },
      { id: 'mat', title: 'MAT / AMT, MATC and deferred tax', covers: 'Full MAT/AMT computation, MAT credit carry-forward and deferred tax schedules are practice subsets.' },
      { id: 'gst', title: 'GST, IF, TPSA, SPI and foreign schedules', covers: 'GST turnover detail, interest/fee schedules, TDS on payments to residents and foreign/PTI schedules are practice subsets.' },
    ];
  }
  if (form === 'ITR-6') {
    return [
      { id: 'mat', title: 'MATC, Ind AS reconciliation and deferred tax', covers: 'Detailed MAT credit, Ind AS reconciliation, deferred tax and CSR disclosure schedules are practice subsets.' },
      { id: 'audit', title: 'Tax audit and other audit schedules', covers: 'Tax audit report, statutory audit details and other audit-driven statements are practice subsets.' },
      { id: 'foreign', title: 'Foreign and special schedules', covers: 'Detailed foreign/PTI schedules and other company disclosures are practice subsets.' },
    ];
  }
  if (form === 'ITR-7') {
    return [
      { id: 'registration', title: 'Registration and approval detail (10A / 10B / 12A / 12AA)', covers: 'Trust registration/approval clauses, audit reports and trust-category-specific schedules are practice subsets.' },
      { id: 'foreign', title: 'Foreign contribution and corpus detail', covers: 'FCRA receipts, corpus/investment-mode detail and foreign schedules are practice subsets.' },
      { id: 'audit', title: 'Audit and other statements', covers: 'Audit report detail, related-party and other advanced schedules are practice subsets.' },
    ];
  }
  return [];
}

function buildSections(code) {
  const out = [personalSection(code)];
  if (code === 'ITR-1') {
    out.push(scheduleS(), scheduleHp(code), scheduleOS(), scheduleVIA(), schedule112A(),
      scheduleTds1(), scheduleTds2(), scheduleTcs(), scheduleIt(), scheduleSI(), partBTI(), partBTTI(), verificationSection());
  } else if (code === 'ITR-2') {
    out.push(scheduleS(), scheduleHp(code), scheduleCG(), schedule112A(), scheduleOS(), scheduleVIA(),
      scheduleSI(), scheduleEI(), scheduleFA(), scheduleAL(), scheduleDI(),
      scheduleTds1(), scheduleTds2(), scheduleTcs(), scheduleIt(), partBTI(), partBTTI(), verificationSection());
  } else if (code === 'ITR-3') {
    out.push(scheduleS(), scheduleHp(code), scheduleCG(), schedule112A(), scheduleOS(),
      partAPL(), partABS(), scheduleBP(code), scheduleDPM(), scheduleVIA(), scheduleSI(), scheduleEI(),
      scheduleFA(), scheduleAL(), scheduleDI(), scheduleTds1(), scheduleTds2(), scheduleTcs(),
      scheduleIt(), partBTI(), partBTTI(), verificationSection());
  } else if (code === 'ITR-4') {
    out.push(scheduleS(), scheduleHp(code), scheduleBP(code), scheduleOS(), scheduleVIA(),
      scheduleSI(), scheduleEI(), scheduleTds1(), scheduleTds2(), scheduleTcs(), scheduleIt(),
      partBTI(), partBTTI(), verificationSection());
  } else {
    out.push(partABS(), partAPL(), partAOI(), partAQD());
    if (code === 'ITR-7') out.push(scheduleER(), scheduleEC());
    out.push(scheduleBP(code), scheduleCG(), scheduleOS(), scheduleVIA(), scheduleSI());
    if (code === 'ITR-6') out.push(scheduleMAT());
    out.push(scheduleTds(), scheduleTcs(), scheduleIt(), partBTI(), partBTTI(), verificationSection());
  }
  return out;
}

const META = {
  'ITR-1': {
    title: 'ITR-1 (Sahaj)', description: 'Return for a resident individual (not ordinarily resident excluded) with salary, one house property, other sources and LTCG under section 112A up to ₹1.25 lakh.',
    eligibilitySummary: 'Resident individual with total income up to ₹50 lakh; up to one house property; LTCG u/s 112A up to ₹1.25 lakh; agricultural income up to ₹5,000; no business income.',
    subset: [],
  },
  'ITR-2': {
    title: 'ITR-2', description: 'Return for individuals and HUFs with salary, multiple house properties, capital gains, foreign assets or other sources; no business income.',
    eligibilitySummary: 'Individuals/HUFs not eligible for ITR-1 or with capital gains, more than one house property, foreign assets, directorship, unlisted shares or income above ₹50 lakh; no business income.',
    subset: [],
  },
  'ITR-3': {
    title: 'ITR-3', description: 'Return for individuals and HUFs carrying on business or profession, including partners in firms, with deep business schedules.',
    eligibilitySummary: 'Individuals/HUFs with regular business or profession income, or presumptive business that does not qualify for ITR-4; includes F&O and partner remuneration.',
    subset: [],
  },
  'ITR-4': {
    title: 'ITR-4 (Sugam)', description: 'Return for resident individuals, HUFs and firms (other than LLPs) with presumptive business under sections 44AD, 44ADA or 44AE.',
    eligibilitySummary: 'Resident individual/HUF/firm with presumptive income under 44AD (up to ₹3 crore where cash ≤5%, else ₹2 crore), 44ADA (up to ₹75 lakh where cash ≤5%, else ₹50 lakh) or 44AE (up to 10 goods vehicles); total income up to ₹50 lakh.',
    subset: [],
  },
  'ITR-5': {
    title: 'ITR-5', description: 'Return for firms, LLPs, AOPs, BOIs and other eligible entities with core financial statements and business schedules.',
    eligibilitySummary: 'Partnership firms, LLPs, AOPs, BOIs and other non-corporate entities not required to file ITR-7.',
    subset: makeSubsetNotes('ITR-5'),
  },
  'ITR-6': {
    title: 'ITR-6', description: 'Return for companies other than those claiming exemption under section 11, with core financial statements, business schedules and MAT.',
    eligibilitySummary: 'Domestic and foreign companies; companies claiming section 11 exemption file ITR-7.',
    subset: makeSubsetNotes('ITR-6'),
  },
  'ITR-7': {
    title: 'ITR-7', description: 'Return for trusts, societies, associations and other entities claiming exemption or reporting charitable income.',
    eligibilitySummary: 'Trusts, societies, AOPs, BOIs and other entities filing under sections 139(4A) to 139(4D), including charitable institutions.',
    subset: makeSubsetNotes('ITR-7'),
  },
};

export const ITR_SCHEMAS = ITR_FORM_CODES.map((form) => {
  const meta = META[form];
  const depth = ['ITR-1', 'ITR-2', 'ITR-3', 'ITR-4'].includes(form) ? 'deep' : 'core';
  const schema = {
    form, title: meta.title, ay: '2026-27', depth,
    description: meta.description,
    eligibilitySummary: meta.eligibilitySummary,
    subsetNotes: meta.subset,
    sections: buildSections(form),
  };
  if (depth === 'core') schema.sections.splice(schema.sections.length - 1, 0, subsetSection(schema));
  return schema;
});

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------
export function formSchema(code) {
  return ITR_SCHEMAS.find((s) => s.form === code) || null;
}

export function fieldById(code, fieldId, sectionId = null) {
  const schema = formSchema(code);
  if (!schema) return null;
  for (const sec of schema.sections) {
    if (sectionId && sec.id !== sectionId) continue;
    for (const f of sec.fields) if (f.id === fieldId) return f;
    for (const rep of sec.repeaters || []) {
      for (const col of rep.columns) if (col.id === fieldId) return col;
    }
  }
  return null;
}

function defaultForField(f) {
  if (f.default !== undefined) return f.default;
  if (f.type === 'checkbox') return false;
  if (f.type === 'money' || f.type === 'number' || f.type === 'computed' || f.type === 'table') return 0;
  return '';
}

function deepMerge(base, seed) {
  if (!seed || typeof seed !== 'object') return base;
  if (Array.isArray(seed)) return seed.map((x) => (x && typeof x === 'object' ? deepMerge({}, x) : x));
  const out = { ...base };
  for (const [k, v] of Object.entries(seed)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
      out[k] = deepMerge(out[k], v);
    } else if (Array.isArray(v)) {
      out[k] = v.map((x) => (x && typeof x === 'object' ? deepMerge({}, x) : x));
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export function emptyItrData(code, seed = null) {
  const schema = formSchema(code);
  if (!schema) return null;
  const data = {};
  for (const sec of schema.sections) {
    const secData = {};
    for (const f of sec.fields) secData[f.id] = defaultForField(f);
    for (const rep of sec.repeaters || []) secData[rep.id] = [];
    data[sec.id] = secData;
  }
  const merged = deepMerge(data, seed && typeof seed === 'object' ? seed : {});
  if (!merged.personal || typeof merged.personal !== 'object') merged.personal = {};
  return merged;
}

// ---------------------------------------------------------------------------
// Which ITR form? (ITR-1 to ITR-7)
// ---------------------------------------------------------------------------
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const truthy = (v) => v === true || v === 'true' || v === 'yes' || v === 1;
const lower = (v) => String(v ?? '').trim().toLowerCase();

export function suggestItrForm(answers = {}) {
  const a = answers && typeof answers === 'object' && !Array.isArray(answers) ? answers : {};
  const reasons = [];
  const warnings = [];
  const entity = lower(a.entityType);

  if (truthy(a.company) || ['company', 'domestic company', 'foreign company', 'domestic-company', 'foreign-company'].includes(entity)) {
    reasons.push('A company files ITR-6 (unless it claims exemption under section 11, when ITR-7 applies).');
    warnings.push('Companies with section 11 exemption claims should check ITR-7 instead.');
    return { form: 'ITR-6', reasons, warnings };
  }
  if (truthy(a.trust) || truthy(a.aop) || truthy(a.boi) || ['trust', 'society', 'association', 'aop', 'boi', 'other'].includes(entity)) {
    reasons.push('Trusts, societies, associations, AOPs and BOIs file ITR-7.');
    return { form: 'ITR-7', reasons, warnings };
  }
  if (truthy(a.firm) || truthy(a.llp) || ['firm', 'llp', 'partnership'].includes(entity)) {
    reasons.push('Firms and LLPs file ITR-5.');
    return { form: 'ITR-5', reasons, warnings };
  }

  const income = n(a.income ?? a.totalIncome);
  const ltcg112A = n(a.ltcg112A);
  const otherCG = Math.max(n(a.otherCapitalGains), n(a.stcg), n(a.ltcgOther), n(a.capitalGains));
  const agri = n(a.agriculturalIncome);
  const houses = Math.max(0, n(a.houseProperties));
  const resident = a.residential ? lower(a.residential).includes('non-resident') || lower(a.residential).includes('non resident')
    : false;
  const foreign = truthy(a.foreignAssets);
  const director = truthy(a.director);
  const unlisted = truthy(a.unlistedShares);
  const cashPct = a.cashReceiptsPct === undefined || a.cashReceiptsPct === null ? null : n(a.cashReceiptsPct);

  const anyPresumptive = truthy(a.presumptive44AD) || truthy(a.presumptive44ADA) || truthy(a.presumptive44AE)
    || lower(a.businessType) === 'presumptive';
  const regularBusiness = lower(a.businessType) === 'regular'
    || (n(a.businessIncome) > 0 && !anyPresumptive)
    || (truthy(a.profession) && !truthy(a.presumptive44ADA) && !anyPresumptive && n(a.businessIncome) <= 0 && !a.presumptive44AD && !a.presumptive44AE && ['regular', ''].includes(lower(a.businessType)) && !anyPresumptive)
    || truthy(a.partnersRemuneration);

  const disqualifiedForSimple = [];
  if (resident) disqualifiedForSimple.push('a non-resident is not eligible');
  if (foreign) disqualifiedForSimple.push('foreign assets or foreign income are held');
  if (director) disqualifiedForSimple.push('a directorship is held');
  if (unlisted) disqualifiedForSimple.push('unlisted equity shares are held');
  if (income > 5000000) disqualifiedForSimple.push('total income exceeds ₹50 lakh');
  if (houses > 1) disqualifiedForSimple.push('more than one house property is owned');
  if (ltcg112A > 125000) disqualifiedForSimple.push('section 112A LTCG exceeds ₹1.25 lakh');
  if (otherCG > 0) disqualifiedForSimple.push('capital gains other than section 112A are present');
  if (agri > 5000) disqualifiedForSimple.push('agricultural income exceeds ₹5,000');

  if (anyPresumptive) {
    const adTurnover = n(a.turnover44AD ?? a.turnover);
    const adaReceipts = n(a.receipts44ADA ?? (truthy(a.presumptive44ADA) ? a.turnover : 0));
    const vehicles = n(a.goodsVehicles ?? a.vehicles44AE);
    const adLimit = cashPct !== null && cashPct > 5 ? 20000000 : 30000000;
    const adaLimit = cashPct !== null && cashPct > 5 ? 5000000 : 7500000;
    const breaches = [];
    if (truthy(a.presumptive44AD) && adTurnover > adLimit) {
      breaches.push(`44AD turnover exceeds ₹${adLimit >= 30000000 ? '3 crore' : '2 crore'}${cashPct !== null && cashPct > 5 ? ' (cash receipts above 5%)' : ''}`);
    }
    if (truthy(a.presumptive44ADA) && adaReceipts > adaLimit) {
      breaches.push(`44ADA gross receipts exceed ₹${adaLimit >= 7500000 ? '75 lakh' : '50 lakh'}${cashPct !== null && cashPct > 5 ? ' (cash receipts above 5%)' : ''}`);
    }
    if (truthy(a.presumptive44AE) && vehicles > 10) breaches.push('44AE covers at most 10 goods vehicles');
    if (breaches.length) {
      reasons.push(`${breaches.join('; ')} — regular books and ITR-3 apply.`);
      return { form: 'ITR-3', reasons, warnings };
    }
    if (disqualifiedForSimple.length) {
      reasons.push(`Presumptive business income is reported, but ${disqualifiedForSimple.join('; ')}, so ITR-3 applies.`);
      return { form: 'ITR-3', reasons, warnings };
    }
    const which = truthy(a.presumptive44ADA) ? 'section 44ADA profession' : truthy(a.presumptive44AE) ? 'section 44AE goods vehicles' : 'section 44AD business';
    reasons.push(`Presumptive income under ${which} qualifies for ITR-4 (Sugam).`);
    warnings.push('Confirm turnover/receipt limits, the 5% cash condition and that total income stays within ₹50 lakh.');
    return { form: 'ITR-4', reasons, warnings };
  }

  if (regularBusiness) {
    reasons.push(truthy(a.partnersRemuneration)
      ? 'Remuneration or interest from a partnership firm is business/profession income reported in ITR-3.'
      : 'Business or profession income under regular books is reported in ITR-3.');
    return { form: 'ITR-3', reasons, warnings };
  }

  const itr2Triggers = [];
  if (resident) itr2Triggers.push('residential status is non-resident');
  if (foreign) itr2Triggers.push('foreign assets or foreign income are held');
  if (director) itr2Triggers.push('a directorship is held');
  if (unlisted) itr2Triggers.push('unlisted equity shares are held');
  if (income > 5000000) itr2Triggers.push('total income exceeds ₹50 lakh');
  if (houses > 1) itr2Triggers.push('more than one house property is owned');
  if (ltcg112A > 125000) itr2Triggers.push('section 112A LTCG exceeds ₹1.25 lakh');
  if (otherCG > 0) itr2Triggers.push('capital gains other than section 112A are present');
  if (agri > 5000) itr2Triggers.push('agricultural income exceeds ₹5,000');
  if (itr2Triggers.length) {
    reasons.push(`ITR-1 is not available because ${itr2Triggers.join('; ')} — ITR-2 applies.`);
    return { form: 'ITR-2', reasons, warnings };
  }

  reasons.push('Resident individual with salary, up to one house property and other sources within the ITR-1 limits.');
  warnings.push('Check that total income is up to ₹50 lakh, LTCG u/s 112A is up to ₹1.25 lakh and agricultural income is up to ₹5,000.');
  return { form: 'ITR-1', reasons, warnings };
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------
function isEmptyValue(f, v) {
  if (f.type === 'checkbox') return v !== true;
  if (f.type === 'number' || f.type === 'money') return v === '' || v === null || v === undefined;
  return v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
}

function issue(severity, sectionId, fieldId, message) {
  return { sectionId, fieldId, message, severity, jump: { sectionId, fieldId } };
}

function validateOneField(f, v, sectionId, ctx, out, pathLabel = '') {
  const label = pathLabel ? `${pathLabel} — ${f.label}` : f.label;
  if (f.legacy) return;
  if (typeof f.when === 'function' && !f.when(ctx.data, ctx, ctx.row)) return;
  if (f.type === 'computed' || f.type === 'note' || f.type === 'table') return;
  const required = Boolean(f.required);
  if (required && isEmptyValue(f, v)) {
    out.errors.push(issue('error', sectionId, f.id, `${label} is required.`));
    return;
  }
  if (f.type === 'checkbox') {
    if (v !== undefined && typeof v !== 'boolean' && v !== '' && v !== 0 && v !== 1) {
      out.errors.push(issue('error', sectionId, f.id, `${label} must be ticked or unticked.`));
    }
    return;
  }
  if (v === undefined || v === null || v === '') return;
  if (f.type === 'number' || f.type === 'money') {
    const x = Number(v);
    if (!Number.isFinite(x)) {
      out.errors.push(issue('error', sectionId, f.id, `${label} must be a number.`));
      return;
    }
    if (f.min !== undefined && x < f.min) out.errors.push(issue('error', sectionId, f.id, `${label} cannot be less than ${f.min}.`));
    if (f.max !== undefined && x > f.max) out.errors.push(issue('error', sectionId, f.id, `${label} cannot be more than ${f.max}.`));
    return;
  }
  if (typeof v !== 'string') {
    out.errors.push(issue('error', sectionId, f.id, `${label} must be text.`));
    return;
  }
  const s = v.trim();
  if (f.type === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(new Date(`${s}T00:00:00`).getTime())) {
      out.errors.push(issue('error', sectionId, f.id, `${label} must be a valid date (YYYY-MM-DD).`));
      return;
    }
  }
  if (f.pattern) {
    const re = new RegExp(f.pattern);
    if (!re.test(s)) out.errors.push(issue('error', sectionId, f.id, `${label} has an invalid format.`));
  }
  if (f.type === 'select' || f.type === 'radio') {
    const allowed = (f.options || []).map((o) => (typeof o === 'string' ? o : o.value));
    if (!allowed.includes(s)) out.errors.push(issue('error', sectionId, f.id, `${label} must be one of the listed options.`));
  }
}

function crossChecks(schema, data, out, ctx) {
  const code = schema.form;
  if (code === 'ITR-1') {
    const personal = plain(data.personal);
    const salaries = Array.isArray(plain(data['schedule-s']).salaries) ? plain(data['schedule-s']).salaries : [];
    const props = Array.isArray(plain(data['schedule-hp']).properties) ? plain(data['schedule-hp']).properties : [];
    const os = plain(data['schedule-os']);
    const eq = Array.isArray(plain(data['schedule-112a']).equitySales) ? plain(data['schedule-112a']).equitySales : [];
    const newRegime = personal.regime !== 'old';
    const std = newRegime ? 75000 : 50000;
    let salaryIncome = 0;
    for (const r of salaries) {
      const gross = n(r.grossSalary);
      salaryIncome += Math.max(0, gross - n(r.exemptAllowances) - n(r.professionalTax) - Math.min(gross, std));
    }
    let hp = 0;
    for (const p of props) {
      if (p.type === 'self') hp -= newRegime ? 0 : Math.min(n(p.interestOnLoan), 200000);
      else hp += Math.max(0, n(p.rentReceived) - n(p.municipalTaxes) - n(p.vacancyAllowance)) * 0.7 - n(p.interestOnLoan);
    }
    const osIncome = n(os.savingsInterest) + n(os.depositInterest) + n(os.dividend) + n(os.otherIncome);
    const approxTotal = salaryIncome + hp + osIncome;
    if (approxTotal > 5000000) out.warnings.push(issue('warning', 'part-b-ti', 'totalIncome', 'Total income may exceed ₹50 lakh — ITR-2 applies instead of ITR-1.'));
    if (props.length > 1) out.warnings.push(issue('warning', 'schedule-hp', 'properties', 'ITR-1 allows only one house property — file ITR-2 for more than one house property.'));
    if (props.some((p) => p.type === 'deemed')) out.warnings.push(issue('warning', 'schedule-hp', 'properties', 'Deemed let-out house property is reported in ITR-2.'));
    const gain112A = eq.reduce((s, r) => s + Math.max(0, n(r.saleValue) - n(r.costOfAcquisition)), 0);
    if (gain112A > 125000) out.warnings.push(issue('warning', 'schedule-112a', 'equitySales', 'LTCG under section 112A exceeds ₹1.25 lakh — ITR-2 applies.'));
    if (n(plain(data['schedule-112a']).otherGains) > 0) out.warnings.push(issue('warning', 'schedule-112a', 'otherGains', 'Capital gains other than section 112A are reported in ITR-2.'));
    if (n(os.agriculturalIncome) > 5000) out.warnings.push(issue('warning', 'schedule-os', 'agriculturalIncome', 'Agricultural income above ₹5,000 — ITR-2 applies (ITR-1 limit).'));
    if (personal.residentialStatus && lower(personal.residentialStatus) !== 'resident') {
      out.warnings.push(issue('warning', 'personal', 'residentialStatus', 'Non-resident or not ordinarily resident taxpayers file ITR-2, not ITR-1.'));
    }
  }
  if (code === 'ITR-4') {
    const bp = plain(data['schedule-bp']);
    const props = Array.isArray(plain(data['schedule-hp']).properties) ? plain(data['schedule-hp']).properties : [];
    const personal = plain(data.personal);
    const t44 = n(bp.turnover44AD);
    if (t44 > 0) {
      const cashPct = t44 > 0 ? (n(bp.cashReceipts44AD) / t44) * 100 : 0;
      const limit = cashPct > 5 ? 20000000 : 30000000;
      if (t44 > limit) out.warnings.push(issue('warning', 'schedule-bp', 'turnover44AD', 'Turnover above the section 44AD limit — ITR-3 applies with regular books.'));
    }
    const r44 = n(bp.receipts44ADA);
    if (r44 > 0) {
      const cashPct = r44 > 0 ? (n(bp.cashReceipts44ADA) / r44) * 100 : 0;
      const limit = cashPct > 5 ? 5000000 : 7500000;
      if (r44 > limit) out.warnings.push(issue('warning', 'schedule-bp', 'receipts44ADA', 'Gross receipts above the section 44ADA limit — ITR-3 applies with regular books.'));
    }
    const vehicles = Array.isArray(bp.vehicles44AE) ? bp.vehicles44AE : [];
    if (vehicles.length > 10) out.warnings.push(issue('warning', 'schedule-bp', 'vehicles44AE', 'More than 10 goods vehicles — ITR-3 applies instead of section 44AE.'));
    if (props.length > 1) out.warnings.push(issue('warning', 'schedule-hp', 'properties', 'More than one house property is outside ITR-4 — ITR-2 or ITR-3 may apply.'));
    if (personal.residentialStatus && lower(personal.residentialStatus) !== 'resident') {
      out.warnings.push(issue('warning', 'personal', 'residentialStatus', 'Non-resident taxpayers cannot use ITR-4 — ITR-3 may apply.'));
    }
    const salaries = Array.isArray(plain(data['schedule-s']).salaries) ? plain(data['schedule-s']).salaries : [];
    let salaryIncome = 0;
    for (const r of salaries) salaryIncome += Math.max(0, n(r.grossSalary) - n(r.exemptAllowances) - n(r.professionalTax) - Math.min(n(r.grossSalary), 75000));
    const os = plain(data['schedule-os']);
    const approxTotal = salaryIncome + Math.max(0, t44) + Math.max(0, r44) + n(os.savingsInterest) + n(os.depositInterest) + n(os.dividend) + n(os.otherIncome);
    if (approxTotal > 5000000) out.warnings.push(issue('warning', 'part-b-ti', 'totalIncome', 'Total income may exceed ₹50 lakh — ITR-3 may apply instead of ITR-4.'));
  }
  if (['ITR-5', 'ITR-6', 'ITR-7'].includes(code)) {
    const bs = plain(data['part-a-bs']);
    const assets = n(bs.fixedAssets) + n(bs.inventory) + n(bs.receivables) + n(bs.cashAndBank) + n(bs.otherAssets);
    const liab = n(bs.capital) + n(bs.reserves) + n(bs.borrowings) + n(bs.otherLiabilities);
    if ((assets > 0 || liab > 0) && Math.abs(assets - liab) > 0.5) {
      out.warnings.push(issue('warning', 'part-a-bs', 'totalAssets', `Balance sheet does not balance: total assets ₹${Math.round(assets)} differ from total capital and liabilities ₹${Math.round(liab)}.`));
    }
  }
}

export function validateItrData(code, data, ctx = {}) {
  const schema = formSchema(code);
  if (!schema) return { errors: [], warnings: [] };
  const raw = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const context = { ...(ctx && typeof ctx === 'object' ? ctx : {}), data: raw };
  const out = { errors: [], warnings: [] };
  for (const sec of schema.sections) {
    if (typeof sec.when === 'function' && !sec.when(raw, context)) continue;
    const secData = plain(raw[sec.id]);
    for (const f of sec.fields) {
      validateOneField(f, secData[f.id], sec.id, { ...context, row: null }, out);
    }
    for (const rep of sec.repeaters || []) {
      if (typeof rep.when === 'function' && !rep.when(raw, context)) continue;
      const rowsRaw = secData[rep.id];
      if (rowsRaw !== undefined && rowsRaw !== null && !Array.isArray(rowsRaw)) {
        out.errors.push(issue('error', sec.id, rep.id, `${rep.label} must be a list of rows.`));
        continue;
      }
      const rows = Array.isArray(rowsRaw) ? rowsRaw : [];
      if (rep.min && rows.length < rep.min) out.errors.push(issue('error', sec.id, rep.id, `${rep.label} needs at least ${rep.min} row(s).`));
      if (rep.max && rows.length > rep.max) out.warnings.push(issue('warning', sec.id, rep.id, `${rep.label} usually allows up to ${rep.max} row(s).`));
      rows.forEach((row, idx) => {
        if (!row || typeof row !== 'object') {
          out.errors.push(issue('error', sec.id, rep.id, `${rep.rowLabel} row ${idx + 1} is malformed.`));
          return;
        }
        for (const col of rep.columns) {
          validateOneField(col, row[col.id], sec.id, { ...context, row }, out, `${rep.rowLabel} ${idx + 1}`);
        }
      });
    }
  }
  crossChecks(schema, raw, out, context);
  return out;
}
