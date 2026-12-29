// Sample Documents (#sample-documents): a practice vault of realistic papers
// for several fictional taxpayers, all practice names already used in the labs,
// plus profession and income-type samples. Every name, PAN, account number,
// rate and amount is dummy practice data for learning only. Pure builders plus
// one page mount.

import { esc, $, $$ } from '../ui.js';
import { TRAINING_BANNER } from './common.js';
import {
  LAB_NAMES, PROFESSION_CASES, PROFESSION_CATEGORIES, VAULT_TAXPAYERS,
} from './sample-vault-data.js';

const PERSON = {
  name: 'Meera Krishnan',
  pan: 'AAAPM1234A',
  dob: '15/06/1990',
  address: '12 Practice Street, Hyderabad, Telangana 500001',
  phone: '9000000001',
  email: 'meera.krishnan@example.com',
  bank: 'Practice Bank',
  branch: 'Banjara Hills Branch, Hyderabad',
  ifsc: 'PRAC0001002',
  accountNo: '1001001002',
};

const RAVI = {
  name: 'Ravi Teja',
  pan: 'AAAPT5678B',
  biz: 'Sri Lakshmi Kirana Store',
  gstin: '36AAAPT5678B1Z5',
  address: 'Shop 4, Main Bazaar Road, Warangal, Telangana 506002',
  bank: 'Practice Bank',
  accountNo: '2002002003',
  ifsc: 'PRAC0001003',
  vpa: 'srilakshmikirana@practice',
};

const SUNITHA = {
  name: 'Dr. Sunitha Reddy',
  pan: 'AAAPR6789C',
  clinic: 'Sunitha Clinic, 3rd Floor, Practice Plaza, Banjara Hills, Hyderabad 500034',
  address: 'Flat 8, Practice Enclave, Banjara Hills, Hyderabad 500034',
  hospital: 'Practice Multi-Speciality Hospital',
  tan: 'HYDP67890B',
};

const PRAKASH = {
  name: 'Prakash Rao',
  pan: 'AAAPR3456C',
  biz: 'Prakash Enterprises',
  address: 'House 7, Practice Colony, Hyderabad 500001',
  unit: 'Unit 9, Practice Industrial Estate, Hyderabad 500001',
  buyer: 'Practice Infra LLP',
};

const RAMESH = {
  name: 'Ramesh Kumar',
  pan: 'AAAPK7890D',
  employer: 'Practice Family Restaurant',
  address: '12 Practice Nagar, Bengaluru, Karnataka 560001',
};

const IMRAN = {
  name: 'Imran Shaikh',
  pan: 'AAAPS8901E',
  platform: 'Practice Mobility Private Limited',
  address: 'Flat 3, Practice Residency, Pune, Maharashtra 411001',
  vehicle: 'MH12PR0001',
};

const NAVEEN = {
  name: 'Naveen Reddy',
  pan: 'AAAPN9012F',
  biz: 'Deccan Exports',
  gstin: '36AAAPN9012F1Z8',
  iec: '0990123456',
  lut: 'AD36PRAC0001',
  address: 'Unit 12, Practice Trade Centre, Hyderabad, Telangana 500001',
  bank: 'Practice Bank',
};

const EMPLOYER = {
  name: 'Practice Software Ltd',
  tan: 'HYDP12345A',
  address: '4 Practice Avenue, Hyderabad, Telangana 500001',
};

const SALARY = {
  gross: 1275000,
  basicAnnual: 720000,
  hraAnnual: 264000,
  conveyanceAnnual: 19200,
  specialAnnual: 271800,
  monthlyGross: 106250,
  basic: 60000,
  hra: 22000,
  conveyance: 1600,
  special: 22650,
  epf: 7200,
  epfYtd: 86400,
  pt: 200,
  ptYtd: 2400,
  tdsMonth: 1668,
  tdsYtd: 20000,
  net: 97182,
};

const SAVINGS_INTEREST = 4000;
const FD_PRINCIPAL = 312500;
const FD_RATE = 8;
const FD_INTEREST = 25000;

const inr = (n) => Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inr0 = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

const MONTH_ROWS = [
  { y: 2025, m: 4, last: 30, label: 'APR' },
  { y: 2025, m: 5, last: 31, label: 'MAY' },
  { y: 2025, m: 6, last: 30, label: 'JUN' },
  { y: 2025, m: 7, last: 31, label: 'JUL' },
  { y: 2025, m: 8, last: 31, label: 'AUG' },
  { y: 2025, m: 9, last: 30, label: 'SEP' },
  { y: 2025, m: 10, last: 31, label: 'OCT' },
  { y: 2025, m: 11, last: 30, label: 'NOV' },
  { y: 2025, m: 12, last: 31, label: 'DEC' },
  { y: 2026, m: 1, last: 31, label: 'JAN' },
  { y: 2026, m: 2, last: 28, label: 'FEB' },
  { y: 2026, m: 3, last: 31, label: 'MAR' },
];

const monthLabel = (mo) => `${mo.label} ${mo.y}`;
const settleDate = (mo) => {
  const nm = mo.m === 12 ? 1 : mo.m + 1;
  const ny = mo.m === 12 ? mo.y + 1 : mo.y;
  return `02/${String(nm).padStart(2, '0')}/${ny}`;
};

function buildBankRows() {
  let balance = 145000;
  const rows = [];
  const add = (date, particulars, ref, debit, credit) => {
    if (debit) balance -= debit;
    if (credit) balance += credit;
    rows.push({
      date, particulars, ref,
      debit: debit ? inr(debit) : '',
      credit: credit ? inr(credit) : '',
      balance: inr(balance),
      balanceNum: balance,
      kind: credit ? 'credit' : debit ? 'debit' : 'opening',
    });
  };
  add('01/04/2025', 'Opening balance', '—', 0, 0);
  MONTH_ROWS.forEach((mo, i) => {
    const dd = (d) => `${String(d).padStart(2, '0')}/${String(mo.m).padStart(2, '0')}/${mo.y}`;
    add(dd(5), `UPI/DR/4021${String(i + 10).padStart(2, '0')}/HOUSEHOLD EXPENSES`, `UPI4021${String(i + 10).padStart(2, '0')}`, 22000, 0);
    add(dd(12), 'ATM WDL/HYDERABAD MAIN', `ATM${4500 + i}`, 5000, 0);
    add(dd(mo.last), `NEFT CR-PRACTICE SOFTWARE LTD-SALARY ${mo.label}-${mo.y}`, `NEFT${88000 + i}`, 0, SALARY.net);
  });
  add('31/03/2026', 'INT.CR-SAVINGS BANK INTEREST', 'INT2026', 0, SAVINGS_INTEREST);
  add('31/03/2026', 'INT.CR-FIXED DEPOSIT 5010023456', 'FDINT2026', 0, FD_INTEREST);
  return rows;
}

const BANK_ROWS = buildBankRows();

function docPaper({ id, search, kicker, title, subtitle, body, note, links = '', taxpayer = 'meera', cat = 'salary' }) {
  return `<article class="doc-card" data-doc-id="${esc(id)}" data-doc-taxpayer="${esc(taxpayer)}" data-doc-cat="${esc(cat)}" data-doc-search="${esc(search)}">
    <div class="doc-paper-head">
      <div>
        <div class="eyebrow">${esc(kicker)}</div>
        <h2>${esc(title)}</h2>
        ${subtitle ? `<p class="small muted" style="margin:0">${esc(subtitle)}</p>` : ''}
      </div>
      <span class="doc-sample-stamp">PRACTICE SAMPLE</span>
    </div>
    ${body}
    ${note ? `<div class="doc-where"><b>Where this value comes from and where it goes:</b> ${note}</div>` : ''}
    ${links ? `<div class="toolbar" style="margin-top:10px">${links}</div>` : ''}
  </article>`;
}

function passbookHtml() {
  const selected = [0, 1, 2, 3];
  const oct = BANK_ROWS.findIndex((r) => /SALARY OCT-2025/i.test(r.particulars));
  if (oct > 0) selected.push(oct - 2, oct - 1, oct);
  const tail = BANK_ROWS.length - 5;
  for (let i = Math.max(0, tail); i < BANK_ROWS.length; i += 1) if (!selected.includes(i)) selected.push(i);
  const rows = selected.sort((a, b) => a - b).map((i) => BANK_ROWS[i]);
  const trs = rows.map((r) => `<tr class="${r.kind === 'opening' ? 'doc-opening' : ''}">
    <td>${esc(r.date)}</td><td>${esc(r.particulars)}</td><td class="small muted">${esc(r.ref)}</td>
    <td class="num">${esc(r.debit)}</td><td class="num">${esc(r.credit)}</td><td class="num">${esc(r.balance)}</td></tr>`).join('');
  return `<div class="doc-paper doc-bank">
    <div class="doc-bank-top">
      <div class="doc-logo">PB</div>
      <div><b>${esc(PERSON.bank)}</b><div class="small muted">${esc(PERSON.branch)}</div></div>
      <div class="doc-bank-right small">IFSC: <b>${esc(PERSON.ifsc)}</b><br>Branch code: 001002</div>
    </div>
    <div class="doc-bank-title">SAVINGS BANK PASSBOOK</div>
    <div class="doc-kv-grid">
      <div><span>Account holder</span><b>${esc(PERSON.name)}</b></div>
      <div><span>Account number</span><b class="mono">${esc(PERSON.accountNo)}</b></div>
      <div><span>Account type</span><b>Savings</b></div>
      <div><span>PAN</span><b class="mono">${esc(PERSON.pan)}</b></div>
      <div><span>Statement period</span><b>01/04/2025 to 31/03/2026</b></div>
      <div><span>Currency</span><b>INR</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Date</th><th>Particulars</th><th>Ref / Cheque</th><th class="num">Withdrawal (Dr)</th><th class="num">Deposit (Cr)</th><th class="num">Balance</th></tr></thead>
      <tbody>${trs}</tbody>
    </table></div>
    <p class="doc-foot">Selected entries shown (${rows.length} of ${BANK_ROWS.length} entries). This passbook is a practice sample, not issued by a real bank.</p>
  </div>`;
}

