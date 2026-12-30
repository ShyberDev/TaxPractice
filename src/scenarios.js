// Starter practice scenarios: fictional master data and raw books that a
// student can load once and reuse across every practice module. Pure builders
// (no store or DOM imports) so the seeded data can be unit-tested.

import { invoiceTotals } from './calc.js';

const BOOK_KEYS = [
  'contacts', 'items', 'invoices', 'challans', 'notes', 'purchases', 'quotations',
  'purchaseOrders', 'requisitions', 'expenses', 'payments', 'journals', 'objects', 'tickets',
];

const TRAINING_ARRAYS = [
  'gstApplications', 'taxpayers', 'itrs', 'itrChallans', 'tan', 'tdsChallans',
  'tdsStatements', 'establishments', 'employees', 'ecrReturns', 'esiReturns', 'fastds',
];

export const SCENARIO_THEMES = {
  aurora: { name: 'Aurora', note: 'Crimson and cobalt workspace' },
  emerald: { name: 'Emerald Bazaar', note: 'Burgundy and ivory workspace' },
  indigo: { name: 'Indigo Ledger', note: 'Cobalt glass workspace' },
  azure: { name: 'Azure Tax', note: 'Electric blue workspace' },
  plum: { name: 'Plum Global', note: 'Wine and cobalt workspace' },
};

export function scenarioThemeOf(setup) {
  if (setup && setup.choice === 'scenario') {
    const id = scenarioById(setup.scenarioId)?.theme || 'aurora';
    if (SCENARIO_THEMES[id]) return { id, ...SCENARIO_THEMES[id] };
  }
  return { id: 'aurora', ...SCENARIO_THEMES.aurora };
}

export const SCENARIOS = [
  {
    id: 'gst-goods-trader',
    theme: 'emerald',
    title: 'GST Goods Trader',
    business: 'Ravi Traders · Hyderabad',
    summary: 'A small goods trader with November sales and a purchase already in the books — ready for GST registration and returns.',
    included: [
      'Business profile for Ravi Traders',
      '2 customers and 2 suppliers',
      '5 goods items at 5% and 18% GST',
      '2 saved November 2026 sales invoices (intra-state and inter-state)',
      '1 saved November 2026 purchase bill',
    ],
    practice: [
      'Review the sales and purchase books',
      'Apply for GST registration and get a practice GSTIN',
      'File GSTR-1 from your saved books',
      'File GSTR-3B',
      'Try the GST quiz',
    ],
  },
  {
    id: 'tds-payroll-services',
    theme: 'indigo',
    title: 'TDS & Payroll Services',
    business: 'Meera Services · Hyderabad',
    summary: 'A services firm with November invoices, an establishment and three employees on the payroll.',
    included: [
      'Business profile for Meera Services',
      '2 customers, 2 suppliers and 4 service items',
      '2 saved November 2026 sales invoices',
      '1 establishment with dummy PF and ESI codes',
      '3 employees on the November 2026 payroll',
    ],
    practice: [
      'Apply for a TAN',
      'Pay a TDS challan (ITNS 281)',
      'File a quarterly TDS statement',
      'File the PF ECR and pay the ESI contribution',
      'Try the TDS and Payroll quiz',
    ],
  },
  {
    id: 'income-tax-starter',
    theme: 'azure',
    title: 'Income Tax Starter',
    business: 'Ananya Rao · Salaried individual',
    summary: 'A salaried taxpayer with a draft ITR-1 for AY 2026-27 where salary, interest and TDS are already filled in.',
    included: [
      'Individual profile for Ananya Rao',
      '1 registered taxpayer',
      '1 draft ITR-1 for AY 2026-27 (new regime)',
      'Salary, savings interest and TDS inputs prefilled',
    ],
    practice: [
      'Compare the old and new regimes',
      'Review and file ITR-1',
      'Pay any tax due by challan 280',
      'e-Verify the return',
      'Try the Income Tax quiz',
    ],
  },
  {
    id: 'fastds-investor',
    theme: 'plum',
    title: 'FAST-DS 2026',
    business: 'Arjun Mehta · NRI investor',
    summary: 'A non-resident individual with a draft Form 1 declaration listing two foreign assets within the scheme limits.',
    included: [
      'Individual profile for Arjun Mehta (non-resident)',
      '1 registered taxpayer',
      '1 draft FAST-DS Form 1',
      'Two foreign asset entries within the scheme limits',
    ],
    practice: [
      'Review the draft Form 1 declaration',
      'e-Verify and submit Form 1',
      'Receive the Form 2 order',
      'Pay challan ITNS 289',
      'File Form 3 and collect Form 4',
    ],
  },
];

