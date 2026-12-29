// Right to Know (#right-to-know): anonymised real-world wrong-filing patterns,
// how each problem was solved, and the legal terms involved.
// These are learning notes built from common filing problems already covered in
// the study library. They are not legal advice. Names are omitted and amounts
// are illustrative. Always check the current Act, Rules and notifications.

import { esc, $, $$ } from '../ui.js';
import { state } from '../store.js';
import { TRAINING_BANNER } from './common.js';
import { contentMetaHtml } from '../content-meta.js';
import { caseContent, legalContent, normalizeLang } from '../i18n.js';

const lang = () => normalizeLang(state.lang);

export const CASE_CATEGORIES = ['GST', 'Income Tax', 'TDS', 'MSME', 'Company'];

export const REAL_CASES = [
  {
    id: 'gst-wrong-place-of-supply',
    cat: 'GST',
    title: 'Inter-state sale billed with CGST + SGST instead of IGST',
    problem: 'A Hyderabad trader sold goods to a buyer in Bengaluru. The invoice charged 9% CGST and 9% SGST because the trader copied an old intra-state invoice. The buyer claimed the full credit. The GST system showed a mismatch between the two states.',
    legal: 'For an inter-state supply the place of supply of goods is where the movement ends (delivery address). IGST applies, not CGST + SGST. A wrong tax head is a short payment of tax.',
    solved: 'The seller filed an amendment in GSTR-1, paid the IGST shortfall with interest, and issued a revised invoice to the buyer. The buyer reversed the wrong CGST / SGST credit and claimed IGST after the corrected invoice appeared in GSTR-2B.',
    lesson: 'Check the delivery state on every invoice. The place of supply decides CGST + SGST versus IGST.',
    terms: ['Place of supply', 'IGST', 'CGST / SGST', 'GSTR-1 amendment', 'GSTR-2B', 'Interest on short-paid tax'],
  },
  {
    id: 'gst-itc-not-in-2b',
    cat: 'GST',
    title: 'Input tax credit claimed but the supplier never filed GSTR-1',
    problem: 'A trader claimed ₹48,000 input tax credit in GSTR-3B from a purchase invoice. The supplier did not file GSTR-1 for that month, so the invoice never appeared in GSTR-2B. The department sent a mismatch notice.',
    legal: 'Input tax credit is available only when the conditions of section 16 are met, including that the supplier has reported the invoice and the tax. GSTR-2B is the static statement used for reconciliation. Wrongly claimed credit attracts interest and can attract penalty.',
    solved: 'The trader reversed the excess credit in the next GSTR-3B with interest, contacted the supplier to file the missing GSTR-1, and claimed the credit again only after it appeared in GSTR-2B.',
    lesson: 'Match every purchase invoice with GSTR-2B before claiming credit. Do not claim credit only because you hold a paper invoice.',
    terms: ['Input tax credit', 'GSTR-2B', 'GSTR-2A', 'Reconciliation', 'Reversal of ITC', 'Section 16 conditions'],
  },
  {
    id: 'gst-late-gstr3b',
    cat: 'GST',
    title: 'GSTR-1 filed, but GSTR-3B skipped for four months',
    problem: 'A small firm filed GSTR-1 every month but did not file GSTR-3B because no cash was available to pay the small tax due. Late fee and interest kept growing, and the portal blocked the next period.',
    legal: 'Late fee for a normal return is ₹50 per day (₹25 CGST + ₹25 SGST), subject to the turnover-based maximum. Interest is 18% per annum on tax paid late. Late fee must be paid in cash, not from ITC. A GSTIN can be suspended or cancelled after six months of continuous default.',
    solved: 'The firm arranged funds, paid the tax with interest and late fee in cash for each pending month, filed the returns in order, and then applied for revocation of the suspended registration.',
    lesson: 'File nil or short returns on time. Late fee grows every day and cannot be paid from input tax credit.',
    terms: ['Late fee', 'Interest 18% p.a.', 'GSTR-3B', 'Suspension of GSTIN', 'Revocation', 'Cash payment of late fee'],
  },
  {
    id: 'gst-eway-expired',
    cat: 'GST',
    title: 'E-way bill expired while goods were still in transit',
    problem: 'A truck carrying goods was delayed by a highway block. The e-way bill expired before delivery. At a check post the officer found the expired bill and detained the vehicle.',
    legal: 'Goods moving in contravention of the e-way bill rules can be detained or seized under section 129 of the GST Act. A notice is issued and penalty or tax with interest becomes payable within the time stated in the notice.',
    solved: 'The trader paid the penalty and got the goods and vehicle released. For future trips the transporter extended or regenerated the e-way bill before expiry and kept proof of the delay.',
    lesson: 'Track e-way bill validity during transit. Extend it before it expires when the trip is delayed.',
    terms: ['E-way bill', 'Validity', 'Detention', 'Seizure', 'Section 129 notice', 'Penalty'],
  },
  {
    id: 'itr-wrong-form',
    cat: 'Income Tax',
    title: 'Salaried taxpayer with share gains filed ITR-1',
    problem: 'A salaried employee sold listed shares and had a capital gain above the exempt limit. The portal form helper loaded ITR-1, and the return was filed without Schedule 112A. The department marked the return defective.',
    legal: 'A return that does not contain all the required schedules or is filed in the wrong form can be treated as defective under section 139(9). The taxpayer must reply within the time allowed in the notice; otherwise the return can be treated as invalid. A revised return can be filed under section 139(5) within the allowed time.',
    solved: 'The taxpayer replied to the defect notice, filed a revised return in ITR-2 with Schedule 112A, paid the extra tax and interest, and completed e-verification.',
    lesson: 'Choose the ITR form from all income sources, not only salary. Capital gains need ITR-2 or higher.',
    terms: ['Defective return u/s 139(9)', 'Revised return u/s 139(5)', 'ITR-2', 'Schedule 112A', 'Capital gains', 'E-verification'],
  },
  {
    id: 'itr-late-filing',
    cat: 'Income Tax',
    title: 'Return filed two months after the due date',
    problem: 'A freelancer waited for a client payment and filed the return in September instead of the due date. Tax was due and the return was filed late.',
    legal: 'Late filing attracts a fee under section 234F: ₹1,000 if total income is up to ₹5 lakh and ₹5,000 if it is above ₹5 lakh. Interest under section 234A is 1% per month or part of a month on unpaid tax. A belated return is filed under section 139(4). Some losses cannot be carried forward.',
    solved: 'The taxpayer paid the late fee and interest with the return, filed before the belated deadline, and e-verified. In the next year an advance tax reminder was set to avoid the same issue.',
    lesson: 'File on time even if tax is unpaid. Late fee and interest add to the tax bill, and some losses are lost.',
    terms: ['Due date', 'Belated return u/s 139(4)', 'Late fee u/s 234F', 'Interest u/s 234A', 'Advance tax', 'E-verification'],
  },
  {
    id: 'itr-fd-interest-ais',
    cat: 'Income Tax',
    title: 'FD interest was in AIS but missing from the ITR',
    problem: 'A taxpayer reported salary and savings interest but forgot the fixed deposit interest of ₹32,000. The bank had reported it to the tax department. AIS showed the amount and the department sent an intimation for the gap.',
    legal: 'Interest from deposits is taxable as income from other sources. AIS, TIS and Form 26AS show income reported by banks and others. An intimation is issued under section 143(1) after processing. Under-reporting of income can attract penalty under section 270A (50% of tax on under-reported income; 200% if misreporting).',
    solved: 'The taxpayer matched the AIS entries, filed a revised return while within time (or an updated return under section 139(8A) where allowed), reported the FD interest, and paid the tax and interest.',
    lesson: 'Download AIS, TIS and Form 26AS every year and match them with your return before filing.',
    terms: ['AIS', 'TIS', 'Form 26AS', 'Income from other sources', 'Intimation u/s 143(1)', 'Under-reporting u/s 270A', 'Updated return (ITR-U)'],
  },
  {
    id: 'itr-two-pans',
    cat: 'Income Tax',
    title: 'A second PAN was taken by mistake',
    problem: 'A person applied for a new PAN because the old card was lost, and the application was processed as a fresh PAN. Both PANs were active and one was used by a bank.',
    legal: 'One person can hold only one PAN. Holding more than one PAN attracts a penalty of ₹10,000 under section 272B. An unlinked PAN also becomes inoperative.',
    solved: 'The person kept the original PAN, surrendered the duplicate PAN for cancellation, updated the bank and other records, and linked the original PAN with Aadhaar.',
    lesson: 'For a lost PAN card, apply for a duplicate card — do not apply for a new PAN.',
    terms: ['PAN', 'Duplicate PAN', 'Penalty u/s 272B', 'PAN-Aadhaar linking', 'Inoperative PAN'],
  },
  {
    id: 'tds-late-deposit',
    cat: 'TDS',
    title: 'TDS deducted from a contractor but deposited three months late',
    problem: 'A firm deducted TDS from a contractor payment in April but deposited it in July. The quarterly statement was also filed late.',
    legal: 'Interest under section 201(1A) applies: 1% per month for failure to deduct and 1.5% per month for failure to deposit after deduction. A late TDS statement attracts a fee under section 234E of ₹200 per day until filed, capped at the TDS amount. The expense can also stay disallowed until TDS is paid.',
    solved: 'The firm paid the TDS with interest through challan ITNS 281, paid the section 234E fee, filed the statement with a late fee, and issued the corrected Form 16A certificate.',
    lesson: 'Deposit TDS by the 7th of the next month and file the quarterly statement by its due date.',
    terms: ['TDS', 'Deductor', 'Deductee', 'Challan ITNS 281', 'Interest u/s 201(1A)', 'Late fee u/s 234E', 'Form 16A'],
  },
  {
    id: 'tds-no-pan',
    cat: 'TDS',
    title: 'Contractor did not provide PAN, so lower TDS was deducted',
    problem: 'A firm paid ₹1,50,000 to a contractor and deducted TDS at 1% under section 194C without collecting PAN.',
    legal: 'If the payee does not furnish PAN, tax is deducted at the higher of the normal rate or 20% under section 206AA. The deductor is responsible for the short deduction and its interest.',
    solved: 'The firm deposited the difference with interest, collected PAN from the contractor for future payments, and filed a correction statement to update the deductee records.',
    lesson: 'Collect PAN before making a payment that attracts TDS. No PAN means at least 20% TDS.',
    terms: ['PAN', 'Higher TDS u/s 206AA', 'Section 194C', 'Short deduction', 'Correction statement', 'Form 16A'],
  },
  {
    id: 'tds-tan-not-quoted',
    cat: 'TDS',
    title: 'TAN was not quoted on the TDS challan',
    problem: 'A new business deposited TDS using its PAN instead of applying for TAN. The challan was not mapped to a TAN and the deductee credit did not appear in Form 26AS.',
    legal: 'TAN is a 10-character Tax Deduction and Collection Account Number. Failure to obtain a TAN or quote it correctly can attract a penalty of ₹10,000 under section 272BB.',
    solved: 'The business applied for TAN in Form 135, quoted it on a corrected challan, filed the statement, and the deductee credit then appeared in Form 26AS.',
    lesson: 'Apply for TAN before deducting tax. Quote TAN on challans, statements and certificates, not PAN.',
    terms: ['TAN', 'Form 135', 'Penalty u/s 272BB', 'Challan correction', 'Form 26AS'],
  },
  {
    id: 'msme-43bh-delay',
    cat: 'MSME',
    title: 'MSME supplier was paid after 45 days',
    problem: 'A firm bought goods from a registered micro enterprise. There was a written agreement but the payment was made after 90 days. The firm claimed the full purchase expense in the same year.',
    legal: 'Under section 43B(h), a payment to a micro or small enterprise beyond the time allowed by the MSMED Act (45 days where there is a written agreement, otherwise 15 days) is allowed as a deduction only in the year of actual payment. The supplier can also take recovery action for delayed payment.',
    solved: 'The firm paid the supplier before the return due date where possible, and for the unpaid balance added the amount back while computing business income. It changed its payment process to release MSME dues within 45 days.',
    lesson: 'Track MSME supplier dues separately and pay within the statutory period.',
    terms: ['MSME', 'Udyam registration', 'Written agreement', '45 days', 'Disallowance u/s 43B(h)', 'Business income'],
  },
  {
    id: 'gst-wrong-buyer-gstin',
    cat: 'GST',
    status: 'Solved',
    title: 'B2B invoice carried a wrong buyer GSTIN',
    problem: 'A seller typed one wrong character in the buyer GSTIN on a B2B invoice. The buyer tried to claim input tax credit, but the invoice did not appear in GSTR-2B for the buyer PAN because the GSTIN was wrong.',
    legal: 'A tax invoice must show the correct GSTIN of the recipient for a B2B supply. Input tax credit depends on the invoice appearing in GSTR-2B for the buyer. A wrong GSTIN is a reporting error and needs amendment or a corrected invoice.',
    solved: 'The seller amended the invoice details in GSTR-1, issued a revised invoice with the correct GSTIN, and the buyer claimed credit only in the month it appeared in GSTR-2B. The seller added a GSTIN check before invoice issue.',
    lesson: 'Verify the buyer GSTIN and legal name on every B2B invoice. A single wrong character can block the buyer credit.',
    terms: ['GSTIN', 'Tax invoice', 'GSTR-1 amendment', 'GSTR-2B', 'Input tax credit', 'Credit note'],
  },
  {
    id: 'gst-einvoice-missing',
    cat: 'GST',
    status: 'Solved',
    title: 'B2B invoice issued without an e-invoice IRN',
    problem: 'A seller covered by e-invoicing issued a normal B2B invoice without generating an Invoice Reference Number and QR code. The buyer could not claim credit because the invoice was not valid.',
    legal: 'Where e-invoicing applies, a B2B invoice is valid only after an IRN and QR code are generated from the Invoice Registration Portal. A buyer should not claim credit on an invoice without a valid IRN.',
    solved: 'The seller generated the IRN within the allowed reporting window, issued a fresh copy with the QR code, and cancelled the earlier invalid copy. The buyer claimed credit after the e-invoice appeared in GSTR-2B.',
    lesson: 'Generate the IRN before issuing the B2B invoice. Build the IRP step into the billing process.',
    terms: ['E-invoicing', 'IRN', 'QR code', 'Invoice Registration Portal', 'GSTR-2B', 'Tax invoice'],
  },
  {
    id: 'gst-composition-charged-tax',
    cat: 'GST',
    status: 'Solved',
    title: 'Composition dealer charged GST and claimed input tax credit',
    problem: 'A small restaurant opted for the composition scheme but issued tax invoices charging CGST and SGST and also claimed input tax credit on purchases. The annual return showed a mismatch.',
    legal: 'A composition taxpayer pays tax at the composition rate and cannot collect GST separately from customers or claim input tax credit. The bill of supply rules and composition return rules apply.',
    solved: 'The dealer reversed the input tax credit, paid the tax and interest due on audit, issued corrected bills without separate GST, and reviewed whether composition was still suitable for the next year.',
    lesson: 'Composition levy means lower rate, no input tax credit and no GST charged separately on the bill. Choose the scheme after checking eligibility.',
    terms: ['Composition levy', 'CMP-02', 'CMP-08', 'GSTR-4', 'Bill of supply', 'Input tax credit'],
  },
  {
    id: 'gst-blocked-itc-car-food',
    cat: 'GST',
    status: 'Solved',
    title: 'Input tax credit claimed on a car and employee food',
    problem: 'A company claimed input tax credit on the purchase of a car used by the director and on food supplied to employees. The accountant treated every purchase invoice as eligible credit.',
    legal: 'Section 17(5) blocks input tax credit on several items, including motor vehicles for passenger transport with seating capacity up to 13 in many cases, food and beverages, club membership and personal use, unless an exception applies. Blocked credit must be added to cost.',
    solved: 'The company reversed the blocked credit in the next GSTR-3B with interest, added the amount to the cost of the car and food in its books, and updated its purchase approval checklist.',
    lesson: 'Not every purchase invoice gives GST credit. Check the blocked credit list before claiming input tax credit.',
    terms: ['Section 17(5)', 'Blocked input tax credit', 'GSTR-3B', 'Reversal of ITC', 'Personal use', 'Cost of asset'],
  },
  {
    id: 'gst-export-without-lut',
    cat: 'GST',
    status: 'Solved',
    title: 'Exports made after the LUT expired',
    problem: 'An exporter shipped goods in April treating the supply as zero-rated. The Letter of Undertaking from the last year had expired on 31 March, and the firm had not filed a fresh LUT.',
    legal: 'Export without payment of IGST is allowed only under a valid LUT for the financial year. Without a valid LUT, the export supply can attract IGST with interest. The LUT must be renewed for each financial year.',
    solved: 'The exporter paid the IGST with interest, reported the exports correctly, claimed refund through the export route, and filed a fresh LUT before the next export.',
    lesson: 'Renew the LUT before 1 April every year. Check the LUT status before the first export invoice.',
    terms: ['LUT', 'Zero-rated supply', 'IGST on exports', 'Refund u/s 54', 'GSTR-1 Table 6A', 'Export of goods'],
  },
  {
    id: 'gst-asmt10-turnover-mismatch',
    cat: 'GST',
    status: 'Solved',
    title: 'Scrutiny notice for GSTR-1 and GSTR-3B mismatch',
    problem: 'A trader filed GSTR-1 showing higher outward supplies than GSTR-3B for two months. The officer issued a scrutiny notice in ASMT-10 asking for an explanation and tax difference.',
    legal: 'GSTR-1 reports invoice-wise outward supplies and GSTR-3B reports the summary and tax payment. A mismatch can lead to scrutiny under section 61 and a demand if tax is short paid. The taxpayer must reply with reconciliation.',
    solved: 'The trader reconciled the difference: part was credit notes reported only in GSTR-1 and part was a genuine short payment. The trader paid the short tax with interest through DRC-03 and replied in ASMT-11 with working.',
    lesson: 'Reconcile GSTR-1 and GSTR-3B every month before filing. Keep a credit note and amendment register.',
    terms: ['ASMT-10', 'ASMT-11', 'Scrutiny u/s 61', 'GSTR-1', 'GSTR-3B', 'DRC-03', 'Credit note'],
  },
  {
    id: 'gst-cancelled-revocation',
    cat: 'GST',
    status: 'Solved',
    title: 'GSTIN cancelled for six months of non-filing',
    problem: 'A small firm stopped filing GSTR-3B for six months because its accountant left. The GSTIN was suspended and then cancelled. The firm still had stock and wanted to continue business.',
    legal: 'A GSTIN can be suspended or cancelled for continuous default in return filing or for other reasons. Pending returns, late fee and interest must be cleared. A taxpayer can apply for revocation of cancellation within the time allowed if the default is corrected.',
    solved: 'The firm paid tax, interest and late fee in cash, filed all pending returns in order, applied for revocation of cancellation with the required documents, and restored the GSTIN.',
    lesson: 'File even nil returns on time. Do not wait for an accountant to clear a six-month backlog.',
    terms: ['GSTIN cancellation', 'Suspension', 'Revocation of cancellation', 'Late fee', 'Interest 18% p.a.', 'Pending returns'],
  },
  {
    id: 'gst-fake-itc-supplier-absconded',
    cat: 'GST',
    status: 'Unsolved',
    title: 'Supplier vanished after issuing invoices and the buyer got a notice',
    problem: 'A manufacturer claimed input tax credit of ₹3,20,000 from a new supplier. The supplier had issued a valid tax invoice and the goods were received, but the supplier later closed its GSTIN and stopped responding. The department sent a notice alleging fake credit without supply.',
    legal: 'Input tax credit requires a genuine supply, receipt of goods or services, a valid tax invoice, tax paid by the supplier and the invoice appearing in GSTR-2B. If the supplier is found to have issued invoices without supply, the department can deny credit and start recovery; the buyer must prove the real movement of goods and payment.',
    solved: 'The buyer submitted purchase invoices, e-way bills, transport records, weighbridge slips, bank payments and stock records, and reversed the credit to stop further interest. The matter is still under investigation.',
    reason: 'The supplier has not appeared or replied to the department. The investigation is open, and the buyer is waiting for the officer to verify the documents and pass an order. The final tax and penalty position is not settled.',
    lesson: 'Verify new suppliers before dealing with them: GSTIN status, return filing, e-way bill and bank payment to the GSTIN. Keep full proof of goods movement.',
    terms: ['Fake input tax credit', 'GSTR-2B', 'Section 16 conditions', 'Recovery of ITC', 'E-way bill', 'Business records'],
  },
  {
    id: 'itr-rental-income-missing',
    cat: 'Income Tax',
    status: 'Solved',
    title: 'Salaried taxpayer forgot rent from a second house',
    problem: 'A salaried employee filed ITR-1 with salary and interest but forgot the rent received from a second house. The tenant had deducted TDS and reported the rent, so the income appeared in AIS.',
    legal: 'Income from house property must be reported in Schedule HP, and TDS on rent goes to Schedule TDS2. ITR-1 allows only limited house property cases; a second let-out house can need ITR-2. Revised return under section 139(5) can correct a mistake within the time allowed.',
    solved: 'The employee matched AIS, filed a revised return in ITR-2 with Schedule HP and TDS2, claimed municipal taxes and interest as allowed, and paid the extra tax with interest.',
    lesson: 'Match AIS and Form 26AS before filing. Rent, TDS and home loan interest must all agree with your papers.',
    terms: ['Schedule HP', 'Income from house property', 'AIS', 'Form 26AS', 'Revised return u/s 139(5)', 'TDS on rent'],
  },
  {
    id: 'itr-vda-wrong-form',
    cat: 'Income Tax',
    status: 'Solved',
    title: 'Crypto gain filed in ITR-1 without Schedule VDA',
    problem: 'A young investor sold digital assets at a gain and filed ITR-1 because the form helper picked it. The return had no Schedule VDA, and the department marked it defective.',
    legal: 'Virtual digital assets have a special tax treatment under section 115BBH. Gains are taxed at the special rate with cess, and only cost of acquisition is generally allowed as a deduction. Transfers can also attract TDS under section 194S. VDA gains do not fit ITR-1 and need ITR-2 with Schedule VDA.',
    solved: 'The investor replied to the defect notice, filed a revised ITR-2 with Schedule VDA, reported sale value, cost and gain, matched TDS in 26AS, and paid the tax with interest.',
    lesson: 'Crypto, NFT and other VDA gains need the right form and schedule. Keep exchange statements and TDS credit proof.',
    terms: ['Virtual digital asset', 'Section 115BBH', 'Schedule VDA', 'TDS u/s 194S', 'ITR-2', 'Defective return u/s 139(9)'],
  },
  {
    id: 'itr-foreign-freelance-income',
    cat: 'Income Tax',
    status: 'Solved',
    title: 'Freelancer did not report foreign client receipts',
    problem: 'A freelance designer received payments from two foreign clients in a bank account and thought foreign receipts were not taxable because they came from outside India. The receipts were reported in AIS and the bank records.',
    legal: 'Income earned in India from services to foreign clients is generally taxable in India. Foreign remittances, bank credits and foreign assets are reported in AIS, Form 26AS and sometimes Schedule FA. Missed income can be corrected through a revised return or ITR-U within the limits, with extra tax.',
    solved: 'The freelancer filed an updated return under section 139(8A), reported the foreign receipts as business or professional income, claimed eligible expenses, paid tax, interest and the additional tax for ITR-U, and started keeping FIRC records.',
    lesson: 'Foreign clients do not mean foreign income is tax-free. Report all bank receipts and keep remittance documents.',
    terms: ['ITR-U u/s 139(8A)', 'Foreign income', 'Schedule FA', 'AIS', 'FIRC', 'Professional income'],
  },
  {
    id: 'itr-advance-tax-interest',
    cat: 'Income Tax',
    status: 'Solved',
    title: 'Advance tax was not paid, and the intimation added interest',
    problem: 'A consultant had a tax liability of ₹40,000 after TDS and did not pay advance tax because TDS was already deducted by clients. The return showed a small balance, but the intimation under section 143(1) added interest under sections 234B and 234C.',
    legal: 'Advance tax is payable in instalments where the tax due after TDS is more than the threshold. Interest under section 234B applies for short payment of advance tax, and section 234C applies for deferred instalments. TDS does not cover the whole liability if the remaining tax is large.',
    solved: 'The consultant paid the balance tax and the interest shown in the intimation, checked the calculation, and set calendar reminders for advance tax instalments in the next year.',
    lesson: 'Estimate total tax during the year. Pay advance tax if the balance after TDS is more than the threshold.',
    terms: ['Advance tax', 'Interest u/s 234B', 'Interest u/s 234C', 'Intimation u/s 143(1)', 'Self-assessment tax', 'TDS credit'],
  },
  {
    id: 'itr-senior-fd-tds-refund',
    cat: 'Income Tax',
    status: 'Solved',
    title: 'Bank deducted TDS on FD interest though the senior citizen had no tax',
    problem: 'A senior citizen had FD interest of ₹2,40,000 and a small pension. The bank deducted TDS on the interest. Her total income was below the taxable limit, and she had not given Form 15H to the bank.',
    legal: 'If tax on total income is nil, an eligible senior citizen can give Form 15H to the bank so that TDS is not deducted. If TDS is still deducted, the credit appears in Form 26AS and the taxpayer can claim a refund by filing the return.',
    solved: 'She filed her return with the full interest, claimed the TDS credit, and received the refund in her validated bank account. She gave Form 15H to the bank for the next year.',
    lesson: 'Senior citizens with nil tax can submit Form 15H. Still check Form 26AS every year and claim any refund.',
    terms: ['TDS on interest', 'Section 194A', 'Form 15H', 'Form 26AS', 'Refund', 'Senior citizen'],
  },
  {
    id: 'itr-refund-bank-invalid',
    cat: 'Income Tax',
    status: 'Solved',
    title: 'Income tax refund failed because the bank account was not valid',
    problem: 'A taxpayer filed the return and e-verified it, but the refund did not come. The bank account had been closed and was not validated on the e-filing portal.',
    legal: 'A refund is credited only to a bank account that is validated on the e-filing portal in the taxpayer name. If validation fails or the account is closed, the refund is rejected or reissued after correction.',
    solved: 'The taxpayer added the new bank account, completed validation, raised a refund reissue request on the portal, and received the credit in the new account. Paper return and e-verification details were corrected for future years.',
    lesson: 'Validate the bank account before filing and keep it active until the refund is credited.',
    terms: ['Refund', 'Bank account validation', 'Refund reissue', 'E-verification', 'ITR acknowledgement'],
  },
  {
    id: 'itr-property-sale-ais',
    cat: 'Income Tax',
    status: 'Solved',
    title: 'Property sale appeared in AIS but not in the return',
    problem: 'A taxpayer sold a flat and forgot to report the capital gain. The sale was reported by the sub-registrar in AIS. The taxpayer thought the sale was tax-free because the money was used to buy another house.',
    legal: 'Sale of property can create long-term or short-term capital gain in Schedule CG. An exemption for buying another house is available only if the conditions of the relevant section are met and the investment is made within the time allowed. AIS reports the sale value; the taxpayer must report the gain and claim exemption only if eligible.',
    solved: 'The taxpayer filed a revised return in ITR-2, reported sale consideration, cost of acquisition, transfer expenses and the eligible exemption with investment proof, and paid the tax and interest due.',
    lesson: 'A property sale is not tax-free just because you buy another house. Read the exemption conditions and report the sale in Schedule CG.',
    terms: ['Capital gains', 'Schedule CG', 'AIS', 'Section 54', 'Revised return u/s 139(5)', 'Cost of acquisition'],
  },
  {
    id: 'itr-director-wrong-form',
    cat: 'Income Tax',
    status: 'Solved',
    title: 'Director of a company filed ITR-1',
    problem: 'A salaried person became a director in a private company and held shares. The person filed ITR-1 with salary and interest. The department marked the return defective because a director cannot use that form.',
    legal: 'A director in a company or a holder of unlisted equity shares cannot file ITR-1 or ITR-4, even when the only income is salary. Such a person generally files ITR-2 if there is no business income. The return form must match all facts, not only the income type.',
    solved: 'The taxpayer replied to the defect notice, filed a revised ITR-2 with directorship and shareholding details, and paid no extra tax because the income was correctly reported earlier.',
    lesson: 'Check the ITR eligibility rules for directors, unlisted shares and foreign assets before choosing a simple form.',
    terms: ['ITR-2', 'Director in a company', 'Unlisted shares', 'Defective return u/s 139(9)', 'Revised return u/s 139(5)'],
  },
  {
    id: 'itr-hra-no-proof-penalty',
    cat: 'Income Tax',
    status: 'Unsolved',
    title: 'HRA exemption claimed without proof of rent paid',
    problem: 'A salaried employee submitted rent receipts from a relative for HRA exemption but could not show regular rent payments, bank transfers or the landlord ownership details. The employer accepted the declaration, but assessment later disallowed the exemption.',
    legal: 'HRA exemption is allowed only for rent actually paid for a residence, subject to the three limit tests. A false or unsupported claim can lead to disallowance, tax and interest, and penalty proceedings for under-reporting or misreporting under section 270A.',
    solved: 'The employee accepted the disallowance and paid the tax and interest on the disallowed exemption. The penalty proceedings were contested before the appellate authority with the rent agreement and payment proof.',
    reason: 'The penalty appeal is still pending. Some rent was paid in cash and the employee could not produce complete proof for every month, so the final penalty is not settled.',
    lesson: 'Keep real rent receipts, bank transfers, landlord PAN and address proof. Never claim HRA without actual rent payment.',
    terms: ['HRA exemption', 'Rent receipts', 'Under-reporting u/s 270A', 'Disallowance', 'Appeal', 'Salary income'],
  },
  {
    id: 'itr-cash-deposit-mismatch',
    cat: 'Income Tax',
    status: 'Unsolved',
    title: 'Large cash deposits did not match the income in the return',
    problem: 'A shop owner deposited cash of ₹18,00,000 in the bank during the year but reported a small profit. The bank reported the cash deposits, and the department issued a notice asking for the source. The shop did not keep a daily cash book for part of the year.',
    legal: 'Cash credits and unexplained money can be treated as income under sections 68 and 69A if the taxpayer cannot explain the source. The taxpayer must prove the source from sales, withdrawals, loans or other disclosed receipts with records.',
    solved: 'The owner submitted sales summaries, purchase invoices and some bank withdrawals and explained part of the deposits as business turnover. The officer accepted part of the explanation and asked for further evidence for the remaining cash.',
    reason: 'Daily cash records for several months are missing, and the source of ₹4,50,000 is not explained. The assessment is open and the final addition is not yet known.',
    lesson: 'Keep a daily cash book and match cash deposits with recorded sales. Do not mix personal cash with business cash without records.',
    terms: ['Unexplained cash credits', 'Section 68', 'Section 69A', 'Assessment', 'Cash book', 'Business income'],
  },
  {
    id: 'itr-trust-exemption-late-audit',
    cat: 'Income Tax',
    status: 'Unsolved',
    title: 'Trust lost its exemption argument after a late audit report and return',
    problem: 'A charitable trust filed its income tax return and audit report several months after the due date. The trust had applied most of its income to charitable objects, but the late compliance put its 12A / 80G benefits at risk.',
    legal: 'A charitable trust claiming exemption under section 11 must keep books, get audit where required, file the return within the due date and apply income to charitable objects. Delay can lead to denial of exemption and tax on the surplus, subject to the law and any condonation allowed.',
    solved: 'The trust filed the return and audit report, paid the late fee and interest, and applied for condonation of delay and rectification with the charitable objects note and activity proof.',
    reason: 'The condonation and exemption request is still pending with the department. The trust has not yet received a final order, so its tax liability is open.',
    lesson: 'Charitable trusts must track due dates like any business. Keep the audit report, activity records and 12A / 80G papers ready before the due date.',
    terms: ['Charitable trust', 'Section 11 exemption', '12A / 12AB', '80G', 'Audit report', 'ITR-7', 'Condonation of delay'],
  },
  {
    id: 'tds-employer-not-deposited',
    cat: 'TDS',
    status: 'Solved',
    title: 'Employer deducted TDS from salary but did not deposit it',
    problem: 'An employee saw TDS in payslips, but the amount did not appear in Form 26AS. The employer had deducted tax for two months but did not deposit it or file the quarterly statement.',
    legal: 'TDS deducted is a credit only when the employer deposits it and files the quarterly statement with the correct PAN. Failure to deposit attracts interest under section 201(1A), and the employer can also face prosecution and disallowance. The employee can raise a grievance on the e-filing portal.',
    solved: 'The employee raised a grievance with payslips and bank details. The employer deposited the TDS with interest, filed a correction statement, and the credit appeared in Form 26AS. The employee then filed the return with the correct credit.',
    lesson: 'Check Form 26AS and AIS after the employer issues Form 16. Keep payslips as proof if the credit is missing.',
    terms: ['TDS on salary', 'Form 16', 'Form 26AS', 'Interest u/s 201(1A)', 'Grievance', 'Correction statement'],
  },
  {
    id: 'tds-pan-typo-correction',
    cat: 'TDS',
    status: 'Solved',
    title: 'Employer quoted a wrong PAN and TDS credit vanished',
    problem: 'An employee changed the PAN after marriage, but the employer kept the old PAN in the salary TDS statement. The TDS credit did not show in the employee new Form 26AS for the full year.',
    legal: 'TDS credit is linked to the deductee PAN in the statement. A wrong PAN can send the credit to another record or leave it unmatched. The deductor can file a correction statement to update the deductee PAN, and the employee can then claim credit.',
    solved: 'The employee gave the new PAN proof to the employer. The employer filed a correction statement and revised Form 16, and the credit appeared in Form 26AS. The employee filed the return and claimed it.',
    lesson: 'Tell every deductor and bank when your PAN changes. Match the PAN on Form 16, 26AS, AIS and your return.',
    terms: ['PAN', 'Form 26AS', 'TDS credit', 'Correction statement', 'Deductor', 'Deductee'],
  },
  {
    id: 'tds-rent-194ib-not-deducted',
    cat: 'TDS',
    status: 'Solved',
    title: 'Individual tenant did not deduct TDS on monthly rent above ₹50,000',
    problem: 'A salaried tenant paid rent of ₹60,000 per month to an individual landlord. The tenant did not deduct TDS because the landlord did not ask for it. At the end of the year, the tenant learned that TDS applies to rent above ₹50,000 per month in such cases.',
    legal: 'An individual or HUF paying rent above ₹50,000 per month or part of a month to a resident landlord may need to deduct TDS under section 194IB and file Form 26QC. The landlord can take credit of the TDS, and late deduction or deposit attracts interest.',
    solved: 'The tenant paid the TDS with interest, filed Form 26QC, gave the TDS certificate to the landlord, and the landlord claimed credit while filing the return. The tenant set a monthly rent TDS reminder.',
    lesson: 'If you pay high monthly rent as an individual, check section 194IB. Do not wait for the landlord to ask.',
    terms: ['TDS on rent', 'Section 194IB', 'Form 26QC', 'TDS certificate', 'Landlord', 'Interest on TDS'],
  },
  {
    id: 'tds-property-194ia-not-deducted',
    cat: 'TDS',
    status: 'Solved',
    title: 'Buyer did not deduct TDS on a property purchase above ₹50 lakh',
    problem: 'A buyer purchased a flat for ₹72,00,000 and paid the full amount to the seller without deducting TDS. The buyer thought only companies and firms have to deduct TDS on property.',
    legal: 'A buyer of immovable property (other than agricultural land) for ₹50 lakh or more must deduct TDS under section 194IA at the prescribed rate and file Form 26QB. The seller gets credit for the tax. Failure to deduct can make the buyer liable for the tax and interest.',
    solved: 'The buyer paid the TDS with interest, filed Form 26QB, and gave the TDS certificate to the seller. The seller claimed the credit in the return and the sale was reported correctly.',
    lesson: 'On a property purchase of ₹50 lakh or more, deduct TDS and file Form 26QB before the due date.',
    terms: ['TDS on property', 'Section 194IA', 'Form 26QB', 'TDS certificate', 'Immovable property', 'Capital gains'],
  },
  {
    id: 'tds-employer-closed-not-deposited',
    cat: 'TDS',
    status: 'Unsolved',
    title: 'Employer took TDS but closed the business without depositing it',
    problem: 'A startup deducted TDS from employee salaries for three months, then closed operations. The TDS was never deposited, the quarterly statement was not filed, and the employees did not see the credit in Form 26AS.',
    legal: 'The employer is responsible for depositing TDS and filing the statement. Employees can claim credit only when the TDS is deposited and reported against their PAN. The employees can raise grievances and the department can recover the amount from the employer as arrears of land revenue.',
    solved: 'The employees raised grievances and gave copies of payslips, bank credits and the employer closure notice to the department. Recovery proceedings against the former directors are in progress.',
    reason: 'The company has no active business or bank account, and the former directors have not deposited the TDS. The employees still cannot claim the credit, so the issue remains open.',
    lesson: 'Keep payslips and bank statements. Check Form 26AS before filing and raise a grievance quickly if TDS is missing.',
    terms: ['TDS on salary', 'Form 26AS', 'Deductor default', 'Recovery proceedings', 'Grievance', 'Form 16'],
  },
  {
    id: 'msme-written-agreement-90-days',
    cat: 'MSME',
    status: 'Solved',
    title: 'Buyer wrote a 90-day credit period in the MSME supplier agreement',
    problem: 'A medium buyer signed a written contract with a micro supplier that allowed payment in 90 days. The buyer believed a written agreement can set any credit period, so it paid after 120 days and claimed the expense.',
    legal: 'The MSMED Act allows payment within 45 days where there is a written agreement, and within 15 days otherwise. An agreement cannot extend the period beyond 45 days. Under section 43B(h), unpaid MSME dues beyond that period are allowed only in the year of actual payment.',
    solved: 'The buyer accepted the add-back for the unpaid amount, paid the supplier with interest, changed its contract template to 45 days, and tracked MSME dues separately each month.',
    lesson: 'A 90-day MSME payment term is not valid. Written agreements can only set a period up to 45 days.',
    terms: ['MSMED Act', '45 days', 'Section 43B(h)', 'Written agreement', 'Micro and small enterprise', 'Disallowance'],
  },
  {
    id: 'msme-payment-next-year',
    cat: 'MSME',
    status: 'Solved',
    title: 'MSME dues were paid in the next year after an add-back',
    problem: 'A trader did not pay a registered small supplier within 45 days before the year end. The trader added the amount back while computing business income and paid the supplier in July of the next year.',
    legal: 'Under section 43B(h), the deduction for a payment to a micro or small enterprise beyond the allowed period is available only in the previous year in which the payment is actually made. The trader must keep proof of payment and the MSME registration of the supplier.',
    solved: 'The trader added back the amount in the first year, paid the supplier in the next year, and claimed the deduction in the year of payment with bank proof, supplier invoice and Udyam details. The trader started a weekly MSME due report.',
    lesson: 'Do not lose the deduction forever. Track when the payment is actually made and claim it in the right year.',
    terms: ['Section 43B(h)', 'Year of actual payment', 'Udyam registration', 'MSME', 'Business deduction', 'Add-back'],
  },
  {
    id: 'msme-udyam-not-active-dispute',
    cat: 'MSME',
    status: 'Unsolved',
    title: 'Supplier Udyam registration was not active on the transaction date',
    problem: 'A buyer dealt with a supplier who said it was a micro enterprise. The supplier Udyam registration had lapsed or was updated later. The department applied section 43B(h) and disallowed the unpaid purchase, while the buyer argued the supplier was not a registered MSME on the invoice date.',
    legal: 'Section 43B(h) applies to a supplier covered as a micro or small enterprise under the MSMED Act. The buyer must check the supplier Udyam status at the relevant time. If the status is disputed, the burden is on the records and the facts of each case.',
    solved: 'The buyer submitted Udyam status screenshots, supplier invoices, payment records and the contract. The supplier also gave a declaration about its registration status dated later.',
    reason: 'The department and the buyer disagree on the Udyam status on the transaction date. The matter is pending in appeal, so the disallowance is not final.',
    lesson: 'Check the supplier Udyam certificate and save a dated copy before the transaction. Do not rely only on a verbal claim.',
    terms: ['Udyam registration', 'Micro and small enterprise', 'Section 43B(h)', 'Disallowance', 'Appeal', 'Supplier records'],
  },
  {
    id: 'company-professional-fees-no-tds',
    cat: 'Company',
    status: 'Solved',
    title: 'Private limited company paid professional fees without TDS',
    problem: 'A private limited company paid ₹6,50,000 to a consultant and claimed the full expense. It did not deduct TDS because the consultant said he would pay tax himself. During review, the accountant found the TDS default.',
    legal: 'A company must deduct TDS on professional fees under section 194J when the payment crosses the threshold. If TDS is not deducted or paid, the expense can be disallowed under section 40(a)(ia) until the conditions are met, and interest applies under section 201(1A).',
    solved: 'The company deposited the TDS with interest, filed a correction statement, accepted the disallowance for the first year, and claimed the expense in the year of payment as allowed by law. It added a vendor TDS check to the payment process.',
    lesson: 'A vendor saying no TDS is not enough. Check the section, collect PAN and deduct TDS before making the payment.',
    terms: ['TDS u/s 194J', 'Section 40(a)(ia)', 'Disallowance', 'Interest u/s 201(1A)', 'Correction statement', 'Private limited company'],
  },
  {
    id: 'company-itr6-late-filing',
    cat: 'Company',
    status: 'Solved',
    title: 'Private limited company filed ITR-6 after the due date',
    problem: 'A small private limited company depended on its auditor for the annual accounts and missed the ITR-6 due date. The company had a small profit and unpaid advance tax.',
    legal: 'A company files ITR-6 with audited accounts. A belated return can be filed before the belated deadline with late fee under section 234F and interest under section 234A for unpaid tax. Some losses cannot be carried forward in a belated return.',
    solved: 'The company got the audit signed, filed the belated ITR-6, paid the late fee, interest and balance tax, and set a board calendar with audit, tax audit and ITR due dates for the next year.',
    lesson: 'A company return needs audit and board approval. Start the audit early; late filing adds fee and interest.',
    terms: ['ITR-6', 'Belated return u/s 139(4)', 'Late fee u/s 234F', 'Interest u/s 234A', 'Audit', 'Carry forward of loss'],
  },
  {
    id: 'company-angel-tax-valuation',
    cat: 'Company',
    status: 'Unsolved',
    title: 'Share premium from an investor triggered a valuation notice',
    problem: 'A startup private limited company issued shares to an angel investor at a premium. The next year, the department issued a notice under section 56(2)(viib), saying the premium was above the fair market value of the shares. The company had a valuation report but the method was disputed.',
    legal: 'Where a company issues shares at a premium above fair market value, the excess can be taxed as income from other sources under section 56(2)(viib), subject to exceptions and valuation rules. A valuation report from a merchant banker or registered valuer is key evidence.',
    solved: 'The company submitted the valuation report, investor agreement, board resolution and business projections, and filed a response explaining the pricing method and the applicable exception.',
    reason: 'The assessing officer has not accepted the valuation method. The assessment is pending, and the company may need to appeal before the appellate authority.',
    lesson: 'Get a proper valuation report before issuing shares at a premium. Keep the method and projections ready for examination.',
    terms: ['Section 56(2)(viib)', 'Share premium', 'Fair market value', 'Valuation report', 'Angel tax', 'Private limited company'],
  },
  {
    id: 'company-gst-turnover-mismatch',
    cat: 'Company',
    status: 'Unsolved',
    title: 'Company turnover in ITR-6 did not match GST returns',
    problem: 'The department compared the company turnover in ITR-6 with the turnover in GSTR-1 and GSTR-9 and found a difference. The company had export sales, credit notes and timing differences, but the reconciliation file was incomplete.',
    legal: 'The turnover in the financial statements, ITR and GST returns should be reconciled. Differences from credit notes, exports, branch transfers or timing need a clear working and supporting documents. An unexplained difference can lead to a scrutiny notice and tax demand.',
    solved: 'The finance team prepared a month-wise reconciliation of books, GSTR-1, GSTR-3B and ITR turnover, and submitted a partial reply with credit notes and export proofs to the officer.',
    reason: 'Some credit notes and export documents for the first two quarters are missing from the consultant file. The officer is waiting for the full reconciliation, so the issue is still open.',
    lesson: 'Reconcile book turnover with GST returns every quarter, not at the end of the year. Keep credit notes and export papers in one folder.',
    terms: ['Turnover reconciliation', 'ITR-6', 'GSTR-9', 'GSTR-1', 'Scrutiny', 'Credit note'],
  },
];