function payslipHtml() {
  const eRows = [
    ['Basic salary', inr(SALARY.basic), inr(SALARY.basicAnnual)],
    ['House rent allowance', inr(SALARY.hra), inr(SALARY.hraAnnual)],
    ['Conveyance allowance', inr(SALARY.conveyance), inr(SALARY.conveyanceAnnual)],
    ['Special allowance', inr(SALARY.special), inr(SALARY.specialAnnual)],
  ];
  const dRows = [
    ['EPF — employee share', inr(SALARY.epf), inr(SALARY.epfYtd)],
    ['Professional tax', inr(SALARY.pt), inr(SALARY.ptYtd)],
    ['TDS on salary (income tax)', inr(SALARY.tdsMonth), inr(SALARY.tdsYtd)],
  ];
  const e = eRows.map((r) => `<tr><td>${esc(r[0])}</td><td class="num">${esc(r[1])}</td><td class="num">${esc(r[2])}</td></tr>`).join('');
  const d = dRows.map((r) => `<tr><td>${esc(r[0])}</td><td class="num">${esc(r[1])}</td><td class="num">${esc(r[2])}</td></tr>`).join('');
  const totalDed = SALARY.epf + SALARY.pt + SALARY.tdsMonth;
  const totalDedYtd = SALARY.epfYtd + SALARY.ptYtd + SALARY.tdsYtd;
  return `<div class="doc-paper doc-slip">
    <div class="doc-slip-head">
      <div><b>${esc(EMPLOYER.name)}</b><div class="small muted">${esc(EMPLOYER.address)}</div><div class="small muted">TAN: ${esc(EMPLOYER.tan)}</div></div>
      <div class="doc-slip-title">SALARY SLIP<br><span>March 2026 · Paid days 31</span></div>
    </div>
    <div class="doc-kv-grid">
      <div><span>Employee name</span><b>${esc(PERSON.name)}</b></div>
      <div><span>Employee ID</span><b>PS-0417</b></div>
      <div><span>PAN</span><b class="mono">${esc(PERSON.pan)}</b></div>
      <div><span>UAN</span><b class="mono">100000123456</b></div>
      <div><span>Bank account</span><b class="mono">${esc(PERSON.accountNo)} (${esc(PERSON.bank)})</b></div>
      <div><span>Department</span><b>Software Delivery</b></div>
      <div><span>Designation</span><b>Senior Engineer</b></div>
      <div><span>Date of joining</span><b>01/07/2021</b></div>
    </div>
    <div class="doc-two-tables">
      <table class="doc-table"><thead><tr><th>Earnings</th><th class="num">This month</th><th class="num">Year to date</th></tr></thead>
        <tbody>${e}<tr class="doc-total"><td><b>Gross earnings</b></td><td class="num"><b>${inr(SALARY.monthlyGross)}</b></td><td class="num"><b>${inr(SALARY.gross)}</b></td></tr></tbody></table>
      <table class="doc-table"><thead><tr><th>Deductions</th><th class="num">This month</th><th class="num">Year to date</th></tr></thead>
        <tbody>${d}<tr class="doc-total"><td><b>Total deductions</b></td><td class="num"><b>${inr(totalDed)}</b></td><td class="num"><b>${inr(totalDedYtd)}</b></td></tr></tbody></table>
    </div>
    <div class="doc-netpay"><span>Net pay for March 2026</span><b>₹ ${inr(SALARY.net)}</b></div>
    <p class="doc-foot">Practice salary slip. Employer PF, ESI and TDS deposits are not shown here — this sample focuses on the figures used in the tax return.</p>
  </div>`;
}

function tdsSlipHtml() {
  const quarters = [
    ['Q1 — 01/04/2025 to 30/06/2025', '07/07/2025', 5000],
    ['Q2 — 01/07/2025 to 30/09/2025', '07/10/2025', 5000],
    ['Q3 — 01/10/2025 to 31/12/2025', '07/01/2026', 5000],
    ['Q4 — 01/01/2026 to 31/03/2026', '07/04/2026', 5000],
  ];
  return `<div class="doc-paper doc-form16">
    <div class="doc-form-head">
      <div><div class="small muted">FORM 16 — PART A</div><h3>Certificate of tax deducted at source — salary</h3></div>
      <div class="doc-form-badge">PRACTICE<br>CERTIFICATE</div>
    </div>
    <div class="doc-kv-grid">
      <div><span>Certificate number</span><b>PRAC16-2025-26-0417</b></div>
      <div><span>Financial year</span><b>2025-26 (AY 2026-27)</b></div>
      <div><span>Employer / deductor</span><b>${esc(EMPLOYER.name)}</b></div>
      <div><span>TAN of employer</span><b class="mono">${esc(EMPLOYER.tan)}</b></div>
      <div><span>Employee / deductee</span><b>${esc(PERSON.name)}</b></div>
      <div><span>PAN of employee</span><b class="mono">${esc(PERSON.pan)}</b></div>
      <div><span>Address of employee</span><b>${esc(PERSON.address)}</b></div>
      <div><span>Period</span><b>01/04/2025 to 31/03/2026</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Quarter</th><th>Date of deposit</th><th>Challan / payment</th><th class="num">TDS deposited (₹)</th></tr></thead>
      <tbody>${quarters.map(([q, dt, amt]) => `<tr><td>${esc(q)}</td><td>${esc(dt)}</td><td>ITNS 281 · 200 · ${esc(EMPLOYER.tan)}</td><td class="num">${inr0(amt)}</td></tr>`).join('')}
      <tr class="doc-total"><td colspan="3"><b>Total tax deducted and deposited</b></td><td class="num"><b>${inr0(20000)}</b></td></tr></tbody>
    </table></div>
    <p class="doc-foot">Practice certificate — not a government document. In real life the employer issues Form 16 after depositing TDS and filing the quarterly statement.</p>
  </div>`;
}

function fdCertificateHtml() {
  return `<div class="doc-paper doc-fd">
    <div class="doc-bank-top">
      <div class="doc-logo">PB</div>
      <div><b>${esc(PERSON.bank)}</b><div class="small muted">${esc(PERSON.branch)}</div></div>
      <div class="doc-bank-right small">Customer copy<br>Sample certificate</div>
    </div>
    <div class="doc-bank-title">FIXED DEPOSIT INTEREST CERTIFICATE</div>
    <div class="doc-kv-grid">
      <div><span>Certificate number</span><b>FDINT/2025-26/00456</b></div>
      <div><span>Depositor</span><b>${esc(PERSON.name)}</b></div>
      <div><span>PAN</span><b class="mono">${esc(PERSON.pan)}</b></div>
      <div><span>FD account number</span><b class="mono">5010023456</b></div>
      <div><span>Date of deposit</span><b>01/04/2025</b></div>
      <div><span>Date of maturity</span><b>31/03/2026</b></div>
      <div><span>Deposit amount</span><b>₹ ${inr(FD_PRINCIPAL)}</b></div>
      <div><span>Rate of interest</span><b>${FD_RATE}.00% p.a.</b></div>
      <div><span>Tenure</span><b>12 months</b></div>
      <div><span>Interest credited</span><b>₹ ${inr(FD_INTEREST)}</b></div>
      <div><span>Interest credited to</span><b>Savings a/c ${esc(PERSON.accountNo)} on 31/03/2026</b></div>
      <div><span>TDS deducted by bank</span><b>Nil (practice sample)</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table"><thead><tr><th>Description</th><th class="num">Amount (₹)</th></tr></thead><tbody>
      <tr><td>Principal</td><td class="num">${inr0(FD_PRINCIPAL)}</td></tr>
      <tr><td>Interest for 01/04/2025 to 31/03/2026</td><td class="num">${inr0(FD_INTEREST)}</td></tr>
      <tr class="doc-total"><td><b>Maturity amount</b></td><td class="num"><b>${inr0(FD_PRINCIPAL + FD_INTEREST)}</b></td></tr>
    </tbody></table></div>
    <p class="doc-foot">Practice certificate. Interest rates, amounts and TDS shown are dummy values for learning.</p>
  </div>`;
}

function bankStatementHtml() {
  const trs = BANK_ROWS.map((r) => `<tr class="${r.kind === 'opening' ? 'doc-opening' : ''}">
    <td>${esc(r.date)}</td><td>${esc(r.particulars)}</td><td class="small muted">${esc(r.ref)}</td>
    <td class="num">${esc(r.debit)}</td><td class="num">${esc(r.credit)}</td><td class="num">${esc(r.balance)}</td></tr>`).join('');
  return `<div class="doc-paper doc-bank">
    <div class="doc-bank-top">
      <div class="doc-logo">PB</div>
      <div><b>${esc(PERSON.bank)}</b><div class="small muted">${esc(PERSON.branch)}</div></div>
      <div class="doc-bank-right small">IFSC: <b>${esc(PERSON.ifsc)}</b><br>Statement of account</div>
    </div>
    <div class="doc-bank-title">SAVINGS ACCOUNT STATEMENT — 01/04/2025 TO 31/03/2026</div>
    <div class="doc-kv-grid">
      <div><span>Account holder</span><b>${esc(PERSON.name)}</b></div>
      <div><span>Account number</span><b class="mono">${esc(PERSON.accountNo)}</b></div>
      <div><span>PAN</span><b class="mono">${esc(PERSON.pan)}</b></div>
      <div><span>Address</span><b>${esc(PERSON.address)}</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Date</th><th>Particulars</th><th>Ref</th><th class="num">Withdrawal (Dr)</th><th class="num">Deposit (Cr)</th><th class="num">Balance</th></tr></thead>
      <tbody>${trs}</tbody>
    </table></div>
    <p class="doc-foot">Practice statement with ${BANK_ROWS.length} entries. Opening balance ₹1,45,000.00; closing balance ₹${inr(BANK_ROWS[BANK_ROWS.length - 1].balanceNum)}.</p>
  </div>`;
}

