// Question bank for the practice quiz. Pure data + small pure helpers so the
// answer key and scoring can be unit-tested without a browser.

import { TUTOR_PAPERS, TUTOR_QUESTIONS } from './tutor/quiz.js';

export const QUIZ_CATEGORIES = [
  'GST',
  'Income Tax',
  'TDS & TCS',
  'Payroll & Social Security',
  'Registrations',
  'Accounting',
  'Capital Gains',
  'Compliance',
];

const BASE_QUIZ_QUESTIONS = [
  // ------------------------------------------------------------------ GST
  {
    id: 'gst-goods-threshold', cat: 'GST', topicId: 'gst-registration', difficulty: 'Easy',
    q: 'A trader selling goods in a normal-category state such as Telangana must register for GST once turnover crosses:',
    options: ['₹20 lakh', '₹40 lakh', '₹1 crore', '₹1.5 crore'], answer: 1,
    explain: 'For sale of goods in normal-category states the threshold is ₹40 lakh; for services it is ₹20 lakh. Special category states have lower limits (₹20 lakh goods / ₹10 lakh services). Turnover is counted on PAN across all states.',
  },
  {
    id: 'gst-services-threshold', cat: 'GST', topicId: 'gst-registration', difficulty: 'Easy',
    q: 'A consultant providing only services in Telangana must register for GST when turnover crosses:',
    options: ['₹10 lakh', '₹20 lakh', '₹40 lakh', '₹75 lakh'], answer: 1,
    explain: 'The threshold for service providers in normal-category states is ₹20 lakh. Telangana is a normal-category state.',
  },
  {
    id: 'gst-compulsory', cat: 'GST', topicId: 'gst-registration', difficulty: 'Easy',
    q: 'Which of these makes GST registration compulsory even if turnover is below the threshold?',
    options: ['Inter-state outward supplies', 'Selling goods within the same state', 'Buying goods from a registered dealer', 'Opening a current account'], answer: 0,
    explain: 'Inter-state supply, e-commerce operators, reverse-charge taxpayers, casual and non-resident taxable persons must register regardless of turnover.',
  },
  {
    id: 'gst-part-a', cat: 'GST', topicId: 'gst-registration', difficulty: 'Easy',
    q: 'In Form GST REG-01, Part A is used to generate:',
    options: ['GSTIN', 'Temporary Reference Number (TRN)', 'ARN', 'UIN'], answer: 1,
    explain: 'Part A checks PAN, mobile and email with an OTP and issues a TRN. Completing Part B and submitting the application generates an ARN (Application Reference Number).',
  },
  {
    id: 'gst-3b-due', cat: 'GST', topicId: 'gst-returns', difficulty: 'Easy',
    q: 'For a monthly GST filer, GSTR-3B is due by:',
    options: ['7th of the next month', '11th of the next month', '20th of the next month', '25th of the next month'], answer: 2,
    explain: 'GSTR-1 (outward supplies) is due on the 11th and GSTR-3B (summary and tax payment) on the 20th of the next month for monthly filers.',
  },
  {
    id: 'gst-late-fee', cat: 'GST', topicId: 'gst-returns', difficulty: 'Medium',
    q: 'The normal late fee for filing a GST return after the due date is:',
    options: ['₹20 per day (₹10 CGST + ₹10 SGST)', '₹50 per day (₹25 CGST + ₹25 SGST)', '₹100 per day (₹50 CGST + ₹50 SGST)', '₹500 flat per return'], answer: 1,
    explain: 'Normal late fee is ₹50 per day (₹25 CGST + ₹25 SGST); nil returns attract ₹20 per day. Maximums depend on turnover (₹2,000 / ₹5,000 / ₹10,000; nil return ₹500). Late fee is paid in cash, not from ITC.',
  },
  {
    id: 'gst-composition-rate', cat: 'GST', topicId: 'gst-composition', difficulty: 'Medium',
    q: 'Under the composition scheme, a manufacturer or trader of goods with turnover up to ₹1.5 crore pays:',
    options: ['1% of turnover', '5% of turnover', '6% of turnover', '18% of turnover'], answer: 0,
    explain: 'Manufacturers and traders of goods pay 1% up to ₹1.5 crore; restaurants (not serving alcohol) pay 5%; other service providers pay 6% up to ₹50 lakh.',
  },
  {
    id: 'gst-composition-itc', cat: 'GST', topicId: 'gst-composition', difficulty: 'Easy',
    q: 'Can a composition dealer claim input tax credit?',
    options: ['Yes, full input tax credit', 'Yes, 50% of input tax credit', 'No — composition dealers cannot claim ITC', 'Only on capital goods'], answer: 2,
    explain: 'The composition scheme offers lower rates in exchange for no input tax credit. A composition dealer issues a Bill of Supply instead of a tax invoice and cannot make inter-state or e-commerce sales.',
  },
  {
    id: 'gst-eway-threshold', cat: 'GST', topicId: 'gst-e-way-bill', difficulty: 'Easy',
    q: 'An e-way bill is generally required when the consignment value exceeds:',
    options: ['₹10,000', '₹50,000', '₹1,00,000', '₹5,00,000'], answer: 1,
    explain: 'The uniform threshold is ₹50,000 for inter-state and intra-state movement of goods; many states have a higher intra-state limit of ₹1,00,000. Some goods are exempt.',
  },
  {
    id: 'gst-einvoice-threshold', cat: 'GST', topicId: 'gst-e-invoicing', difficulty: 'Medium',
    q: 'E-invoicing is mandatory for a business whose turnover crossed which amount in any year since 2017-18?',
    options: ['₹1 crore', '₹5 crore', '₹10 crore', '₹20 crore'], answer: 1,
    explain: 'E-invoicing applies where aggregate turnover on PAN crossed ₹5 crore in any financial year from 2017-18. It covers B2B supplies, exports, supplies to Government and credit / debit notes — not B2C sales.',
  },
  {
    id: 'gst-lut-validity', cat: 'GST', topicId: 'gst-exports', difficulty: 'Medium',
    q: 'A Letter of Undertaking (LUT, Form RFD-11) for zero-rated exports is valid for:',
    options: ['One month', 'One quarter', 'One financial year (1 April – 31 March)', 'Five years'], answer: 2,
    explain: 'An LUT is valid for one financial year only and must be renewed before 31 March each year. Under LUT you export without paying IGST and claim refund of accumulated input tax credit in Form RFD-01.',
  },

  // ----------------------------------------------------------- Income Tax
  {
    id: 'itr1-limit', cat: 'Income Tax', topicId: 'itr-1', difficulty: 'Easy',
    q: 'ITR-1 (SAHAJ) can be filed by a resident individual whose total income is up to:',
    options: ['₹25 lakh', '₹50 lakh', '₹1 crore', 'There is no limit'], answer: 1,
    explain: 'ITR-1 is for resident individuals (not RNOR) with total income up to ₹50 lakh, salary / pension, up to two house properties and other-source income. Income above ₹50 lakh needs ITR-2 or ITR-3.',
  },
  {
    id: 'itr1-ltcg', cat: 'Income Tax', topicId: 'itr-1', difficulty: 'Medium',
    q: 'How much long-term capital gain under Section 112A is allowed in ITR-1?',
    options: ['₹50,000', '₹1 lakh', '₹1.25 lakh', '₹2 lakh'], answer: 2,
    explain: 'ITR-1 allows LTCG u/s 112A up to ₹1.25 lakh. Any STCG, or LTCG above that limit, requires ITR-2 (or ITR-3 if there is business income).',
  },
  {
    id: 'itr1-house', cat: 'Income Tax', topicId: 'itr-1', difficulty: 'Easy',
    q: 'How many house properties can be reported in ITR-1?',
    options: ['One', 'Two', 'Three', 'Any number'], answer: 1,
    explain: 'ITR-1 allows up to two house properties (with no brought-forward house property loss). More than two properties requires ITR-2.',
  },
  {
    id: 'itr3-partner', cat: 'Income Tax', topicId: 'itr-3', difficulty: 'Medium',
    q: 'A partner receiving salary, interest or commission from a partnership firm files:',
    options: ['ITR-2', 'ITR-3', 'ITR-4', 'ITR-5'], answer: 1,
    explain: 'Remuneration, interest, bonus or commission from a firm is business income for the partner, so ITR-3 applies. The firm itself files ITR-5.',
  },
  {
    id: 'itr4-44ad', cat: 'Income Tax', topicId: 'itr-4', difficulty: 'Medium',
    q: 'Under Section 44AD (presumptive business income), the higher turnover limit of ₹3 crore is available when:',
    options: ['The business is in a special category state', 'Cash receipts are more than 5% of total receipts', 'Cash receipts are 5% or less of total receipts', 'The taxpayer is an LLP'], answer: 2,
    explain: 'The presumptive limit under Sec 44AD is ₹2 crore, raised to ₹3 crore if cash receipts do not exceed 5% of total turnover / gross receipts. LLPs cannot use ITR-4.',
  },
  {
    id: 'itr4-capital-gains', cat: 'Income Tax', topicId: 'itr-4', difficulty: 'Easy',
    q: 'Which of these is NOT allowed in ITR-4 (SUGAM)?',
    options: ['Salary income', 'One house property', 'Capital gains of any kind', 'Interest income'], answer: 2,
    explain: 'Any capital gain — even a small one — makes ITR-4 unavailable; you must file ITR-2 or ITR-3. ITR-4 also allows only one house property and total income up to ₹50 lakh.',
  },
  {
    id: 'itr5-llp', cat: 'Income Tax', topicId: 'itr-5', difficulty: 'Easy',
    q: 'Which return form does a Limited Liability Partnership (LLP) file?',
    options: ['ITR-3', 'ITR-4', 'ITR-5', 'ITR-6'], answer: 2,
    explain: 'Partnership firms, LLPs, AOPs / BOIs file ITR-5. Companies file ITR-6; charitable trusts registered under Sec 12AB file ITR-7.',
  },
  {
    id: 'itr-due-july', cat: 'Income Tax', topicId: 'itr-choose', difficulty: 'Easy',
    q: 'For AY 2026-27, the due date for filing ITR-1 and ITR-2 (non-audit) is:',
    options: ['31 July 2026', '31 August 2026', '30 September 2026', '31 October 2026'], answer: 0,
    explain: 'ITR-1 / ITR-2 are due on 31 July 2026. Non-audit ITR-3, ITR-4 and ITR-5 moved to 31 August 2026; audit cases are due 31 October 2026.',
  },
  {
    id: 'itr-due-aug', cat: 'Income Tax', topicId: 'itr-4', difficulty: 'Medium',
    q: 'For AY 2026-27, a presumptive taxpayer filing ITR-4 (non-audit) must file by:',
    options: ['31 July 2026', '31 August 2026', '30 September 2026', '31 December 2026'], answer: 1,
    explain: 'For AY 2026-27 the non-audit due date for ITR-4 (and ITR-3 / ITR-5 non-audit) is 31 August 2026. The belated return deadline is 31 December 2026.',
  },
  {
    id: 'itr-late-fee', cat: 'Income Tax', topicId: 'itr-choose', difficulty: 'Easy',
    q: 'Under Section 234F, the late filing fee for a taxpayer with total income above ₹5 lakh is:',
    options: ['₹500', '₹1,000', '₹5,000', '₹10,000'], answer: 2,
    explain: 'Late fee u/s 234F is ₹5,000 if total income exceeds ₹5 lakh, and ₹1,000 if it is up to ₹5 lakh. Interest u/s 234A (1% per month) may also apply.',
  },
  {
    id: 'itr-234a', cat: 'Income Tax', topicId: 'itr-1', difficulty: 'Medium',
    q: 'Interest for default in furnishing the return or paying tax after the due date (Sec 234A) is charged at:',
    options: ['0.5% per month', '1% per month', '1.5% per month', '18% per annum'], answer: 1,
    explain: 'Sec 234A charges simple interest at 1% per month or part of a month on outstanding tax. Advance tax shortfalls attract interest under Sec 234B / 234C.',
  },
  {
    id: 'itr-u-window', cat: 'Income Tax', topicId: 'itr-u', difficulty: 'Medium',
    q: 'An ITR-U (Updated Return) can be filed within:',
    options: ['6 months of the due date', 'One year of the due date', '2 years from the end of the relevant assessment year', '5 years of the assessment year'], answer: 2,
    explain: 'ITR-U u/s 139(8A) is available for 2 years from the end of the relevant assessment year. Only one ITR-U is allowed per assessment year and it cannot be revised.',
  },
  {
    id: 'itr-u-tax', cat: 'Income Tax', topicId: 'itr-u', difficulty: 'Hard',
    q: 'If ITR-U is filed after 12 months but within 2 years from the end of the assessment year, the additional tax is:',
    options: ['10% of tax', '25% of tax plus interest', '50% of tax plus interest', '100% of tax plus interest'], answer: 2,
    explain: 'Additional tax u/s 140B is 25% of (tax + interest) if filed within 12 months from the end of the AY, and 50% if filed in the second year. It must be paid before filing ITR-U.',
  },
  {
    id: 'itr-u-refund', cat: 'Income Tax', topicId: 'itr-u', difficulty: 'Easy',
    q: 'Which of these can an ITR-U be used for?',
    options: ['Claiming a refund', 'Increasing a refund already claimed', 'Disclosing income that was missed or under-reported', 'Reducing tax already assessed'], answer: 2,
    explain: 'ITR-U can only be used to disclose missed or under-reported income (equal or higher tax liability). It cannot claim or increase a refund, reduce tax or increase a loss.',
  },

  // ------------------------------------------------------------ TDS & TCS
  {
    id: 'tan-meaning', cat: 'TDS & TCS', topicId: 'tan-registration', difficulty: 'Easy',
    q: 'TAN stands for:',
    options: ['Taxpayer Account Number', 'Tax Deduction and Collection Account Number', 'Tax Audit Number', 'Total Assessed Number'], answer: 1,
    explain: 'TAN is a 10-character Tax Deduction and Collection Account Number issued to anyone liable to deduct or collect tax at source.',
  },
  {
    id: 'tan-penalty', cat: 'TDS & TCS', topicId: 'tan-registration', difficulty: 'Medium',
    q: 'Failure to obtain a TAN, or not quoting it where required, attracts a penalty of:',
    options: ['₹1,000', '₹5,000', '₹10,000', '₹50,000'], answer: 2,
    explain: 'Section 272BB imposes a ₹10,000 penalty for failure to obtain a TAN or to quote it correctly on TDS / TCS returns, challans and certificates.',
  },
  {
    id: 'tan-quote', cat: 'TDS & TCS', topicId: 'tan-registration', difficulty: 'Easy',
    q: 'A business depositing TDS must quote which number on the TDS challan and return?',
    options: ['PAN', 'TAN', 'GSTIN', 'Aadhaar'], answer: 1,
    explain: 'PAN identifies the taxpayer; TAN identifies the deductor. TDS / TCS returns and challans are filed under TAN.',
  },
  {
    id: 'tds-challan', cat: 'TDS & TCS', topicId: 'tan-registration', difficulty: 'Easy',
    q: 'In the practice TDS module, TDS / TCS is deposited using challan:',
    options: ['ITNS 280', 'ITNS 281 (payment 200)', 'ITNS 289', 'ITNS 282'], answer: 1,
    explain: 'Challan ITNS 281 (payment 200) is used to deposit TDS / TCS payable by the taxpayer. ITNS 280 is for income tax and ITNS 289 for FAST-DS 2026.',
  },

  // --------------------------------------------- Payroll & Social Security
  {
    id: 'pf-mandatory', cat: 'Payroll & Social Security', topicId: 'pf-registration', difficulty: 'Easy',
    q: 'EPF registration is mandatory for an establishment with:',
    options: ['5 or more employees', '10 or more employees', '20 or more employees', '50 or more employees'], answer: 2,
    explain: 'PF applies to establishments employing 20 or more persons (voluntary below 20). ESI applies at 10 or more employees.',
  },
  {
    id: 'pf-share', cat: 'Payroll & Social Security', topicId: 'pf-registration', difficulty: 'Medium',
    q: 'The employer\'s 12% PF contribution is split as:',
    options: ['6% EPS + 6% EPF', '8.33% EPS + 3.67% EPF', '10% EPF + 2% EPS', '12% all to EPF'], answer: 1,
    explain: 'Employer share is 12% of basic + DA: 8.33% goes to EPS (pension scheme) and 3.67% to EPF. The employee contributes 12% to EPF.',
  },
  {
    id: 'payroll-due', cat: 'Payroll & Social Security', topicId: 'esi-registration', difficulty: 'Easy',
    q: 'PF and ESI contributions for a month must normally be deposited by:',
    options: ['7th of the next month', '10th of the next month', '15th of the next month', 'Last day of the month'], answer: 2,
    explain: 'Both PF (ECR and challan) and ESI contributions are due by the 15th of the following month.',
  },
  {
    id: 'esi-share', cat: 'Payroll & Social Security', topicId: 'esi-registration', difficulty: 'Medium',
    q: 'ESI contribution (employee + employer) is:',
    options: ['0.75% + 3.25% of gross wages', '1% + 4% of basic salary', '0.75% + 3.25% of basic + DA', '2% + 2% of gross wages'], answer: 0,
    explain: 'ESI is 4% of gross wages: employee 0.75% and employer 3.25%. Employees earning ₹176 per day or less are exempt from the employee share.',
  },
  {
    id: 'esi-ceiling', cat: 'Payroll & Social Security', topicId: 'esi-registration', difficulty: 'Easy',
    q: 'The ESI wage ceiling for coverage is:',
    options: ['₹15,000 per month', '₹21,000 per month', '₹25,000 per month', '₹30,000 per month'], answer: 1,
    explain: 'ESI covers employees earning up to ₹21,000 per month (₹25,000 for employees with disability). A proposal to raise it to ₹30,000 has not been notified.',
  },
  {
    id: 'pt-telangana', cat: 'Payroll & Social Security', topicId: 'professional-tax', difficulty: 'Medium',
    q: 'In Telangana, the monthly professional tax for an employee earning above ₹20,000 is:',
    options: ['₹100', '₹150', '₹200', '₹300'], answer: 2,
    explain: 'Telangana slabs: up to ₹15,000 nil; ₹15,001–₹20,000 — ₹150 per month; above ₹20,000 — ₹200 per month, capped at ₹2,500 per year.',
  },
  {
    id: 'pt-ptrc', cat: 'Payroll & Social Security', topicId: 'professional-tax', difficulty: 'Medium',
    q: 'Which registration is for an employer who deducts professional tax from employees\' salaries?',
    options: ['PTRC', 'PTEC', 'PTIN', 'PTAN'], answer: 0,
    explain: 'PTRC is the employer registration for deducting PT from employee salaries (monthly return in Form V by the 10th). PTEC is the enrolment for a business or self-employed person paying their own PT.',
  },

  // ------------------------------------------------------- Registrations
  {
    id: 'reg-society', cat: 'Registrations', topicId: 'society-registration', difficulty: 'Easy',
    q: 'A society must have at least how many founding members?',
    options: ['2', '5', '7', '10'], answer: 2,
    explain: 'A society needs at least 7 members (some states require more), an MoA and rules & regulations, and files its governing-body list with the Registrar of Societies every year.',
  },
  {
    id: 'reg-trust', cat: 'Registrations', topicId: 'trust-registration', difficulty: 'Easy',
    q: 'What is the minimum requirement to create a trust?',
    options: ['2 persons — settlor + trustee', '3 trustees', '5 members', '7 founding members'], answer: 0,
    explain: 'A trust needs at least 2 persons (settlor and trustee), a trust deed on stamp paper, and registration at the Sub-Registrar within whose jurisdiction the office is located.',
  },
  {
    id: 'reg-80g', cat: 'Registrations', topicId: '12a-80g', difficulty: 'Easy',
    q: 'What does 80G registration give an NGO?',
    options: ['Exemption of the NGO\'s own income', 'A deduction to donors on their donations', 'A GST registration number', 'Automatic FCRA clearance'], answer: 1,
    explain: '12A exempts the NGO\'s own income; 80G allows donors to claim a deduction (generally 50%) on donations. Both are applied for in Forms 10A / 10G and are valid for 5 years.',
  },
  {
    id: 'reg-12a-validity', cat: 'Registrations', topicId: '12a-80g', difficulty: 'Medium',
    q: 'After the provisional order, 12A / 80G registration is granted for:',
    options: ['1 year', '3 years', '5 years', 'The lifetime of the NGO'], answer: 2,
    explain: 'A provisional order is valid for 3 years and converts to final registration for 5 years. Renew before expiry; default in ITR-7 or renewal cancels the exemption.',
  },
  {
    id: 'reg-msme-micro', cat: 'Registrations', topicId: 'msme-udyam', difficulty: 'Medium',
    q: 'With effect from 1 April 2025, a Micro enterprise can have turnover up to:',
    options: ['₹5 crore', '₹10 crore', '₹50 crore', '₹100 crore'], answer: 1,
    explain: 'Revised Udyam limits (w.e.f. 01.04.2025): Micro — investment up to ₹2.5 crore and turnover up to ₹10 crore; Small — ₹25 crore / ₹100 crore; Medium — ₹125 crore / ₹500 crore. Registration is free and valid for life.',
  },
  {
    id: 'reg-dpiit', cat: 'Registrations', topicId: 'startup-india', difficulty: 'Medium',
    q: 'For DPIIT Startup India recognition, an entity must be incorporated within the last ___ and have turnover below ___ in any financial year.',
    options: ['5 years; ₹50 crore', '10 years; ₹100 crore', '10 years; ₹500 crore', '20 years; ₹100 crore'], answer: 1,
    explain: 'DPIIT recognition needs an eligible entity (Pvt Ltd, LLP or registered partnership) incorporated within the last 10 years with turnover below ₹100 crore in any financial year. Recognition is free; the 80IAC tax holiday is a separate application.',
  },
  {
    id: 'reg-llp-partners', cat: 'Registrations', topicId: 'llp', difficulty: 'Easy',
    q: 'An LLP needs at least:',
    options: ['One designated partner', 'Two designated partners, at least one resident in India', 'Seven partners', 'Ten shareholders'], answer: 1,
    explain: 'An LLP under the LLP Act, 2008 needs at least 2 designated partners, one of whom must be resident in India. It is incorporated through FiLLiP on the MCA portal and the LLP agreement is filed within 30 days.',
  },
  {
    id: 'reg-partnership-count', cat: 'Registrations', topicId: 'partnership-firm', difficulty: 'Easy',
    q: 'How many partners can a partnership firm have under the Indian Partnership Act, 1932?',
    options: ['2 to 20', '2 to 50', '7 to 50', 'Any number'], answer: 1,
    explain: 'A partnership firm can have 2 to 50 partners governed by a partnership deed. Registration is optional in Telangana but strongly advised, and partners have unlimited liability.',
  },
  {
    id: 'reg-pan-two', cat: 'Registrations', topicId: 'pan-card', difficulty: 'Easy',
    q: 'Holding more than one PAN attracts a penalty of:',
    options: ['₹500', '₹1,000', '₹5,000', '₹10,000'], answer: 3,
    explain: 'One person can hold only one PAN. Holding more than one PAN attracts a ₹10,000 penalty under Section 272B; an unlinked PAN also becomes inoperative.',
  },
  {
    id: 'reg-msme-free', cat: 'Registrations', topicId: 'msme-udyam', difficulty: 'Easy',
    q: 'Which statement about Udyam (MSME) registration is correct?',
    options: ['Free, instant and valid for life', 'Costs ₹1,000 and is valid for 5 years', 'Free but must be renewed every year', 'Costs ₹5,000 and is valid for life'], answer: 0,
    explain: 'Udyam registration is free, generates the certificate instantly, and is valid for life with no renewal. One Udyam per PAN covers all GSTINs under that PAN.',
  },

  // ----------------------------------------------------------- Accounting
  {
    id: 'acc-equation', cat: 'Accounting', topicId: 'accounting-basics', difficulty: 'Easy',
    q: 'The accounting equation is:',
    options: ['Assets = Liabilities − Capital', 'Assets = Liabilities + Capital', 'Capital = Assets + Liabilities', 'Assets = Income − Expenses'], answer: 1,
    explain: 'Assets = Liabilities + Capital (equity). Every transaction keeps this equation in balance through double entry.',
  },
  {
    id: 'acc-debit', cat: 'Accounting', topicId: 'accounting-basics', difficulty: 'Easy',
    q: 'A debit increases which of the following?',
    options: ['Liabilities and income', 'Assets and expenses', 'Capital and income', 'Liabilities and capital'], answer: 1,
    explain: 'Debits increase assets and expenses; credits increase liabilities, capital and income. Every debit has an equal credit.',
  },
  {
    id: 'acc-intra', cat: 'Accounting', topicId: 'gst-accounting', difficulty: 'Medium',
    q: 'An intra-state invoice of ₹1,00,000 attracts 18% GST. The tax split is:',
    options: ['IGST ₹18,000', 'CGST ₹9,000 + SGST ₹9,000', 'CGST ₹18,000 + SGST ₹18,000', 'CGST ₹9,000 + IGST ₹9,000'], answer: 1,
    explain: 'On an intra-state supply, 18% GST splits equally: 9% CGST (₹9,000) + 9% SGST (₹9,000), total invoice ₹1,18,000. An inter-state supply attracts IGST of 18% (₹18,000).',
  },
  {
    id: 'acc-itc-order', cat: 'Accounting', topicId: 'gst-accounting', difficulty: 'Medium',
    q: 'In GST return set-off, IGST credit is first used against:',
    options: ['SGST only', 'CGST only', 'IGST, then CGST / SGST', 'Income tax'], answer: 2,
    explain: 'IGST credit is set off first against IGST output, then against CGST and SGST. CGST credit is used against CGST then IGST; SGST credit against SGST then IGST. Late fee must be paid in cash.',
  },
];