export function scenarioById(id) {
  return SCENARIOS.find((s) => s.id === id) || null;
}

function company(overrides) {
  return {
    name: '', legalName: '', pan: '', state: 'Telangana', stateCode: '36', gstin: '',
    address: '', phone: '', email: '', bank: '', branch: '', ifsc: '', accountNo: '',
    ...overrides,
  };
}

function emptyBooks() {
  return Object.fromEntries(BOOK_KEYS.map((k) => [k, []]));
}

function emptyTraining() {
  const out = { gstReturns: { gstr1: [], gstr3b: [], gstr9: [] } };
  for (const k of TRAINING_ARRAYS) out[k] = [];
  return out;
}

function item(id, name, code, category, hsn, gstRate, rate, openingStock = 0) {
  return { id, name, code, category, hsn, gstRate, rate, openingStock };
}

function contact(id, type, name, phone, email, gstin, st, address, pin) {
  return {
    id, type, name, phone, email, gstin, state: st, address, pin, tds: false,
  };
}

function line(it, qty, rate = it.rate) {
  return {
    itemId: it.id, desc: it.name, hsn: it.hsn, qty, rate, gstRate: it.gstRate,
  };
}

function invoice({ id, no, date, dueDate, paymentMode, buyer, lines, notes = '' }) {
  const sameState = buyer.state === 'Telangana';
  const totals = invoiceTotals(lines, { sameState });
  return {
    id, no, date, dueDate, paymentMode,
    buyerName: `${buyer.name}\n${buyer.address}`,
    buyerGstin: buyer.gstin || '', buyerState: buyer.state,
    buyerPhone: buyer.phone || '', buyerEmail: buyer.email || '',
    lines, sameState, paymentState: sameState,
    taxable: totals.taxable, cgst: totals.cgst, sgst: totals.sgst, igst: totals.igst, total: totals.total,
    paid: paymentMode === 'Credit' ? 0 : totals.total,
    terms: 'Payment within 30 days (practice)',
    notes,
    genIrn: false, genEway: false,
    status: 'Saved', createdAt: `${date}T10:00:00.000Z`,
  };
}

function purchase({ id, no, date, supplier, billNo, billDate, lines }) {
  const totals = invoiceTotals(lines, { sameState: true });
  return {
    id, no, date, paidBy: 'Credit', supplier: supplier.name, gstin: supplier.gstin || '',
    billNo, billDate, lines,
    taxable: totals.taxable, cgst: totals.cgst, sgst: totals.sgst, igst: totals.igst, total: totals.total,
    notes: 'Practice purchase — input tax credit available', rcm: false, status: 'Saved',
  };
}

