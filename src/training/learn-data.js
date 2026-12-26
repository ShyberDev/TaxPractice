// Study library for the Learning Hub.
//
// Content is general Indian tax-compliance study material. Every personal
// name, firm name, phone number, email, chat link and marketing claim has
// been removed.
// Statutory figures are learning notes only — always verify against the
// current Act, Rules and official notifications before real-world use.
//
// This file is pure data (no DOM / storage) so it can be unit-tested.

import { TUTOR_GUIDES, TUTOR_FAQ } from './tutor/guides.js';
import { GLOSSARY_TERMS, glossarySearch, glossaryByLetter, glossaryGroups, termById } from './tutor/glossary.js';

export const LEARN_CATEGORIES = [
  'GST',
  'Income Tax',
  'TDS & TCS',
  'Payroll & Social Security',
  'Registrations',
  'Accounting',
  'Capital Gains',
  'Compliance',
];

const BASE_TOPICS = [
  // -------------------------------------------------------------------------
  // GST
  // -------------------------------------------------------------------------
  {
    id: 'gst-registration',
    title: 'GST Registration',
    category: 'GST',
    level: 'Beginner',
    icon: '▣',
    readMins: 4,
    summary: 'When registration becomes mandatory, the documents needed, and how Form GST REG-01 works — Part A (TRN), Part B, ARN, approval and GSTIN.',
    practice: { tab: 'gstreg', label: 'Apply in Practice GST Registration', hint: 'Part A → Part B → submit. The practice GST officer auto-approves in 30 seconds and issues a dummy GSTIN.' },
    documents: [
      { name: 'PAN Card', note: 'Of the business or proprietor' },
      { name: 'Aadhaar', note: 'Of proprietor / partners / authorised signatory' },
      { name: 'Passport-size photograph', note: 'Of proprietor / partners / directors' },
      { name: 'Proof of business constitution', note: 'Partnership deed / Certificate of Incorporation / registration certificate' },
      { name: 'Business address proof', note: 'Latest electricity bill + rent agreement / NOC or ownership proof' },
      { name: 'Bank details', note: 'Cancelled cheque / bank statement / passbook first page' },
      { name: 'Digital Signature (DSC)', note: 'For companies and LLPs' },
      { name: 'Authorisation letter', note: 'Board resolution for the authorised signatory' },
    ],
    facts: [
      ['Sale of goods — normal states', '₹40 lakh turnover'],
      ['Sale of services — normal states', '₹20 lakh turnover'],
      ['Special category states', '₹20 lakh (goods) / ₹10 lakh (services)'],
      ['Inter-state supply, e-commerce, reverse charge, casual / NRI', 'Compulsory — no threshold'],
      ['Apply for registration', 'Within 30 days of becoming liable'],
      ['Casual / non-resident taxable person', 'At least 5 days before starting'],
      ['Bank account details', 'Within 30 days of registration or before first GSTR-1 / IFF'],
    ],
    dueDates: [],
    mistakes: [
      { mistake: 'Not registering after crossing the limit', result: 'Penalty of 10% of tax due or ₹10,000, whichever is higher' },
      { mistake: 'Deliberate evasion', result: 'Penalty of 100% of the tax due' },
      { mistake: 'Operating without registration', result: 'Loss of Input Tax Credit and possible confiscation of goods' },
    ],
    notes: [
      'Turnover is counted on PAN across all states. Telangana is a normal-category state — ₹40 lakh for goods, ₹20 lakh for services.',
      'Part A of Form GST REG-01 checks your PAN, mobile and email with an OTP and issues a Temporary Reference Number (TRN). Part B is the full application; submitting it with EVC / DSC gives an Application Reference Number (ARN).',
      'In real life a GST officer processes the application under the GST law. In this offline practice build there is no officer: a 30-second countdown auto-approves the dummy application and generates a practice GSTIN.',
    ],
  },
  {
    id: 'gst-returns',
    title: 'GST Returns & Due Dates',
    category: 'GST',
    level: 'Beginner',
    icon: '▤',
    readMins: 4,
    summary: 'GSTR-1, GSTR-3B, the QRMP scheme, GSTR-9 and the late fee, interest and cancellation consequences of missing a return.',
    practice: { tab: 'gstret', label: 'File GSTR-1 and GSTR-3B in Practice', hint: 'Sales invoices in your practice books flow into GSTR-1 (Table 12) and GSTR-3B.' },
    documents: [
      { name: 'Sales invoices', note: 'B2B and B2C for the period' },
      { name: 'Purchase invoices and expense bills', note: 'For input tax credit' },
      { name: 'Debit / credit notes', note: 'Issued or received' },
      { name: 'GSTR-2B / supplier data', note: 'For matching input tax credit' },
      { name: 'Bank statement', note: 'HSN-wise summary of sales' },
    ],
    facts: [
      ['GSTR-1 — sales (monthly)', '11th of the next month'],
      ['GSTR-1 / IFF — QRMP (quarterly)', '13th of the month after the quarter'],
      ['GSTR-3B — summary + payment (monthly)', '20th of the next month'],
      ['GSTR-3B — QRMP', '22nd of the month after the quarter (Telangana)'],
      ['PMT-06 — QRMP tax payment, months 1 & 2', '25th of the next month'],
      ['GSTR-9 / 9C — annual return', '31st December of the next financial year'],
      ['Late fee — normal return', '₹50 per day (₹25 CGST + ₹25 SGST); nil return ₹20 per day'],
      ['Maximum late fee', '₹2,000 (turnover up to ₹1.5 cr) · ₹5,000 (₹1.5–5 cr) · ₹10,000 (above ₹5 cr); nil return ₹500'],
    ],
    dueDates: [
      { what: 'GSTR-1 monthly', when: '11th of next month' },
      { what: 'GSTR-3B monthly', when: '20th of next month' },
      { what: 'GSTR-9 / 9C annual', when: '31 December after the financial year' },
      { what: 'Late payment interest', when: '18% per annum on tax paid late; 24% on wrongly claimed ITC' },
    ],
    mistakes: [
      { mistake: 'Late filing', result: 'Late fee is paid in cash — it cannot be set off against input tax credit' },
      { mistake: 'Return left unfiled for 3 years', result: 'It can never be filed — credit and tax are locked permanently' },
      { mistake: 'Continued default for 6 months', result: 'GSTIN can be suspended or cancelled' },
    ],
    notes: [
      'Late fee must be paid in cash — it cannot be set off against ITC. The portal will not let you file the next period until it is cleared.',
      'GSTR-2A shows what suppliers have reported so far; GSTR-2B is the static auto-drafted statement for the month. In the practice module you can reconcile both before taking credit in GSTR-3B.',
      'Interest on late tax payment is generally 18% per annum; wrongly claimed and utilised ITC attracts 24% per annum.',
    ],
  },
  {
    id: 'gst-composition',
    title: 'GST Composition Scheme',
    category: 'GST',
    level: 'Intermediate',
    icon: '◈',
    readMins: 3,
    summary: 'Lower rates with no input tax credit: eligibility limits, rates, CMP-02, CMP-08 and GSTR-4.',
    documents: [
      { name: 'GST registration (regular, then opt in)', note: 'File Form CMP-02 to opt for the scheme' },
      { name: 'Turnover records', note: 'To confirm eligibility under the scheme limits' },
      { name: 'Quarterly tax computation', note: 'For CMP-08' },
    ],
    facts: [
      ['Manufacturers & traders of goods', 'Turnover up to ₹1.5 crore — 1% of turnover'],
      ['Special category states (NE, Himachal, Uttarakhand)', 'Up to ₹75 lakh'],
      ['Restaurants (not serving alcohol)', '5% of turnover'],
      ['Other service providers', 'Up to ₹50 lakh — 6% of turnover'],
      ['CMP-02 — opt into the scheme', '31 March, before the financial year starts'],
      ['CMP-08 — quarterly tax payment', '18th of the month after the quarter'],
      ['GSTR-4 — annual return', '30th June following the financial year'],
    ],
    dueDates: [
      { what: 'CMP-02 (opt in)', when: '31 March before the FY' },
      { what: 'CMP-08 (quarterly tax)', when: '18th of the month after the quarter' },
      { what: 'GSTR-4 (annual return)', when: '30th June after the FY' },
    ],
    mistakes: [
      { mistake: 'CMP-08 paid late', result: '18% per annum interest on the tax paid late' },
      { mistake: 'GSTR-4 filed late', result: '₹50 per day (₹25 + ₹25), maximum ₹2,000; nil return maximum ₹500' },
      { mistake: 'CMP-08 default for two quarters', result: 'E-way bill generation is blocked until pending returns are cleared' },
    ],
    notes: [
      'No input tax credit can be claimed under the composition scheme, and a Bill of Supply is issued instead of a tax invoice.',
      'A composition dealer cannot make inter-state outward supplies or sell through e-commerce platforms.',
    ],
  },
  {
    id: 'gst-e-invoicing',
    title: 'E-Invoicing (IRN & QR Code)',
    category: 'GST',
    level: 'Intermediate',
    icon: '▥',
    readMins: 3,
    summary: 'Who must generate an Invoice Reference Number, which supplies are covered, and the 30-day reporting rule.',
    documents: [
      { name: 'GST-compliant billing software', note: 'To generate the e-invoice JSON and QR code' },
      { name: 'IRP access with 2FA', note: 'Two-factor authentication is mandatory for portal login' },
      { name: 'Correct HSN codes', note: 'At the required digit level for your turnover' },
    ],
    facts: [
      ['Applicability', 'Mandatory if turnover crossed ₹5 crore in any year since 2017-18 (counted on PAN)'],
      ['Supplies covered', 'B2B sales, exports, supplies to Government, credit / debit notes'],
      ['Not covered', 'B2C sales'],
      ['Exemptions', 'SEZ units, banks, insurance, NBFCs, GTA, passenger transport, cinema tickets'],
      ['IRN + QR code', 'Generate before issuing the invoice to the customer'],
      ['Reporting to IRP (turnover ₹10 crore+)', 'Within 30 days of the invoice date'],
    ],
    dueDates: [
      { what: 'Generate IRN + QR code', when: 'Before issuing the invoice' },
      { what: 'Report invoice to IRP (₹10 cr+ turnover)', when: 'Within 30 days of invoice date' },
    ],
    mistakes: [
      { mistake: 'No IRN / QR code on the invoice', result: 'The invoice is invalid — the buyer cannot claim input tax credit' },
      { mistake: 'Not generating an e-invoice where required', result: '₹10,000 or 100% of tax due per invoice, whichever is higher (Sec 122)' },
      { mistake: 'Incorrect e-invoice', result: '₹25,000 per invoice (Sec 122)' },
      { mistake: 'Reporting after 30 days (₹10 cr+ turnover)', result: 'The portal rejects the upload permanently — no IRN can be generated' },
    ],
    notes: [
      'E-invoicing applies to B2B supplies and specified categories; it does not apply to B2C retail invoices.',
      'An e-invoice is not a separate tax — it is the invoice reported to the Invoice Registration Portal, which returns the IRN and signed QR code.',
    ],
  },
  {
    id: 'gst-e-way-bill',
    title: 'E-Way Bill',
    category: 'GST',
    level: 'Beginner',
    icon: '⇄',
    readMins: 3,
    summary: 'When goods movement needs an e-way bill, how validity is counted, and what happens without a valid bill.',
    documents: [
      { name: 'Invoice / Bill of Supply / Delivery Challan', note: 'Must not be older than 180 days at the time of movement' },
      { name: 'GSTIN and HSN codes', note: 'Of the supplier and recipient' },
      { name: 'Transporter ID or vehicle number', note: 'Entered in Part B' },
    ],
    facts: [
      ['Required when', 'Consignment value exceeds ₹50,000 — inter-state and intra-state'],
      ['State limit', 'Many states set a higher intra-state limit of ₹1,00,000 (confirm your state)'],
      ['Regular cargo validity', '1 day per 200 km'],
      ['Over-dimensional cargo validity', '1 day per 20 km'],
      ['Validity starts from', 'Entry of Part B (vehicle details)'],
      ['Maximum extension', '360 days from generation'],
      ['Invoice age limit', 'Base invoice must not be older than 180 days'],
    ],
    dueDates: [
      { what: 'E-way bill validity (regular cargo)', when: '1 day per 200 km from Part B entry' },
      { what: 'E-way bill validity (ODC)', when: '1 day per 20 km' },
      { what: 'Maximum extension', when: '360 days from generation' },
    ],
    mistakes: [
      { mistake: 'Moving goods without a valid e-way bill', result: '₹10,000 or the tax sought to be evaded, whichever is higher (Sec 122)' },
      { mistake: 'Detention / seizure (Sec 129)', result: 'Goods and vehicle can be detained; penalty is payable within 7 days of the notice' },
      { mistake: 'Serious violation or evasion', result: 'Up to 200% of the tax payable; goods may be confiscated' },
      { mistake: 'Expired bill in transit', result: 'Treated as non-compliance — same penalty and detention risk' },
    ],
    notes: [
      'Part A carries the invoice details; Part B carries the transporter / vehicle details. Validity begins only when Part B is entered.',
      'The ₹50,000 threshold applies to the consignment value including taxable value, and is uniform across states for inter-state movement.',
    ],
  },
  {
    id: 'gst-exports',
    title: 'Exports & Refunds under GST',
    category: 'GST',
    level: 'Advanced',
    icon: '⇱',
    readMins: 4,
    summary: 'Zero-rated exports: the LUT route versus paying IGST, documents like LUT in Form RFD-11, FIRC and refund timelines.',
    practice: { tab: 'gstret', label: 'Report exports in GSTR-1', hint: 'Use GSTR-1 Table 6A for zero-rated exports in the practice GST return.' },
    documents: [
      { name: 'IEC (Import Export Code)', note: 'Mandatory before the first export' },
      { name: 'LUT in Form GST RFD-11', note: 'Filed with EVC / DSC and two independent witnesses' },
      { name: 'Export invoice', note: 'Carries the LUT ARN and the zero-rated declaration' },
      { name: 'Shipping bill', note: 'For goods, through ICEGATE' },
      { name: 'FIRC / BRC / e-FIRA', note: 'Proof of foreign-exchange realisation (for services)' },
      { name: 'GST returns', note: 'GSTR-1 Table 6A and GSTR-3B for the period' },
    ],
    facts: [
      ['Two routes', 'Under LUT (export without paying IGST, claim refund of accumulated ITC via RFD-01) or with IGST (pay IGST, refund through the shipping bill)'],
      ['LUT validity', 'One financial year only — 1 April to 31 March; renew before 31 March each year'],
      ['Export of goods after invoice', 'Within 3 months of the invoice date'],
      ['Realise foreign exchange (services)', 'Within 1 year of the invoice date'],
      ['Claim refund (Sec 54)', 'Within 2 years from the relevant date'],
      ['Report export sales', 'GSTR-1 Table 6A — "without payment of tax"'],
    ],
    dueDates: [
      { what: 'File / renew LUT (Form RFD-11)', when: 'Before first export; renew before 31 March each FY' },
      { what: 'Export the goods', when: 'Within 3 months of the invoice date' },
      { what: 'Realise foreign exchange (services)', when: 'Within 1 year of the invoice date' },
      { what: 'Claim refund', when: 'Within 2 years from the relevant date' },
    ],
    mistakes: [
      { mistake: 'No valid LUT at the time of export', result: 'IGST payable plus 18% interest on that supply' },
      { mistake: 'Goods not exported within 3 months', result: 'LUT is withdrawn — pay IGST + 18% interest within 15 days of the deadline' },
      { mistake: 'Export proceeds not realised within 1 year (services)', result: 'Pay IGST + 18% interest within 15 days after the one-year period' },
      { mistake: 'Missing zero-rated declaration on the invoice', result: 'Compliance grey zone — refund can be delayed or blocked' },
      { mistake: 'Evasion of ₹2.5 crore or more', result: 'Not eligible for LUT — must furnish a bond with a bank guarantee' },
    ],
    notes: [
      'Exports are zero-rated under Section 16 of the IGST Act: 0% GST, but input tax credit can still be claimed.',
      'File the LUT in the first week of April so no export goes out without cover. Refunds are processed only if GSTR-1 and GSTR-3B are filed.',
      '"Zero-rated" is not the same as "exempt": zero-rated supplies are taxable supplies taxed at 0%, which is why ITC remains available.',
    ],
  },

  // -------------------------------------------------------------------------
  // Income Tax
  // -------------------------------------------------------------------------
  {
    id: 'itr-1',
    title: 'ITR-1 SAHAJ',
    category: 'Income Tax',
    level: 'Beginner',
    icon: '1',
    readMins: 5,
    summary: 'The simplest return for resident salaried / pensioner individuals with total income up to ₹50 lakh, up to two house properties and limited LTCG.',
    practice: { tab: 'itax', label: 'File ITR-1 in Practice', hint: 'Register a taxpayer, choose ITR-1, compute new vs old regime, pay by challan 280 if due and e-verify.' },
    documents: [
      { name: 'PAN Card and Aadhaar', note: 'PAN must be linked with Aadhaar; name must match PAN records' },
      { name: 'Form 16 — Part A & Part B', note: 'Employer TDS details and salary breakup' },
      { name: 'Salary slips and Form 12BA', note: 'To cross-check allowances and perquisites' },
      { name: 'Form 26AS, AIS and TIS', note: 'TDS, taxes paid and income reported by third parties' },
      { name: 'Bank statements', note: 'Savings, FD and RD interest details' },
      { name: 'House property details', note: 'Rent receipts, co-owner details, home loan interest certificate (Sec 24(b))' },
      { name: 'Investment proofs', note: 'For Sec 80C, 80D, 80G and other deductions in the old regime' },
      { name: 'Capital gains statement', note: 'Only if reporting LTCG u/s 112A within the ₹1.25 lakh limit' },
    ],
    facts: [
      ['Who can file', 'Resident individual (not RNOR) with total income up to ₹50 lakh'],
      ['Income heads allowed', 'Salary / pension (including family pension), up to 2 house properties, other sources (interest, dividend), agricultural income up to ₹5,000'],
      ['Capital gains allowed', 'Only LTCG u/s 112A up to ₹1.25 lakh'],
      ['Not allowed', 'Business or professional income, foreign assets / income, director or unlisted shares, > 2 house properties, STCG, agricultural income above ₹5,000, lottery / race winnings, DTAA relief'],
      ['Family pension deduction', '1/3 or ₹25,000, whichever is lower (Sec 57(iia))'],
      ['Savings bank interest', 'Sec 80TTA exemption up to ₹10,000 (old regime); Sec 80TTB up to ₹50,000 for senior citizens'],
      ['Deduction limits (old regime)', 'Sec 80C up to ₹1,50,000 · 80CCD(1B) up to ₹50,000 · 80D health premium'],
    ],
    dueDates: [
      { what: 'Original return — Sec 139(1)', when: '31 July 2026 (AY 2026-27)' },
      { what: 'Belated return — Sec 139(4)', when: '31 December 2026' },
      { what: 'Revised return — Sec 139(5)', when: '31 March 2027' },
    ],
    mistakes: [
      { mistake: 'Filed after due date — income up to ₹5 lakh', result: '₹1,000 late fee under Sec 234F' },
      { mistake: 'Filed after due date — income above ₹5 lakh', result: '₹5,000 late fee under Sec 234F' },
      { mistake: 'Delayed tax payment', result: '1% per month interest under Sec 234A' },
      { mistake: 'Delayed advance tax', result: 'Interest under Sec 234B / 234C (when tax due after TDS exceeds ₹10,000)' },
    ],
    notes: [
      'Salaried employees and pensioners with simple income use ITR-1. Filing the wrong form can make the return defective under Sec 139(9).',
      'Verify the return after filing — through Aadhaar OTP, net banking, or by sending a signed ITR-V — and keep the acknowledgement.',
      'Mismatch with AIS / Form 26AS is a common trigger for notices: report all interest, dividend and other income.',
    ],
  },
  {
    id: 'itr-2',
    title: 'ITR-2 (Capital Gains, Property & Foreign Income)',
    category: 'Income Tax',
    level: 'Intermediate',
    icon: '2',
    readMins: 4,
    summary: 'For individuals and HUFs with capital gains, more than two house properties, foreign assets or income above ₹50 lakh — but no business income.',
    practice: { tab: 'itax', label: 'Try the Income Tax module', hint: 'The practice module files ITR-1 to ITR-4 with new vs old regime computation.' },
    documents: [
      { name: 'PAN, Aadhaar and bank details', note: 'For refund credit' },
      { name: 'Form 16 / 26AS / AIS', note: 'Salary, TDS and reported income' },
      { name: 'Capital gains statements', note: 'Broker statements, sale deeds, cost of acquisition and improvement' },
      { name: 'House property details', note: 'For all properties — rent, municipal taxes, home loan interest' },
      { name: 'Foreign asset and income records', note: 'Bank accounts, investments, signing authority, foreign tax paid' },
      { name: 'Schedule AL details', note: 'If total income exceeds ₹50 lakh' },
    ],
    facts: [
      ['Who can file', 'Resident individuals and HUFs with no business or professional income'],
      ['Capital gains', 'Any STCG, or LTCG u/s 112A above ₹1.25 lakh'],
      ['House property', 'More than two house properties, or brought-forward / current-year house property loss'],
      ['Foreign assets / income', 'Foreign bank accounts, assets, signing authority, or DTAA relief under Sec 90 / 90A / 91'],
      ['Directors / investors', 'Director in a company, or holder of unlisted equity shares at any time during the year'],
      ['Other cases', 'Agricultural income above ₹5,000, lottery / race winnings, income u/s 115BBDA / 115BBE, NRIs and RNORs'],
    ],
    dueDates: [
      { what: 'Original return — Sec 139(1)', when: '31 July 2026 (AY 2026-27, non-audit)' },
      { what: 'Belated return — Sec 139(4)', when: '31 December 2026' },
      { what: 'Revised return — Sec 139(5)', when: '31 March 2027' },
    ],
    mistakes: [
      { mistake: 'Filed after due date — income up to ₹5 lakh', result: '₹1,000 late fee under Sec 234F' },
      { mistake: 'Filed after due date — income above ₹5 lakh', result: '₹5,000 late fee under Sec 234F' },
      { mistake: 'Late filing with capital gains / house property losses', result: 'Losses cannot be carried forward' },
      { mistake: 'Delayed tax payment', result: '1% per month interest under Sec 234A; 234B / 234C for advance tax shortfall' },
    ],
    notes: [
      'ITR-2 never covers business or professional income (except partner remuneration in some cases — that needs ITR-3). Partner salary, interest, bonus or commission from a firm is filed in ITR-3.',
      'New Indian tax law (Income-tax Act, 2025, effective 1 April 2026) renumbers some sections; the practice app uses the tax-year 2026-27 codes shown in its calculators.',
    ],
  },
  {
    id: 'itr-3',
    title: 'ITR-3 (Business & Professional Income)',
    category: 'Income Tax',
    level: 'Intermediate',
    icon: '3',
    readMins: 4,
    summary: 'For individuals and HUFs running a proprietary business or profession with regular books — and for partners in a firm.',
    documents: [
      { name: 'Books of account', note: 'Profit & loss account, balance sheet, ledgers' },
      { name: 'Audit report in Form 3CA / 3CB and 3CD', note: 'Where tax audit under Sec 44AB applies' },
      { name: 'GST returns and bank statements', note: 'To reconcile turnover and receipts' },
      { name: 'Partner firm details', note: 'Share of profit, salary, interest, commission from the firm' },
      { name: 'Trading / F&O / VDA records', note: 'For intraday, derivatives and crypto disclosures' },
      { name: '26AS, AIS, Form 16 and challans', note: 'Taxes paid and TDS credit' },
    ],
    facts: [
      ['Who can file', 'Individuals and HUFs with income from a proprietary business or profession, with regular books'],
      ['Partners in a firm', 'Salary, interest, bonus, commission or remuneration from the firm is business income — ITR-3'],
      ['Professionals', 'Doctors, lawyers, consultants, architects and others not opting for presumptive taxation'],
      ['Traders', 'Intraday, F&O and other speculative / non-speculative business income'],
      ['Tax audit', 'Required under Sec 44AB where turnover / receipts cross the prescribed limits'],
      ['Also file if', 'Eligible for ITR-1, ITR-2 or ITR-4 — use the simpler form instead when it fits'],
    ],
    dueDates: [
      { what: 'Original return — non-audit (Sec 139(1))', when: '31 August 2026 (AY 2026-27)' },
      { what: 'Tax audit report — Sec 44AB', when: '30 September 2026' },
      { what: 'Original return — audit cases', when: '31 October 2026' },
      { what: 'Belated return / revised return', when: '31 December 2026 / 31 March 2027' },
    ],
    mistakes: [
      { mistake: 'Filed after due date — income up to ₹5 lakh', result: '₹1,000 late fee (Sec 234F)' },
      { mistake: 'Filed after due date — income above ₹5 lakh', result: '₹5,000 late fee (Sec 234F)' },
      { mistake: 'Tax audit report not filed on time', result: '₹0.5% of turnover or ₹1,50,000, whichever is lower (Sec 271B)' },
      { mistake: 'Late filing with business or capital losses', result: 'Losses cannot be carried forward' },
    ],
    notes: [
      'ITR-3 for AY 2026-27 adds disclosures for VDA (crypto), quarterly capital gains, intraday trading and detailed F&O reporting.',
      'A partner in a firm who also has salary or house property income still files ITR-3 because firm remuneration is business income.',
    ],
  },
  {
    id: 'itr-4',
    title: 'ITR-4 SUGAM (Presumptive Income)',
    category: 'Income Tax',
    level: 'Intermediate',
    icon: '4',
    readMins: 4,
    summary: 'Presumptive taxation for small businesses (Sec 44AD), professionals (Sec 44ADA) and transport operators (Sec 44AE), with total income up to ₹50 lakh.',
    documents: [
      { name: 'PAN, Aadhaar and bank details', note: 'Bank receipts help claim the higher presumptive limits' },
      { name: 'Gross receipts / turnover summary', note: 'To compute presumptive income at 6% / 8% (44AD), 50% (44ADA) or per vehicle (44AE)' },
      { name: 'Digital receipts record', note: 'To test whether cash receipts stay within 5% of total receipts' },
      { name: 'Form 26AS, AIS, TDS certificates', note: 'Tax credit and other income' },
      { name: 'Salary / house property details', note: 'One house property and salary are allowed alongside' },
    ],
    facts: [
      ['Who can file', 'Resident individuals, HUFs and partnership firms (not LLPs) opting for presumptive taxation'],
      ['Sec 44AD — business', 'Turnover up to ₹3 crore (₹2 crore if cash receipts exceed 5% of total receipts)'],
      ['Sec 44ADA — profession', 'Gross receipts up to ₹75 lakh (₹50 lakh if cash receipts exceed 5%)'],
      ['Sec 44AE — transport', 'Up to 10 goods vehicles at any time during the year'],
      ['Total income limit', 'Up to ₹50 lakh including salary, one house property and other sources'],
      ['Not allowed', 'Capital gains, more than one house property, foreign assets, NRIs / RNORs, LLP partners, directors or unlisted shares, brought-forward losses'],
    ],
    dueDates: [
      { what: 'Original return — non-audit (Sec 139(1))', when: '31 August 2026 (AY 2026-27)' },
      { what: 'Advance tax (presumptive scheme)', when: '15 March 2026 — a single instalment' },
      { what: 'Belated / revised return', when: '31 December 2026 / 31 March 2027' },
    ],
    mistakes: [
      { mistake: 'Filed after due date — income up to ₹5 lakh', result: '₹1,000 late fee (Sec 234F)' },
      { mistake: 'Filed after due date — income above ₹5 lakh', result: '₹5,000 late fee (Sec 234F)' },
      { mistake: 'Missed the single advance tax instalment', result: 'Interest on shortfall under Sec 234C' },
      { mistake: 'Opting out of the presumptive scheme early', result: '5-year lock-out from the scheme' },
    ],
    notes: [
      'ITR-4 allows only one house property and no capital gains of any kind — even a small capital gain moves you to ITR-2 or ITR-3.',
      'The AY 2026-27 non-audit due date for ITR-4 has moved to 31 August 2026, aligning it with other business-income returns.',
    ],
  },
  {
    id: 'itr-5',
    title: 'ITR-5 — Firms, LLPs & Other Entities',
    category: 'Income Tax',
    level: 'Intermediate',
    icon: '5',
    readMins: 3,
    summary: 'The return for partnership firms, LLPs, AOPs / BOIs, business trusts and investment funds — not companies or trusts.',
    documents: [
      { name: 'PAN of the firm / LLP', note: 'Must be the entity PAN, not a partner\'s PAN' },
      { name: 'Partnership deed / LLP agreement', note: 'And registration under Sec 184 for partner remuneration' },
      { name: 'Audit report (3CA / 3CB / 3CD)', note: 'Where audit applies (e.g. turnover above ₹1 crore)' },
      { name: 'Financial statements', note: 'Balance sheet, P&L, partner capital accounts' },
      { name: '26AS, AIS, TDS certificates and challans', note: 'Taxes paid and credits' },
      { name: 'ROC filings (LLP)', note: 'Form 8 and Form 11 filed annually' },
    ],
    facts: [
      ['Who files ITR-5', 'Partnership firms, LLPs, AOPs / BOIs, artificial juridical persons, business trusts (REITs / InvITs) and eligible investment funds'],
      ['Who does not', 'Companies file ITR-6; charitable trusts / NGOs registered under Sec 12AB file ITR-7; individuals with business file ITR-3 or ITR-4'],
      ['Partnership deed', 'Register the deed under Sec 184 to deduct partner remuneration and interest'],
      ['Tax rate (firm / LLP)', 'Flat 30% plus surcharge and cess as applicable (practice simplification)'],
    ],
    dueDates: [
      { what: 'Firm / LLP / AOP / BOI — non-audit', when: '31 August 2026' },
      { what: 'Audit cases (turnover above ₹1 crore)', when: '31 October 2026' },
      { what: 'Transfer pricing cases', when: '30 November 2026' },
      { what: 'Belated / revised return', when: '31 December 2026 / 31 March 2027' },
    ],
    mistakes: [
      { mistake: 'Filed after due date — income up to ₹5 lakh', result: '₹1,000 late fee (Sec 234F)' },
      { mistake: 'Filed after due date — income above ₹5 lakh', result: '₹5,000 late fee (Sec 234F)' },
      { mistake: 'Tax audit not filed', result: '0.5% of turnover or ₹1,50,000, whichever is lower' },
      { mistake: 'Delayed tax payment', result: '1% per month interest (Sec 234A); advance tax interest under 234B / 234C' },
    ],
    notes: [
      'LLPs are governed by the LLP Act, 2008 and file Form 8 (statement of accounts and solvency) and Form 11 (annual return) with the ROC in addition to ITR-5.',
      'ITR-5 covers all heads of income at the entity level — business, house property, capital gains and other sources.',
    ],
  },
  {
    id: 'itr-u',
    title: 'ITR-U — Updated Return u/s 139(8A)',
    category: 'Income Tax',
    level: 'Advanced',
    icon: 'U',
    readMins: 5,
    summary: 'A 2-year window to voluntarily update a past return by paying extra tax (25% or 50% additional tax) — with strict conditions.',
    practice: { tab: 'fastds', label: 'See the FAST-DS 2026 module', hint: 'Another voluntary-disclosure scheme in the practice platform, with its own declaration, tax and certificate flow.' },
    documents: [
      { name: 'PAN, Aadhaar and bank details', note: 'PAN must be active and linked with Aadhaar' },
      { name: 'Copy of original / revised return', note: 'If one was filed — to compare what needs correction' },
      { name: 'Form 26AS, AIS and TIS', note: 'For the relevant financial year' },
      { name: 'Proof of omitted / under-reported income', note: 'Bank statements, FD certificates, rent agreements, broker statements, invoices' },
      { name: 'TDS certificates (16 / 16A / 16B / 16C)', note: 'To match tax credits' },
      { name: 'Challan 280 for additional tax u/s 140B', note: 'Must be paid BEFORE filing ITR-U' },
    ],
    facts: [
      ['What it is', 'Updated Return under Sec 139(8A) — for any taxpayer who missed filing, under-reported income or made a bona fide error'],
      ['Time limit', 'Within 2 years from the end of the relevant assessment year'],
      ['Additional tax', '25% of (tax + interest) if filed within 12 months of the end of the AY; 50% if filed later (within 2 years)'],
      ['Allowed', 'Equal or higher tax liability only — never to claim or increase a refund, never to reduce tax or increase loss'],
      ['Only one', 'Only ONE ITR-U per assessment year, and it cannot be revised'],
      ['Not allowed if', 'Search u/s 132 / survey u/s 133A conducted, prosecution initiated u/s 276C / 276CC, or assessment / reassessment notice issued for that year'],
    ],
    dueDates: [
      { what: 'AY 2024-25 (FY 2023-24)', when: 'Closed for 25% window; 50% window up to 31 March 2027' },
      { what: 'AY 2025-26 (FY 2024-25)', when: '25% up to 31 March 2027 · 50% up to 31 March 2028' },
      { what: 'AY 2026-27 (FY 2025-26)', when: '25% up to 31 March 2028 · 50% up to 31 March 2029' },
      { what: 'Verification', when: 'Verify within 30 days via DSC or EVC' },
    ],
    mistakes: [
      { mistake: 'Filing ITR-U to claim a refund', result: 'Not permitted — use revised return u/s 139(5) if still within time' },
      { mistake: 'Filing without paying additional tax u/s 140B', result: 'Return treated as defective' },
      { mistake: 'Filing a second ITR-U for the same year', result: 'Only one ITR-U is allowed per assessment year and it cannot be revised' },
      { mistake: 'Not disclosing complete omitted income', result: 'Protection may not apply if the department detects further income' },
    ],
    notes: [
      'How it is computed: Additional tax = 25% or 50% of (net tax payable + interest u/s 234A / 234B / 234C). Example: tax due ₹50,000 + interest ₹10,000 = ₹60,000; 25% additional tax = ₹15,000; total ₹75,000.',
      'The 25% window runs up to 12 months after the end of the assessment year; the 50% window runs for the second year.',
      'ITR-U is voluntary compliance: penalty for under-reporting can otherwise be 50% or 200% of tax under Sec 270A.',
    ],
  },
  {
    id: 'itr-choose',
    title: 'Which ITR Form Applies? + Due Dates & Fees',
    category: 'Income Tax',
    level: 'Beginner',
    icon: '⚖',
    readMins: 4,
    summary: 'A quick comparison of ITR-1 to ITR-5 and ITR-U, plus the AY 2026-27 due dates, late fee and interest rules for individuals.',
    practice: { tab: 'itax', label: 'Open the Income Tax practice module', hint: 'Register a taxpayer and try ITR-1, ITR-2, ITR-3 or ITR-4 — with old vs new regime computation.' },
    documents: [
      { name: 'PAN and Aadhaar', note: 'Linked and active' },
      { name: 'Form 16 / 26AS / AIS', note: 'For income and TDS details' },
      { name: 'Bank and investment records', note: 'For interest, deductions and capital gains' },
      { name: 'Business / profession books', note: 'Only for ITR-3 or ITR-4 filers' },
    ],
    facts: [
      ['ITR-1 SAHAJ', 'Resident individual, income up to ₹50 lakh · salary, 2 house properties, other sources, LTCG u/s 112A up to ₹1.25 lakh'],
      ['ITR-2', 'Individuals / HUFs · capital gains, > 2 house properties, foreign assets, income > ₹50 lakh · no business income'],
      ['ITR-3', 'Individuals / HUFs · proprietary business or profession with books · partners in a firm'],
      ['ITR-4 SUGAM', 'Resident individuals / HUFs / firms (not LLP) · presumptive income u/s 44AD / 44ADA / 44AE · total income up to ₹50 lakh'],
      ['ITR-5', 'Partnership firms, LLPs, AOPs / BOIs, business trusts and eligible investment funds'],
      ['ITR-6', 'Companies (except those claiming Sec 11 exemption) — not covered in this practice build'],
      ['ITR-7', 'Trusts, NGOs, political parties and charitable institutions — not covered in this practice build'],
      ['Due dates (AY 2026-27)', '31 July 2026: ITR-1 / ITR-2 · 31 August 2026: ITR-3 / ITR-4 / ITR-5 (non-audit) · 31 October 2026: audit cases · 31 December 2026: belated · 31 March 2027: revised'],
      ['Late fee (Sec 234F)', '₹1,000 if total income is up to ₹5 lakh · ₹5,000 if above ₹5 lakh'],
      ['Interest (Sec 234A)', '1% per month on outstanding tax from the due date'],
      ['Advance tax interest', 'Sec 234B / 234C apply if tax due after TDS exceeds ₹10,000'],
    ],
    dueDates: [
      { what: 'ITR-1 and ITR-2 — original', when: '31 July 2026' },
      { what: 'ITR-3, ITR-4, ITR-5 — original (non-audit)', when: '31 August 2026' },
      { what: 'Audit cases', when: '31 October 2026' },
      { what: 'Belated return', when: '31 December 2026' },
      { what: 'Revised return', when: '31 March 2027' },
    ],
    mistakes: [
      { mistake: 'Using ITR-1 with business income, STCG or foreign assets', result: 'Return becomes defective — use ITR-2, ITR-3 or ITR-4' },
      { mistake: 'Using ITR-4 with any capital gains or more than one house property', result: 'Not allowed — file ITR-2 or ITR-3' },
      { mistake: 'Not choosing the tax regime carefully', result: 'Old regime allows Chapter VI-A deductions; new regime has lower slabs but few deductions — compare both' },
      { mistake: 'Filing after the due date', result: 'Late fee under Sec 234F, interest under 234A, and loss of carry-forward of losses' },
    ],
    notes: [
      'A filed return is only valid once verified — e-verify via Aadhaar OTP, net banking, DSC or by posting signed ITR-V to CPC Bengaluru within 30 days.',
      'The practice platform files ITR-1 to ITR-4, including the new vs old regime comparison; ITR-5, ITR-6 and ITR-7 are explained here for awareness only.',
    ],
  },

  // -------------------------------------------------------------------------
  // TDS & TCS
  // -------------------------------------------------------------------------
  {
    id: 'tan-registration',
    title: 'TAN — Tax Deduction Account Number',
    category: 'TDS & TCS',
    level: 'Beginner',
    icon: 'T',
    readMins: 3,
    summary: 'Who needs a TAN, how it differs from PAN, how to apply, and the ₹10,000 penalty for not having or quoting one.',
    practice: { tab: 'tds', label: 'Apply for TAN & file TDS in Practice', hint: 'The practice TAN officer auto-approves the application in 30 seconds; then pay challan ITNS 281 and file a quarterly statement.' },
    documents: [
      { name: 'Name and address of the deductor', note: 'Business / proprietor' },
      { name: 'PAN of the deductor', note: 'Business / proprietor — mandatory except for a government office' },
      { name: 'Proof of constitution', note: 'Incorporation certificate / partnership deed / registration' },
      { name: 'Contact details', note: 'Authorised person, email and mobile' },
      { name: 'No upload needed', note: 'Online application is filled with details — no documents are uploaded' },
    ],
    facts: [
      ['What it is', '10-character Tax Deduction and Collection Account Number'],
      ['Who needs it', 'Anyone liable to deduct TDS or collect TCS — companies, firms, employers'],
      ['Application form', 'Form 49B — online through Protean (NSDL) or at a TIN Facilitation Centre'],
      ['Cost', 'Approx. ₹65 including GST'],
      ['Processing time', 'About 7–15 working days in real life'],
      ['Where to quote', 'On all TDS / TCS returns, challans and certificates (Form 16 / 16A, now Forms 130 / 131)'],
      ['In this practice build', 'TAN application is simulated with Form 135 / 134 and the dummy TAN is auto-approved after 30 seconds'],
    ],
    dueDates: [
      { what: 'TAN application', when: 'Before the first TDS / TCS deduction or collection' },
      { what: 'Practice auto-approval', when: '30 seconds after submitting the practice application' },
    ],
    mistakes: [
      { mistake: 'Failure to obtain TAN or not quoting it where required', result: '₹10,000 penalty under Sec 272BB' },
      { mistake: 'No TAN on returns / challans', result: 'TDS / TCS returns and challans cannot be filed or paid' },
      { mistake: 'No valid TAN for deductees', result: 'Employees and vendors do not get TDS credit — refunds get delayed' },
    ],
    notes: [
      'TAN is different from PAN: PAN identifies the taxpayer; TAN identifies the person who deducts or collects tax. A business that deducts TDS quotes TAN — not PAN — on TDS returns and challans.',
      'TDS is deposited by challan ITNS 281 (payment code 200) and quarterly statements are filed in Form 138 (salary), 140 (residents), 144 (non-residents) or 143 (TCS) in this practice build.',
    ],
  },

  // -------------------------------------------------------------------------
  // Payroll & Social Security
  // -------------------------------------------------------------------------
  {
    id: 'pf-registration',
    title: 'PF (EPF) Registration & Contributions',
    category: 'Payroll & Social Security',
    level: 'Beginner',
    icon: 'P',
    readMins: 4,
    summary: 'EPF coverage at 20+ employees, the 12% employee and employer shares, EPS / EPF split, ECR and the 15th-of-next-month due date.',
    practice: { tab: 'pfesi', label: 'Run PF payroll in Practice', hint: 'Register an establishment, add employees, generate the ECR return and pay the challan.' },
    documents: [
      { name: 'PAN of the establishment and proprietor / directors', note: 'Entity PAN and signatory PAN' },
      { name: 'Certificate of incorporation / registration', note: 'And partnership deed / MoA-AoA' },
      { name: 'Address proof of the establishment', note: 'Utility bill / rent agreement' },
      { name: 'Bank details', note: 'Cancelled cheque' },
      { name: 'Employee details', note: 'List with Aadhaar, PAN, salary and date of joining' },
      { name: 'Digital Signature (DSC)', note: 'Of the authorised signatory' },
    ],
    facts: [
      ['Law', 'Employees\' Provident Funds & Miscellaneous Provisions Act, 1952'],
      ['Mandatory when', 'Establishment employs 20 or more persons (voluntary below 20)'],
      ['Employee share', '12% of basic + DA'],
      ['Employer share', '12% — 8.33% to EPS (pension) + 3.67% to EPF'],
      ['Register via', 'EPFO / Shram Suvidha portal — a UAN is generated for each employee'],
      ['Monthly deposit + ECR', 'By the 15th of the next month'],
      ['Registration', 'Within 30 days of crossing 20 employees'],
      ['Wage ceiling', 'Guide says ₹15,000 per month; the practice engine uses ₹25,000 from 17 September 2026 — see note below'],
    ],
    dueDates: [
      { what: 'Monthly PF deposit + ECR', when: 'By the 15th of the next month' },
      { what: 'Registration', when: 'Within 30 days of crossing 20 employees' },
    ],
    mistakes: [
      { mistake: 'Late deposit', result: 'Interest and damages under the EPF Act (the practice engine charges interest for late payment)' },
      { mistake: 'Not registering within 30 days of crossing 20 employees', result: 'Voluntary coverage and enforcement action can follow' },
      { mistake: 'Wrong wage ceiling used', result: 'Contribution computed on the wrong base — verify the notified ceiling' },
    ],
    notes: [
      'Ceiling conflict to remember: the public guide states the PF wage ceiling is ₹15,000 and that an increase to ₹25,000 is "under consideration but not yet notified". The practice payroll engine uses a ₹25,000 ceiling from 17 September 2026 (the higher ceiling of the Code on Social Security). Check the latest EPFO notification before running real payroll.',
      'Employer share of 12% is split as 8.33% towards EPS (pension, subject to a ceiling) and the balance 3.67% towards EPF.',
      'The ECR (Electronic Challan cum Return) lists each employee\'s UAN, wages and contributions; the challan is then paid.',
    ],
  },
  {
    id: 'esi-registration',
    title: 'ESI Registration & Contributions',
    category: 'Payroll & Social Security',
    level: 'Beginner',
    icon: 'E',
    readMins: 4,
    summary: 'ESI coverage at 10+ employees, employee 0.75% and employer 3.25% of gross wages, the ₹21,000 wage ceiling and half-yearly returns.',
    practice: { tab: 'pfesi', label: 'Run ESI payroll in Practice', hint: 'Compute the ESI contribution of a month, submit the return and pay the challan.' },
    documents: [
      { name: 'PAN of the establishment and proprietor / directors', note: 'Entity and signatory PAN' },
      { name: 'Certificate of incorporation / registration', note: 'And partnership deed / MoA-AoA' },
      { name: 'Address proof of the establishment', note: 'Utility bill / rent agreement' },
      { name: 'Bank details', note: 'Cancelled cheque' },
      { name: 'Employee details', note: 'List with Aadhaar, salary, date of joining and family details' },
      { name: 'Registration through', note: 'ESIC / Shram Suvidha portal' },
    ],
    facts: [
      ['Law', 'Employees\' State Insurance Act, 1948'],
      ['Mandatory when', '10 or more employees (20 in a few states)'],
      ['Wage ceiling', '₹21,000 per month (₹25,000 for employees with disability)'],
      ['Employee share', '0.75% of gross wages'],
      ['Employer share', '3.25% of gross wages (total 4%)'],
      ['Low-wage exemption', 'Employees earning ₹176 per day or less are exempt from their share'],
      ['Monthly ESI deposit', 'By the 15th of the next month'],
      ['Half-yearly returns', 'By 11 November (Apr–Sep) and by 11 May (Oct–Mar)'],
      ['Registration', 'Within 15 days of becoming applicable'],
    ],
    dueDates: [
      { what: 'Monthly ESI deposit', when: 'By the 15th of the next month' },
      { what: 'Half-yearly return (April–September)', when: 'By 11 November' },
      { what: 'Half-yearly return (October–March)', when: 'By 11 May' },
      { what: 'Registration', when: 'Within 15 days of becoming applicable' },
    ],
    mistakes: [
      { mistake: 'Late deposit or return', result: 'Interest and damages under the ESI Act; the practice engine adds interest for late payment' },
      { mistake: 'Deducting employee share from low-wage workers', result: 'Employees earning ₹176 per day or less are exempt from the employee share' },
      { mistake: 'Using a higher ceiling', result: 'A proposed increase to ₹30,000 is not notified — the guide and the practice engine use ₹21,000' },
    ],
    notes: [
      'ESI covers employees earning up to ₹21,000 per month (unchanged since 2017; ₹25,000 for employees with disability). A proposed increase to ₹30,000 is not yet notified.',
      'Once covered, an employee stays covered until the end of the contribution period even if salary later crosses the limit.',
      'ESI contribution is 4% of gross wages: 0.75% employee + 3.25% employer. It is computed on gross wages, not just basic + DA.',
    ],
  },
  {
    id: 'professional-tax',
    title: 'Professional Tax — Telangana',
    category: 'Payroll & Social Security',
    level: 'Beginner',
    icon: '₹',
    readMins: 3,
    summary: 'Telangana PT slabs (₹150 / ₹200 per month), PTRC and PTEC registrations, the ₹2,500 yearly cap and monthly Form V returns.',
    documents: [
      { name: 'PAN of the business / proprietor', note: '' },
      { name: 'Certificate of constitution', note: 'Incorporation / partnership deed / registration' },
      { name: 'Address proof of business', note: 'Sale deed / rent agreement / NOC' },
      { name: 'ID & address proof + photos', note: 'Of proprietor / partners / directors' },
      { name: 'Employee details', note: 'Number of employees and salary bands (for PTRC)' },
      { name: 'Bank details', note: 'Cancelled cheque' },
    ],
    facts: [
      ['Salary up to ₹15,000 per month', 'NIL professional tax'],
      ['Salary ₹15,001 – ₹20,000 per month', '₹150 per month'],
      ['Salary above ₹20,000 per month', '₹200 per month'],
      ['Maximum per year', '₹2,500 (statutory cap)'],
      ['Employer with no employees / business owner', 'PTEC — ₹2,500 per year (as enrolled)'],
      ['PTRC', 'Employer registration to deduct PT from employees\' salaries'],
      ['PTEC', 'Enrolment for the business / self-employed professional to pay their own PT'],
      ['Governing law', 'Telangana Professional Tax Act, 1987'],
    ],
    dueDates: [
      { what: 'Registration (PTRC / PTEC)', when: 'Within 30 days of becoming liable' },
      { what: 'Employer monthly payment + return (Form V)', when: '10th of every month' },
      { what: 'Self-employed / enrolled — payment before year start', when: '30 June' },
      { what: 'Enrolled after 31 May', when: 'Within 1 month of enrolment' },
    ],
    mistakes: [
      { mistake: 'Not registering within 30 days of becoming liable', result: 'Penalty and interest under the Telangana PT Act' },
      { mistake: 'Missing the monthly Form V return', result: 'Penalty for each default; every GST-registered person should hold a PTEC' },
      { mistake: 'Deducting more than ₹2,500 in a year', result: '₹2,500 is the statutory yearly cap' },
    ],
    notes: [
      'Two separate registrations: PTRC (employer deducting from employee salaries) and PTEC (business / self-employed person paying own tax). Every GST-registered person must hold a PTEC.',
      'The monthly return Form V is due on the 10th of every month for employers.',
    ],
  },

  // -------------------------------------------------------------------------
  // Registrations
  // -------------------------------------------------------------------------
  {
    id: 'pan-card',
    title: 'PAN Card',
    category: 'Registrations',
    level: 'Beginner',
    icon: 'ID',
    readMins: 3,
    summary: 'Permanent Account Number: 10 characters, Form 49A / 49AA, instant e-PAN via Aadhaar, PAN–Aadhaar linking and the one-PAN rule.',
    documents: [
      { name: 'Identity proof', note: 'Aadhaar / voter ID / passport / driving licence' },
      { name: 'Address proof', note: 'Aadhaar / utility bill / bank statement / passport' },
      { name: 'Date-of-birth proof', note: 'Birth certificate / Aadhaar / matriculation certificate' },
      { name: 'Passport-size photograph', note: 'For individuals' },
      { name: 'Entity proof', note: 'Certificate of incorporation / partnership deed / registration certificate for companies, firms and LLPs' },
      { name: 'Aadhaar number', note: 'Needed for instant e-PAN and mandatory PAN–Aadhaar linking' },
    ],
    facts: [
      ['What it is', '10-character Permanent Account Number issued by the Income Tax Department'],
      ['Application forms', 'Form 49A (residents) · Form 49AA (foreign citizens / NRIs)'],
      ['Where to apply', 'Protean (NSDL) / UTIITSL, or instant e-PAN via Aadhaar on the Income Tax portal'],
      ['Cost', 'Approx. ₹107 for an Indian address; instant e-PAN via Aadhaar is FREE'],
      ['Processing time', 'e-PAN: a few minutes · physical card: 7–15 days'],
      ['PAN–Aadhaar linking', 'Mandatory — an unlinked PAN becomes inoperative'],
      ['One PAN per person', 'A person can hold only one PAN'],
    ],
    dueDates: [
      { what: 'PAN–Aadhaar linking', when: 'Mandatory — an unlinked PAN becomes inoperative' },
      { what: 'Apply for PAN', when: 'Before filing an ITR, opening a bank / demat account or high-value transactions' },
    ],
    mistakes: [
      { mistake: 'No PAN', result: 'Higher TDS (often 20%) and blocked high-value transactions' },
      { mistake: 'PAN not linked with Aadhaar', result: 'PAN becomes inoperative — refunds and filings get blocked' },
      { mistake: 'Holding more than one PAN', result: '₹10,000 penalty under Sec 272B' },
    ],
    notes: [
      'PAN is needed for filing ITR, opening a bank or demat account, high-value transactions, property and vehicle purchases, and TDS credit.',
      'Quote the correct PAN and keep the name exactly as printed on the PAN card.',
    ],
  },
  {
    id: 'society-registration',
    title: 'Society Registration',
    category: 'Registrations',
    level: 'Intermediate',
    icon: 'S',
    readMins: 3,
    summary: 'Registering a society with the Registrar of Societies: minimum 7 members, MoA and rules, 15–30 days, and annual governing-body filing.',
    documents: [
      { name: 'Memorandum of Association (MoA)', note: 'Name, objects, office, member list' },
      { name: 'Rules & Regulations', note: 'Governance, meetings, elections, dissolution' },
      { name: 'Aadhaar + PAN of all founding members', note: 'Minimum 7 members' },
      { name: 'Passport-size photographs', note: 'Of founding members' },
      { name: 'Registered office address proof', note: 'Electricity bill / rent agreement' },
      { name: 'NOC + affidavit', note: 'NOC from property owner (if rented) and affidavit by President / Secretary' },
    ],
    facts: [
      ['Minimum members', '7 (some states require more)'],
      ['Registering authority', 'Registrar of Societies (state level)'],
      ['Registration fee', 'State-specific, generally nominal'],
      ['Processing time', '15–30 days'],
      ['Annual filing', 'List of the governing body to the Registrar every year'],
      ['Next steps', 'PAN → bank account → 12A & 80G (if charitable)'],
    ],
    dueDates: [
      { what: 'Governing body list', when: 'Every year to the Registrar' },
      { what: 'Registration processing', when: '15–30 days' },
    ],
    mistakes: [
      { mistake: 'Not filing annual returns to the Registrar', result: 'Society can be struck off and registration cancelled' },
      { mistake: 'Commercial or vague objects', result: 'Objects get rejected by the Registrar' },
      { mistake: 'No registration', result: 'No government grants and no income-tax exemption' },
      { mistake: 'No annual election of office-bearers', result: 'Violates the Rules & invites governance disputes' },
    ],
    notes: [
      'A society needs at least 7 members and must file its list of governing-body members with the Registrar every year.',
      'Charitable societies should apply for 12A and 80G after registration to get income-tax exemption and let donors claim deduction.',
    ],
  },
  {
    id: 'trust-registration',
    title: 'Trust Registration',
    category: 'Registrations',
    level: 'Intermediate',
    icon: 'TR',
    readMins: 3,
    summary: 'Creating a trust deed with at least 2 persons (settlor + trustee), registering at the Sub-Registrar and then applying for 12A / 80G.',
    documents: [
      { name: 'Trust deed', note: 'On stamp paper with objects, trustees and powers' },
      { name: 'Aadhaar + PAN of settlor and all trustees', note: '' },
      { name: 'Passport-size photographs', note: '2 each of settlor and trustees' },
      { name: 'Address proof of registered office', note: 'Electricity bill / rent agreement' },
      { name: 'NOC from property owner', note: 'If the office is on rented premises' },
      { name: 'Witness details', note: '2 witnesses with ID for deed signing' },
    ],
    facts: [
      ['Minimum persons', '2 — settlor + trustee'],
      ['Registering authority', 'Sub-Registrar Office (jurisdiction of the office)'],
      ['Stamp duty', 'State-specific — varies with corpus / property value'],
      ['Registration fee', 'Typically ₹1,000–₹5,000 (state-specific)'],
      ['Processing time', '7–15 days for a registered deed'],
      ['Next steps', 'PAN → bank account → 12A & 80G with the Income Tax Department'],
    ],
    dueDates: [
      { what: 'Trust deed registration', when: '7–15 days after submission' },
      { what: '12A / 80G application', when: 'After registration (Form 10A / 10G)' },
    ],
    mistakes: [
      { mistake: 'Unregistered trust', result: 'No legal standing — cannot open a bank account, hold property or receive grants' },
      { mistake: 'Vague objects or missing dissolution clause', result: '12A / 80G exemption gets rejected' },
      { mistake: 'No 80G', result: 'Donors get no tax deduction — harder to raise funds' },
      { mistake: 'Trustees are also beneficiaries', result: 'Charitable status is disqualified' },
    ],
    notes: [
      'For tax exemption, apply for 12A and 80G after registration. The trust deed objects must be clearly charitable and include a non-profit and dissolution clause.',
      'Stamp duty and registration fee vary by state; check the Sub-Registrar\'s office for the applicable amount.',
    ],
  },
  {
    id: '12a-80g',
    title: '12A & 80G Registration (NGO Tax Exemption)',
    category: 'Registrations',
    level: 'Intermediate',
    icon: '12A',
    readMins: 4,
    summary: 'How NGOs get income-tax exemption (12A) and donors get deduction (80G): Forms 10A / 10G, 10BD / 10BE, ITR-7 and 5-year renewal.',
    practice: { tab: 'itax', label: 'Try the Income Tax practice module', hint: 'ITR-7 filing is not simulated in this build — this module files ITR-1 to ITR-4.' },
    documents: [
      { name: 'Registration certificate', note: 'Trust deed / society certificate / Section 8 certificate' },
      { name: 'PAN card of the trust / society / company', note: '' },
      { name: 'Objects clause', note: 'Clearly charitable, copied from the registration document' },
      { name: 'Financial statements', note: 'Last 3 years (projected for new organisations)' },
      { name: 'List of trustees / members', note: 'Names, addresses and PAN' },
      { name: 'Activity report + bank statements', note: 'Last 12 months' },
    ],
    facts: [
      ['12A', 'Exempts the NGO\'s income'],
      ['80G', 'Gives donors a deduction (generally 50% of the donation)'],
      ['Application forms', 'Form 10A (12A) / Form 10G (80G) on the Income Tax portal'],
      ['Provisional order', 'Valid 3 years → convert to final registration (valid 5 years)'],
      ['Renewal', 'Before expiry — every 5 years'],
      ['Form 10BD — donation statement', '31 May every year'],
      ['Form 10BE — donor certificate', 'Issue to donors by 31 May'],
      ['ITR-7 (no audit)', '31 July of the assessment year'],
      ['ITR-7 (audit) + Form 10B', '31 October of the assessment year'],
    ],
    dueDates: [
      { what: 'Form 10BD (donation statement)', when: '31 May every year' },
      { what: 'Form 10BE (donor certificates)', when: 'By 31 May every year' },
      { what: 'ITR-7 — no audit', when: '31 July of the assessment year' },
      { what: 'ITR-7 — audit cases with Form 10B', when: '31 October of the assessment year' },
    ],
    mistakes: [
      { mistake: 'Distributing income to trustees / founders', result: 'Automatic cancellation of 12A / 80G' },
      { mistake: 'Using funds for personal expenses or non-charitable activity', result: 'Exemption can be cancelled' },
      { mistake: 'Any political contribution', result: 'Cancels 12A and 80G' },
      { mistake: 'Missing ITR-7 or the 5-year renewal', result: 'Exemption is cancelled' },
    ],
    notes: [
      '12A exempts the NGO\'s own income; 80G gives the donor a deduction. Both are granted for 5 years (after a 3-year provisional registration) and must be renewed before expiry.',
      'Donation reporting: Form 10BD lists donations received; Form 10BE certificates are issued to donors so they can claim 80G.',
    ],
  },
  {
    id: 'startup-india',
    title: 'Startup India (DPIIT) Recognition',
    category: 'Registrations',
    level: 'Beginner',
    icon: 'SI',
    readMins: 3,
    summary: 'Free DPIIT recognition for eligible startups: entity type, 10-year age limit, ₹100 crore turnover limit, 2–3 day processing and the 80IAC tax holiday.',
    documents: [
      { name: 'Certificate of incorporation', note: 'Pvt Ltd / LLP / registered partnership firm' },
      { name: 'PAN card of the business', note: '' },
      { name: 'Business description', note: 'Note on innovation, product / service and scalability' },
      { name: 'Director / partner details', note: 'Names and contact information' },
      { name: 'Website or pitch deck', note: 'Optional — strengthens the application' },
      { name: 'Patents / awards / recognition', note: 'If any (optional)' },
    ],
    facts: [
      ['Entity type', 'Private Limited Company, LLP or Registered Partnership Firm'],
      ['Age of entity', 'Incorporated within the last 10 years'],
      ['Annual turnover', 'Below ₹100 crore in any financial year'],
      ['Nature of business', 'Innovation / improvement / scalable business model'],
      ['Processing time', '2–3 working days for DPIIT recognition'],
      ['Government fee', 'NIL — recognition is FREE'],
      ['Tax holiday', '80IAC — 3-year tax holiday; a separate application after recognition'],
    ],
    dueDates: [
      { what: 'DPIIT recognition', when: 'Any time after incorporation (processing 2–3 working days)' },
      { what: '80IAC tax holiday application', when: 'Separate application after DPIIT recognition' },
    ],
    mistakes: [
      { mistake: 'No DPIIT recognition', result: 'No 3-year tax holiday under Sec 80IAC — you pay full tax' },
      { mistake: 'Funding above fair value without recognition', result: 'Angel tax risk under Sec 56(2)(viib)' },
      { mistake: 'No startup funding access', result: 'Cannot access SIDBI Fund of Funds or the Credit Guarantee Scheme (CGSS)' },
      { mistake: 'Full IP fees', result: 'Patents cost about ₹1.6 lakh instead of ₹1,750 with recognition and a facilitator' },
    ],
    notes: [
      'DPIIT recognition and 80IAC tax exemption are separate applications. Apply for recognition first, then for the 3-year tax holiday and angel-tax exemption.',
      'Recognition is free and open to Pvt Ltd companies, LLPs and registered partnership firms incorporated within the last 10 years with turnover below ₹100 crore.',
    ],
  },
  {
    id: 'msme-udyam',
    title: 'MSME (Udyam) Registration',
    category: 'Registrations',
    level: 'Beginner',
    icon: 'MS',
    readMins: 3,
    summary: 'Free, instant, lifetime Udyam registration with revised limits from 1 April 2025 (Micro ₹2.5 cr / ₹10 cr, Small ₹25 cr / ₹100 cr, Medium ₹125 cr / ₹500 cr).',
    documents: [
      { name: 'Aadhaar card', note: 'Of proprietor / managing partner / authorised director' },
      { name: 'PAN card', note: 'Business PAN (or proprietor PAN for a proprietorship)' },
      { name: 'GST number', note: 'If registered (not mandatory for exempt businesses)' },
      { name: 'Bank account details', note: 'Account number and IFSC code' },
      { name: 'Business details', note: 'Name, type, NIC activity code, date of commencement' },
      { name: 'Mobile number linked to Aadhaar', note: 'For OTP verification' },
    ],
    facts: [
      ['Micro (w.e.f. 01.04.2025)', 'Investment up to ₹2.5 crore · turnover up to ₹10 crore'],
      ['Small (w.e.f. 01.04.2025)', 'Investment up to ₹25 crore · turnover up to ₹100 crore'],
      ['Medium (w.e.f. 01.04.2025)', 'Investment up to ₹125 crore · turnover up to ₹500 crore'],
      ['When to register', 'Any time — recommended before applying for loans / tenders'],
      ['Processing time', 'Instant — certificate generated online the same day'],
      ['Validity', 'Lifetime — no renewal required'],
      ['Government fee', 'NIL — registration is completely FREE'],
      ['One Udyam per PAN', 'All GSTINs under the same PAN are counted together'],
    ],
    dueDates: [
      { what: 'Udyam registration', when: 'Anytime — instant, lifetime certificate' },
      { what: 'Revised classification limits', when: 'Effective 1 April 2025 (Notification S.O. 1364(E))' },
    ],
    mistakes: [
      { mistake: 'No registration', result: 'No collateral-free loans — CGTMSE guarantee up to ₹10 crore (w.e.f. 01.04.2025) is lost' },
      { mistake: 'No payment protection', result: 'Sec 43B(h) protection unavailable — buyers can delay payments' },
      { mistake: 'No delayed-payment recovery', result: 'Cannot file on the MSME Samadhaan portal to recover dues from buyers' },
      { mistake: 'Missing benefits', result: 'No CLCSS capital subsidy, ISO / patent reimbursement or tender reservations' },
    ],
    notes: [
      'The revised limits apply from 1 April 2025 — investment limits are 2.5× and turnover limits are 2× the old limits.',
      'Registration is free, instant and valid for life; there is no renewal.',
    ],
  },
  {
    id: 'sole-proprietorship',
    title: 'Sole Proprietorship',
    category: 'Registrations',
    level: 'Beginner',
    icon: 'SP',
    readMins: 3,
    summary: 'The simplest business structure: one owner, no separate legal entity, unlimited liability, taxed as the individual proprietor.',
    documents: [
      { name: 'PAN and Aadhaar of the proprietor', note: '' },
      { name: 'Udyam (MSME) registration', note: 'Recommended for all businesses' },
      { name: 'GST registration', note: 'If turnover crosses the limit, or for inter-state / e-commerce sales' },
      { name: 'Shop & Establishment registration', note: 'Telangana' },
      { name: 'Current bank account + address proof', note: 'In the business name' },
    ],
    facts: [
      ['Ownership', 'Owned and run by one person — not a separate legal entity'],
      ['Incorporation', 'No incorporation; identity is built through registrations and a bank account'],
      ['Liability', 'Unlimited personal liability of the owner'],
      ['Taxation', 'Taxed as the individual (proprietor\'s ITR), not as a separate entity'],
      ['PF & ESI', 'PF at 20+ employees; ESI at 10+ employees (wages up to ₹21,000)'],
      ['GST', 'On crossing the turnover limit / inter-state / e-commerce'],
      ['Professional Tax', 'PTRC / PTEC in Telangana for employers and self-employed'],
    ],
    dueDates: [
      { what: 'GST registration', when: 'Within 30 days of becoming liable' },
      { what: 'Shop & Establishment registration', when: 'Within 30 days if employing staff' },
      { what: 'Trade licence renewal (GHMC)', when: 'Yearly — by 1 December in GHMC' },
    ],
    mistakes: [
      { mistake: 'Mixing personal and business finances', result: 'Unlimited liability means personal assets are at risk — keep a separate bank account and clean books' },
      { mistake: 'Skipping registrations', result: 'Penalties for missing GST, PT, PF, ESI or Shop & Establishment registration where applicable' },
      { mistake: 'Not renewing trade licence', result: 'Local body penalty' },
    ],
    notes: [
      'Sector-specific licences may apply: FSSAI (food), Factory & Pollution (manufacturing), IEC (import / export), Drug Licence (pharma).',
      'A proprietorship files ITR-3 (or ITR-4 under the presumptive scheme) for business income.',
    ],
  },
  {
    id: 'partnership-firm',
    title: 'Partnership Firm',
    category: 'Registrations',
    level: 'Beginner',
    icon: 'PF',
    readMins: 3,
    summary: 'Two to fifty partners under the Indian Partnership Act, 1932, governed by a partnership deed; registration is optional in Telangana but strongly advised.',
    documents: [
      { name: 'Partnership deed', note: 'Notarised, on stamp paper' },
      { name: 'PAN and Aadhaar of all partners', note: 'And the firm PAN' },
      { name: 'Business address proof', note: 'Rent agreement / NOC / utility bill' },
      { name: 'Form 1 and specimen signatures', note: 'For registration with the Registrar of Firms' },
      { name: 'Bank account details', note: 'For business operations' },
    ],
    facts: [
      ['Governing law', 'Indian Partnership Act, 1932'],
      ['Number of partners', '2 to 50 partners'],
      ['Partnership deed', 'Created on stamp paper; sets out capital, profit sharing and roles'],
      ['Registration', 'Optional in Telangana but strongly advised'],
      ['Liability', 'Partners have unlimited liability'],
      ['ITR form', 'ITR-5 (flat 30% tax plus surcharge and cess as applicable)'],
      ['PF & ESI', 'PF at 20+ employees; ESI at 10+ employees (wages up to ₹21,000)'],
    ],
    dueDates: [
      { what: 'ITR-5 (non-audit / audit)', when: '31 August 2026 / 31 October 2026 (AY 2026-27)' },
      { what: 'GST registration', when: 'Within 30 days of becoming liable' },
      { what: 'Trade licence renewal (GHMC)', when: 'Yearly — by 1 December in GHMC' },
    ],
    mistakes: [
      { mistake: 'Unregistered firm', result: 'Cannot sue third parties for enforcement of contract rights; registration is strongly advised' },
      { mistake: 'Unclear deed clauses', result: 'Disputes over profit sharing, remuneration and exit' },
      { mistake: 'Not filing ITR-5 on time', result: '₹1,000 / ₹5,000 late fee (Sec 234F) and interest' },
    ],
    notes: [
      'A partnership firm is taxed at a flat 30% plus surcharge and cess as applicable; partners\' remuneration and interest are deductible only if the deed allows and Sec 184 conditions are met.',
      'Other registrations to check: Trade Licence (GHMC / local body), Udyam (MSME), Shop & Establishment, GST, Professional Tax (PTRC / PTEC), PF, ESI and sector-specific licences.',
    ],
  },
  {
    id: 'llp',
    title: 'Limited Liability Partnership (LLP)',
    category: 'Registrations',
    level: 'Intermediate',
    icon: 'LLP',
    readMins: 3,
    summary: 'A separate legal entity under the LLP Act, 2008 with minimum 2 designated partners (one resident), limited liability and annual ROC and income-tax filings.',
    documents: [
      { name: 'PAN, Aadhaar and photo of partners', note: '' },
      { name: 'DSC and DPIN of designated partners', note: '' },
      { name: 'Registered office proof + NOC', note: 'And utility bill' },
      { name: 'LLP agreement', note: 'For business operations; filed within 30 days of incorporation' },
      { name: 'Bank statements for the year', note: 'For annual filing' },
    ],
    facts: [
      ['Governing law', 'Limited Liability Partnership Act, 2008'],
      ['Minimum partners', '2 designated partners — at least one resident in India'],
      ['Liability', 'Limited liability with partnership flexibility; a separate legal entity'],
      ['Incorporation', 'Through FiLLiP on the MCA portal; LLP agreement filed within 30 days'],
      ['Annual ROC filings', 'Form 11 (annual return) and Form 8 (statement of accounts and solvency)'],
      ['ITR form', 'ITR-5 — an LLP cannot opt for presumptive taxation under ITR-4'],
    ],
    dueDates: [
      { what: 'LLP agreement filing', when: 'Within 30 days of incorporation' },
      { what: 'ITR-5 (non-audit / audit)', when: '31 August 2026 / 31 October 2026 (AY 2026-27)' },
      { what: 'GST registration', when: 'Within 30 days of becoming liable' },
    ],
    mistakes: [
      { mistake: 'Missing ROC forms', result: 'Late filing fees and penalties under the LLP Act' },
      { mistake: 'Filing ITR-4 as an LLP', result: 'Not permitted — LLPs file ITR-5' },
      { mistake: 'No resident designated partner', result: 'Incorporation requirement not met' },
    ],
    notes: [
      'LLP compliance goes beyond tax: file the annual return (Form 11) and statement of accounts and solvency (Form 8) with the ROC, and the LLP agreement within 30 days of incorporation.',
      'Other registrations to check: Trade Licence, Udyam, Shop & Establishment, GST, Professional Tax, PF, ESI and sector-specific licences.',
    ],
  },

  // -------------------------------------------------------------------------
  // Accounting
  // -------------------------------------------------------------------------
  {
    id: 'accounting-basics',
    title: 'Accounting Equation, Debits & Credits',
    category: 'Accounting',
    level: 'Beginner',
    icon: 'A',
    readMins: 4,
    summary: 'The foundation of book-keeping used in the practice books: the accounting equation, double entry, the three golden rules and the trial balance.',
    practice: { tab: 'journal', label: 'Open Practice Journals & Ledgers', hint: 'Sales, purchases, expenses, receipts, payments and journals all post to the same practice books.' },
    documents: [
      { name: 'Sales and purchase invoices', note: 'Source documents for entries' },
      { name: 'Bank statements and receipts', note: 'For bank reconciliation' },
      { name: 'Vouchers and expense bills', note: 'Support every journal entry' },
    ],
    facts: [
      ['Accounting equation', 'Assets = Liabilities + Capital (equity)'],
      ['Double entry', 'Every transaction affects at least two accounts — total debits equal total credits'],
      ['Golden rules', 'Personal: debit the receiver, credit the giver · Real: debit what comes in, credit what goes out · Nominal: debit expenses / losses, credit incomes / gains'],
      ['Debit increases', 'Assets and expenses'],
      ['Credit increases', 'Liabilities, capital and income'],
      ['Trial balance', 'Total of debit balances must equal total of credit balances'],
      ['Accrual basis', 'Record income when earned and expenses when incurred — not when cash moves'],
    ],
    dueDates: [],
    mistakes: [
      { mistake: 'Single-sided entry', result: 'Trial balance will not agree and financial statements become unreliable' },
      { mistake: 'Mixing capital and revenue expenditure', result: 'Profit and asset values are misstated' },
      { mistake: 'Recording sales on receipt of cash only', result: 'Accrual profit is understated — use outstanding receivables' },
    ],
    notes: [
      'In this platform, a sales invoice debits the customer (asset) and credits Sales plus GST output; a purchase debits Purchases plus GST input and credits the supplier.',
      'Run the Profit & Loss and Balance Sheet reports after entering transactions to see the accounting equation in action.',
    ],
  },
  {
    id: 'gst-accounting',
    title: 'GST in the Books: CGST, SGST, IGST & ITC Set-Off',
    category: 'Accounting',
    level: 'Intermediate',
    icon: 'GST',
    readMins: 4,
    summary: 'How GST is recorded on invoices, how CGST / SGST split against IGST, and the order of input tax credit set-off used in the practice returns.',
    practice: { tab: 'gstret', label: 'See ITC set-off in the GST Return', hint: 'GSTR-3B computes the liability from your practice invoices and the credit available from GSTR-2B.' },
    documents: [
      { name: 'Tax invoices with HSN / SAC', note: 'Show the GST rate and the CGST / SGST or IGST split' },
      { name: 'Purchase invoices', note: 'For input tax credit — the supplier must have filed GSTR-1' },
      { name: 'GSTR-2B', note: 'Auto-drafted statement of available input tax credit' },
    ],
    facts: [
      ['Intra-state sale (same state)', 'CGST + SGST — e.g. 18% GST = 9% CGST + 9% SGST'],
      ['Inter-state sale', 'IGST — e.g. 18% GST = 18% IGST'],
      ['Example ₹1,00,000 at 18% intra-state', 'CGST ₹9,000 + SGST ₹9,000 = invoice total ₹1,18,000'],
      ['Example ₹1,00,000 at 18% inter-state', 'IGST ₹18,000 = invoice total ₹1,18,000'],
      ['ITC set-off order', 'IGST credit first against IGST, then CGST / SGST · CGST credit against CGST then IGST · SGST credit against SGST then IGST'],
      ['ITC conditions', 'Possession of a tax invoice, receipt of goods / services, supplier has reported it and tax has been paid'],
      ['Late fee', 'Payable in cash — cannot be set off against ITC'],
    ],
    dueDates: [
      { what: 'GSTR-1 (report outward supplies)', when: '11th of the next month (monthly)' },
      { what: 'GSTR-3B (summary + ITC set-off + payment)', when: '20th of the next month (monthly)' },
    ],
    mistakes: [
      { mistake: 'Charging CGST + SGST on an inter-state sale', result: 'Wrong tax split — the place of supply decides IGST vs CGST + SGST' },
      { mistake: 'Claiming ITC without the supplier reporting the invoice', result: 'Credit will not appear in GSTR-2B and is reversed with interest' },
      { mistake: 'Trying to pay late fee with ITC', result: 'Late fee must be paid in cash' },
    ],
    notes: [
      'Books of account record GST as liability accounts (Output CGST, Output SGST, Output IGST) and asset accounts (Input CGST, Input SGST, Input IGST).',
      'In GSTR-3B, net liability = output tax minus eligible ITC set off in the prescribed order; any balance is paid in cash through the challan.',
    ],
  },
];

