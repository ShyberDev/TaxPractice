// Right to Know (#right-to-know): anonymised real-world wrong-filing patterns,
// how each problem was solved, and the legal terms involved.
// These are learning notes built from common filing problems already covered in
// the study library. They are not legal advice. Names are omitted and amounts
// are illustrative. Always check the current Act, Rules and notifications.

import { esc, $, $$ } from '../ui.js';
import { TRAINING_BANNER } from './common.js';

export const CASE_CATEGORIES = ['GST', 'Income Tax', 'TDS', 'MSME'];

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
];

function caseCardHtml(c) {
  const chips = c.terms.map((t) => `<span class="rtk-chip">${esc(t)}</span>`).join('');
  return `<article class="rtk-card" data-rtk-case="${esc(c.id)}" data-rtk-cat="${esc(c.cat)}">
    <div class="rtk-top"><span class="badge">${esc(c.cat)}</span><span class="badge ok">Solved</span></div>
    <h3>${esc(c.title)}</h3>
    <div class="rtk-block"><h4>What went wrong</h4><p>${esc(c.problem)}</p></div>
    <div class="rtk-block"><h4>Legal issue and terms</h4><p>${esc(c.legal)}</p></div>
    <div class="rtk-block rtk-solved"><h4>How it was solved</h4><p>${esc(c.solved)}</p></div>
    <div class="rtk-block rtk-lesson"><h4>Lesson</h4><p>${esc(c.lesson)}</p></div>
    <div class="rtk-chips">${chips}</div>
  </article>`;
}

function termCardHtml(t) {
  return `<article class="rtk-term" data-rtk-term>
    <h3>${esc(t.term)}</h3>
    <p>${esc(t.meaning)}</p>
  </article>`;
}

export function rightToKnowPage() {
  const body = `
    <div class="training-banner" role="note"><b>TRAINING ONLY.</b> ${esc(TRAINING_BANNER.replace('TRAINING ONLY. ', ''))} These study cases are anonymised learning notes, not legal advice.</div>

    <div class="page-head rtk-head">
      <div>
        <div class="eyebrow">Practice Vault · real-world filing problems</div>
        <h1>Right to Know</h1>
        <p>Real-world issues people face after a wrong filing — what went wrong, the legal term for it, and how it was solved. Search by problem, section or legal term.</p>
      </div>
      <div class="toolbar"><a class="btn sm ghost" href="#practice-data">← Practice Data</a><a class="btn sm ghost" href="#sample-documents">Sample Documents</a></div>
    </div>

    <div class="inline-note warn-note" style="margin-bottom:14px">
      These are common patterns written as study cases. Personal names are omitted and amounts are illustrative. Rules and figures are learning notes only — always verify the current Act, Rules and official notifications before acting on a real matter.
    </div>

    <div class="card learn-tools rtk-tools">
      <form class="learn-search" role="search" onsubmit="return false">
        <span class="search-ico" aria-hidden="true">⌕</span>
        <input id="rtk-search" type="search" placeholder="Search issues and legal terms — try &quot;139(9)&quot;, &quot;GSTR-2B&quot;, &quot;TDS&quot;, &quot;penalty&quot;, &quot;AIS&quot;…" aria-label="Search Right to Know" autocomplete="off">
      </form>
      <div class="chip-row" id="rtk-cats" role="group" aria-label="Filter cases by category">
        <button type="button" class="chip active" data-rtk-cat="All">All</button>
        ${CASE_CATEGORIES.map((c) => `<button type="button" class="chip" data-rtk-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
      <div class="small muted" id="rtk-count" aria-live="polite">${REAL_CASES.length} cases · ${LEGAL_TERMS.length} legal terms shown</div>
    </div>

    <div class="section-title-row between rtk-section-head">
      <div><div class="eyebrow">Wrong filing, right lesson</div><h2>Real-world cases and how they were solved</h2></div>
      <span class="muted small">${REAL_CASES.length} solved cases</span>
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
      const count = $('#rtk-count', root);
      const empty = $('#rtk-empty', root);
      const termEmpty = $('#rtk-term-empty', root);
      const caseCards = $$('[data-rtk-case]', root);
      const termCards = $$('[data-rtk-term]', root);
      let cat = 'All';
      const paint = () => {
        const q = String(input?.value || '').trim().toLowerCase();
        let cases = 0;
        let terms = 0;
        caseCards.forEach((card) => {
          const show = (cat === 'All' || card.dataset.rtkCat === cat) && (!q || card.textContent.toLowerCase().includes(q));
          card.hidden = !show;
          if (show) cases += 1;
        });
        termCards.forEach((card) => {
          const show = !q || card.textContent.toLowerCase().includes(q);
          card.hidden = !show;
          if (show) terms += 1;
        });
        if (empty) empty.hidden = cases > 0;
        if (termEmpty) termEmpty.hidden = terms > 0;
        if (count) count.textContent = `${cases} of ${caseCards.length} cases · ${terms} of ${termCards.length} legal terms shown`;
      };
      input?.addEventListener('input', paint);
      $$('[data-rtk-cat]', root).forEach((btn) => btn.addEventListener('click', () => {
        cat = btn.dataset.rtkCat || 'All';
        $$('[data-rtk-cat]', root).forEach((b) => b.classList.toggle('active', b === btn));
        paint();
      }));
    },
  };
}