function buildGstGoodsTrader() {
  const c = company({
    name: 'Ravi Traders', legalName: 'RAVI KUMAR', pan: 'AAAPA1001A',
    address: 'Shop 14, Begum Bazar, Hyderabad, Telangana',
    phone: '9000001001', email: 'ravi.traders@example.com',
    bank: 'Practice Bank', branch: 'Begum Bazar', ifsc: 'PRAC0001001', accountNo: '1001001001',
  });
  const books = emptyBooks();
  const customer1 = contact('gst_con_c1', 'Customer', 'Sree Lakshmi Stores', '9000001101',
    'sreelakshmi.stores@example.com', '36AAAPA1002A1Z5', 'Telangana',
    '12, Charminar Road, Hyderabad', '500002');
  const customer2 = contact('gst_con_c2', 'Customer', 'Bharat Hardware', '9000001102',
    'bharat.hardware@example.com', '29AAAPA1003B1Z8', 'Karnataka',
    '45, Commercial Street, Bengaluru', '560001');
  const supplier1 = contact('gst_con_s1', 'Supplier', 'Deccan Wholesale Supplies', '9000001201',
    'deccan.wholesale@example.com', '36AAAPA1004C1Z2', 'Telangana',
    'Industrial Estate, Nacharam, Hyderabad', '500076');
  const supplier2 = contact('gst_con_s2', 'Supplier', 'Konkan Packaging', '9000001202',
    'konkan.packaging@example.com', '27AAAPA1005D1Z9', 'Maharashtra',
    'Plot 7, MIDC, Pune', '411019');
  books.contacts = [customer1, customer2, supplier1, supplier2];

  const rice = item('gst_item_1', 'Basmati Rice 5 kg', 'GR-101', 'Grains', '1006', 5, 900, 40);
  const snacks = item('gst_item_2', 'Packaged Snacks Combo', 'GR-102', 'Food', '1905', 18, 250, 80);
  const bottle = item('gst_item_3', 'Steel Water Bottle', 'HM-201', 'Home', '7323', 18, 450, 60);
  const towel = item('gst_item_4', 'Cotton Towel Set', 'TX-301', 'Textiles', '6302', 5, 600, 30);
  const hamper = item('gst_item_5', 'Diwali Gift Hamper', 'GF-401', 'Gifts', '2106', 18, 1200, 25);
  books.items = [rice, snacks, bottle, towel, hamper];

  books.invoices = [
    invoice({
      id: 'gst_inv_1', no: 'INV-0001', date: '2026-11-08', dueDate: '2026-12-08',
      paymentMode: 'Credit', buyer: customer1,
      lines: [line(rice, 10), line(bottle, 10), line(towel, 5)],
      notes: 'November counter sales (practice)',
    }),
    invoice({
      id: 'gst_inv_2', no: 'INV-0002', date: '2026-11-14', dueDate: '2026-12-14',
      paymentMode: 'Online', buyer: customer2,
      lines: [line(snacks, 20), line(hamper, 8)],
      notes: 'Inter-state supply (practice)',
    }),
  ];

  books.purchases = [
    purchase({
      id: 'gst_pur_1', no: 'PUR-0001', date: '2026-11-05',
      supplier: supplier1, billNo: 'DWS/2026/118', billDate: '2026-11-04',
      lines: [line(rice, 30, 800), line(snacks, 40, 200)],
    }),
  ];

  return { company: c, ...books, training: emptyTraining() };
}