export const QUIZ_QUESTIONS = [...BASE_QUIZ_QUESTIONS, ...TUTOR_QUESTIONS];
export const QUIZ_PAPERS = [...TUTOR_PAPERS];

// ---------------------------------------------------------------------------
// Pure helpers (unit-tested)
// ---------------------------------------------------------------------------
export function paperById(id) {
  return TUTOR_PAPERS.find((p) => p.id === id) || null;
}

export function questionsByPaper(paperId, all = QUIZ_QUESTIONS) {
  const list = Array.isArray(all) ? all : QUIZ_QUESTIONS;
  if (!paperId || !paperById(paperId)) return list.slice();
  return list.filter((q) => q.paper === paperId);
}

export function questionById(id) {
  return QUIZ_QUESTIONS.find((q) => q.id === id) || null;
}

export function questionsByCategory(category = 'All', all = QUIZ_QUESTIONS) {
  const list = Array.isArray(all) ? all : QUIZ_QUESTIONS;
  if (!category || category === 'All') return list.slice();
  return list.filter((q) => q.cat === category);
}

function toNumber(value) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '') return Number(value);
  return NaN;
}

export function isValidAnswer(q, value) {
  if (!q) return false;
  if (q.type === 'number') {
    const n = toNumber(value);
    return Number.isFinite(n) && n >= 0 && n <= 1e12;
  }
  const idx = Number(value);
  return Number.isInteger(idx) && idx >= 0 && idx < (q.options || []).length;
}

