// Sample Documents (#sample-documents): realistic practice documents for one
// fictional taxpayer, Meera Krishnan. Each document looks like the real-world
// paper it stands for and shows where a value comes from and where the same
// value goes in the ITR form. All names, PANs, account numbers and amounts are
// dummy practice values. Pure builders plus one page mount.

import { esc, $ } from '../ui.js';
import { TRAINING_BANNER } from './common.js';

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
  ifscCode: 'PRAC0001002',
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

function docPaper({ id, search, kicker, title, subtitle, body, note, links = '' }) {
  return `<article class="doc-card" data-doc-id="${esc(id)}" data-doc-search="${esc(search)}">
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
    <div class="doc-table-scroll"><table class="doc-table">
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
    <div class="doc-table-scroll"><table class="doc-table">
      <thead><tr><th>Quarter</th><th>Date of deposit</th><th>Challan / payment</th><th class="num">TDS deposited (₹)</th></tr></thead>
      <tbody>${quarters.map(([q, dt, amt]) => `<tr><td>${esc(q)}</td><td>${esc(dt)}</td><td>ITNS 281 · 200 · ${esc(EMPLOYER.tan)}</td><td class="num">${inr(amt)}</td></tr>`).join('')}
      <tr class="doc-total"><td colspan="3"><b>Total tax deducted and deposited</b></td><td class="num"><b>${inr(20000)}</b></td></tr></tbody>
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
    <div class="doc-table-scroll"><table class="doc-table"><thead><tr><th>Description</th><th class="num">Amount (₹)</th></tr></thead><tbody>
      <tr><td>Principal</td><td class="num">${inr(FD_PRINCIPAL)}</td></tr>
      <tr><td>Interest for 01/04/2025 to 31/03/2026</td><td class="num">${inr(FD_INTEREST)}</td></tr>
      <tr class="doc-total"><td><b>Maturity amount</b></td><td class="num"><b>${inr(FD_PRINCIPAL + FD_INTEREST)}</b></td></tr>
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
    <div class="doc-table-scroll"><table class="doc-table">
      <thead><tr><th>Date</th><th>Particulars</th><th>Ref</th><th class="num">Withdrawal (Dr)</th><th class="num">Deposit (Cr)</th><th class="num">Balance</th></tr></thead>
      <tbody>${trs}</tbody>
    </table></div>
    <p class="doc-foot">Practice statement with ${BANK_ROWS.length} entries. Opening balance ₹1,45,000.00; closing balance ₹${inr(BANK_ROWS[BANK_ROWS.length - 1].balanceNum)}.</p>
  </div>`;
}