function buildTdsPayrollServices() {
  const c = company({
    name: 'Meera Services', legalName: 'MEERA SERVICES', pan: 'AAAPA2001B',
    address: '3rd Floor, Cyber Residency, Madhapur, Hyderabad, Telangana',
    phone: '9000002002', email: 'meera.services@example.com',
    bank: 'Practice Bank', branch: 'Madhapur', ifsc: 'PRAC0002002', accountNo: '1002002002',
  });
  const books = emptyBooks();
  const customer1 = contact('tds_con_c1', 'Customer', 'Nova Retail Pvt Ltd', '9000002101',
    'accounts.nova@example.com', '36AAAPA2002A1Z6', 'Telangana',
    'Plot 22, HITEC City, Hyderabad', '500081');
  const customer2 = contact('tds_con_c2', 'Customer', 'Orbit Foods', '9000002102',
    'finance.orbit@example.com', '27AAAPA2003B1Z3', 'Maharashtra',
    '18, Lower Parel, Mumbai', '400013');
  const supplier1 = contact('tds_con_s1', 'Supplier', 'Office Space Solutions', '9000002201',
    'office.space@example.com', '36AAAPA2004C1Z7', 'Telangana',
    '8, Jubilee Hills, Hyderabad', '500033');
  const supplier2 = contact('tds_con_s2', 'Supplier', 'Print & Stationery Hub', '9000002202',
    'print.hub@example.com', '36AAAPA2005D1Z4', 'Telangana',
    '27, Koti, Hyderabad', '500095');
  books.contacts = [customer1, customer2, supplier1, supplier2];

  const advisory = item('tds_item_1', 'Company Incorporation Advisory', 'SVC-101', 'Advisory', '998212', 18, 15000);
  const bookkeeping = item('tds_item_2', 'Monthly Bookkeeping Retainer', 'SVC-102', 'Accounting', '998221', 18, 8000);
  const payroll = item('tds_item_3', 'Payroll Processing Service', 'SVC-103', 'Payroll', '998223', 18, 6000);
  const gstSupport = item('tds_item_4', 'GST Compliance Support', 'SVC-104', 'Compliance', '998226', 18, 7500);
  books.items = [advisory, bookkeeping, payroll, gstSupport];

  books.invoices = [
    invoice({
      id: 'tds_inv_1', no: 'INV-0001', date: '2026-11-06', dueDate: '2026-12-06',
      paymentMode: 'Credit', buyer: customer1,
      lines: [line(advisory, 1), line(bookkeeping, 1)],
      notes: 'November retainer (practice)',
    }),
    invoice({
      id: 'tds_inv_2', no: 'INV-0002', date: '2026-11-12', dueDate: '2026-12-12',
      paymentMode: 'Online', buyer: customer2,
      lines: [line(payroll, 2), line(gstSupport, 1)],
      notes: 'Inter-state services (practice)',
    }),
  ];

  const training = emptyTraining();
  const est = {
    id: 'tds_est_1', name: 'Meera Services', ownership: 'Limited Liability Partnership',
    pan: 'AAAPA2001B', setupDate: '2022-04-01', business: 'Management and tax advisory services',
    employeeCount: 3, address: '3rd Floor, Cyber Residency, Madhapur', city: 'Hyderabad',
    state: 'Telangana', stateCode: '36', pincode: '500081', mobile: '9000002002',
    email: 'meera.services@example.com', pfCode: 'APHYD1000200200',
    esiCode: '36100000002002001', registeredOn: '2022-04-15',
  };
  training.establishments = [est];
  training.employees = [
    {
      id: 'tds_emp_1', establishmentId: est.id, name: 'Kavya Reddy', uan: '100000200101',
      esiNumber: '2001001001', joinDate: '2022-06-01', basic: 15000, da: 0, hra: 3000,
      conveyance: 1000, special: 1000, daysInMonth: 30, daysNotPaid: 0,
      disability: false, applyAdminMinimum: true,
    },
    {
      id: 'tds_emp_2', establishmentId: est.id, name: 'Rahul Verma', uan: '100000200102',
      esiNumber: '2001001002', joinDate: '2023-01-15', basic: 45000, da: 0, hra: 15000,
      conveyance: 2000, special: 8000, daysInMonth: 30, daysNotPaid: 0,
      disability: false, applyAdminMinimum: true,
    },
    {
      id: 'tds_emp_3', establishmentId: est.id, name: 'Sana Khan', uan: '100000200103',
      esiNumber: '2001001003', joinDate: '2024-03-01', basic: 18000, da: 0, hra: 2000,
      conveyance: 0, special: 1000, daysInMonth: 30, daysNotPaid: 0,
      disability: false, applyAdminMinimum: true,
    },
  ];

  return { company: c, ...books, training };
}

function buildIncomeTaxStarter() {
  const c = company({
    name: 'Ananya Rao', legalName: 'ANANYA RAO', pan: 'AAAPA3001C',
    address: 'Flat 402, Lake View Apartments, Hyderabad, Telangana',
    phone: '9000003003', email: 'ananya.rao@example.com',
    bank: 'Practice Bank', branch: 'Banjara Hills', ifsc: 'PRAC0003003', accountNo: '1003003003',
  });
  const training = emptyTraining();
  const tp = {
    id: 'income_tp_1', pan: 'AAAPA3001C', firstName: 'Ananya', lastName: 'Rao',
    dob: '1992-05-14', gender: 'Female', residentialStatus: 'Resident',
    mobile: '9000003003', email: 'ananya.rao@example.com',
    address: 'Flat 402, Lake View Apartments', city: 'Hyderabad', state: 'Telangana',
    pincode: '500033', createdOn: '2026-11-20',
  };
  training.taxpayers = [tp];
  training.itrs = [{
    id: 'income_itr_1', taxpayerId: tp.pan, pan: tp.pan, name: 'Ananya Rao',
    ay: '2026-27', form: 'ITR-1', regime: 'new', status: 'Draft', step: 2,
    income: {
      grossSalary: 1600000, exemptAllowances: 0, profTax: 2400, housePropertyIncome: 0,
      businessIncome: 0, capitalGains: 0, savingsInterest: 18500, depositInterest: 0,
      otherIncome: 0, chapterVia: 0, npsEmployer: 0, age: 34, tdsSalary: 85000,
      tdsOther: 0, advanceTax: 0, selfAssessment: 0,
    },
    personal: {
      name: 'Ananya Rao', pan: tp.pan, dob: tp.dob, mobile: tp.mobile, email: tp.email,
      address: 'Flat 402, Lake View Apartments, Hyderabad, Telangana',
      employment: 'Others', section: '139(1) - On or before due date',
    },
    createdAt: '2026-11-20',
  }];
  return { company: c, ...emptyBooks(), training };
}