// FAQ shown in the Question Bank → FAQ view.
function normalizeTutorGuide(t) {
  return {
    ...t,
    icon: t.icon || '§',
    level: t.level || 'Reference',
    documents: Array.isArray(t.documents) && t.documents.length ? t.documents : [{ name: 'Study notes', note: 'Practice reference sheet' }],
    facts: (Array.isArray(t.facts) ? t.facts : []).map((f) => (Array.isArray(f) ? f : ['Key point', String(f)])),
    dueDates: (Array.isArray(t.dueDates) ? t.dueDates : []).map((d) => (d && d.what ? d : { what: d.label || 'Date', when: d.date || '', note: d.note || '' })),
    mistakes: (Array.isArray(t.mistakes) ? t.mistakes : []).map((m) => (m && m.mistake ? m : { mistake: String(m), result: 'Avoid this on the exam and in practice.' })),
    notes: Array.isArray(t.notes) ? t.notes : [],
    sections: Array.isArray(t.sections) ? t.sections : [],
    relatedLabs: Array.isArray(t.relatedLabs) ? t.relatedLabs : [],
    relatedPapers: Array.isArray(t.relatedPapers) ? t.relatedPapers : [],
  };
}

export const LEARN_TOPICS = [...BASE_TOPICS, ...TUTOR_GUIDES.map(normalizeTutorGuide)];