export function sampleDocumentsPage() {
  const guideRows = [
    ['Salary slip', 'Gross salary 12,75,000 · TDS 20,000', 'Gross salary goes to Schedule S. TDS goes to Schedule TDS1 and must match Form 26AS / AIS.'],
    ['Form 16 — Part A', 'TDS deposited 20,000', 'Cross-check with the employer TAN, PAN and Form 26AS.'],
    ['Bank passbook', 'Account 1001001002 · IFSC PRAC0001002', 'Used as bank proof for GST registration and bank validation.'],
    ['Bank statement', 'Savings interest 4,000 · FD interest 25,000', 'Interest credits go to Schedule OS — income from other sources.'],
    ['FD interest certificate', 'Interest 25,000 on deposit 3,12,500', 'Report the full FD interest in Schedule OS even if it is credited back to the FD.'],
  ];

  const body = `
    <div class="training-banner" role="note"><b>TRAINING ONLY.</b> ${esc(TRAINING_BANNER.replace('TRAINING ONLY. ', ''))} These documents are practice samples with dummy names and numbers.</div>

    <section class="card doc-intro">
      <div class="card-title-row">
        <div><div class="eyebrow">Practice Vault · realistic samples</div><h2>Read the paper, then find the number</h2></div>
        <span class="badge">One fictional taxpayer · Meera Krishnan</span>
      </div>
      <p class="small muted" style="margin:0 0 12px">These five documents use the same fictional taxpayer so you can see where a real value comes from. Each document looks like the paper it stands for and notes where the same value goes in the ITR-1 case lab.</p>
      <div class="doc-guide-grid">
        ${guideRows.map(([doc, value, note]) => `<div class="doc-guide-tile"><span class="small muted">${esc(doc)}</span><b>${esc(value)}</b><p class="small muted">${esc(note)}</p></div>`).join('')}
      </div>
      <div class="toolbar" style="margin-top:12px">
        <a class="btn sm soft" href="#training?tab=labs&lab=itr1-cases">Open ITR-1 case lab</a>
        <a class="btn sm ghost" href="#itr-utility?case=p1">Open case in ITR utility</a>
        <a class="btn sm ghost" href="#right-to-know">Right to Know</a>
      </div>
    </section>

    <div class="card learn-tools doc-search-box">
      <form class="learn-search" role="search" onsubmit="return false">
        <span class="search-ico" aria-hidden="true">⌕</span>
        <input id="doc-search" type="search" placeholder="Search sample documents — try &quot;passbook&quot;, &quot;payslip&quot;, &quot;TDS&quot;, &quot;interest&quot;, &quot;AAAPM1234A&quot;…" aria-label="Search sample documents" autocomplete="off">
      </form>
      <div class="small muted" id="doc-count" aria-live="polite">5 sample documents shown</div>
    </div>

    <div class="doc-list" id="doc-list">
      ${docPaper({
        id: 'passbook',
        search: 'passbook bank account savings practice bank 1001001002 PRAC0001002 opening balance salary credit interest credit ATM UPI Meera Krishnan',
        kicker: 'Bank account proof',
        title: 'Bank passbook — first page and selected entries',
        subtitle: 'The bank proof used for GST registration and bank validation. Shows salary credits and interest credits.',
        body: passbookHtml(),
        note: 'The account number and IFSC on this passbook are the same account used in the business profile and the ITR-1 case. The ₹4,000 savings interest and ₹25,000 FD interest credits also appear in the bank statement and FD certificate.',
      })}
      ${docPaper({
        id: 'payslip',
        search: 'payslip salary slip salary slip March 2026 gross salary basic HRA allowance EPF professional tax TDS net pay Meera Krishnan Practice Software Ltd',
        kicker: 'Salary proof',
        title: 'Salary slip (payslip) — March 2026',
        subtitle: 'Monthly pay slip with this month and year-to-date figures.',
        body: payslipHtml(),
        note: 'Year-to-date gross earnings <b>₹12,75,000</b> is the gross salary for Schedule S. Year-to-date TDS <b>₹20,000</b> is the tax deducted by the employer, also shown in Form 16 and Form 26AS. Net pay ₹97,182 is what reaches the bank — it is not the taxable salary.',
        links: '<a class="btn sm ghost" href="#training?tab=labs&lab=itr1-cases">ITR-1 case p1</a>',
      })}
      ${docPaper({
        id: 'tds-slip',
        search: 'TDS slip Form 16 Part A certificate TDS deducted salary 20000 HYDP12345A Practice Software Ltd AAAPM1234A Form 26AS',
        kicker: 'TDS certificate',
        title: 'Form 16 — Part A (TDS slip)',
        subtitle: 'Certificate of salary tax deducted and deposited by the employer for FY 2025-26.',
        body: tdsSlipHtml(),
        note: 'Total TDS <b>₹20,000</b> goes to Schedule TDS1. Check the same amount in Form 26AS and AIS before filing. The employer TAN and employee PAN identify the deductee.',
      })}
      ${docPaper({
        id: 'bank-statement',
        search: 'bank statement savings account statement 1001001002 salary credit savings interest 4000 ATM UPI withdrawals closing balance 1016184 Meera Krishnan',
        kicker: 'Bank statement',
        title: 'Savings account statement — 01/04/2025 to 31/03/2026',
        subtitle: 'Full year statement: salary credits, household withdrawals, savings interest and FD interest.',
        body: bankStatementHtml(),
        note: 'The credit on 31/03/2026 of <b>₹4,000</b> is savings bank interest and <b>₹25,000</b> is FD interest. Both are reported in Schedule OS (income from other sources) and should match AIS / Form 26AS. Monthly salary credits are ₹97,182 after deductions.',
      })}
      ${docPaper({
        id: 'fd-certificate',
        search: 'fixed deposit FD interest certificate 25000 312500 8 percent 5010023456 maturity savings interest Schedule OS TDS Meera Krishnan',
        kicker: 'Interest certificate',
        title: 'Fixed deposit interest certificate',
        subtitle: 'Bank certificate showing principal, rate, period and interest credited for the year.',
        body: fdCertificateHtml(),
        note: 'FD interest <b>₹25,000</b> is taxable as income from other sources even when the bank credits it to your savings account or renews the deposit. Enter it in Schedule OS — deposit interest. Principal ₹3,12,500 is not income.',
      })}
    </div>`;

  return {
    html: `<div class="docs-page">${body}</div>`,
    mount(root) {
      const input = $('#doc-search', root);
      const count = $('#doc-count', root);
      const cards = [...root.querySelectorAll('.doc-card')];
      const paint = () => {
        const q = String(input?.value || '').trim().toLowerCase();
        let shown = 0;
        cards.forEach((card) => {
          const hay = `${card.dataset.docSearch || ''} ${card.textContent}`.toLowerCase();
          const show = !q || hay.includes(q);
          card.hidden = !show;
          if (show) shown += 1;
        });
        if (count) count.textContent = `${shown} of ${cards.length} sample documents shown`;
      };
      input?.addEventListener('input', paint);
    },
  };
}