function buildFastdsInvestor() {
  const c = company({
    name: 'Arjun Mehta', legalName: 'ARJUN MEHTA', pan: 'AAAPA4001D',
    address: 'Flat 1204, Skyline Residency, Hyderabad, Telangana',
    phone: '9000004004', email: 'arjun.mehta@example.com',
    bank: 'Practice Bank', branch: 'Gachibowli', ifsc: 'PRAC0004004', accountNo: '1004004004',
  });
  const training = emptyTraining();
  const tp = {
    id: 'fastds_tp_1', pan: 'AAAPA4001D', firstName: 'Arjun', lastName: 'Mehta',
    dob: '1988-09-22', gender: 'Male', residentialStatus: 'Non-Resident',
    mobile: '9000004004', email: 'arjun.mehta@example.com',
    address: 'Flat 1204, Skyline Residency', city: 'Hyderabad', state: 'Telangana',
    pincode: '500081', createdOn: '2026-11-20',
  };
  training.taxpayers = [tp];
  training.fastds = [{
    id: 'fastds_fd_1', pan: tp.pan, name: 'Arjun Mehta', dob: tp.dob,
    address: 'Flat 1204, Skyline Residency, Hyderabad, Telangana',
    mobile: tp.mobile, email: tp.email, passport: 'P1234567',
    entries: [
      {
        type: 1, description: 'Foreign bank deposit', location: 'United Kingdom',
        acquiredDate: '2022-06-15', value: 3500000,
      },
      {
        type: 4, description: 'Foreign brokerage shares', location: 'United States',
        acquiredDate: '2023-02-10', value: 800000,
      },
    ],
    status: 'Draft', createdAt: '2026-11-20',
    declarationPlace: 'Hyderabad', declarationDate: '2026-11-20', declaration: false,
  }];
  return { company: c, ...emptyBooks(), training };
}

const BUILDERS = {
  'gst-goods-trader': buildGstGoodsTrader,
  'tds-payroll-services': buildTdsPayrollServices,
  'income-tax-starter': buildIncomeTaxStarter,
  'fastds-investor': buildFastdsInvestor,
};

export function buildScenario(id) {
  const build = BUILDERS[id];
  if (!build) throw new Error('Unknown starter scenario');
  return build();
}

export function hasStoredData(s) {
  if (!s || typeof s !== 'object') return false;
  for (const key of BOOK_KEYS) {
    if (Array.isArray(s[key]) && s[key].length) return true;
  }
  const t = s.training && typeof s.training === 'object' ? s.training : null;
  if (t) {
    for (const key of TRAINING_ARRAYS) {
      if (Array.isArray(t[key]) && t[key].length) return true;
    }
    const gstReturns = t.gstReturns && typeof t.gstReturns === 'object' ? t.gstReturns : null;
    if (gstReturns) {
      for (const key of ['gstr1', 'gstr3b', 'gstr9']) {
        if (Array.isArray(gstReturns[key]) && gstReturns[key].length) return true;
      }
    }
    for (const key of ['gstDrafts', 'tdsDrafts']) {
      const draft = t[key];
      if (draft && typeof draft === 'object' && !Array.isArray(draft) && Object.keys(draft).length) return true;
    }
  }
  return Boolean(s.company && typeof s.company === 'object' && s.company.gstin);
}