// ---------------------------------------------------------------------------
// Ravi Teja — kirana shop and UPI merchant
// ---------------------------------------------------------------------------

function raviSalesHtml() {
  const rows = MONTH_ROWS.map((mo) => `<tr>
    <td>${esc(monthLabel(mo))}</td><td class="num">${inr0(120000)}</td><td class="num">${inr0(150000)}</td><td class="num">${inr0(30000)}</td><td class="num">${inr0(300000)}</td></tr>`).join('');
  return `<div class="doc-paper doc-bank">
    <div class="doc-bank-top">
      <div class="doc-logo">SK</div>
      <div><b>${esc(RAVI.biz)}</b><div class="small muted">${esc(RAVI.address)}</div></div>
      <div class="doc-bank-right small">GSTIN: <b>${esc(RAVI.gstin)}</b><br>Retail sales</div>
    </div>
    <div class="doc-bank-title">SALES SUMMARY — FY 2025-26</div>
    <div class="doc-kv-grid">
      <div><span>Proprietor</span><b>${esc(RAVI.name)}</b></div>
      <div><span>PAN</span><b class="mono">${esc(RAVI.pan)}</b></div>
      <div><span>Nature of business</span><b>Kirana and household goods — B2C</b></div>
      <div><span>Period</span><b>01/04/2025 to 31/03/2026</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Month</th><th class="num">Cash sales (₹)</th><th class="num">UPI sales (₹)</th><th class="num">Card sales (₹)</th><th class="num">Total (₹)</th></tr></thead>
      <tbody>${rows}
      <tr class="doc-total"><td><b>Total</b></td><td class="num"><b>${inr0(1440000)}</b></td><td class="num"><b>${inr0(1800000)}</b></td><td class="num"><b>${inr0(360000)}</b></td><td class="num"><b>${inr0(3600000)}</b></td></tr></tbody>
    </table></div>
    <p class="doc-foot">Practice sales summary. Daily cash book, UPI settlement and card machine statements support these monthly figures.</p>
  </div>`;
}

function raviUpiHtml() {
  const rows = MONTH_ROWS.map((mo) => `<tr>
    <td>${esc(settleDate(mo))}</td><td>${esc(monthLabel(mo))}</td><td class="num">${inr0(150000)}</td><td class="num">Nil</td><td class="num">${inr0(150000)}</td></tr>`).join('');
  return `<div class="doc-paper doc-bank">
    <div class="doc-bank-top">
      <div class="doc-logo">PB</div>
      <div><b>${esc(RAVI.bank)} · Merchant Services</b><div class="small muted">Practice UPI settlement statement</div></div>
      <div class="doc-bank-right small">Merchant: <b>${esc(RAVI.biz)}</b><br>VPA: ${esc(RAVI.vpa)}</div>
    </div>
    <div class="doc-bank-title">MERCHANT UPI SETTLEMENT STATEMENT — FY 2025-26</div>
    <div class="doc-kv-grid">
      <div><span>Merchant name</span><b>${esc(RAVI.biz)}</b></div>
      <div><span>Proprietor / PAN</span><b>${esc(RAVI.name)} · ${esc(RAVI.pan)}</b></div>
      <div><span>Settlement account</span><b class="mono">${esc(RAVI.accountNo)}</b></div>
      <div><span>IFSC</span><b class="mono">${esc(RAVI.ifsc)}</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Settlement date</th><th>Sales month</th><th class="num">UPI collections (₹)</th><th class="num">Fee (₹)</th><th class="num">Bank credit (₹)</th></tr></thead>
      <tbody>${rows}
      <tr class="doc-total"><td colspan="2"><b>Total</b></td><td class="num"><b>${inr0(1800000)}</b></td><td class="num"><b>Nil</b></td><td class="num"><b>${inr0(1800000)}</b></td></tr></tbody>
    </table></div>
    <p class="doc-foot">Practice statement. UPI collections match the UPI sales column in the sales summary. Real statements may show settlement fees, chargebacks and next-day credits.</p>
  </div>`;
}

function raviPnlHtml() {
  const rows = [
    ['Sales / turnover', 3600000, false],
    ['Purchases', 2940000, false],
  ];
  const exp = [
    ['Shop rent', 180000],
    ['Staff salaries', 240000],
    ['Electricity', 42000],
    ['Transport', 30000],
    ['Repairs and misc', 36000],
  ];
  return `<div class="doc-paper">
    <div class="doc-form-head">
      <div><div class="small muted">PROFIT &amp; LOSS WORKING — FY 2025-26</div><h3>${esc(RAVI.biz)}</h3><div class="small muted">${esc(RAVI.name)} · PAN ${esc(RAVI.pan)}</div></div>
      <div class="doc-form-badge">PRACTICE<br>WORKING</div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Particulars</th><th class="num">Amount (₹)</th></tr></thead>
      <tbody>
        ${rows.map(([l, v]) => `<tr><td>${esc(l)}</td><td class="num">${inr0(v)}</td></tr>`).join('')}
        <tr class="doc-total"><td><b>Gross profit</b></td><td class="num"><b>${inr0(660000)}</b></td></tr>
        ${exp.map(([l, v]) => `<tr><td>${esc(l)}</td><td class="num">${inr0(v)}</td></tr>`).join('')}
        <tr class="doc-total"><td><b>Total business expenses</b></td><td class="num"><b>${inr0(528000)}</b></td></tr>
        <tr class="doc-total"><td><b>Net profit</b></td><td class="num"><b>${inr0(132000)}</b></td></tr>
      </tbody>
    </table></div>
    <p class="doc-foot">Practice working. Gross profit = turnover ₹36,00,000 − purchases ₹29,40,000 = ₹6,60,000. Net profit = ₹6,60,000 − expenses ₹5,28,000 = ₹1,32,000.</p>
  </div>`;
}

// ---------------------------------------------------------------------------
// Dr. Sunitha Reddy — consultant physician
// ---------------------------------------------------------------------------

function sunithaReceiptsHtml() {
  const q = [
    ['Q1 · Apr–Jun 2025', 450000, 180000, 37500],
    ['Q2 · Jul–Sep 2025', 450000, 180000, 37500],
    ['Q3 · Oct–Dec 2025', 450000, 180000, 37500],
    ['Q4 · Jan–Mar 2026', 450000, 180000, 37500],
  ];
  const rows = q.map(([label, hosp, clinic, tds]) => `<tr><td>${esc(label)}</td><td class="num">${inr0(hosp)}</td><td class="num">${inr0(clinic)}</td><td class="num">${inr0(hosp + clinic)}</td><td class="num">${inr0(tds)}</td></tr>`).join('');
  return `<div class="doc-paper doc-bank">
    <div class="doc-bank-top">
      <div class="doc-logo">SR</div>
      <div><b>${esc(SUNITHA.clinic)}</b><div class="small muted">Professional receipts summary</div></div>
      <div class="doc-bank-right small">PAN: <b>${esc(SUNITHA.pan)}</b><br>FY 2025-26</div>
    </div>
    <div class="doc-bank-title">CONSULTATION RECEIPTS SUMMARY — FY 2025-26</div>
    <div class="doc-kv-grid">
      <div><span>Professional</span><b>${esc(SUNITHA.name)}</b></div>
      <div><span>PAN</span><b class="mono">${esc(SUNITHA.pan)}</b></div>
      <div><span>Hospital fees</span><b>${esc(SUNITHA.hospital)}</b></div>
      <div><span>Period</span><b>01/04/2025 to 31/03/2026</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Quarter</th><th class="num">Hospital fees (₹)</th><th class="num">Clinic fees (₹)</th><th class="num">Total receipts (₹)</th><th class="num">TDS by hospital (₹)</th></tr></thead>
      <tbody>${rows}
      <tr class="doc-total"><td><b>Total</b></td><td class="num"><b>${inr0(1800000)}</b></td><td class="num"><b>${inr0(720000)}</b></td><td class="num"><b>${inr0(2520000)}</b></td><td class="num"><b>${inr0(150000)}</b></td></tr></tbody>
    </table></div>
    <p class="doc-foot">Practice summary. Clinic fees include cash and UPI patient receipts. Hospital fees are supported by Form 16A and bank credits.</p>
  </div>`;
}

function sunithaForm16aHtml() {
  const quarters = [
    ['Q1 — 01/04/2025 to 30/06/2025', 450000, 37500, '07/07/2025'],
    ['Q2 — 01/07/2025 to 30/09/2025', 450000, 37500, '07/10/2025'],
    ['Q3 — 01/10/2025 to 31/12/2025', 450000, 37500, '07/01/2026'],
    ['Q4 — 01/01/2026 to 31/03/2026', 450000, 37500, '07/04/2026'],
  ];
  return `<div class="doc-paper doc-form16">
    <div class="doc-form-head">
      <div><div class="small muted">FORM 16A — TDS CERTIFICATE (NON-SALARY)</div><h3>Certificate of tax deducted at source — professional fees</h3></div>
      <div class="doc-form-badge">PRACTICE<br>CERTIFICATE</div>
    </div>
    <div class="doc-kv-grid">
      <div><span>Certificate number</span><b>PRAC16A-2025-26-2201</b></div>
      <div><span>Financial year</span><b>2025-26 (AY 2026-27)</b></div>
      <div><span>Deductor</span><b>${esc(SUNITHA.hospital)}</b></div>
      <div><span>TAN of deductor</span><b class="mono">${esc(SUNITHA.tan)}</b></div>
      <div><span>Deductee</span><b>${esc(SUNITHA.name)}</b></div>
      <div><span>PAN of deductee</span><b class="mono">${esc(SUNITHA.pan)}</b></div>
      <div><span>Section</span><b>194J — professional fees (sample)</b></div>
      <div><span>Period</span><b>01/04/2025 to 31/03/2026</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Quarter</th><th class="num">Amount paid (₹)</th><th class="num">TDS deducted (₹)</th><th>Date of deposit</th></tr></thead>
      <tbody>${quarters.map(([q, amt, tds, dt]) => `<tr><td>${esc(q)}</td><td class="num">${inr0(amt)}</td><td class="num">${inr0(tds)}</td><td>${esc(dt)}</td></tr>`).join('')}
      <tr class="doc-total"><td><b>Total</b></td><td class="num"><b>${inr0(1800000)}</b></td><td class="num"><b>${inr0(150000)}</b></td><td>—</td></tr></tbody>
    </table></div>
    <p class="doc-foot">Practice certificate — not a government document. The TDS amount is dummy practice data and must be matched with Form 26AS and AIS.</p>
  </div>`;
}