const BASE_FAQ = [
  {
    topic: 'Platform',
    q: 'Is this the official GST, Income Tax, TDS, EPFO or ESIC portal?',
    a: 'No. TaxPractice is an independent, offline training simulator. No page is the official portal, nothing is sent to any government system, and every TRN, ARN, GSTIN, TAN, PAN and acknowledgement number it generates is a dummy. Use your own practice details — never the original credentials of any real taxpayer.',
  },
  {
    topic: 'Platform',
    q: 'Why does the approval take 30 seconds instead of a trainer pressing "Approve"?',
    a: 'There is no trainer or admin role. When you submit an application (for example GST registration Part B or a TAN application), a live countdown starts. When it reaches zero the practice officer approves it automatically and issues a dummy number (GSTIN or TAN). You can leave the page — the timer runs in the top bar and finishes on its own.',
  },
  {
    topic: 'Platform',
    q: 'Can several students use this platform on one computer?',
    a: 'Yes. On the login page choose "Create student account" to make your own login ID and password. Each student gets separate practice books, training records and quiz progress on this browser. Only one student is signed in at a time — use Logout to switch.',
  },
  {
    topic: 'Platform',
    q: 'Where is my data stored? How do I back it up?',
    a: 'Everything is saved in this browser\'s local storage on your device. Nothing is uploaded. Use the "Data" button in the top bar to download a JSON backup, restore a backup, or reset your data.',
  },
  {
    topic: 'GST',
    q: 'What is the difference between TRN and ARN in GST registration?',
    a: 'Part A of Form GST REG-01 validates your PAN, mobile and email with an OTP and gives you a Temporary Reference Number (TRN) so you can complete Part B. When Part B is submitted with EVC or DSC you get an Application Reference Number (ARN) to track the application. In the practice module the TRN and ARN are dummy numbers.',
  },
  {
    topic: 'GST',
    q: 'What are the GST registration turnover thresholds?',
    a: 'In normal-category states (Telangana is one): ₹40 lakh for sale of goods and ₹20 lakh for services. In special category states: ₹20 lakh for goods and ₹10 lakh for services. Inter-state supply, e-commerce, reverse charge and casual / non-resident taxable persons require registration regardless of turnover. Apply within 30 days of becoming liable.',
  },
  {
    topic: 'GST',
    q: 'When are GSTR-1 and GSTR-3B due, and what is the late fee?',
    a: 'For monthly filers: GSTR-1 by the 11th and GSTR-3B by the 20th of the next month. The annual return GSTR-9 is due by 31 December after the financial year. Normal late fee is ₹50 per day (₹25 CGST + ₹25 SGST), ₹20 per day for a nil return, subject to the turnover-based maximum. Late fee must be paid in cash, not from ITC.',
  },
  {
    topic: 'GST',
    q: 'Which scheme suits a small trader — composition or regular?',
    a: 'Composition offers lower rates (1% for manufacturers and traders of goods up to ₹1.5 crore; 5% for restaurants; 6% for other service providers up to ₹50 lakh) but gives no input tax credit and forbids inter-state sales and e-commerce sales. A regular registration allows ITC at normal rates. Compare both on your numbers before opting in with Form CMP-02.',
  },
  {
    topic: 'GST',
    q: 'When is an e-way bill or e-invoice needed?',
    a: 'E-way bill: generally when moving goods of consignment value above ₹50,000 (some states have a higher intra-state limit). E-invoice: mandatory for registered persons whose turnover crossed ₹5 crore in any year since 2017-18, for B2B supplies, exports, supplies to Government and credit / debit notes — not B2C sales. Both rules have exceptions; check current notifications.',
  },
  {
    topic: 'Income Tax',
    q: 'How do I choose between ITR-1, ITR-2, ITR-3 and ITR-4?',
    a: 'ITR-1: resident individual, income up to ₹50 lakh, salary / 2 house properties / other sources / LTCG u/s 112A up to ₹1.25 lakh, no business income. ITR-2: capital gains beyond that, more than 2 house properties, foreign assets, or income above ₹50 lakh — no business income. ITR-3: proprietary business or profession with books, or partner in a firm. ITR-4: presumptive income under Sec 44AD / 44ADA / 44AE with total income up to ₹50 lakh and no capital gains.',
  },
  {
    topic: 'Income Tax',
    q: 'What is the due date and late fee for individuals for AY 2026-27?',
    a: 'Original return for ITR-1 / ITR-2: 31 July 2026. Non-audit ITR-3 / ITR-4 / ITR-5: 31 August 2026. Audit cases: 31 October 2026. Belated return: 31 December 2026; revised return: 31 March 2027. Late fee u/s 234F is ₹1,000 if total income is up to ₹5 lakh and ₹5,000 if above; interest u/s 234A is 1% per month on unpaid tax.',
  },
  {
    topic: 'Income Tax',
    q: 'What is ITR-U and when can I use it?',
    a: 'ITR-U is the Updated Return u/s 139(8A). Any taxpayer can update a past year within 2 years from the end of the assessment year by paying 25% (first year) or 50% (second year) additional tax on tax plus interest. It can only increase or keep the tax liability the same — never to claim a refund or reduce tax — and only one ITR-U is allowed per assessment year. Additional tax must be paid before filing.',
  },
  {
    topic: 'TDS & TCS',
    q: 'What is TAN and how is it different from PAN?',
    a: 'TAN is a 10-character Tax Deduction and Collection Account Number issued to a person who deducts or collects tax at source. PAN identifies a taxpayer; TAN identifies the deductor. Quote TAN (not PAN) on TDS / TCS returns, challans and certificates. Not obtaining or quoting a TAN can attract a ₹10,000 penalty u/s 272BB.',
  },
  {
    topic: 'Payroll & Social Security',
    q: 'Is the PF wage ceiling ₹15,000 or ₹25,000?',
    a: 'This is a genuine conflict to watch. The public study guide says the ceiling is ₹15,000 and that raising it to ₹25,000 is "under consideration, not yet notified". The practice payroll engine in this app uses a ₹25,000 ceiling from 17 September 2026 (the higher ceiling of the Code on Social Security). The practice module is a training simulation — check the latest EPFO notification before running real payroll.',
  },
  {
    topic: 'Payroll & Social Security',
    q: 'What are the ESI rates and wage ceiling?',
    a: 'ESI applies to establishments with 10 or more employees (20 in a few states). Employees earning up to ₹21,000 per month are covered (₹25,000 for employees with disability). Contribution is 4% of gross wages: 0.75% employee + 3.25% employer; employees earning ₹176 per day or less do not pay their share. Deposit by the 15th of the next month; half-yearly returns are due by 11 November and 11 May.',
  },
  {
    topic: 'Registrations',
    q: 'What is the difference between 12A and 80G?',
    a: '12A exempts a charitable trust / society / Section 8 company\'s own income from tax. 80G lets donors deduct their donation from their taxable income (generally 50%). Both are applied for in Forms 10A / 10G, are valid for 5 years after a 3-year provisional registration, and must be renewed. NGOs also file Form 10BD (donation statement) and issue Form 10BE certificates by 31 May.',
  },
  {
    topic: 'Registrations',
    q: 'Are MSME (Udyam) and Startup India (DPIIT) registrations really free?',
    a: 'Yes. Udyam registration is free, instant and valid for life under the revised limits effective 1 April 2025: Micro ₹2.5 crore investment / ₹10 crore turnover, Small ₹25 crore / ₹100 crore, Medium ₹125 crore / ₹500 crore. DPIIT Startup India recognition is also free with 2–3 working days processing for eligible entities incorporated within 10 years with turnover below ₹100 crore. The 80IAC tax holiday is a separate application.',
  },
];