export const LEGAL_TERMS = [
  { term: 'Defective return u/s 139(9)', meaning: 'A return that is incomplete, wrong in form, or missing a schedule. The department gives notice and time to correct it; if not corrected, the return can be treated as invalid.' },
  { term: 'Revised return u/s 139(5)', meaning: 'A new return filed to correct a mistake in an original return, within the time allowed by law.' },
  { term: 'Belated return u/s 139(4)', meaning: 'A return filed after the original due date but before the belated deadline. Late fee and interest can apply.' },
  { term: 'Updated return — ITR-U u/s 139(8A)', meaning: 'A voluntary return to declare missed or under-reported income within a limited window by paying extra tax. It cannot be used to claim or increase a refund.' },
  { term: 'Intimation u/s 143(1)', meaning: 'A computer-generated summary sent after a return is processed. It shows tax, interest or refund computed by the department.' },
  { term: 'Notice u/s 142(1)', meaning: 'A written inquiry from the assessing officer asking for information, documents or accounts.' },
  { term: 'Under-reporting / misreporting u/s 270A', meaning: 'Penalty for under-reporting income is 50% of the tax on the under-reported income; for misreporting it is 200%.' },
  { term: 'Late fee u/s 234F', meaning: 'Fee for filing an income tax return after the due date — ₹1,000 if total income is up to ₹5 lakh and ₹5,000 if above.' },
  { term: 'Interest u/s 234A', meaning: 'Interest at 1% per month or part of a month on unpaid tax when the return is filed after the due date.' },
  { term: 'Interest u/s 201(1A)', meaning: 'TDS interest: 1% per month for failure to deduct TDS and 1.5% per month for failure to deposit TDS after deduction.' },
  { term: 'Late fee u/s 234E', meaning: 'Fee for filing a TDS statement late — ₹200 per day until it is filed, limited to the TDS amount.' },
  { term: 'Penalty u/s 272BB', meaning: 'Penalty of ₹10,000 for failure to obtain a TAN or failure to quote it correctly.' },
  { term: 'Penalty u/s 272B', meaning: 'Penalty of ₹10,000 for holding more than one PAN or giving a false PAN.' },
  { term: 'Higher TDS u/s 206AA', meaning: 'If the deductee does not give PAN, TDS is deducted at the higher of the normal rate or 20%.' },
  { term: 'Disallowance u/s 43B(h)', meaning: 'Deduction for a purchase from a micro or small enterprise is allowed only in the year of actual payment if payment is delayed beyond the MSMED Act time limit.' },
  { term: 'AIS and TIS', meaning: 'Annual Information Statement and Taxpayer Information Summary — the department’s record of income, TDS, interest and other transactions reported by third parties.' },
  { term: 'Form 26AS', meaning: 'The tax credit statement that shows TDS, TCS, taxes paid and refunds for a PAN.' },
  { term: 'Form 16 / 16A', meaning: 'TDS certificates: Form 16 for salary, Form 16A for other payments. They show the amount and tax deducted.' },
  { term: 'Input tax credit (ITC)', meaning: 'GST paid on purchases that can be set off against GST on sales, if the conditions of section 16 are met.' },
  { term: 'GSTR-2B', meaning: 'The static auto-drafted GST statement for a month, built from supplier filings. Used to reconcile ITC before filing GSTR-3B.' },
  { term: 'Place of supply', meaning: 'The location that decides whether a supply is intra-state (CGST + SGST) or inter-state (IGST). For goods it is usually where delivery ends.' },
  { term: 'E-way bill', meaning: 'An electronic document required for the movement of goods above the notified value. It has a validity period.' },
  { term: 'Detention / seizure u/s 129 (GST)', meaning: 'Power to detain or seize goods and the vehicle when goods move in violation of GST rules. Penalty or tax with interest is payable.' },
  { term: 'Credit note', meaning: 'A document issued by a seller to reduce the value of an earlier invoice, for example on a return, price change or wrong tax.' },
  { term: 'Assessment year (AY)', meaning: 'The year in which income of the previous year is assessed and taxed. For FY 2025-26, the assessment year is 2026-27.' },
  { term: 'Previous year / Financial year (FY)', meaning: 'The year in which income is earned. For individuals it usually runs from 1 April to 31 March.' },
  { term: 'Gross total income (GTI)', meaning: 'Total income under all heads before claiming Chapter VI-A deductions.' },
  { term: 'Total income', meaning: 'Gross total income minus eligible deductions. Tax is calculated on total income, not on gross receipts or turnover.' },
  { term: 'Residential status', meaning: 'The test that decides whether a person is resident or non-resident in India for tax. It depends on days stayed in India and other conditions.' },
  { term: 'Resident and ordinarily resident (ROR)', meaning: 'A resident who is ordinarily resident in India. Global income and foreign assets must be reported, including Schedule FA.' },
  { term: 'Not ordinarily resident (RNOR)', meaning: 'A resident with a limited India stay history. Some foreign income is taxed only when it is earned or received in India.' },
  { term: 'Non-resident (NR)', meaning: 'A person who does not meet the residence test. Only income earned or received in India, or connected to India, is generally taxed.' },
  { term: 'PAN (Permanent Account Number)', meaning: 'A 10-character identity number issued by the income tax department. One person can hold only one PAN.' },
  { term: 'Aadhaar-PAN linking', meaning: 'Linking PAN with Aadhaar as required by law. An unlinked PAN can become inoperative for filing and other work.' },
  { term: 'Advance tax', meaning: 'Tax paid during the year in instalments when the tax due after TDS is more than the threshold.' },
  { term: 'Self-assessment tax', meaning: 'Tax paid after the end of the year but before filing the return, to cover the balance due.' },
  { term: 'TDS (Tax Deducted at Source)', meaning: 'Tax deducted by a payer from certain payments and deposited with the government. The payee gets credit in Form 26AS and AIS.' },
  { term: 'TCS (Tax Collected at Source)', meaning: 'Tax collected by a seller or collector from the buyer on certain transactions and deposited with the government.' },
  { term: 'Standard deduction', meaning: 'A flat deduction from salary allowed in the chosen regime. It is not based on actual expenses.' },
  { term: 'Rebate u/s 87A', meaning: 'A tax rebate for resident individuals when total income is within the limit. Under the new regime, it can reduce tax to nil up to ₹12 lakh total income.' },
  { term: 'Marginal relief', meaning: 'Relief that limits the extra tax when income crosses a threshold or surcharge slab, so tax does not jump above the extra income.' },
  { term: 'Surcharge', meaning: 'An extra tax on high income above the prescribed limit. It is calculated on the income tax before cess.' },
  { term: 'Health and education cess', meaning: 'A 4% cess added to income tax and surcharge. It is not a separate tax rate.' },
  { term: 'New tax regime (section 115BAC)', meaning: 'The default regime with lower slab rates and fewer deductions, such as standard deduction and limited employer NPS. Most Chapter VI-A deductions are not allowed.' },
  { term: 'Old tax regime', meaning: 'The optional regime with higher slab rates but common deductions such as 80C, 80D, HRA and home loan interest, if eligible.' },
  { term: 'HRA exemption', meaning: 'Exemption for house rent allowance under the old regime. It is the least of HRA received, rent minus 10% of basic plus DA, and 50% or 40% of basic plus DA.' },
  { term: 'Annual value (house property)', meaning: 'The expected rent from a property for the year. It is the starting point for income from house property.' },
  { term: 'Let-out property', meaning: 'A house property that is rented out. Rent received is reported in Schedule HP, with municipal taxes and interest allowed as deductions.' },
  { term: 'Self-occupied property', meaning: 'A house property used by the owner for own residence. Its annual value is taken as nil, and interest is allowed only as per the chosen regime and conditions.' },
  { term: 'Deemed let-out property', meaning: 'A second house kept by the owner for own use but treated as let-out for tax if the conditions apply. It is reported in Schedule HP.' },
  { term: 'Section 24(b) home loan interest', meaning: 'Deduction for interest on a home loan for a house property, subject to regime rules and limits. Principal repayment may qualify under section 80C in the old regime.' },
  { term: 'Pre-construction interest', meaning: 'Interest paid on a home loan before the house is ready. It is allowed in five equal instalments from the year the house is completed, if conditions are met.' },
  { term: 'Chapter VI-A deductions', meaning: 'Deductions such as 80C, 80D, 80E and 80G claimed from gross total income. Most are available only in the old regime.' },
  { term: 'Section 80C', meaning: 'Deduction up to ₹1,50,000 for eligible investments and payments such as PPF, ELSS, life insurance premium and home loan principal, in the old regime.' },
  { term: 'Section 80D', meaning: 'Deduction for health insurance premium and preventive health check-up for self, family and parents, subject to age and limits.' },
  { term: 'Section 80TTA / 80TTB', meaning: 'Deduction on savings bank interest up to ₹10,000 for ordinary taxpayers, and up to ₹50,000 for senior citizens in the old regime.' },
  { term: 'Section 80CCD(1B)', meaning: 'Extra deduction up to ₹50,000 for NPS contribution by an individual, over the section 80C limit, in the old regime.' },
  { term: 'Section 80E', meaning: 'Deduction for interest on an education loan for higher studies, for up to eight years, with no fixed amount cap.' },
  { term: 'Section 80G', meaning: 'Deduction for donations to eligible charitable funds and institutions. The deduction rate and conditions depend on the fund.' },
  { term: 'Clubbing of income', meaning: 'Adding the income of a spouse, minor child or another person to the income of the taxpayer when the law says the income arose from the taxpayer transfer or assets.' },
  { term: 'Short-term capital gain (STCG)', meaning: 'Gain on transfer of a capital asset held for not more than the holding period allowed for that asset. Special rates can apply.' },
  { term: 'Long-term capital gain (LTCG)', meaning: 'Gain on transfer of a capital asset held for more than the holding period allowed for that asset. Special rates and exemptions can apply.' },
  { term: 'Indexation', meaning: 'Adjusting the cost of an asset for inflation using the notified cost inflation index. It applies only where the law allows it.' },
  { term: 'Section 112A', meaning: 'Special rate for long-term capital gain on listed equity shares and equity-oriented funds, with a separate exemption limit and STT conditions.' },
  { term: 'Section 54 / 54F / 54EC / 54B', meaning: 'Capital gain exemptions for buying a house, investing in specified bonds or buying agricultural land, subject to conditions and time limits.' },
  { term: 'Set-off and carry forward of loss', meaning: 'Adjusting a loss against income in the same year, or carrying it forward to later years. Some losses need the return filed on time.' },
  { term: 'Presumptive business income u/s 44AD', meaning: 'A scheme for eligible small businesses to declare a minimum percentage of turnover as profit and avoid detailed books. Conditions and turnover limits apply.' },
  { term: 'Presumptive professional income u/s 44ADA', meaning: 'A scheme for eligible professionals to declare a minimum percentage of gross receipts as income. Conditions and receipt limits apply.' },
  { term: 'Tax audit u/s 44AB', meaning: 'Audit of books required when turnover or gross receipts cross the limits set by law, or in other specified cases.' },
  { term: 'Speculative business / F&O', meaning: 'Intraday share trading is speculative business. Futures and options are non-speculative business income. Losses have separate set-off rules.' },
  { term: 'Virtual digital asset (VDA)', meaning: 'Crypto assets, NFTs and similar digital tokens. Gains have a special tax rate and reporting schedule; only cost is generally allowed as a deduction.' },
  { term: 'Section 115BBH', meaning: 'Special tax provision for gains from transfer of virtual digital assets. Loss from one VDA cannot be set off against other income.' },
  { term: 'Interest u/s 234B', meaning: 'Interest for short payment or non-payment of advance tax. It is calculated on the unpaid tax as per the law.' },
  { term: 'Interest u/s 234C', meaning: 'Interest for delay in payment of an advance tax instalment. Each instalment has its own due date.' },
  { term: 'Notice u/s 143(2)', meaning: 'Notice for scrutiny assessment to verify the return with documents and explanations.' },
  { term: 'Notice u/s 133(6)', meaning: 'A written notice asking for information or documents from a taxpayer or another person for inquiry.' },
  { term: 'Survey u/s 133A', meaning: 'A visit by tax officers to a business or other place to collect information and check records.' },
  { term: 'Search u/s 132', meaning: 'A search of premises or person by tax officers when they have reason to believe that undisclosed income or assets exist.' },
  { term: 'Unexplained cash credits u/s 68', meaning: 'Amounts credited in books or bank that the taxpayer cannot explain. They can be taxed as income in the relevant year.' },
  { term: 'Unexplained money u/s 69A', meaning: 'Money found or deposited that is not recorded in books and not explained. It can be taxed as income.' },
  { term: 'Section 40(a)(ia)', meaning: 'Disallowance of certain expenses when TDS is not deducted or not paid within the allowed time, unless the law gives relief.' },
  { term: 'Section 40A(3)', meaning: 'A business payment in cash above the prescribed limit may be disallowed as an expense, unless a specified exception applies.' },
  { term: 'Deemed dividend u/s 2(22)(e)', meaning: 'A loan or advance from a company to a shareholder with substantial interest can be taxed as dividend in some cases.' },
  { term: 'MAT', meaning: 'Minimum Alternate Tax adjusts tax for companies so that book-profit companies pay a minimum tax, with credit rules.' },
  { term: 'AMT', meaning: 'Alternate Minimum Tax for certain non-corporate taxpayers claiming large exemptions, with credit rules.' },
  { term: 'Carry forward of loss', meaning: 'Keeping an unused loss for future years. It requires the return to be filed within the due date and separate rules for each loss type.' },
  { term: 'Schedule FA', meaning: 'Schedule in the ITR for foreign assets, foreign bank accounts, foreign income and signing authority. It uses the calendar year for reporting.' },
  { term: 'Schedule AL', meaning: 'Schedule of assets and liabilities for a resident individual when total income is above the specified limit.' },
  { term: 'Schedule VDA', meaning: 'Schedule to report transfers of virtual digital assets, sale value, cost and gain.' },
  { term: 'Form 67', meaning: 'Form used to claim foreign tax credit for tax paid in another country, with proof and DTAA conditions.' },
  { term: 'DTAA', meaning: 'Double Taxation Avoidance Agreement between India and another country, which decides taxing rights and relief.' },
  { term: 'Form 15G / 15H', meaning: 'Declarations given to banks or payers to avoid TDS when tax on total income is nil. Form 15H is for senior citizens.' },
  { term: 'Deductor', meaning: 'The person or entity that deducts TDS or collects TCS and deposits it with the government.' },
  { term: 'Deductee', meaning: 'The person whose payment has TDS deducted and who claims credit for it.' },
  { term: 'TAN', meaning: 'Tax Deduction and Collection Account Number. A 10-character number needed by anyone liable to deduct or collect tax.' },
  { term: 'Challan ITNS 281', meaning: 'Payment challan used to deposit TDS or TCS with the government.' },
  { term: 'TDS correction statement', meaning: 'A revised quarterly statement filed by a deductor to correct PAN, amount, challan or other details of deductees.' },
  { term: 'Form 16A / 16B / 16C', meaning: 'TDS certificates for non-salary payments, property sale and rent. They show the amount and tax deducted for the period.' },
  { term: 'Lower deduction certificate u/s 197', meaning: 'A certificate from the department that allows TDS at a lower rate than the normal rate for a deductor payment.' },
  { term: 'GST supply', meaning: 'A sale, transfer, lease, licence, exchange or disposal of goods or services for consideration in the course of business.' },
  { term: 'IGST', meaning: 'Integrated GST charged on inter-state supplies and imports. It is set off against IGST, then CGST and SGST as per the rules.' },
  { term: 'CGST and SGST', meaning: 'CGST goes to the Centre and SGST to the State on an intra-state supply. Each is half of the total GST rate.' },
  { term: 'Reverse charge mechanism', meaning: 'A system where the recipient pays GST on a notified supply instead of the supplier. The recipient must be registered and report the tax.' },
  { term: 'Exempt supply', meaning: 'A supply that is fully exempt from GST by notification. Input tax credit related to exempt supplies is generally not available.' },
  { term: 'Nil-rated supply', meaning: 'A supply taxed at 0% GST. Unlike an exempt supply, input tax credit may be available in some cases.' },
  { term: 'Composite supply', meaning: 'Two or more goods or services supplied together as a natural bundle, with one principal supply. GST follows the principal supply.' },
  { term: 'Mixed supply', meaning: 'Two or more supplies made together for one price that are not a natural bundle. GST is charged at the highest rate among them.' },
  { term: 'Bill of supply', meaning: 'A GST document issued by a composition dealer or for exempt supplies. It does not collect GST separately.' },
  { term: 'HSN and SAC codes', meaning: 'Classification codes for goods (HSN) and services (SAC). They decide the GST rate and reporting in returns.' },
  { term: 'Debit note', meaning: 'A document issued by a seller to increase the value or tax of an earlier invoice, such as on a price revision.' },
  { term: 'GSTIN', meaning: 'A 15-character Goods and Services Tax Identification Number. It includes the state code, PAN and a check digit.' },
  { term: 'GSTR-1', meaning: 'GST return for outward supplies. It reports invoice-wise sales, credit notes, exports and amendments.' },
  { term: 'GSTR-3B', meaning: 'GST summary return for tax payment and input tax credit. It is filed monthly or quarterly under QRMP.' },
  { term: 'GSTR-9', meaning: 'Annual GST return that summarises the year turnover, tax and input tax credit from monthly or quarterly returns.' },
  { term: 'GSTR-4', meaning: 'Annual return for composition taxpayers, filed after the financial year.' },
  { term: 'Composition scheme', meaning: 'A simplified GST scheme with a lower rate and no input tax credit, available to eligible small taxpayers. CMP-02 opts in and CMP-08 pays quarterly tax.' },
  { term: 'Form GST REG-01', meaning: 'Application form for GST registration. Part A gives a TRN and Part B collects business details.' },
  { term: 'Form GST REG-16', meaning: 'Application form to cancel a GST registration.' },
  { term: 'Revocation of cancellation', meaning: 'An application to restore a cancelled GST registration after clearing pending returns, tax and late fee within the time allowed.' },
  { term: 'ASMT-10 / ASMT-11', meaning: 'ASMT-10 is a scrutiny notice pointing out a return discrepancy. ASMT-11 is the taxpayer reply with explanation and proof.' },
  { term: 'DRC-03', meaning: 'Form used to pay tax, interest or late fee voluntarily when a mismatch or short payment is found.' },
  { term: 'Section 17(5) blocked credit', meaning: 'A list of purchases on which input tax credit is not allowed, such as many motor vehicles, food and beverages, club membership and personal use.' },
  { term: 'Section 16 conditions', meaning: 'Rules for input tax credit: valid invoice, receipt of goods or services, tax paid by the supplier and invoice appearing in GSTR-2B.' },
  { term: 'Section 61 scrutiny (GST)', meaning: 'Power of the GST officer to scrutinise returns for discrepancies and ask for explanation.' },
  { term: 'Section 73 / 74 demand', meaning: 'GST demand provisions for short payment or non-payment of tax. Section 74 deals with fraud, wilful misstatement or suppression.' },
  { term: 'Section 122 penalty (GST)', meaning: 'Penalty for specified GST offences such as issuing invoices without supply, not issuing invoices or wrong reporting.' },
  { term: 'E-commerce operator TCS', meaning: 'E-commerce operators collect a small percentage of TCS on taxable supplies made through their platform and report it.' },
  { term: 'TDS under GST (section 51)', meaning: 'Certain notified buyers or authorities deduct a small TDS from payments to suppliers and report it in the GST portal.' },
  { term: 'Zero-rated supply', meaning: 'A supply that is taxed at 0%, such as exports. It can be made under a LUT or by paying IGST and claiming a refund.' },
  { term: 'LUT (Letter of Undertaking)', meaning: 'A yearly declaration that lets a registered exporter send goods or services out of India without paying IGST.' },
  { term: 'Refund u/s 54 (GST)', meaning: 'A claim for refund of accumulated input tax credit, IGST paid on exports or other excess tax, within the time allowed.' },
  { term: 'GSTR-1 Table 6A', meaning: 'Table for reporting export invoices in GSTR-1. It is used for the shipping bill and refund matching.' },
  { term: 'E-invoicing / IRN', meaning: 'For notified B2B supplies, the seller must generate an Invoice Reference Number and QR code from the Invoice Registration Portal.' },
  { term: 'Invoice Registration Portal (IRP)', meaning: 'The system that validates an e-invoice, gives the IRN and QR code and sends the data to GST and e-way bill systems.' },
  { term: 'GSTIN cancellation', meaning: 'The closure or cancellation of a GST registration by the officer or by application. Pending returns and dues must be cleared.' },
  { term: 'Suspension of GSTIN', meaning: 'A temporary block on a GSTIN when returns are not filed or on other defaults. Returns and verification may be needed to restore it.' },
  { term: 'MSME', meaning: 'Micro, Small and Medium Enterprises registered under the MSMED Act. The Udyam certificate shows the enterprise category.' },
  { term: 'Udyam registration', meaning: 'Online registration for MSMEs. It gives an Udyam number and certificate used to claim MSME benefits and payment protection.' },
  { term: 'Micro and small enterprise', meaning: 'The categories of MSME based on investment and turnover limits. The protection for delayed payment applies to micro and small enterprises.' },
  { term: '45-day payment rule', meaning: 'MSMED Act rule that a buyer must pay a micro or small enterprise within 45 days of acceptance where there is a written agreement, and within 15 days otherwise.' },
  { term: 'MSMED Act', meaning: 'The Micro, Small and Medium Enterprises Development Act, 2006. It covers MSME registration, delayed payment and recovery.' },
  { term: 'Private limited company', meaning: 'A company limited by shares, separate from its directors and shareholders. It files ITR-6 and follows Companies Act compliance.' },
  { term: 'Director', meaning: 'A person appointed to manage a company. A director cannot file ITR-1 or ITR-4, even if the only income is salary.' },
  { term: 'ITR-6', meaning: 'Income tax return for companies, except companies claiming exemption under section 11. Companies need audited accounts.' },
  { term: 'ITR-5', meaning: 'Income tax return for partnership firms, LLPs, AOPs and similar entities.' },
  { term: 'ITR-7', meaning: 'Income tax return for charitable trusts, religious trusts, political parties and certain other entities claiming exemption.' },
  { term: 'Section 56(2)(viib)', meaning: 'Provisions that tax share premium received by a company above fair market value as income from other sources, subject to exceptions.' },
  { term: 'Angel tax', meaning: 'The common name for tax on share premium from investors above the fair market value of shares under section 56(2)(viib).' },
  { term: 'Fair market value (FMV)', meaning: 'The value of an asset or share based on a prescribed valuation method. Used in capital gains, share premium and several tax rules.' },
  { term: 'Turnover reconciliation', meaning: 'Matching sales in the books with GST returns and the ITR. Differences from credit notes, exports and timing must be explained.' },
  { term: '12A / 12AB registration', meaning: 'Income tax registration for a charitable trust or institution. It provides exemption subject to conditions on income application and compliance.' },
  { term: 'Section 11 exemption', meaning: 'Exemption for income applied to charitable or religious purposes by a registered trust or institution.' },
  { term: 'FCRA registration', meaning: 'Registration under the Foreign Contribution (Regulation) Act required to receive foreign contributions and maintain separate accounts.' },
  { term: 'Condonation of delay', meaning: 'A request to the tax authority to excuse a delay in filing or compliance, allowed only where the law permits and the facts justify it.' },
  { term: 'GST late fee', meaning: 'A daily fee for late filing of GST returns. It is paid in cash and cannot be paid using input tax credit.' },
  { term: 'Interest on short-paid tax', meaning: 'Interest charged when GST or income tax is paid late or short, at the rate and period set by law.' },
  { term: 'Form GST REG-21', meaning: 'Application form for revocation of cancellation of GST registration.' },
];