function sunithaExpensesHtml() {
  const rows = [
    ['Clinic rent', 360000],
    ['Assistant salary', 240000],
    ['Medical supplies', 180000],
    ['Equipment maintenance', 60000],
    ['Professional indemnity insurance', 30000],
    ['Professional travel', 45000],
    ['Phone and internet', 18000],
    ['Books and journals', 12000],
  ];
  return `<div class="doc-paper">
    <div class="doc-form-head">
      <div><div class="small muted">CLINIC EXPENSE STATEMENT — FY 2025-26</div><h3>${esc(SUNITHA.name)}</h3><div class="small muted">${esc(SUNITHA.clinic)}</div></div>
      <div class="doc-form-badge">PRACTICE<br>WORKING</div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Professional expense</th><th class="num">Amount (₹)</th></tr></thead>
      <tbody>
        ${rows.map(([l, v]) => `<tr><td>${esc(l)}</td><td class="num">${inr0(v)}</td></tr>`).join('')}
        <tr class="doc-total"><td><b>Total clinic expenses</b></td><td class="num"><b>${inr0(945000)}</b></td></tr>
      </tbody>
    </table></div>
    <div class="doc-netpay"><span>Gross receipts ₹${inr0(2520000)} − expenses ₹${inr0(945000)}</span><b>Net professional income ₹${inr0(1575000)}</b></div>
    <p class="doc-foot">Practice working. Only expenses incurred for the profession with bills are included. Personal and family expenses are excluded.</p>
  </div>`;
}

// ---------------------------------------------------------------------------
// Prakash Rao — B2B distributor, salary and land sale
// ---------------------------------------------------------------------------

function prakashPnlHtml() {
  const income = [
    ['Business sales', 4500000],
    ['Other business income', 50000],
  ];
  const costs = [
    ['Cost of goods sold', 3000000],
    ['Employee benefits', 400000],
    ['Other business expenses', 500000],
    ['Depreciation', 150000],
  ];
  return `<div class="doc-paper">
    <div class="doc-form-head">
      <div><div class="small muted">BUSINESS PROFIT &amp; LOSS — FY 2025-26</div><h3>${esc(PRAKASH.biz)}</h3><div class="small muted">${esc(PRAKASH.name)} · PAN ${esc(PRAKASH.pan)} · ${esc(PRAKASH.unit)}</div></div>
      <div class="doc-form-badge">PRACTICE<br>P&amp;L</div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Particulars</th><th class="num">Amount (₹)</th></tr></thead>
      <tbody>
        ${income.map(([l, v]) => `<tr><td>${esc(l)}</td><td class="num">${inr0(v)}</td></tr>`).join('')}
        <tr class="doc-total"><td><b>Total business income</b></td><td class="num"><b>${inr0(4550000)}</b></td></tr>
        ${costs.map(([l, v]) => `<tr><td>${esc(l)}</td><td class="num">${inr0(v)}</td></tr>`).join('')}
        <tr class="doc-total"><td><b>Total expenses</b></td><td class="num"><b>${inr0(4050000)}</b></td></tr>
        <tr class="doc-total"><td><b>Net business profit</b></td><td class="num"><b>${inr0(500000)}</b></td></tr>
      </tbody>
    </table></div>
    <p class="doc-foot">Practice P&amp;L. These figures feed Part A — P&amp;L of ITR-3. Salary, house property, capital gains and other income are reported in their own schedules.</p>
  </div>`;
}

function prakashLandHtml() {
  return `<div class="doc-paper">
    <div class="doc-form-head">
      <div><div class="small muted">CAPITAL GAINS WORKING — FY 2025-26</div><h3>Land sale — Plot 14, Practice Layout</h3></div>
      <div class="doc-form-badge">PRACTICE<br>SALE DEED</div>
    </div>
    <div class="doc-kv-grid">
      <div><span>Seller</span><b>${esc(PRAKASH.name)} · PAN ${esc(PRAKASH.pan)}</b></div>
      <div><span>Buyer</span><b>${esc(PRAKASH.buyer)}</b></div>
      <div><span>Date of acquisition</span><b>01/04/2018</b></div>
      <div><span>Date of sale</span><b>01/06/2025</b></div>
      <div><span>Property</span><b>Plot 14, Practice Layout, Hyderabad</b></div>
      <div><span>Holding period</span><b>More than 24 months</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Capital gains computation</th><th class="num">Amount (₹)</th></tr></thead>
      <tbody>
        <tr><td>Sale consideration</td><td class="num">${inr0(2500000)}</td></tr>
        <tr><td>Less: cost of acquisition (01/04/2018)</td><td class="num">${inr0(1200000)}</td></tr>
        <tr><td>Less: transfer expenses (brokerage and legal)</td><td class="num">${inr0(50000)}</td></tr>
        <tr class="doc-total"><td><b>Long-term capital gain</b></td><td class="num"><b>${inr0(1250000)}</b></td></tr>
      </tbody>
    </table></div>
    <p class="doc-foot">Practice working. This simple sample does not apply indexation or any exemption. Actual cost, indexation and exemption depend on the asset and current law. Report the gain in Schedule CG.</p>
  </div>`;
}

function prakashAisHtml() {
  return `<div class="doc-paper doc-bank">
    <div class="doc-bank-top">
      <div class="doc-logo">AI</div>
      <div><b>Practice AIS-style summary</b><div class="small muted">Annual information summary — dummy data</div></div>
      <div class="doc-bank-right small">PAN: <b>${esc(PRAKASH.pan)}</b><br>FY 2025-26</div>
    </div>
    <div class="doc-bank-title">AIS-STYLE ANNUAL INFORMATION SUMMARY — PRAKASH RAO</div>
    <div class="doc-kv-grid">
      <div><span>Name</span><b>${esc(PRAKASH.name)}</b></div>
      <div><span>PAN</span><b class="mono">${esc(PRAKASH.pan)}</b></div>
      <div><span>Period</span><b>01/04/2025 to 31/03/2026</b></div>
      <div><span>Type</span><b>Practice sample, not a government record</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Information category</th><th>Reported by</th><th class="num">Amount (₹)</th></tr></thead>
      <tbody>
        <tr><td>Salary</td><td>Practice Services</td><td class="num">${inr0(600000)}</td></tr>
        <tr><td>Savings bank interest</td><td>${esc(RAVI.bank)}</td><td class="num">${inr0(15000)}</td></tr>
        <tr><td>Sale of immovable property</td><td>Sub-registrar reporting (SFT)</td><td class="num">${inr0(2500000)}</td></tr>
        <tr class="doc-total"><td colspan="2"><b>Not a total income figure — reconcile each line</b></td><td class="num"><b>—</b></td></tr>
      </tbody>
    </table></div>
    <p class="doc-foot">Practice summary. AIS reports transactions, not taxable income. Match salary with Form 16, interest with the bank, and property sale with the sale deed. Check the real AIS and Form 26AS before filing.</p>
  </div>`;
}

// ---------------------------------------------------------------------------
// Deccan Exports — imports and exports business
// ---------------------------------------------------------------------------

function deccanExportsSalesHtml() {
  const rows = [
    ['EXP-01', '15/05/2025', 'Practice Retail LLC, Dubai, UAE', 'SB-4501', 'FIRC-501', 2400000],
    ['EXP-02', '18/08/2025', 'Practice Mart Inc, New Jersey, USA', 'SB-4602', 'FIRC-602', 2000000],
    ['EXP-03', '10/11/2025', 'Practice Trading Pte Ltd, Singapore', 'SB-4703', 'FIRC-703', 2600000],
    ['EXP-04', '20/01/2026', 'Practice Home Ltd, London, UK', 'SB-4804', 'FIRC-804', 2000000],
  ];
  return `<div class="doc-paper doc-bank">
    <div class="doc-bank-top">
      <div class="doc-logo">DE</div>
      <div><b>${esc(NAVEEN.biz)}</b><div class="small muted">${esc(NAVEEN.address)}</div></div>
      <div class="doc-bank-right small">IEC: <b>${esc(NAVEEN.iec)}</b><br>LUT: ${esc(NAVEEN.lut)}</div>
    </div>
    <div class="doc-bank-title">EXPORT SALES AND SHIPMENT SUMMARY — FY 2025-26</div>
    <div class="doc-kv-grid">
      <div><span>Proprietor</span><b>${esc(NAVEEN.name)}</b></div>
      <div><span>PAN</span><b class="mono">${esc(NAVEEN.pan)}</b></div>
      <div><span>GSTIN</span><b class="mono">${esc(NAVEEN.gstin)}</b></div>
      <div><span>Period</span><b>01/04/2025 to 31/03/2026</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Invoice</th><th>Date</th><th>Foreign buyer</th><th>Shipping bill</th><th>Bank / FIRC ref</th><th class="num">FOB value (₹)</th></tr></thead>
      <tbody>${rows.map(([inv, dt, buyer, sb, firc, amt]) => `<tr><td>${esc(inv)}</td><td>${esc(dt)}</td><td>${esc(buyer)}</td><td>${esc(sb)}</td><td>${esc(firc)}</td><td class="num">${inr0(amt)}</td></tr>`).join('')}
      <tr class="doc-total"><td colspan="5"><b>Total export sales</b></td><td class="num"><b>${inr0(9000000)}</b></td></tr></tbody>
    </table></div>
    <p class="doc-foot">Practice summary. Exports are zero-rated when made under a valid LUT. Report export sales in GSTR-1 Table 6A if registered. Foreign exchange is realised through the bank; keep FIRC / bank realisation advice and shipping bills.</p>
  </div>`;
}