export const FAQ_ITEMS = [...BASE_FAQ, ...TUTOR_FAQ];
export { GLOSSARY_TERMS, glossarySearch, glossaryByLetter, glossaryGroups, termById };
export const searchGlossary = glossarySearch;

// ---------------------------------------------------------------------------
// Pure helpers (unit-tested)
// ---------------------------------------------------------------------------
export function topicById(id) {
  return LEARN_TOPICS.find((t) => t.id === id) || null;
}

export function topicsByCategory(category) {
  if (!category || category === 'All') return LEARN_TOPICS.slice();
  return LEARN_TOPICS.filter((t) => t.category === category);
}

function sectionText(sections, out = []) {
  if (!Array.isArray(sections)) return out;
  for (const b of sections) {
    if (!b || typeof b !== 'object') continue;
    if (b.title) out.push(b.title);
    if (b.text) out.push(b.text);
    if (Array.isArray(b.items)) out.push(b.items.join(' '));
    if (Array.isArray(b.headers)) out.push(b.headers.join(' '));
    if (Array.isArray(b.rows)) for (const row of b.rows) out.push(Array.isArray(row) ? row.join(' ') : String(row));
    if (Array.isArray(b.steps)) out.push(b.steps.join(' '));
    if (Array.isArray(b.lines)) out.push(b.lines.join(' '));
    if (b.left) { out.push(b.left.title || '', ...(b.left.items || [])); }
    if (b.right) { out.push(b.right.title || '', ...(b.right.items || [])); }
  }
  return out;
}