export function caseSearchText(c) {
  const status = c.status || 'Solved';
  return [
    c.cat, status, c.title, c.problem, c.legal, c.solved, c.reason || '', c.lesson,
    ...(c.terms || []), 'What went wrong', 'Legal issue and terms',
    status === 'Unsolved' ? 'What was done so far' : 'How it was solved',
    'Why it is still open', 'Lesson',
  ].join(' ').toLowerCase();
}

export function termSearchText(t) {
  return `${t.term || ''} ${t.meaning || ''}`.toLowerCase();
}

export function filterCases(query = '', category = 'All', status = 'All') {
  const q = String(query || '').trim().toLowerCase();
  return REAL_CASES.filter((c) => {
    const st = c.status || 'Solved';
    if (category !== 'All' && c.cat !== category) return false;
    if (status !== 'All' && st !== status) return false;
    return !q || caseSearchText(c).includes(q);
  });
}

export function filterTerms(query = '') {
  const q = String(query || '').trim().toLowerCase();
  return LEGAL_TERMS.filter((t) => !q || termSearchText(t).includes(q));
}

function caseCardHtml(c) {
  const tr = caseContent(c, lang());
  const chips = c.terms.map((t) => `<span class="rtk-chip">${esc(t)}</span>`).join('');
  const status = c.status || 'Solved';
  const open = status === 'Unsolved';
  const searchText = [caseSearchText(c), tr.title, tr.problem, tr.legal, tr.solved, tr.lesson, tr.reason || ''].join(' ').toLowerCase();
  return `<article class="rtk-card${open ? ' rtk-open' : ''}" data-rtk-case="${esc(c.id)}" data-rtk-cat="${esc(c.cat)}" data-rtk-status="${esc(status)}" data-rtk-search="${esc(searchText)}">
    <div class="rtk-top"><span class="badge">${esc(c.cat)}</span><span class="badge ${open ? 'warn' : 'ok'}">${esc(status)}</span></div>
    <h3>${esc(tr.title)}</h3>
    <div class="rtk-block"><h4>What went wrong</h4><p>${esc(tr.problem)}</p></div>
    <div class="rtk-block"><h4>Legal issue and terms</h4><p>${esc(tr.legal)}</p></div>
    <div class="rtk-block ${open ? 'rtk-open-block' : 'rtk-solved'}"><h4>${open ? 'What was done so far' : 'How it was solved'}</h4><p>${esc(tr.solved)}</p></div>
    ${open && tr.reason ? `<div class="rtk-block rtk-reason"><h4>Why it is still open</h4><p>${esc(tr.reason)}</p></div>` : ''}
    <div class="rtk-block rtk-lesson"><h4>Lesson</h4><p>${esc(tr.lesson)}</p></div>
    <div class="rtk-chips">${chips}</div>
  </article>`;
}