function deccanImportsHtml() {
  const rows = [
    ['Imported goods — 3 overseas suppliers', 'Bills of entry BOE-1001 to 1003', 3500000],
    ['Local purchases — 2 Indian suppliers', 'Purchase invoices LP-01 and LP-02', 1800000],
    ['Customs duty paid', 'Bills of entry BOE-1001 to 1003', 500000],
    ['Freight and insurance', 'Forwarder invoices FR-01 to FR-04', 400000],
    ['Port and clearing charges', 'Customs broker bills CHA-01 to CHA-04', 120000],
  ];
  return `<div class="doc-paper">
    <div class="doc-form-head">
      <div><div class="small muted">IMPORT PURCHASES, DUTY AND CLEARING — FY 2025-26</div><h3>${esc(NAVEEN.biz)}</h3><div class="small muted">${esc(NAVEEN.name)} · PAN ${esc(NAVEEN.pan)} · IEC ${esc(NAVEEN.iec)}</div></div>
      <div class="doc-form-badge">PRACTICE<br>IMPORT FILE</div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Particulars</th><th>Reference</th><th class="num">Amount (₹)</th></tr></thead>
      <tbody>${rows.map(([l, r, v]) => `<tr><td>${esc(l)}</td><td class="small muted">${esc(r)}</td><td class="num">${inr0(v)}</td></tr>`).join('')}
      <tr class="doc-total"><td colspan="2"><b>Total purchase, duty and import cost</b></td><td class="num"><b>${inr0(6320000)}</b></td></tr></tbody>
    </table></div>
    <p class="doc-foot">Practice working. Keep bills of entry, supplier invoices, freight bills and customs receipts. Import GST credit is allowed only if conditions are met and the goods are used for business; otherwise the tax cost stays in the cost of goods.</p>
  </div>`;
}

function deccanPnlHtml() {
  const expenses = [
    ['Customs duty', 500000],
    ['Freight and insurance', 400000],
    ['Port and clearing charges', 120000],
    ['Staff salaries', 600000],
    ['Rent', 240000],
    ['Bank charges', 60000],
  ];
  return `<div class="doc-paper">
    <div class="doc-form-head">
      <div><div class="small muted">PROFIT &amp; LOSS WORKING — FY 2025-26</div><h3>${esc(NAVEEN.biz)}</h3><div class="small muted">${esc(NAVEEN.name)} · PAN ${esc(NAVEEN.pan)}</div></div>
      <div class="doc-form-badge">PRACTICE<br>P&amp;L</div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Particulars</th><th class="num">Amount (₹)</th></tr></thead>
      <tbody>
        <tr><td>Export sales</td><td class="num">${inr0(9000000)}</td></tr>
        <tr><td>Less: cost of goods (imports ₹35,00,000 + local ₹18,00,000)</td><td class="num">${inr0(5300000)}</td></tr>
        <tr class="doc-total"><td><b>Gross profit</b></td><td class="num"><b>${inr0(3700000)}</b></td></tr>
        ${expenses.map(([l, v]) => `<tr><td>${esc(l)}</td><td class="num">${inr0(v)}</td></tr>`).join('')}
        <tr class="doc-total"><td><b>Total expenses</b></td><td class="num"><b>${inr0(1920000)}</b></td></tr>
        <tr class="doc-total"><td><b>Net business profit</b></td><td class="num"><b>${inr0(1780000)}</b></td></tr>
      </tbody>
    </table></div>
    <div class="doc-netpay"><span>Export sales ₹${inr0(9000000)} − total cost ₹${inr0(7220000)}</span><b>Net profit ₹${inr0(1780000)}</b></div>
    <p class="doc-foot">Practice working. This feeds Part A — P&amp;L of ITR-3. Export incentives, if any, are taxable business income. Pay advance tax during the year to avoid interest under sections 234B and 234C.</p>
  </div>`;
}

// ---------------------------------------------------------------------------
// Ramesh Kumar — restaurant worker with no payslip or TDS
// ---------------------------------------------------------------------------

function rameshSalaryHtml() {
  const rows = MONTH_ROWS.map((mo) => `<tr>
    <td>${esc(monthLabel(mo))}</td><td class="num">${inr0(100000)}</td><td class="num">${inr0(1000)}</td><td class="num">${inr0(1500)}</td><td class="num">${inr0(102500)}</td></tr>`).join('');
  return `<div class="doc-paper">
    <div class="doc-form-head">
      <div><div class="small muted">SALARY RECORD — NO PAYSLIP, NO TDS</div><h3>${esc(RAMESH.employer)}</h3><div class="small muted">Practice record for the cook — not a government form</div></div>
      <div class="doc-form-badge">PRACTICE<br>RECORD</div>
    </div>
    <div class="doc-kv-grid">
      <div><span>Employee</span><b>${esc(RAMESH.name)}</b></div>
      <div><span>PAN</span><b class="mono">${esc(RAMESH.pan)}</b></div>
      <div><span>Designation</span><b>Cook</b></div>
      <div><span>Address</span><b>${esc(RAMESH.address)}</b></div>
      <div><span>Payment mode</span><b>Cash salary; bonus and tips with salary</b></div>
      <div><span>TDS / Form 16</span><b>No TDS deducted · no payslip issued</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Month</th><th class="num">Salary (₹)</th><th class="num">Bonus (₹)</th><th class="num">Tips (₹)</th><th class="num">Total received (₹)</th></tr></thead>
      <tbody>${rows}
      <tr class="doc-total"><td><b>Total</b></td><td class="num"><b>${inr0(1200000)}</b></td><td class="num"><b>${inr0(12000)}</b></td><td class="num"><b>${inr0(18000)}</b></td><td class="num"><b>${inr0(1230000)}</b></td></tr></tbody>
    </table></div>
    <p class="doc-foot">Practice salary record signed by the employer for learning. No TDS and no payslip do not make income tax-free. Salary and employer bonus are salary income. Tips from customers may be other-source income unless paid by the employer as part of salary. Keep bank deposits and this record.</p>
  </div>`;
}

// ---------------------------------------------------------------------------
// Imran Shaikh — ride-hailing gig worker
// ---------------------------------------------------------------------------

function imranPayoutHtml() {
  const rows = MONTH_ROWS.map((mo) => `<tr>
    <td>${esc(monthLabel(mo))}</td><td class="num">${inr0(87500)}</td><td class="num">${inr0(17500)}</td><td class="num">${inr0(2500)}</td><td class="num">${inr0(72500)}</td></tr>`).join('');
  const exp = [
    ['Fuel', 240000],
    ['Vehicle maintenance', 35000],
    ['Phone and data', 12000],
    ['Insurance', 8000],
    ['Helmet and accessories', 15000],
  ];
  return `<div class="doc-paper doc-bank">
    <div class="doc-bank-top">
      <div class="doc-logo">PM</div>
      <div><b>${esc(IMRAN.platform)}</b><div class="small muted">Driver partner payout statement</div></div>
      <div class="doc-bank-right small">PAN: <b>${esc(IMRAN.pan)}</b><br>FY 2025-26</div>
    </div>
    <div class="doc-bank-title">PLATFORM PAYOUT STATEMENT — RIDE-HAILING GIG WORKER</div>
    <div class="doc-kv-grid">
      <div><span>Driver partner</span><b>${esc(IMRAN.name)}</b></div>
      <div><span>PAN</span><b class="mono">${esc(IMRAN.pan)}</b></div>
      <div><span>Vehicle</span><b>Two-wheeler · ${esc(IMRAN.vehicle)}</b></div>
      <div><span>Period</span><b>01/04/2025 to 31/03/2026</b></div>
    </div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
      <thead><tr><th>Month</th><th class="num">Gross trip fares (₹)</th><th class="num">App commission (₹)</th><th class="num">Incentives (₹)</th><th class="num">Net payout (₹)</th></tr></thead>
      <tbody>${rows}
      <tr class="doc-total"><td><b>Total</b></td><td class="num"><b>${inr0(1050000)}</b></td><td class="num"><b>${inr0(210000)}</b></td><td class="num"><b>${inr0(30000)}</b></td><td class="num"><b>${inr0(870000)}</b></td></tr></tbody>
    </table></div>
    <div class="doc-table-scroll" tabindex="0" style="margin-top:10px"><table class="doc-table">
      <thead><tr><th>Running expense for the year</th><th class="num">Amount (₹)</th></tr></thead>
      <tbody>${exp.map(([l, v]) => `<tr><td>${esc(l)}</td><td class="num">${inr0(v)}</td></tr>`).join('')}
      <tr class="doc-total"><td><b>Total running expenses</b></td><td class="num"><b>${inr0(310000)}</b></td></tr></tbody>
    </table></div>
    <div class="doc-netpay"><span>Net payout ₹${inr0(870000)} − running expenses ₹${inr0(310000)}</span><b>Net earnings ₹${inr0(560000)}</b></div>
    <p class="doc-foot">Practice statement. The platform is fictional. Keep payout statements, bank credits, fuel and repair bills, insurance and phone bills. Check AIS / Form 26AS for any TDS or TCS reported by the platform.</p>
  </div>`;
}

// ---------------------------------------------------------------------------
// Profession cards and helper blocks
// ---------------------------------------------------------------------------