export function isAnswerCorrect(q, value) {
  if (!q) return false;
  if (q.type === 'number') {
    const n = toNumber(value);
    return Number.isFinite(n) && Math.abs(n - q.answer) <= (q.tolerance || 0);
  }
  return Number(value) === q.answer;
}

// answered: { [questionId]: { chosen: number, correct?: boolean, at?: string } }
export function quizStats(questions = QUIZ_QUESTIONS, answered = {}) {
  const list = Array.isArray(questions) ? questions : QUIZ_QUESTIONS;
  const map = answered && typeof answered === 'object' ? answered : {};
  let attempted = 0;
  let correct = 0;
  for (const q of list) {
    const a = map[q.id];
    if (!a || a.chosen === undefined || a.chosen === null || a.chosen === '') continue;
    if (!isValidAnswer(q, a.chosen)) continue;
    attempted += 1;
    if (isAnswerCorrect(q, a.chosen)) correct += 1;
  }
  const total = list.length;
  return {
    total,
    attempted,
    correct,
    wrong: attempted - correct,
    remaining: total - attempted,
    scorePct: attempted ? Math.round((correct / attempted) * 100) : 0,
    accuracyPct: attempted ? Math.round((correct / attempted) * 100) : 0,
  };
}

export function paperProgress(paperId, answered = {}) {
  const paper = paperById(paperId);
  const qs = paper ? questionsByPaper(paperId, QUIZ_QUESTIONS) : [];
  const total = qs.length;
  const map = answered && typeof answered === 'object' ? answered : {};
  let attempted = 0;
  let correct = 0;
  for (const q of qs) {
    const a = map[q.id];
    if (!a || !isValidAnswer(q, a.chosen)) continue;
    attempted += 1;
    if (isAnswerCorrect(q, a.chosen)) correct += 1;
  }
  return {
    total,
    attempted,
    correct,
    complete: total > 0 && attempted >= total,
    pct: total ? Math.round((attempted / total) * 100) : 0,
  };
}

// Records an answer in the store-shaped map and returns the new entry.
// Answering the same question again keeps the latest choice.
export function recordAnswer(answered, q, chosen, atISO = new Date().toISOString().slice(0, 10)) {
  const map = answered && typeof answered === 'object' ? answered : {};
  if (!q || !isValidAnswer(q, chosen)) return null;
  const value = q.type === 'number' ? toNumber(chosen) : Number(chosen);
  const entry = { chosen: value, correct: isAnswerCorrect(q, value), at: atISO };
  map[q.id] = entry;
  return entry;
}