function termCardHtml(t) {
  const tr = legalContent(t, lang());
  const searchText = `${termSearchText(t)} ${tr.meaning || ''}`.toLowerCase();
  return `<article class="rtk-term" data-rtk-term data-rtk-search="${esc(searchText)}">
    <h3>${esc(t.term)}</h3>
    <p>${esc(tr.meaning)}</p>
  </article>`;
}

export function rightToKnowPage(params) {
  const initialQ = String(params?.get?.('q') || '').slice(0, 80);
  const solvedCount = REAL_CASES.filter((c) => (c.status || 'Solved') === 'Solved').length;
  const openCount = REAL_CASES.length - solvedCount;
  const body = `
    <div class="training-banner" role="note"><b>TRAINING ONLY.</b> ${esc(TRAINING_BANNER.replace('TRAINING ONLY. ', ''))} These study cases are anonymised learning notes, not legal advice.</div>

    <div class="page-head rtk-head">
      <div>
        <div class="eyebrow">Practice Vault · real-world filing problems</div>
        <h1>Right to Know</h1>
        <p>Real-world issues people face after a wrong filing — what went wrong, the legal term for it, what was done, and why some cases are still open. Search by problem, section or legal term.</p>
      </div>
      <div class="toolbar"><a class="btn sm ghost" href="#practice-data">← Practice Data</a><a class="btn sm ghost" href="#sample-documents">Sample Documents</a></div>
    </div>
    <p class="content-meta small muted" data-content-meta>${contentMetaHtml()}</p>

    <div class="inline-note warn-note" style="margin-bottom:14px">
      These are common patterns written as study cases. Personal names are omitted and amounts are illustrative. Rules and figures are learning notes only — always verify the current Act, Rules and official notifications before acting on a real matter.
    </div>

    <div class="card learn-tools rtk-tools">
      <form class="learn-search" role="search">
        <span class="search-ico" aria-hidden="true">⌕</span>
        <input id="rtk-search" type="search" value="${esc(initialQ)}" placeholder="Search issues and legal terms — try &quot;139(9)&quot;, &quot;GSTR-2B&quot;, &quot;TDS&quot;, &quot;penalty&quot;, &quot;AIS&quot;…" aria-label="Search Right to Know" autocomplete="off">
      </form>
      <div class="rtk-filters">
        <div class="chip-row" id="rtk-cats" role="group" aria-label="Filter cases by category">
          <button type="button" class="chip active" data-rtk-cat="All">All</button>
          ${CASE_CATEGORIES.map((c) => `<button type="button" class="chip" data-rtk-cat="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
        <div class="chip-row" id="rtk-status" role="group" aria-label="Filter cases by status">
          <button type="button" class="chip active" data-rtk-status="All">All status</button>
          <button type="button" class="chip" data-rtk-status="Solved">Solved (${solvedCount})</button>
          <button type="button" class="chip" data-rtk-status="Unsolved">Unsolved (${openCount})</button>
        </div>
      </div>
      <div class="small muted" id="rtk-count" aria-live="polite">${REAL_CASES.length} cases · ${LEGAL_TERMS.length} legal terms shown</div>
    </div>

    <div class="section-title-row between rtk-section-head">
      <div><div class="eyebrow">Wrong filing, right lesson</div><h2>Real-world cases — solved and still open</h2></div>
      <span class="muted small">${solvedCount} solved · ${openCount} unsolved</span>
    </div>
    <div class="rtk-grid" id="rtk-cases">${REAL_CASES.map(caseCardHtml).join('')}</div>
    <div class="empty" id="rtk-empty" hidden><p>No case matches your search.</p></div>

    <div class="section-title-row between rtk-section-head">
      <div><div class="eyebrow">Plain-language legal dictionary</div><h2>Legal terms — your right to know</h2></div>
      <span class="muted small">${LEGAL_TERMS.length} terms</span>
    </div>
    <div class="rtk-term-grid" id="rtk-terms">${LEGAL_TERMS.map(termCardHtml).join('')}</div>
    <div class="empty" id="rtk-term-empty" hidden><p>No legal term matches your search.</p></div>`;

  return {
    html: `<div class="rtk-page">${body}</div>`,
    mount(root) {
      const input = $('#rtk-search', root);
      input?.closest('form')?.addEventListener('submit', (e) => e.preventDefault());
      const count = $('#rtk-count', root);
      const empty = $('#rtk-empty', root);
      const termEmpty = $('#rtk-term-empty', root);
      const caseCards = $$('[data-rtk-case]', root);
      const termCards = $$('[data-rtk-term]', root);
      let cat = 'All';
      let status = 'All';
      const paint = () => {
        const q = String(input?.value || '').trim().toLowerCase();
        let cases = 0;
        let terms = 0;
        caseCards.forEach((card) => {
          const st = card.dataset.rtkStatus || 'Solved';
          const hay = card.dataset.rtkSearch || card.textContent.toLowerCase();
          const show = (cat === 'All' || card.dataset.rtkCat === cat) && (status === 'All' || st === status) && (!q || hay.includes(q));
          card.hidden = !show;
          if (show) cases += 1;
        });
        termCards.forEach((card) => {
          const hay = card.dataset.rtkSearch || card.textContent.toLowerCase();
          const show = !q || hay.includes(q);
          card.hidden = !show;
          if (show) terms += 1;
        });
        if (empty) empty.hidden = cases > 0;
        if (termEmpty) termEmpty.hidden = terms > 0;
        if (count) count.textContent = `${cases} of ${caseCards.length} cases · ${terms} of ${termCards.length} legal terms shown`;
      };
      input?.addEventListener('input', paint);
      if (initialQ) paint();
      $$('button[data-rtk-cat]', root).forEach((btn) => btn.addEventListener('click', () => {
        cat = btn.dataset.rtkCat || 'All';
        $$('button[data-rtk-cat]', root).forEach((b) => b.classList.toggle('active', b === btn));
        paint();
      }));
      $$('button[data-rtk-status]', root).forEach((btn) => btn.addEventListener('click', () => {
        status = btn.dataset.rtkStatus || 'All';
        $$('button[data-rtk-status]', root).forEach((b) => b.classList.toggle('active', b === btn));
        paint();
      }));
    },
  };
}