function personCardHtml(p) {
  return `<button type="button" class="doc-person" data-taxpayer="${esc(p.id)}">
    <span class="doc-person-top"><b>${esc(p.name)}</b><span class="badge">${esc(p.docCount)} ${p.docCount === 1 ? 'paper' : 'papers'}</span></span>
    <span class="small muted">${esc(p.tag)} · ${esc(p.city)}</span>
    <span class="doc-person-pan mono">PAN ${esc(p.pan)}</span>
    <span class="small">${esc(p.profile)}</span>
    <span class="doc-person-tax">
      <span><b>ITR to file:</b> ${esc(p.itr || p.filing)}</span>
      <span><b>Tax paid:</b> ${esc(p.taxPaid || '—')}</span>
      <span><b>Estimate:</b> ${esc(p.taxResult || '—')}</span>
    </span>
  </button>`;
}

function profCardHtml(c) {
  const facts = c.facts.map(([k, v]) => `<tr><td class="prof-key">${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');
  return `<article class="prof-card" data-prof-id="${esc(c.id)}" data-prof-cat="${esc(c.cat)}">
    <div class="prof-top"><span class="badge">${esc(c.cat)}</span><span class="muted small">FY 2025-26 sample</span></div>
    <h3>${esc(c.title)}</h3>
    <p class="prof-who">${esc(c.who)}</p>
    <div class="prof-block"><h4>How they earn</h4><p>${esc(c.earn)}</p></div>
    <div class="doc-table-scroll" tabindex="0"><table class="doc-table prof-table"><tbody>${facts}</tbody></table></div>
    <div class="prof-block"><h4>Expenses and deductions</h4><p>${esc(c.costs)}</p></div>
    <div class="prof-block"><h4>How they file</h4><p>${esc(c.filing)}</p></div>
    <div class="prof-block prof-keep"><h4>Records to keep</h4><p>${esc(c.records)}</p></div>
    ${(c.docTaxpayer || c.sampleHref) ? `<div class="toolbar prof-actions">
      ${c.docTaxpayer ? `<button type="button" class="btn sm soft" data-doc-jump="${esc(c.docTaxpayer)}">${esc(c.docLabel || 'Open papers')}</button>` : ''}
      ${c.sampleHref ? `<a class="btn sm ghost" href="${esc(c.sampleHref)}">${esc(c.sampleLabel || 'Open sample')}</a>` : ''}
    </div>` : ''}
  </article>`;
}

export function sampleDocumentsPage() {
  const docs = [
    docPaper({
      id: 'passbook',
      taxpayer: 'meera',
      cat: 'salary',
      search: 'passbook bank account savings practice bank 1001001002 PRAC0001002 opening balance salary credit interest credit ATM UPI Meera Krishnan',
      kicker: 'Bank account proof',
      title: 'Bank passbook — first page and selected entries',
      subtitle: 'The bank proof used for GST registration and bank validation. Shows salary credits and interest credits.',
      body: passbookHtml(),
      note: 'The account number and IFSC on this passbook are the same account used in the business profile and the ITR-1 case. The ₹4,000 savings interest and ₹25,000 FD interest credits also appear in the bank statement and FD certificate.',
    }),
    docPaper({
      id: 'payslip',
      taxpayer: 'meera',
      cat: 'salary',
      search: 'payslip salary slip March 2026 gross salary basic HRA allowance EPF professional tax TDS net pay Meera Krishnan Practice Software Ltd',
      kicker: 'Salary proof',
      title: 'Salary slip (payslip) — March 2026',
      subtitle: 'Monthly pay slip with this month and year-to-date figures.',
      body: payslipHtml(),
      note: 'Year-to-date gross earnings <b>₹12,75,000</b> is the gross salary for Schedule S. Year-to-date TDS <b>₹20,000</b> is the tax deducted by the employer, also shown in Form 16 and Form 26AS. Net pay ₹97,182 is what reaches the bank — it is not the taxable salary.',
      links: '<a class="btn sm ghost" href="#training?tab=labs&lab=itr1-cases">ITR-1 case p1</a>',
    }),
    docPaper({
      id: 'tds-slip',
      taxpayer: 'meera',
      cat: 'salary',
      search: 'TDS slip Form 16 Part A certificate TDS deducted salary 20000 HYDP12345A Practice Software Ltd AAAPM1234A Form 26AS',
      kicker: 'TDS certificate',
      title: 'Form 16 — Part A (TDS slip)',
      subtitle: 'Certificate of salary tax deducted and deposited by the employer for FY 2025-26.',
      body: tdsSlipHtml(),
      note: 'Total TDS <b>₹20,000</b> goes to Schedule TDS1. Check the same amount in Form 26AS and AIS before filing. The employer TAN and employee PAN identify the deductee.',
    }),
    docPaper({
      id: 'bank-statement',
      taxpayer: 'meera',
      cat: 'salary',
      search: 'bank statement savings account statement 1001001002 salary credit savings interest 4000 ATM UPI withdrawals closing balance 1016184 Meera Krishnan',
      kicker: 'Bank statement',
      title: 'Savings account statement — 01/04/2025 to 31/03/2026',
      subtitle: 'Full year statement: salary credits, household withdrawals, savings interest and FD interest.',
      body: bankStatementHtml(),
      note: 'The credit on 31/03/2026 of <b>₹4,000</b> is savings bank interest and <b>₹25,000</b> is FD interest. In the ITR-1 case P1, the savings interest is treated as exempt within the savings interest limit; FD interest <b>₹25,000</b> goes to Schedule OS. Both credits should match AIS / Form 26AS. Monthly salary credits are ₹97,182 after deductions.',
    }),
    docPaper({
      id: 'fd-certificate',
      taxpayer: 'meera',
      cat: 'salary',
      search: 'fixed deposit FD interest certificate 25000 312500 8 percent 5010023456 maturity savings interest Schedule OS TDS Meera Krishnan',
      kicker: 'Interest certificate',
      title: 'Fixed deposit interest certificate',
      subtitle: 'Bank certificate showing principal, rate, period and interest credited for the year.',
      body: fdCertificateHtml(),
      note: 'FD interest <b>₹25,000</b> is taxable as income from other sources even when the bank credits it to your savings account or renews the deposit. Enter it in Schedule OS — deposit interest. Principal ₹3,12,500 is not income.',
    }),
    docPaper({
      id: 'ravi-sales-summary',
      taxpayer: 'ravi-teja',
      cat: 'business',
      search: 'Ravi Teja Sri Lakshmi Kirana Store kirana shop sales summary B2C cash UPI card turnover 3600000 36,00,000 AAAPT5678B',
      kicker: 'Kirana shop · sales summary',
      title: 'Kirana shop sales summary — FY 2025-26',
      subtitle: 'Month-wise cash, UPI and card sales for a small B2C retail shop.',
      body: raviSalesHtml(),
      note: 'Turnover <b>₹36,00,000</b> is the starting line of the business P&amp;L. UPI sales <b>₹18,00,000</b> must match the merchant UPI settlement statement and bank credits. Cash sales need a daily cash register. Personal household spending is not a shop expense.',
    }),
    docPaper({
      id: 'ravi-upi-statement',
      taxpayer: 'ravi-teja',
      cat: 'business',
      search: 'Ravi Teja merchant UPI settlement statement Practice Bank 1800000 18,00,000 2002002003 PRAC0001003 srilakshmikirana kirana shop',
      kicker: 'Kirana shop · UPI settlements',
      title: 'Merchant UPI settlement statement — FY 2025-26',
      subtitle: 'Month-wise UPI collections credited to the shop bank account.',
      body: raviUpiHtml(),
      note: 'UPI collections <b>₹18,00,000</b> are part of turnover, not extra income. Compare each settlement with the bank statement and the UPI sales column in the sales summary. Real statements may show fees or chargebacks.',
    }),
    docPaper({
      id: 'ravi-pnl',
      taxpayer: 'ravi-teja',
      cat: 'business',
      search: 'Ravi Teja profit and loss working kirana shop P&L purchases 2940000 rent staff electricity transport repairs net profit 132000 AAAPT5678B',
      kicker: 'Kirana shop · profit working',
      title: 'Profit and loss working — Sri Lakshmi Kirana Store',
      subtitle: 'Turnover less purchases and shop expenses to find net business profit.',
      body: raviPnlHtml(),
      note: 'Net profit <b>₹1,32,000</b> goes to the business P&amp;L in ITR-3. Expense totals in your data must match if you choose presumptive tax under section 44AD; presumptive profit must meet the scheme conditions. Check eligibility and current rules before opting.',
      links: '<a class="btn sm ghost" href="#itr-utility?sample=sample-itr3">Open ITR-3 sample</a>',
    }),
    docPaper({
      id: 'sunitha-receipts',
      taxpayer: 'sunitha-reddy',
      cat: 'profession',
      search: 'Dr Sunitha Reddy doctor consultation receipts summary hospital fees clinic fees 2520000 25,20,000 TDS 150000 1,50,000 AAAPR6789C 194J',
      kicker: 'Doctor · receipts summary',
      title: 'Consultation receipts summary — Dr. Sunitha Reddy',
      subtitle: 'Hospital professional fees with TDS and clinic consultation collections for the year.',
      body: sunithaReceiptsHtml(),
      note: 'Gross professional receipts <b>₹25,20,000</b> go to the profession P&amp;L in ITR-3. Hospital TDS <b>₹1,50,000</b> goes to Schedule TDS2 (others) and must match Form 16A and Form 26AS. Clinic patient fees are also receipts even when collected in cash or UPI.',
    }),
    docPaper({
      id: 'sunitha-form16a',
      taxpayer: 'sunitha-reddy',
      cat: 'profession',
      search: 'Dr Sunitha Reddy Form 16A TDS certificate professional fees 194J Practice Multi-Speciality Hospital HYDP67890B 150000 1,50,000 AAAPR6789C 1800000',
      kicker: 'Doctor · TDS certificate',
      title: 'Form 16A — TDS certificate on professional fees',
      subtitle: 'Certificate from the hospital showing professional fees paid and TDS deducted and deposited.',
      body: sunithaForm16aHtml(),
      note: 'TDS <b>₹1,50,000</b> is a tax credit, not an expense. Claim it in Schedule TDS2 and match it with Form 26AS and AIS. Fees paid <b>₹18,00,000</b> are part of gross receipts in the profession P&amp;L.',
    }),
    docPaper({
      id: 'sunitha-expenses',
      taxpayer: 'sunitha-reddy',
      cat: 'profession',
      search: 'Dr Sunitha Reddy clinic expense statement doctor rent assistant supplies maintenance indemnity travel phone books 945000 9,45,000 net 1575000 AAAPR6789C',
      kicker: 'Doctor · expense statement',
      title: 'Clinic expense statement — Dr. Sunitha Reddy',
      subtitle: 'Professional running costs with bills, set against gross receipts.',
      body: sunithaExpensesHtml(),
      note: 'Total clinic expenses <b>₹9,45,000</b> reduce gross receipts <b>₹25,20,000</b> to net professional income <b>₹15,75,000</b>. Claim only expenses incurred for the profession with bills. Personal Household costs and capital equipment (depreciated as per law) are treated separately.',
    }),
    docPaper({
      id: 'prakash-pnl',
      taxpayer: 'prakash-rao',
      cat: 'business',
      search: 'Prakash Rao Prakash Enterprises B2B distributor business profit and loss statement 4500000 45,00,000 cost of goods 3000000 employees 400000 other 500000 depreciation 150000 net 500000 AAAPR3456C',
      kicker: 'B2B business · profit statement',
      title: 'Business profit and loss statement — Prakash Enterprises',
      subtitle: 'B2B distribution sales, direct costs, employee cost, other expenses and depreciation.',
      body: prakashPnlHtml(),
      note: 'Net business profit <b>₹5,00,000</b> goes to Part A — P&amp;L of ITR-3. Business sales <b>₹45,00,000</b>, other business income ₹50,000, cost of goods ₹30,00,000, employee benefits ₹4,00,000, other expenses ₹5,00,000 and depreciation ₹1,50,000 must agree with the books. Salary and land sale are separate schedules.',
      links: '<a class="btn sm ghost" href="#itr-utility?sample=sample-itr3">Open ITR-3 sample</a>',
    }),
    docPaper({
      id: 'prakash-land-sale',
      taxpayer: 'prakash-rao',
      cat: 'business',
      search: 'Prakash Rao land sale capital gains working Plot 14 Practice Layout 2500000 25,00,000 cost 1200000 12,00,000 transfer expenses 50000 LTCG 1250000 12,50,000 Schedule CG',
      kicker: 'Land sale · capital gains',
      title: 'Land sale and capital gains working — Plot 14',
      subtitle: 'Sale deed figures and long-term capital gain computation.',
      body: prakashLandHtml(),
      note: 'Long-term capital gain <b>₹12,50,000</b> goes to Schedule CG in ITR-3. Purchase cost <b>₹12,00,000</b> and transfer expenses ₹50,000 are deducted from sale consideration ₹25,00,000. This simple sample ignores indexation and exemptions; check the current cost rules for the asset.',
    }),
    docPaper({
      id: 'prakash-ais-summary',
      taxpayer: 'prakash-rao',
      cat: 'business',
      search: 'Prakash Rao AIS annual information summary salary 600000 interest 15000 sale immovable property 2500000 25,00,000 AAAPR3456C SFT',
      kicker: 'B2B business · AIS check',
      title: 'AIS-style annual information summary — Prakash Rao',
      subtitle: 'Practice summary of transactions reported by employers, banks and the sub-registrar.',
      body: prakashAisHtml(),
      note: 'AIS is a transaction summary, not a tax total. Salary <b>₹6,00,000</b> goes to Schedule S, savings interest <b>₹15,000</b> to Schedule OS, and the property sale <b>₹25,00,000</b> is reconciled with the sale deed and Schedule CG. Always check the real AIS and Form 26AS before filing.',
    }),
    docPaper({
      id: 'deccan-export-sales',
      taxpayer: 'naveen-reddy',
      cat: 'business',
      search: 'Naveen Reddy Deccan Exports import export business export sales shipment summary foreign buyer shipping bill FIRC LUT 9000000 90,00,000 UAE USA Singapore UK AAAPN9012F',
      kicker: 'Imports & exports · export sales',
      title: 'Export sales and shipment summary — Deccan Exports',
      subtitle: 'Foreign buyer invoices, shipping bills and bank realisation references for the year.',
      body: deccanExportsSalesHtml(),
      note: 'Export sales <b>₹90,00,000</b> are business receipts and go to the P&amp;L. Exports under a valid LUT are zero-rated; report them in GSTR-1 Table 6A if registered. Match each foreign receipt with FIRC / bank realisation advice and the shipping bill.',
    }),
    docPaper({
      id: 'deccan-import-costs',
      taxpayer: 'naveen-reddy',
      cat: 'business',
      search: 'Naveen Reddy Deccan Exports import purchases bills of entry customs duty 500000 clearing freight insurance local purchases 6320000 63,20,000 IEC AAAPN9012F',
      kicker: 'Imports & exports · import costs',
      title: 'Import purchases, customs duty and clearing statement — Deccan Exports',
      subtitle: 'Imported goods, local purchases, customs duty, freight and port charges for the year.',
      body: deccanImportsHtml(),
      note: 'Total purchase, duty and import cost <b>₹63,20,000</b> feeds the P&amp;L: goods cost ₹53,00,000, customs duty ₹5,00,000, freight and insurance ₹4,00,000, and port and clearing ₹1,20,000. Keep bills of entry, customs receipts and supplier invoices. Check GST credit conditions before claiming import GST as input tax credit.',
    }),
    docPaper({
      id: 'deccan-pnl',
      taxpayer: 'naveen-reddy',
      cat: 'business',
      search: 'Naveen Reddy Deccan Exports profit and loss working export sales 9000000 cost 5300000 customs duty freight staff rent bank charges net profit 1780000 17,80,000 ITR-3 AAAPN9012F',
      kicker: 'Imports & exports · profit working',
      title: 'Profit and loss working — Deccan Exports',
      subtitle: 'Export sales less import cost, duty, freight and running expenses to find net business profit.',
      body: deccanPnlHtml(),
      note: 'Net business profit <b>₹17,80,000</b> goes to the P&amp;L in ITR-3. Estimated tax in the new regime is ₹1,62,240; no TDS or advance tax is shown in this sample, so interest under section 234B of ₹6,490 makes the balance <b>₹1,68,730</b>. Pay advance tax during the year to avoid that interest.',
      links: '<a class="btn sm ghost" href="#itr-utility?sample=sample-itr3">Open ITR-3 sample</a>',
    }),
    docPaper({
      id: 'ramesh-salary-record',
      taxpayer: 'ramesh-kumar',
      cat: 'salary',
      search: 'Ramesh Kumar restaurant worker no payslip no TDS cash salary 100000 1,00,000 bonus tips 2500 2,500 annual 1230000 12,30,000 cook AAAPK7890D',
      kicker: 'Restaurant worker · salary record',
      title: 'Restaurant salary record — no payslip, no TDS',
      subtitle: 'Month-wise cash salary, bonus and tips for a cook with no payslip or TDS.',
      body: rameshSalaryHtml(),
      note: 'Total receipts <b>₹12,30,000</b> include salary ₹12,00,000, bonus ₹12,000 and tips ₹18,000. No TDS and no payslip do not make income tax-free. If tips come directly from customers, they may be income from other sources; if paid by the employer as part of salary, they are salary. Report all income and keep this record signed by the employer.',
    }),
    docPaper({
      id: 'imran-payout-statement',
      taxpayer: 'imran-shaikh',
      cat: 'gig',
      search: 'Imran Shaikh gig worker Rapido Uber platform payout statement Practice Mobility gross fares 1050000 10,50,000 commission 210000 incentives 30000 payout 870000 expenses 310000 net 560000 AAAPS8901E',
      kicker: 'Gig worker · payout statement',
      title: 'Platform payout statement — ride-hailing gig worker',
      subtitle: 'Month-wise trip fares, app commission, incentives and net payout, plus running expenses.',
      body: imranPayoutHtml(),
      note: 'Gross trip fares <b>₹10,50,000</b> are business receipts. App commission ₹2,10,000 and running expenses ₹3,10,000 are costs, leaving net earnings <b>₹5,60,000</b>. Bank payout <b>₹8,70,000</b> is not the same as net income. Check AIS / 26AS for any TDS or TCS by the platform.',
    }),
  ];

  const docTotal = docs.length;
  const profTotal = PROFESSION_CASES.length;

  const guideRows = [
    ['1 · Pick a taxpayer', `${VAULT_TAXPAYERS.length} named people with papers`, 'Meera Krishnan, Ravi Teja, Dr. Sunitha Reddy, Prakash Rao, Naveen Reddy, Ramesh Kumar and Imran Shaikh.'],
    ['2 · Read the paper', `${docTotal} practice documents`, 'Passbook, payslip, TDS certificates, sales summary, UPI statement, land sale working, export and import papers, payout statement and more.'],
    ['3 · Trace the value', 'Where it comes from and where it goes', 'Each paper notes the income, TDS or expense and the ITR schedule it feeds.'],
    ['4 · Try a profession', `${profTotal} profession and income samples`, 'Business, profession, salary, gig, assets, foreign income, NGO and museum.'],
  ];

  const labRows = LAB_NAMES.map((n) => `<tr>
    <td><b>${esc(n.name)}</b></td>
    <td class="mono small">${esc(n.pan)}</td>
    <td>${esc(n.profile)}</td>
    <td><a class="btn xs ghost" href="${esc(n.href)}">${esc(n.form)}</a></td>
  </tr>`).join('');

  const taxRows = VAULT_TAXPAYERS.map((p) => `<tr>
    <td><b>${esc(p.name)}</b><br><span class="mono small">${esc(p.pan)}</span><br><span class="small muted">${esc(p.tag)}</span></td>
    <td>${esc(p.itr)}</td>
    <td>${esc(p.taxPaid)}</td>
    <td><b>${esc(p.taxResult)}</b></td>
    <td>${esc(p.taxNote)}</td>
  </tr>`).join('');

  const body = `
    <div class="training-banner" role="note"><b>TRAINING ONLY.</b> ${esc(TRAINING_BANNER.replace('TRAINING ONLY. ', ''))} These documents and profession samples use dummy names, PANs and amounts.</div>

    <section class="card doc-intro">
      <div class="card-title-row">
        <div><div class="eyebrow">Practice Vault · realistic samples</div><h2>Read the paper, then find the number</h2></div>
        <span class="badge">${VAULT_TAXPAYERS.length} named people · ${docTotal} papers · ${profTotal} profession samples</span>
      </div>
      <p class="small muted" style="margin:0 0 12px">Choose a named taxpayer below to see their realistic papers. Each paper shows where a value comes from and where the same value goes in the return. Then open the profession section to see how different people earn, what they can claim, and how they file.</p>
      <div class="doc-guide-grid">
        ${guideRows.map(([doc, value, note]) => `<div class="doc-guide-tile"><span class="small muted">${esc(doc)}</span><b>${esc(value)}</b><p class="small muted">${esc(note)}</p></div>`).join('')}
      </div>
      <div class="toolbar" style="margin-top:12px">
        <a class="btn sm soft" href="#training?tab=labs&lab=itr1-cases">Open ITR-1 case lab</a>
        <a class="btn sm ghost" href="#itr-utility?case=p1">Open case in ITR utility</a>
        <a class="btn sm ghost" href="#right-to-know">Right to Know</a>
      </div>
      <div class="inline-note warn-note" style="margin-top:12px">
        All PANs, account numbers, rates and amounts are dummy practice data. Rules and thresholds in the notes are learning points only — check the current Act, Rules and official notifications before using them in a real return.
      </div>
    </section>

    <div class="section-title-row between rtk-section-head">
      <div><div class="eyebrow">Named taxpayers</div><h2>Choose a person, then read their papers</h2></div>
      <span class="muted small">${VAULT_TAXPAYERS.length} people with full papers</span>
    </div>
    <div class="doc-people" id="vault-people" role="group" aria-label="Filter documents by taxpayer">
      <button type="button" class="doc-person active" data-taxpayer="all">
        <span class="doc-person-top"><b>All papers</b><span class="badge">${docTotal} papers</span></span>
        <span class="small muted">Show every named taxpayer</span>
        <span class="small">Use the search box below to find a paper by name, PAN, document type or amount.</span>
      </button>
      ${VAULT_TAXPAYERS.map(personCardHtml).join('')}
    </div>

    <section class="card doc-directory doc-tax-summary">
      <div class="section-title-row between" style="margin:0 0 8px">
        <div><div class="eyebrow">Filing and tax at a glance</div><h2>Which ITR to file and what tax is paid</h2></div>
        <span class="badge">${VAULT_TAXPAYERS.length} people</span>
      </div>
      <p class="small muted" style="margin:0 0 10px">New regime is assumed. Meera follows the ITR-1 case P1 figures. Other estimates use the practice calculator for AY 2026-27 with the sample figures shown, before any extra deduction. Verify with the current law and official utility before filing.</p>
      <div class="doc-table-scroll" tabindex="0"><table class="doc-table">
        <thead><tr><th>Taxpayer</th><th>ITR to file</th><th>Tax paid (TDS)</th><th>Estimated tax / result</th><th>Basis</th></tr></thead>
        <tbody>${taxRows}</tbody>
      </table></div>
    </section>

    <div class="card learn-tools doc-search-box">
      <form class="learn-search" role="search">
        <span class="search-ico" aria-hidden="true">⌕</span>
        <input id="doc-search" type="search" placeholder="Search papers — try &quot;Ravi Teja&quot;, &quot;payslip&quot;, &quot;TDS&quot;, &quot;passbook&quot;, &quot;restaurant&quot;, &quot;AAAPR6789C&quot;…" aria-label="Search sample documents" autocomplete="off">
      </form>
      <div class="small muted" id="doc-count" aria-live="polite">${docTotal} sample documents shown</div>
    </div>

    <div class="doc-list" id="doc-list">
      ${docs.join('')}
    </div>
    <div class="empty" id="doc-empty" hidden><p>No sample document matches your search or taxpayer filter.</p></div>

    <section class="card doc-directory">
      <div class="section-title-row between" style="margin:0 0 8px">
        <div><div class="eyebrow">More names from the labs</div><h2>Other practice names and their details</h2></div>
        <span class="badge">${LAB_NAMES.length} more</span>
      </div>
      <p class="small muted" style="margin:0 0 10px">These names are already used in the ITR utility and practice labs. Open the link to load their sample or case. No separate paper set is shown for them on this page.</p>
      <div class="doc-table-scroll" tabindex="0"><table class="doc-table doc-directory-table">
        <thead><tr><th>Name / entity</th><th>PAN</th><th>Profile</th><th>Open</th></tr></thead>
        <tbody>${labRows}</tbody>
      </table></div>
    </section>

    <div class="section-title-row between rtk-section-head" id="profession-samples">
      <div><div class="eyebrow">Professions and income types</div><h2>How different people earn, claim and file</h2></div>
      <span class="muted small">${profTotal} samples</span>
    </div>
    <div class="inline-note" style="margin-bottom:2px">
      These are practice patterns with sample amounts for FY 2025-26. Actual ITR form, deductions, GST and audit rules depend on turnover, receipts, entity type and current law. Always check eligibility before choosing a presumptive scheme.
    </div>

    <div class="card learn-tools rtk-tools">
      <form class="learn-search" role="search">
        <span class="search-ico" aria-hidden="true">⌕</span>
        <input id="prof-search" type="search" placeholder="Search professions — try &quot;doctor&quot;, &quot;CA&quot;, &quot;lawyer&quot;, &quot;police&quot;, &quot;Rapido&quot;, &quot;B2B&quot;, &quot;foreign&quot;, &quot;NGO&quot;, &quot;museum&quot;…" aria-label="Search profession samples" autocomplete="off">
      </form>
      <div class="chip-row" id="prof-cats" role="group" aria-label="Filter profession samples by category">
        ${PROFESSION_CATEGORIES.map((c, i) => `<button type="button" class="chip${i === 0 ? ' active' : ''}" data-prof-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
      <div class="small muted" id="prof-count" aria-live="polite">${profTotal} profession samples shown</div>
    </div>

    <div class="prof-grid" id="prof-list">
      ${PROFESSION_CASES.map(profCardHtml).join('')}
    </div>
    <div class="empty" id="prof-empty" hidden><p>No profession sample matches your search or category.</p></div>`;

  return {
    html: `<div class="docs-page">${body}</div>`,
    mount(root) {
      const input = $('#doc-search', root);
      input?.closest('form')?.addEventListener('submit', (e) => e.preventDefault());
      const count = $('#doc-count', root);
      const docEmpty = $('#doc-empty', root);
      const docCards = [...root.querySelectorAll('.doc-card')];
      const personButtons = [...root.querySelectorAll('.doc-person')];
      let taxpayer = 'all';

      const paintDocs = () => {
        const q = String(input?.value || '').trim().toLowerCase();
        let shown = 0;
        docCards.forEach((card) => {
          const matchesPerson = taxpayer === 'all' || card.dataset.docTaxpayer === taxpayer;
          const hay = `${card.dataset.docSearch || ''} ${card.textContent}`.toLowerCase();
          const show = matchesPerson && (!q || hay.includes(q));
          card.hidden = !show;
          if (show) shown += 1;
        });
        personButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.taxpayer === taxpayer));
        if (docEmpty) docEmpty.hidden = shown > 0;
        if (count) {
          const person = VAULT_TAXPAYERS.find((p) => p.id === taxpayer);
          count.textContent = `${shown} of ${docCards.length} sample documents shown${person ? ` · ${person.name}` : ''}`;
        }
      };

      input?.addEventListener('input', paintDocs);
      personButtons.forEach((btn) => btn.addEventListener('click', () => {
        taxpayer = btn.dataset.taxpayer || 'all';
        paintDocs();
      }));

      const profInput = $('#prof-search', root);
      profInput?.closest('form')?.addEventListener('submit', (e) => e.preventDefault());
      const profCount = $('#prof-count', root);
      const profEmpty = $('#prof-empty', root);
      const profCards = [...root.querySelectorAll('.prof-card')];
      const profButtons = [...root.querySelectorAll('[data-prof-cat]')];
      let profCat = 'All';

      const paintProf = () => {
        const q = String(profInput?.value || '').trim().toLowerCase();
        let shown = 0;
        profCards.forEach((card) => {
          const hay = card.textContent.toLowerCase();
          const show = (profCat === 'All' || card.dataset.profCat === profCat) && (!q || hay.includes(q));
          card.hidden = !show;
          if (show) shown += 1;
        });
        profButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.profCat === profCat));
        if (profEmpty) profEmpty.hidden = shown > 0;
        if (profCount) profCount.textContent = `${shown} of ${profCards.length} profession samples shown${profCat !== 'All' ? ` · ${profCat}` : ''}`;
      };

      profInput?.addEventListener('input', paintProf);
      profButtons.forEach((btn) => btn.addEventListener('click', () => {
        profCat = btn.dataset.profCat || 'All';
        paintProf();
      }));

      $$('[data-doc-jump]', root).forEach((btn) => btn.addEventListener('click', () => {
        taxpayer = btn.dataset.docJump || 'all';
        if (input) input.value = '';
        if (profInput) profInput.value = '';
        profCat = 'All';
        paintDocs();
        paintProf();
        $('#vault-people', root)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }));
    },
  };
}