function haystack(topic) {
  return [
    topic.title, topic.category, topic.level, topic.summary,
    ...(topic.documents || []).map((d) => `${d.name} ${d.note || ''}`),
    ...(topic.facts || []).map((f) => `${f[0]} ${f[1]}`),
    ...(topic.dueDates || []).map((d) => `${d.what} ${d.when}`),
    ...(topic.mistakes || []).map((m) => `${m.mistake} ${m.result}`),
    ...(topic.notes || []),
    ...(topic.tags || []),
    ...sectionText(topic.sections),
  ].join(' ').toLowerCase();
}

export function searchTopics(query, category = 'All') {
  const pool = topicsByCategory(category);
  const q = String(query || '').trim().toLowerCase();
  if (!q) return pool;
  const words = q.split(/\s+/).filter(Boolean);
  return pool.filter((t) => {
    const hay = haystack(t);
    return words.every((w) => hay.includes(w));
  });
}

export function searchFaq(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return FAQ_ITEMS.slice();
  const words = q.split(/\s+/).filter(Boolean);
  return FAQ_ITEMS.filter((f) => {
    const hay = `${f.topic} ${f.q} ${f.a} ${(f.tags || []).join(' ')}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

// Progress summary for the Learning Hub header. `learned` is a map of
// { [topicId]: ISO date } stored in state.learn.learned.
export function learnProgress(learned = {}) {
  const known = new Set(LEARN_TOPICS.map((t) => t.id));
  const done = Object.keys(learned || {}).filter((id) => known.has(id));
  const total = LEARN_TOPICS.length;
  return { done: done.length, total, pct: total ? Math.round((done.length / total) * 100) : 0 };
}

// Checks a topic's document checklist state: { [index]: true }.
export function checklistDone(checks = {}) {
  return Object.values(checks || {}).filter(Boolean).length;
}
