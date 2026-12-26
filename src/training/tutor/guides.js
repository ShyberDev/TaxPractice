// Sanitised tutor guides and FAQ entries adapted from classroom study material.
// Pure data only: no DOM, no storage, no HTML strings. All names and amounts
// are fictional practice data. Statutory figures are study notes, not advice.

function g(id, category, title, summary, o = {}) {
  return {
    id, category, title, summary,
    readMins: o.readMins || 5,
    tags: o.tags || [category, title],
    documents: o.documents || [{ name: 'Study notes', note: 'Classroom practice reference sheet' }],
    facts: o.facts || [summary],
    dueDates: o.dueDates || [],
    mistakes: o.mistakes || ['Always check the current Act, Rules and notifications before applying a figure to a real return.'],
    notes: o.notes || [],
    practice: o.practice || [],
    sections: o.sections || [],
    relatedLabs: o.relatedLabs || ['tax-calculator'],
    relatedPapers: o.relatedPapers || [],
  };
}

export const TUTOR_GUIDES = [
  g('income-tax-act-2025', 'Income Tax', 'Income-tax Act, 2025 — what changed',
    'The Income-tax Act, 2025 replaces the 1961 Act from 1 April 2026 with plain-language sections and renumbered provisions. Learn the old-to-new section map used across this platform.', {
      readMins: 6, tags: ['Act 2025', 'sections', 'new regime'],
      documents: [{ name: 'Old to new section map', note: 'Reference table for TY 2026-27' }],
      facts: [
        'The Income-tax Act, 2025 applies from Tax Year 2026-27 (AY 2027-28). Old Act references are shown in brackets in this platform for continuity.',
        'The new regime is the default regime under section 202 (old 115BAC); the old regime continues only if opted for in the prescribed manner.',
        'Standard deduction is section 19 (old 16(ia)); house property is Chapter IV sections 15 to 22 (old 22 to 27).',
      ],
      dueDates: [{ label: 'Act effective', date: '1 April 2026', note: 'First tax year under the 2025 Act is TY 2026-27.' }],
      mistakes: ['Quoting only the old section number in answers for Tax Year 2026-27; show both, for example section 19 (old 16(ia)).', 'Treating the new regime as optional by default.'],
      sections: [
        { t: 'p', text: 'The Income-tax Act, 2025 renumbers the provisions and simplifies the language. Questions and forms for Tax Year 2026-27 refer to the new section numbers. Old numbers are still used in older study material, so both are shown together on this platform.' },
        { t: 'table', title: 'Common old-to-new section references', headers: ['Topic', 'Old Act', '2025 Act'], rows: [
          ['Standard deduction salary', '16(ia)', '19'],
          ['House property income', '22 to 27', '15 to 22'],
          ['Self-occupied interest', '24(b)', '22'],
          ['Deductions Chapter VI-A', '80C, 80CCD, 80D, 80TTA', '123, 124, 126, 130'],
          ['Rebate', '87A', '156'],
          ['Default new regime', '115BAC', '202'],
          ['Due date for return', '139(1)', '263'],
        ] },
        { t: 'note', title: 'Use both references', text: 'Write the 2025 Act section first and the old section in brackets. This matches the utility, review and expected answers for TY 2026-27.' },
      ],
      relatedLabs: ['tax-calculator', 'itr1-cases'], relatedPapers: ['individual-practical-20', 'itr-forms-20'],
    }),

  g('salary-hra', 'Income Tax', 'Salary and HRA — exemptions and TY 2026-27 changes',
    'Compute salary income, standard deduction, HRA exemption and the new TY 2026-27 HRA rule for metro cities, with old vs new regime treatment.', {
      readMins: 7, tags: ['salary', 'HRA', 'standard deduction'],
      documents: [{ name: 'Salary certificate and rent receipts', note: 'Basic plus DA, HRA received, rent paid and metro city' }],
      facts: [
        'Standard deduction: ₹75,000 under the new regime and ₹50,000 under the old regime.',
        'HRA exemption under the old regime is the least of: HRA received; 50% of basic plus DA for Delhi, Mumbai, Kolkata and Chennai (40% for other cities); rent paid minus 10% of basic plus DA.',
        'From TY 2026-27, the HRA city percentage is 50% for Hyderabad and other metro cities (earlier 40%), with a corresponding change from FY 2025-26.',
        'Employer NPS under section 124 (old 80CCD(2)) is allowed in the new regime up to 14% of salary.',
      ],
      dueDates: [{ label: 'Form 124 (old Form 12BB)', date: 'Before salary TDS declaration', note: 'Employees declare investments and rent to the employer in Form 124 from 1 April 2026.' }],
      mistakes: ['Deducting HRA exemption in the new regime — HRA is not allowed under section 202.', 'Using 40% for Hyderabad for TY 2026-27 instead of 50%.'],
      practice: [
        { q: 'Basic plus DA ₹6,00,000, HRA ₹3,00,000, rent ₹3,60,000, Hyderabad. Exempt HRA for TY 2026-27?', a: 'Least of ₹3,00,000; 50% of ₹6,00,000 = ₹3,00,000; rent minus 10% = ₹3,00,000. Exempt ₹3,00,000 (FY 2025-26 was ₹2,40,000 at 40%).' },
      ],
      sections: [
        { t: 'p', text: 'Salary income is computed under sections 15 to 19 (old 15 to 17). Gross salary includes basic, DA, allowances, bonus and taxable perquisites. Deductions available depend on the regime.' },
        { t: 'formula', title: 'HRA exemption (old regime only)', lines: [
          'Least of: HRA received',
          '        50% of basic + DA (Delhi, Mumbai, Kolkata, Chennai, Hyderabad from TY 2026-27)',
          '        40% of basic + DA (other cities)',
          '        Rent paid minus 10% of basic + DA',
        ] },
        { t: 'example', title: 'Mr Imran — Hyderabad HRA', steps: [
          'Basic plus DA ₹6,00,000; HRA received ₹3,00,000; rent paid ₹3,60,000.',
          'Limit 1: HRA received = ₹3,00,000.',
          'Limit 2: 50% of ₹6,00,000 = ₹3,00,000 (TY 2026-27).',
          'Limit 3: ₹3,60,000 minus ₹60,000 = ₹3,00,000.',
          'Least is ₹3,00,000, so exempt HRA = ₹3,00,000.',
        ] },
        { t: 'ul', title: 'What the new regime allows', items: ['Standard deduction ₹75,000 (section 19).', 'Employer NPS up to 14% of basic plus DA (section 124).', 'Family pension deduction standard rate as notified.', 'No HRA exemption, no chapter VI-A deductions and no self-occupied interest.'] },
      ],
      relatedLabs: ['tax-calculator', 'itr1-cases', 'deductions'], relatedPapers: ['salaried-20', 'individual-practical-20'],
    }),

  g('house-property', 'Income Tax', 'House property — rent, let-out, self-occupied and deemed let-out',
    'Compute income from house property for self-occupied, let-out and deemed let-out houses, including municipal taxes, 30% deduction, interest limits and loss set-off.', {
      readMins: 8, tags: ['house property', 'home loan', 'deemed let-out'],
      documents: [{ name: 'Loan interest certificate', note: 'Interest paid during the year, pre-construction interest and possession date' }, { name: 'Rent agreement', note: 'Rent receivable and fair rent' }],
      facts: [
        'Gross annual value is the higher of expected rent (municipal value or fair rent) and actual rent received or receivable, subject to vacancy.',
        'Municipal taxes actually paid by the owner are deducted from gross annual value.',
        'A flat 30% deduction is allowed from net annual value for repairs and collection.',
        'Self-occupied house interest is allowed up to ₹2,00,000 in the old regime; nil in the new regime.',
        'Loss under the head house property can be set off against other income up to ₹2,00,000 in the same year; the balance is carried forward for up to 8 years.',
        'Two self-occupied houses can be treated as self-occupied without notional rent; a house held vacant is generally deemed let-out.',
      ],
      mistakes: ['Claiming self-occupied interest in the new regime.', 'Deducting municipal taxes that are only billed but not paid.', 'Setting off more than ₹2,00,000 of house property loss against salary in one year.'],
      practice: [
        { q: 'Rent ₹6,00,000 a year, municipal taxes ₹20,000, new regime. House property income and tax?', a: 'Net annual value ₹5,80,000; 30% deduction ₹1,74,000; income ₹4,06,000. Deduction from salary and slab tax apply; rebate may make tax nil.' },
      ],
      sections: [
        { t: 'formula', title: 'House property income', lines: [
          'Gross annual value (expected rent or actual rent, whichever is higher, less vacancy)',
          'Less: municipal taxes actually paid',
          'Net annual value',
          'Less: 30% standard deduction on net annual value',
          'Less: interest on loan for the house',
          '= Income from house property (can be a loss)',
        ] },
        { t: 'compare', title: 'Old regime vs new regime', left: { title: 'Old regime', items: ['Self-occupied interest up to ₹2,00,000', 'Pre-construction interest in 5 instalments', 'House property loss set off up to ₹2,00,000', 'Chapter VI-A deductions available'] }, right: { title: 'New regime (section 202)', items: ['Self-occupied interest not allowed', 'Let-out and deemed let-out interest fully allowed', 'Same 30% deduction on net annual value', 'Loss set off up to ₹2,00,000 against other income'] } },
        { t: 'note', title: 'Deemed let-out', text: 'When a house is held vacant or let below fair rent, expected rent is substituted for actual rent. Two houses may be claimed as self-occupied; a third house is deemed let-out in the old scheme of two self-occupied houses.' },
        { t: 'table', title: 'Interest summary', headers: ['House type', 'Old regime', 'New regime'], rows: [
          ['Self-occupied', 'Up to ₹2,00,000 per year', 'Not allowed'],
          ['Let-out', 'Full interest (subject to set-off limit)', 'Full interest (subject to set-off limit)'],
          ['Pre-construction', '1/5 for five years from possession (old regime)', 'Not available for self-occupied'],
        ] },
      ],
      relatedLabs: ['house-property', 'house-property-calculator', 'itr1-cases'], relatedPapers: ['home-loan-15', 'individual-practical-20'],
    }),

  g('deductions-old-new', 'Income Tax', 'Deductions old vs new regime',
    'Compare the old regime deductions (section 123, 124, 126 and others) with the new regime under section 202 and choose the better regime with worked cases.', {
      readMins: 7, tags: ['deductions', 'regime comparison', 'old vs new'],
      documents: [{ name: 'Investment and insurance receipts', note: 'PPF, NPS, health insurance premium and home loan certificate' }],
      facts: [
        'Old regime deductions: section 123 (old 80C) up to ₹1,50,000; section 126 (old 80D) health insurance; section 124 (old 80CCD(2)) employer NPS 10% of salary for private employers.',
        'New regime under section 202: standard deduction ₹75,000, employer NPS up to 14% of salary and a few specified deductions; most chapter VI-A deductions are not allowed.',
        'Section 124 employer NPS contribution is allowed in the new regime at 14% of salary for private employers too.',
        'From TY 2026-27, an employee declares investments to the employer in Form 124 (old Form 12BB).',
      ],
      mistakes: ['Claiming PPF or health insurance deduction in the new regime.', 'Forgetting to add employer NPS back only when it exceeds the allowed percentage.'],
      practice: [
        { q: 'Salary ₹9,00,000. PPF ₹1,50,000 and health insurance ₹25,000. Better regime?', a: 'New regime tax is nil because income after standard deduction ₹8,25,000 gets rebate; old regime tax is ₹49,400. Choose the new regime.' },
      ],
      sections: [
        { t: 'table', title: 'Deduction map for Tax Year 2026-27', headers: ['Provision', 'Old regime', 'New regime'], rows: [
          ['Section 123 (old 80C)', 'Up to ₹1,50,000', 'Not allowed'],
          ['Section 124 (old 80CCD(2)) employer NPS', 'Private sector 10% of salary', 'Up to 14% of salary'],
          ['Section 126 (old 80D) health insurance', 'Allowed within limits', 'Not allowed'],
          ['Section 130 (old 80TTA/TTB) interest', 'Allowed (₹10,000 basic; ₹50,000 senior)', 'Not allowed'],
          ['Standard deduction section 19', '₹50,000', '₹75,000'],
        ] },
        { t: 'formula', title: 'Regime selection', lines: ['Definitely new regime: no deductions and no self-occupied interest.', 'Definitely old regime: large deductions or self-occupied interest above the extra rebate.', 'Mixed: compute both regimes for the same total income and pick the lower tax.'] },
        { t: 'example', title: 'Gopal — old vs new', steps: ['New: gross ₹9,00,000 minus ₹75,000 = ₹8,25,000; slab tax ₹22,500 is fully covered by rebate; tax nil.', 'Old: ₹9,00,000 minus ₹50,000 minus ₹1,50,000 PPF minus ₹25,000 health = ₹6,75,000; tax ₹47,500 plus 4% cess = ₹49,400.', 'Better regime: new regime.'] },
      ],
      relatedLabs: ['deductions', 'tax-calculator', 'itr1-cases'], relatedPapers: ['individual-practical-20', 'salaried-20'],
    }),

  g('capital-gains-basics', 'Capital Gains', 'Capital gains — classification, holding period and computation',
    'Learn what is a capital asset, short-term vs long-term holding, cost of acquisition, sale expenses, grandfathering and the TY 2026-27 rate structure.', {
      readMins: 7, tags: ['capital gains', 'holding period', 'capital asset'],
      documents: [{ name: 'Broker or sale statement', note: 'Buy date, buy cost, sale date, sale value and expenses' }, { name: 'Demat transaction summary', note: 'STT and exit load details where applicable' }],
      facts: [
        'Listed equity shares and equity-oriented mutual funds are short-term if held up to 12 months and long-term if held more than 12 months.',
        'Grandfathering for listed equity acquired before 1 February 2018: cost is the higher of actual cost and the lower of fair market value on 31 January 2018 and sale price.',
        'For TY 2026-27, STCG on listed equity under section 196 (old 111A) is 20%; LTCG under section 198 (old 112A) is 12.5% after the ₹1,25,000 exemption.',
        'Cess of 4% applies on the tax; surcharge applies at higher income slabs.',
      ],
      mistakes: ['Using the 15% old STCG rate for TY 2026-27; the rate is 20%.', 'Forgetting to deduct brokerage and transfer expenses from sale consideration.'],
      sections: [
        { t: 'p', text: 'A capital gain arises when a capital asset is transferred for more than its cost of acquisition. First classify the asset and holding period, then compute the gain and apply the correct rate.' },
        { t: 'formula', title: 'Full value of consideration', lines: ['Sale price', 'Less: expenses of transfer (brokerage, STT where not already paid, exit load, legal charges)', 'Less: cost of acquisition (with grandfathering where applicable)', 'Less: cost of improvement', '= Capital gain'] },
        { t: 'table', title: 'Holding period for common assets', headers: ['Asset', 'Short-term if held', 'Long-term if held'], rows: [
          ['Listed equity shares / equity MF', 'Up to 12 months', 'More than 12 months'],
          ['Unlisted shares', 'Up to 24 months', 'More than 24 months'],
          ['Land or building', 'Up to 24 months', 'More than 24 months'],
          ['Debt mutual funds', 'Up to 24 months', 'More than 24 months'],
          ['Gold and jewellery', 'Up to 24 months', 'More than 24 months'],
        ] },
        { t: 'example', title: 'Equity mutual fund STCG', steps: ['Redeemed for ₹5,60,000 with exit load ₹1,000; cost ₹5,00,000.', 'Net consideration ₹5,59,000 minus cost ₹5,00,000 = gain ₹59,000.', 'STCG at 20% = ₹11,800; cess 4% ₹472; total tax ₹12,272.'] },
      ],
      relatedLabs: ['capital-gains', 'capital-gains-calculator'], relatedPapers: ['capital-gains-22', 'individual-practical-20'],
    }),

  g('capital-gains-rates', 'Capital Gains', 'Capital gains rates and indexation for TY 2026-27',
    'Asset-wise rates after 23 July 2024: listed equity 20% / 12.5%, property and gold 12.5% with a 20% indexation option for pre-23 July 2024 acquisitions, and debt funds at slab rates.', {
      readMins: 6, tags: ['capital gains', 'rates', 'indexation'],
      documents: [{ name: 'Cost Inflation Index table', note: 'CII values used for indexation of long-term gains' }],
      facts: [
        'Listed equity shares and equity mutual funds: STCG 20% (old 111A), LTCG 12.5% (old 112A) above ₹1,25,000, cess 4% extra.',
        'Land, building and gold acquired before 23 July 2024: long-term rate is 12.5% without indexation or 20% with indexation, at the taxpayer choice.',
        'Assets acquired on or after 23 July 2024: long-term gains taxed at 12.5% without indexation.',
        'Debt mutual funds and other specified funds for TY 2026-27 are taxed at the applicable slab rates without indexation.',
      ],
      mistakes: ['Applying indexation to listed equity LTCG — indexation is not allowed for section 198 (old 112A).', 'Using 20% LTCG with indexation for property bought after 23 July 2024.'],
      sections: [
        { t: 'table', title: 'Rate chart (resident individual, 4% cess extra)', headers: ['Asset', 'Short-term', 'Long-term'], rows: [
          ['Listed equity / equity MF (STT paid)', '20% section 196', '12.5% above ₹1.25 lakh section 198'],
          ['Land or building', 'Slab rates', '12.5% (20% with indexation only if acquired before 23 July 2024)'],
          ['Gold', 'Slab rates', '12.5% (20% with indexation option for older acquisitions)'],
          ['Debt mutual funds', 'Slab rates', 'Slab rates (no indexation)'],
          ['Unlisted shares', 'Slab rates', '12.5%'],
        ] },
        { t: 'formula', title: 'Indexed cost', lines: ['Indexed cost = actual cost × Cost Inflation Index of sale year ÷ Cost Inflation Index of purchase year', 'Compare tax with indexation at 20% and without indexation at 12.5%; use the lower one where the option applies.'] },
        { t: 'note', title: 'Surcharge and cess', text: 'Surcharge applies on the tax at the applicable slab when total income crosses ₹50 lakh. Health and education cess of 4% is added on tax plus surcharge in every case.' },
      ],
      relatedLabs: ['capital-gains', 'capital-gains-calculator'], relatedPapers: ['capital-gains-22'],
    }),

  g('capital-gains-exemptions', 'Capital Gains', 'Capital gains exemptions — 54, 54F, 54EC and 54B',
    'Use the main capital gains exemptions: house purchase or construction under 54 (old 54 and 54F), bonds under 54EC and agricultural land under 54B, with time limits.', {
      readMins: 6, tags: ['capital gains', 'exemptions', 'section 54'],
      documents: [{ name: 'Purchase or construction documents', note: 'Agreement date, registration date, builder receipts and possession letter' }, { name: '54EC bond certificate', note: 'Investment date and amount within six months of transfer' }],
      facts: [
        'Section 54 (old 54): long-term gain on a residential house reinvested in one residential house in India within 1 year before or 2 years after transfer, or constructed within 3 years.',
        'Section 54F (old 54F): long-term gain on any asset other than a house reinvested in a residential house; proportionate exemption applies if not fully invested.',
        'Section 54EC (old 54EC): long-term gain on land or building invested in specified bonds within 6 months, maximum ₹50 lakh in a financial year, lock-in 5 years.',
        'Section 54B (old 54B): long-term gain on agricultural land reinvested in another agricultural land within 2 years.',
      ],
      mistakes: ['Claiming section 54 for a short-term gain.', 'Exceeding the ₹50 lakh cap on 54EC bonds or investing after six months.'],
      sections: [
        { t: 'table', title: 'Main exemptions', headers: ['Section (old)', 'Asset sold', 'Reinvestment', 'Time limit'], rows: [
          ['54 (54)', 'Residential house (long-term)', 'Residential house in India', '1 year before to 2 years after, or construct in 3 years'],
          ['54F (54F)', 'Any long-term asset other than house', 'One residential house in India', '1 year before to 2 years after, or construct in 3 years'],
          ['54EC (54EC)', 'Land or building (long-term)', 'Specified bonds', 'Within 6 months; maximum ₹50 lakh'],
          ['54B (54B)', 'Agricultural land (long-term)', 'Another agricultural land', 'Within 2 years'],
        ] },
        { t: 'formula', title: 'Exemption under 54 or 54F', lines: ['54: exemption = cost of new house, limited to the capital gain', '54F: exemption = capital gain × cost of new house ÷ net consideration', 'Unused capital gain must be deposited in the Capital Gains Account Scheme before the due date.'] },
        { t: 'note', title: 'Practice note', text: 'Only the long-term gain is exempt. STCG can never be exempted under these sections. Keep possession and payment records for the new house.' },
      ],
      relatedLabs: ['capital-gains', 'capital-gains-calculator'], relatedPapers: ['capital-gains-22'],
    }),

  g('capital-gains-setoff', 'Capital Gains', 'Capital gains set-off and carry forward',
    'Set short-term and long-term capital losses against the right gains, carry forward losses for eight years and understand the order of set-off.', {
      readMins: 5, tags: ['capital gains', 'set-off', 'carry forward'],
      facts: [
        'Short-term capital loss can be set off against both short-term and long-term capital gains.',
        'Long-term capital loss can be set off only against long-term capital gains.',
        'Unused capital loss is carried forward for up to 8 assessment years, provided the return is filed within the due date.',
        'House property loss can be set off against capital gains only up to ₹2,00,000 in the same year; capital loss rules are separate.',
      ],
      mistakes: ['Setting a long-term capital loss against salary or other income.', 'Forgetting to file the return on time and losing the carry forward.'],
      sections: [
        { t: 'table', title: 'Set-off matrix', headers: ['Loss type', 'Can set off against STCG', 'Can set off against LTCG', 'Other heads'], rows: [
          ['Short-term capital loss', 'Yes', 'Yes', 'No'],
          ['Long-term capital loss', 'No', 'Yes', 'No'],
        ] },
        { t: 'example', title: 'Order of set-off', steps: ['Current year STCG ₹50,000 and LTCG ₹1,80,000.', 'Brought-forward long-term loss ₹30,000 is set off first against LTCG.', 'Taxable LTCG ₹1,50,000; after ₹1,25,000 exemption, taxable ₹25,000 at 12.5% plus cess.'] },
      ],
      relatedLabs: ['capital-gains', 'capital-gains-calculator'], relatedPapers: ['capital-gains-22'],
    }),

  g('itr-forms-compare', 'Income Tax', 'ITR-1 to ITR-7 — which form to choose',
    'Compare eligibility of ITR-1 to ITR-7 for residents, companies, firms, LLPs, trusts and non-residents, including the TY 2026-27 changes.', {
      readMins: 7, tags: ['ITR forms', 'eligibility', 'Which ITR'],
      documents: [{ name: 'Form selection guide', note: 'Eligibility table for AY 2027-28' }],
      facts: [
        'ITR-1 Sahaj: resident ordinarily resident individual, total income up to ₹50 lakh, salary or pension, up to two house properties, other income (interest, dividend), LTCG on listed equity up to ₹1,25,000, agricultural income up to ₹5,000; not for directors, F&O or foreign assets.',
        'ITR-2: individuals and HUFs not having business or profession income; covers capital gains, more than two houses, foreign assets/directors, LTCG above the ITR-1 limit.',
        'ITR-3: individuals and HUFs with business or professional income (including F&O and presumptive cases where books are maintained).',
        'ITR-4 Sugam: resident individual, HUF or firm (not LLP) with presumptive business income under section 58 (old 44AD), 58A (44ADA) or 58B (44AE) and total income up to ₹50 lakh.',
        'ITR-5: firms (other than LLPs under presumptive), LLPs, AOPs, BOIs; ITR-6: companies other than section 8 companies; ITR-7: trusts, political parties, section 8 companies and other entities claiming exemption.',
      ],
      mistakes: ['Filing ITR-1 with STCG on shares — any STCG excludes ITR-1.', 'Choosing ITR-4 for regular business income without presumptive scheme.', 'Filing ITR-1 when RNOR or non-resident.'],
      sections: [
        { t: 'table', title: 'Quick chooser', headers: ['Situation', 'Form'], rows: [
          ['Salaried, one or two houses, income up to ₹50 lakh', 'ITR-1'],
          ['Salaried + capital gains above ITR-1 limit, or director, or foreign asset', 'ITR-2'],
          ['Business or profession with regular books', 'ITR-3'],
          ['Presumptive business or profession, income up to ₹50 lakh', 'ITR-4'],
          ['LLP (non-presumptive), partnership firm, AOP', 'ITR-5'],
          ['Company (non-section 8)', 'ITR-6'],
          ['Trust, society, political party, section 8 company', 'ITR-7'],
        ] },
        { t: 'note', title: 'Two house properties', text: 'From AY 2026-27, ITR-1 and ITR-4 allow up to two house properties. A third house or brought-forward house property loss needs ITR-2 or ITR-3.' },
      ],
      relatedLabs: ['itr1-cases', 'itr-portal-registration'], relatedPapers: ['itr-forms-20', 'itr-eligibility-10'],
    }),

  g('itr-1-provisions', 'Income Tax', 'ITR-1 Sahaj — schedule provisions and practical points',
    'A practical walkthrough of ITR-1 schedules (Part A General, Schedule EA, Schedule S, Schedule HP, OS, Deductions, Part B-TI, TDS) using classroom case facts.', {
      readMins: 7, tags: ['ITR-1', 'Sahaj', 'schedules'],
      documents: [{ name: 'Form 16 and AIS summary', note: 'Salary, TDS deducted and interest income' }, { name: 'Practice case files', note: 'Fictional salary, rent and deduction documents' }],
      facts: [
        'Part A General has personal details, filing status and bank account details; verify PAN and Aadhaar-linked name.',
        'Schedule EA reports exempt HRA, LTA and other allowances; Schedule S reports salary details including standard deduction and professional tax.',
        'Schedule HP reports income from up to two house properties in ITR-1.',
        'TDS and taxes paid schedules report salary TDS, bank TDS, self-assessment tax and advance tax; advance tax is not shown as TDS.',
        'A salaried person with STCG or capital gains above the ITR-1 limit must move to ITR-2; the practice utility warns before saving.',
      ],
      mistakes: ['Reporting net salary directly in gross salary without showing standard deduction separately.', 'Claiming HRA exemption without rent receipts or in the new regime.'],
      sections: [
        { t: 'ul', title: 'Core schedule order', items: ['Part A General: taxpayer details and bank account.', 'Schedule EA: exempt allowances (old regime HRA).', 'Schedule S: gross salary, standard deduction, professional tax and net salary.', 'Schedule HP: rent, municipal tax and interest.', 'Schedule OS: interest and dividend income.', 'Part C Deductions: chapter VI-A in the old regime.', 'Part B-TI and Part B-TTI: total income, slab tax, rebate, cess and taxes paid.', 'Taxes paid and verification declaration.'] },
        { t: 'example', title: 'Meera Krishnan — see practice lab', text: 'Open the itr1-cases practice lab and work the Meera Krishnan case, then create a matching draft in the ITR utility with the case preset.' },
      ],
      relatedLabs: ['itr1-cases', 'tax-calculator'], relatedPapers: ['itr-eligibility-10', 'itr-forms-20'],
    }),

  g('ais-26as', 'Income Tax', 'AIS and Form 168 (old 26AS) — reconciling annual information',
    'Understand what appears in the Annual Information Statement and Form 168 (old 26AS), and how to accept, disagree or mark feedback before filing the return.', {
      readMins: 5, tags: ['AIS', 'Form 168', 'TDS credit'],
      documents: [{ name: 'AIS statement download', note: 'TDS salary, interest, dividend and SFT entries' }, { name: 'Form 168 tax credit statement', note: 'Deductor-wise TDS and TCS credit' }],
      facts: [
        'Form 168 (old 26AS) shows deductors, TDS sections, amounts paid, tax deducted and tax deposited.',
        'The AIS includes TDS/TCS, interest, dividend, SFT transactions, foreign remittances and other reported information.',
        'Taxpayer feedback in AIS can be submitted as information only, partially or wholly disagree; the deductors may correct the reporting.',
        'Credit for TDS appears only when the deductor has deposited it and filed the statement with the correct PAN.',
      ],
      mistakes: ['Ignoring an AIS entry for interest income and getting a mismatch notice later.', 'Claiming TDS credit not reflected in Form 168.'],
      sections: [
        { t: 'table', title: 'Where an AIS entry lands in the return', headers: ['AIS entry', 'Return schedule', 'Typical action'], rows: [
          ['Salary TDS', 'Salary and TDS schedules', 'Match Form 16; accept'],
          ['Bank interest', 'Other sources', 'Report even if TDS not deducted; feedback information only'],
          ['Dividend', 'Other sources', 'Report and claim TDS credit'],
          ['SFT share sale', 'Capital gains', 'Check with broker statement; disagree if wrong'],
        ] },
        { t: 'note', title: 'Practice lab', text: 'Use the ais-lab practice lab to review sample AIS entries, choose feedback and see the schedule impact.', },
      ],
      relatedLabs: ['ais-lab', 'itr-portal-registration'], relatedPapers: ['itr-forms-20'],
    }),

  g('slab-scenarios', 'Income Tax', 'Slab scenarios — rebate, marginal relief and special-rate income',
    'Apply the TY 2026-27 new regime slabs, section 156 rebate, marginal relief above ₹12 lakh and special-rate capital gains in practical scenarios.', {
      readMins: 7, tags: ['slabs', 'rebate', 'marginal relief'],
      documents: [{ name: 'Tax rate card TY 2026-27', note: 'New regime slabs, rebate and marginal relief working' }],
      facts: [
        'New regime slabs: 0 to ₹4,00,000 nil; ₹4,00,000 to ₹8,00,000 at 5%; ₹8,00,000 to ₹12,00,000 at 10%; ₹12,00,000 to ₹16,00,000 at 15%; ₹16,00,000 to ₹20,00,000 at 20%; ₹20,00,000 to ₹24,00,000 at 25%; above ₹24,00,000 at 30%.',
        'Section 156 (old 87A) rebate: resident individual with total income up to ₹12,00,000 gets tax rebate up to ₹60,000 under the new regime; rebate is not allowed on special-rate income such as STCG or LTCG.',
        'Marginal relief applies when income is slightly above ₹12,00,000: tax cannot exceed the amount by which income exceeds ₹12,00,000.',
        'Special-rate gains are taxed separately and cannot use the section 156 rebate.',
      ],
      mistakes: ['Allowing slab rebate against STCG under section 196.', 'Ignoring marginal relief just above the rebate threshold.', 'Forgetting 4% cess in the final tax figure.'],
      sections: [
        { t: 'formula', title: 'Tax computation order', lines: ['Total income = gross total income minus eligible deductions', 'Normal income tax = slab rate on ordinary income', 'Add special-rate tax on STCG and LTCG', 'Subtract section 156 rebate (not on special-rate tax)', 'Compare tax with income above ₹12,00,000 for marginal relief', 'Add surcharge if applicable and 4% cess'] },
        { t: 'example', title: 'Divya — marginal relief', steps: ['Gross salary ₹12,90,000 minus standard deduction ₹75,000 = taxable income ₹12,15,000.', 'Slab tax = ₹20,000 + ₹40,000 + 15% of ₹15,000 = ₹62,250.', 'Income above ₹12,00,000 = ₹15,000, so tax after marginal relief = ₹15,000.', 'Add 4% cess ₹600; tax payable ₹15,600.'] },
      ],
      relatedLabs: ['tax-calculator', 'itr1-cases'], relatedPapers: ['salaried-20', 'individual-practical-20'],
    }),

  g('gst-supply-pos', 'GST', 'GST supply and place of supply',
    'Decide whether a transaction is a supply of goods or services, identify the place of supply and choose CGST plus SGST or IGST with practical examples.', {
      readMins: 7, tags: ['GST', 'supply', 'place of supply'],
      documents: [{ name: 'Tax invoice and delivery challan', note: 'Supplier state, recipient state, delivery address and billing address' }],
      facts: [
        'Supply includes sale, transfer, barter, exchange, licence, rental, lease or disposal of goods or services for consideration in the course of business.',
        'For goods, place of supply is generally where the goods are delivered to the recipient; for services, generally the location of the recipient (registered recipient).',
        'Intra-state supply attracts CGST plus SGST at half the total rate each; inter-state supply attracts IGST at the full rate.',
        'Special rules cover immovable property (location of property), restaurant services, events, transport, telecom and online information services.',
        'Import of goods or services is always inter-state; export is zero-rated.',
      ],
      mistakes: ['Using the billing state instead of the delivery state for goods.', 'Charging CGST and SGST on an inter-state service to a registered recipient in another state.'],
      sections: [
        { t: 'table', title: 'Place of supply basics', headers: ['Transaction', 'Place of supply', 'Tax'], rows: [
          ['Goods moved and delivered in Telangana', 'Telangana', 'CGST + SGST'],
          ['Goods delivered in Karnataka from Telangana', 'Karnataka', 'IGST'],
          ['Service to a registered business in Maharashtra', 'Maharashtra (recipient location)', 'IGST'],
          ['Restaurant service', 'Location of the restaurant', 'CGST + SGST if same state'],
          ['Rent of commercial property', 'Location of the property', 'Depends on property state'],
        ] },
        { t: 'example', title: 'Goods from Telangana to Maharashtra', steps: ['Taxable value ₹1,00,000 at 18%.', 'Delivery state is Maharashtra, so supply is inter-state.', 'Charge IGST 18% = ₹18,000; invoice total ₹1,18,000.', 'CGST and SGST are not charged.'] },
      ],
      relatedLabs: ['gst-practice-workbook', 'gst-exam-problems'], relatedPapers: ['gst-basics-30'],
    }),

  g('gst-itc-blocked', 'GST', 'GST input tax credit — eligible and blocked credits',
    'Learn the conditions for claiming input tax credit, the blocked credits under section 17(5) (old section 17(5) of the 2017 Act) and common ITC reversal situations.', {
      readMins: 7, tags: ['GST', 'ITC', 'blocked credit'],
      documents: [{ name: 'Purchase invoices and GSTR-2B', note: 'Supplier GSTIN, invoice number, HSN/SAC, tax amount and matching in GSTR-2B' }],
      facts: [
        'ITC requires a tax invoice or debit note, receipt of goods or services, tax paid by the supplier and the credit appearing in GSTR-2B.',
        'Blocked credits include motor vehicles for passenger transport with seating capacity up to 13 (with exceptions), food and beverages, club membership, health services, travel benefits for employees and personal use.',
        'Works contract services and construction of immovable property are blocked except for further supply of works contract or construction as part of plant and machinery.',
        'Common credit for mixed taxable and exempt supplies must be apportioned; ITC on exempt supplies is reversed.',
        'Blocked ITC must be added to the cost of the goods or services and cannot be claimed in GSTR-3B.',
      ],
      mistakes: ['Claiming ITC on food and beverages for employees unless required by law.', 'Claiming ITC without the invoice appearing in GSTR-2B.'],
      sections: [
        { t: 'ul', title: 'Conditions to claim ITC', items: ['Valid tax invoice or debit note with correct GSTIN and HSN/SAC.', 'Goods or services actually received for business use.', 'Supplier has paid the tax to the government.', 'Credit is reflected in GSTR-2B for the period.', 'Claim before the due date of the September return after the year end or the annual return, whichever is earlier.'] },
        { t: 'table', title: 'Blocked credit examples', headers: ['Item', 'Blocked?', 'Note'], rows: [
          ['Car for employee transport (seating up to 13)', 'Yes, generally', 'Allowed if used for further supply of vehicles, transport or driving training'],
          ['Food and beverages for staff', 'Yes', 'Allowed only where required by law'],
          ['Office rent with valid invoice', 'No', 'Eligible business credit'],
          ['GST paid on personal purchase', 'Yes', 'Not for business use'],
          ['Construction of factory plant and machinery', 'No, allowed', 'Building itself remains blocked'],
        ] },
      ],
      relatedLabs: ['gst-practice-workbook', 'gst-exam-problems'], relatedPapers: ['gst-basics-30'],
    }),

  g('gst-practice-guide', 'GST', 'GST return filing practice guide — GSTR-1, GSTR-3B and set-off',
    'Understand GSTR-1, GSTR-3B, late fee, interest and the ITC set-off order with worked examples for a monthly filer.', {
      readMins: 6, tags: ['GST', 'GSTR-1', 'GSTR-3B', 'set-off'],
      documents: [{ name: 'Sales and purchase register', note: 'Outward supplies and eligible inward supplies for the month' }, { name: 'GSTR-2B download', note: 'Auto-drafted ITC available for the period' }],
      facts: [
        'GSTR-1 shows outward supplies and is due on the 11th of the next month for monthly filers (13th for quarterly filers).',
        'GSTR-3B is due on the 20th of the next month for monthly filers and carries tax payment and ITC set-off.',
        'IGST credit is used first against IGST, then CGST, then SGST; CGST credit against CGST then IGST; SGST credit against SGST then IGST.',
        'Late fee is ₹50 per day (₹25 CGST plus ₹25 SGST) and nil return fee is ₹20 per day; late fee is paid in cash.',
        'Interest on late cash tax is 18% per annum from the due date; advance tax is not shown in GST.',
      ],
      mistakes: ['Using CGST credit against SGST before IGST.', 'Paying late fee from ITC — late fee must be paid in cash.'],
      sections: [
        { t: 'formula', title: 'Set-off order', lines: ['1. IGST credit: against IGST, then CGST, then SGST', '2. CGST credit: against CGST, then IGST', '3. SGST credit: against SGST, then IGST', 'Balance liability is paid in cash'] },
        { t: 'example', title: 'Late payment of GSTR-3B', steps: ['Cash tax ₹1,00,000 due on 20 June, paid on 30 June (10 days late).', 'Interest 18% per annum = ₹1,00,000 × 18% × 10 ÷ 365 = ₹493.', 'Late fee ₹50 × 10 days = ₹500.', 'Total additional amount payable in cash = ₹993.'] },
      ],
      relatedLabs: ['gst-exam-problems', 'gst-practice-workbook', 'gst-registration-drill'], relatedPapers: ['gst-basics-30'],
    }),

  g('gst-registration-drill', 'GST', 'GST registration drill — REG-01 Part A, TRN and auto-approval',
    'Step-by-step practice for GST registration: Form REG-01 Part A, OTP, TRN, business details, verification and the 30-second practice auto-approval.', {
      readMins: 5, tags: ['GST registration', 'REG-01', 'TRN'],
      documents: [{ name: 'PAN and Aadhaar of proprietor', note: 'Name must match PAN records' }, { name: 'Address proof and bank details', note: 'Electricity bill, rent agreement and cancelled cheque' }],
      facts: [
        'Part A validates PAN, mobile and email with an OTP and generates a Temporary Reference Number (TRN).',
        'Part B collects trade name, constitution, address, authorised signatory and bank details, and ends with verification.',
        'The practice officer auto-approves the application after 30 seconds and issues a dummy GSTIN and ARN.',
        'PAN is ten characters: five letters, four digits, one letter, then one check letter. GSTIN adds the two-digit state code and a check character.',
        'Registration threshold in Telangana: ₹40 lakh for goods and ₹20 lakh for services; inter-state supply requires registration even below threshold.',
      ],
      mistakes: ['Entering a PAN that does not match the legal name.', 'Choosing the wrong state code for the principal place of business.'],
      sections: [
        { t: 'ul', title: 'Five-step drill', items: ['Part A: PAN, mobile, email, OTP and TRN.', 'Part B: trade name, constitution and principal place of business.', 'Authorised signatory and bank account details.', 'Verification with EVC or DSC.', 'Auto-approval after 30 seconds issues dummy GSTIN and ARN.'] },
        { t: 'note', title: 'Practice simulator', text: 'The gst-registration-drill lab simulates the steps with dummy OTP 123456. For the full countdown flow open the GST Registration module.' },
      ],
      relatedLabs: ['gst-registration-drill', 'gst-practice-workbook'], relatedPapers: ['gst-basics-30'],
    }),

  g('itr-registration-login', 'Registrations', 'e-Filing registration, login and bank validation drill',
    'Practise taxpayer registration on the Income Tax portal: PAN and Aadhaar validation, OTP, password rules, login and bank account validation.', {
      readMins: 5, tags: ['e-filing', 'registration', 'bank validation'],
      facts: [
        'Registration needs PAN, name as per PAN, date of birth or incorporation, mobile and email.',
        'The password must have a minimum length and include uppercase, lowercase, a number and a special character.',
        'A dummy OTP is shown in the practice flow; never use real taxpayer credentials.',
        'Bank account validation uses account number, IFSC and account holder name; refunds are credited to the validated account.',
      ],
      mistakes: ['Using a password without a special character.', 'Entering an IFSC with wrong branch code.'],
      sections: [
        { t: 'ul', title: 'Drill steps', items: ['Register: PAN, name and date of birth.', 'OTP verification (dummy OTP shown).', 'Set password with all four character classes.', 'Login and open dashboard.', 'Add and validate bank account.'] },
        { t: 'note', title: 'Practice simulator', text: 'The itr-portal-registration lab walks through these steps and finishes with links to the IT portal dashboard and ITR utility.' },
      ],
      relatedLabs: ['itr-portal-registration'], relatedPapers: ['itr-forms-20'],
    }),

  g('tds-payer', 'TDS & TCS', 'TDS payer guide and calculator',
    'Understand TDS sections and rates, thresholds, PAN and no-PAN rates, deposit due dates, late payment interest and quarterly statements for a payer.', {
      readMins: 7, tags: ['TDS', 'payer', 'threshold', 'due date'],
      documents: [{ name: 'Vendor PAN and invoice', note: 'PAN of the payee, nature of payment and amount' }, { name: 'TAN and deposit challan', note: 'TAN of the deductor and challan details' }],
      facts: [
        'Section 194C contractor payments: threshold ₹30,000 for a single payment or ₹1,00,000 in a financial year; 1% for individuals or HUF payees and 2% for others.',
        'Section 194J professional fees: 10% (2% for specified technical services); threshold ₹50,000 in a financial year.',
        'Section 194I rent: 10% for land, building or furniture and 2% for plant and machinery; threshold ₹50,000 per month or part of a month.',
        'Section 194IA transfer of immovable property: 1% of consideration where sale value is ₹50 lakh or more.',
        'If the payee does not furnish PAN, tax is deducted at the higher rate or 20%, whichever is higher; section 206AA.',
        'TDS deposited by the 7th of the next month; March deductions by 30 April. Late deposit attracts 1.5% per month interest (18% per annum).',
      ],
      mistakes: ['Applying the no-PAN higher rate when PAN is valid and linked.', 'Forgetting that March TDS is due on 30 April, not 7 April.'],
      sections: [
        { t: 'table', title: 'Common TDS sections', headers: ['Section', 'Nature of payment', 'Rate', 'Threshold'], rows: [
          ['194C', 'Contractor work', '1% individual/HUF, 2% others', '₹30,000 single / ₹1,00,000 year'],
          ['194J', 'Professional fees', '10% (2% technical)', '₹50,000 in a year'],
          ['194I', 'Rent of property', '10% (2% plant)', '₹50,000 per month'],
          ['194IA', 'Sale of immovable property', '1%', '₹50 lakh or more'],
          ['194H', 'Commission or brokerage', '5%', '₹20,000 in a year'],
        ] },
        { t: 'formula', title: 'TDS calculation', lines: ['TDS = amount subject to deduction × rate', 'No PAN: use the higher of the normal rate and 20%', 'Late deposit interest = TDS × 18% × months (or part) ÷ 12'] },
      ],
      relatedLabs: ['tds-calculator', 'compliance-checker'], relatedPapers: ['itr-forms-20'],
    }),

  g('business-compliance', 'Compliance', 'Business compliance checker — registrations and filings',
    'Identify the registrations and periodic filings a business needs from its type, state, turnover, employees and activities: GST, TAN, PF, ESI, income tax return and company filings.', {
      readMins: 6, tags: ['compliance', 'registrations', 'due dates'],
      documents: [{ name: 'Compliance flow chart', note: 'Decision flow for registrations and returns used in the checker lab' }],
      facts: [
        'GST registration thresholds in normal states: goods ₹40 lakh and services ₹20 lakh; special category states have lower limits. Inter-state supply and e-commerce require registration regardless of turnover.',
        'TAN registration is needed when the business deducts TDS. Common triggers are contractor payments over ₹1,00,000 a year, professional fees over ₹50,000 a year, rent over ₹50,000 a month and salary TDS.',
        'PF registration applies at 20 or more employees; ESI applies where 10 or more employees are employed and wages are within the wage ceiling.',
        'Income tax return form: sole proprietorship with business income uses ITR-3 or ITR-4, partnership firm uses ITR-5, company uses ITR-6, LLP uses ITR-5.',
        'Companies and LLPs have additional annual filings such as financial statements, annual return and audit requirements under the Companies Act or LLP Act.',
      ],
      mistakes: ['Ignoring TAN registration when only a few contractor payments cross the annual threshold.', 'Missing the PF or ESI threshold count of employees.'],
      sections: [
        { t: 'table', title: 'Common triggers', headers: ['Obligation', 'Main trigger', 'Form or registration'], rows: [
          ['GST', 'Goods turnover above ₹40 lakh or services above ₹20 lakh in a normal state', 'REG-01, then GSTR-1 and GSTR-3B'],
          ['TAN', 'TDS deduction on salary, contractor, professional or rent payments', 'Form 49A application for TAN and quarterly TDS statements'],
          ['PF', '20 or more employees', 'EPFO registration and monthly ECR'],
          ['ESI', '10 or more employees within the wage ceiling', 'ESIC registration and monthly contribution'],
          ['Income tax return', 'Entity type and business income', 'ITR-3, ITR-4, ITR-5 or ITR-6'],
        ] },
        { t: 'note', title: 'Practice checker', text: 'The compliance-checker lab uses these rules on fictional business profiles and returns registrations, returns and due dates. It is a study tool, not legal advice.' },
      ],
      relatedLabs: ['compliance-checker', 'tds-calculator'], relatedPapers: [],
    }),

  g('tally-vouchers', 'Accounting', 'Tally voucher practice — types, ledger lines and effects',
    'Practise recording vouchers in Tally-style ledger lines: Payment, Receipt, Sales, Purchase, Journal and Contra, and see the effect on Trading, Profit and Loss and Balance Sheet.', {
      readMins: 6, tags: ['Tally', 'vouchers', 'double entry'],
      documents: [{ name: 'XYZ Painting practice dataset', note: 'Fictional sales, purchase, payment and receipt vouchers' }, { name: 'Chart of ledgers', note: 'Ledger names grouped under Tally groups' }],
      facts: [
        'Every voucher has at least two ledger lines and total debits must equal total credits.',
        'Payment and Receipt vouchers move cash or bank; Sales and Purchase vouchers hit debtors or creditors; Journal entries adjust non-cash items.',
        'Contra vouchers record cash deposited into or withdrawn from the bank and cash-to-cash transfers.',
        'The voucher date, number, narration, party and ledger lines must match the source document.',
      ],
      mistakes: ['Balancing a Payment voucher by writing both lines as debit.', 'Using a Journal voucher for cash sales instead of a Receipt voucher.'],
      sections: [
        { t: 'table', title: 'Voucher types', headers: ['Type', 'Typical debit', 'Typical credit'], rows: [
          ['Payment', 'Expense, creditor or drawings', 'Cash or Bank'],
          ['Receipt', 'Cash or Bank', 'Debtor, sales or income'],
          ['Sales', 'Debtor or Cash', 'Sales and Output GST'],
          ['Purchase', 'Purchases and Input GST', 'Creditor or Cash'],
          ['Journal', 'Expense, asset or capital', 'Liability, income or asset'],
          ['Contra', 'Bank', 'Cash'],
        ] },
        { t: 'note', title: 'Practice lab', text: 'Open the tally-vouchers lab to choose a voucher set, post ledger lines and check the balance and statement effect.' },
      ],
      relatedLabs: ['tally-vouchers', 'painting-final-accounts'], relatedPapers: [],
    }),

  g('bank-vouchers', 'Accounting', 'Bank statement vouchers and reconciliation practice',
    'Read a bank statement, classify each transaction as receipt or payment, post the bank ledger entries and reconcile the closing balance with the cash book.', {
      readMins: 6, tags: ['bank', 'voucher', 'reconciliation'],
      documents: [{ name: 'Bank statement extract', note: 'Opening balance, dates, narrations, cheque or UPI references and running balance' }, { name: 'Cash book bank column', note: 'Book entries to compare with the statement' }],
      facts: [
        'A bank receipt increases the bank balance and is debited in the bank ledger; a payment decreases it and is credited.',
        'Cheques issued but not yet presented and cheques deposited but not yet cleared cause timing differences in reconciliation.',
        'Bank charges, interest credited and direct debits appear in the statement and must be recorded in the books.',
        'The adjusted cash book balance should match the adjusted bank statement balance.',
      ],
      mistakes: ['Recording a bank payment as a receipt because the statement shows a debit.', 'Forgetting to record bank charges shown only in the statement.'],
      sections: [
        { t: 'formula', title: 'Reconciliation', lines: ['Balance as per bank statement', 'Add: cheques deposited but not yet credited', 'Less: cheques issued but not yet presented', 'Add or less: bank charges, interest and direct entries not in the books', '= Adjusted balance, which must equal the cash book bank balance'] },
        { t: 'note', title: 'Practice lab', text: 'The bank-vouchers lab starts with a current account opening balance of ₹2,45,000, ten solved walkthroughs and ten practice entries.' },
      ],
      relatedLabs: ['bank-vouchers', 'tally-vouchers'], relatedPapers: [],
    }),

  g('final-accounts', 'Accounting', 'Final accounts — trading, profit and loss and balance sheet',
    'Prepare final accounts from a trial balance for a painting contractor: trading account, profit and loss account, balance sheet and comparative year movement.', {
      readMins: 7, tags: ['final accounts', 'trial balance', 'balance sheet'],
      documents: [{ name: 'Trial balance', note: 'Ledger balances for the year' }, { name: 'Adjustment notes', note: 'Closing stock, depreciation, outstanding expenses and prepaid items' }],
      facts: [
        'Trading account finds gross profit: net sales minus cost of goods sold (opening stock plus purchases plus direct expenses minus closing stock).',
        'Profit and loss account starts with gross profit, adds other income and deducts indirect expenses to give net profit.',
        'Balance sheet lists assets on one side and liabilities plus capital on the other; both sides must be equal.',
        'Closing stock is valued at cost or net realisable value, whichever is lower; depreciation is charged on fixed assets.',
      ],
      mistakes: ['Omitting closing stock from the trading account.', 'Forgetting to add net profit to capital or deduct drawings in the balance sheet.'],
      sections: [
        { t: 'formula', title: 'Key relationships', lines: ['Gross profit = net sales minus cost of goods sold', 'Net profit = gross profit plus other income minus indirect expenses', 'Capital at end = opening capital plus net profit minus drawings', 'Total assets = total liabilities plus closing capital'] },
        { t: 'note', title: 'Practice lab', text: 'The painting-final-accounts lab shows trial balance, profit and loss and balance sheet statements with checkable questions and worked solutions.' },
      ],
      relatedLabs: ['painting-final-accounts', 'tally-vouchers', 'accounting-terms'], relatedPapers: [],
    }),
];

export const TUTOR_FAQ = [
  { topic: 'Income Tax', tags: ['itr utility', 'filing'], q: 'How do I create and file a practice ITR in this platform?', a: 'Open the Income Tax practice portal, choose New ITR, pick the form ITR-1 to ITR-7 and complete the draft in the ITR utility. Review the computation in Review and Submit, pay any tax due through practice e-Pay Tax, declare verification and e-verify to get a practice acknowledgement. Nothing is sent to any government system.' },
  { topic: 'Income Tax', tags: ['ITR form', 'eligibility'], q: 'Which ITR form should I choose for Tax Year 2026-27?', a: 'Use ITR-1 for a resident ordinarily resident individual with total income up to ₹50 lakh, salary or pension, up to two house properties and other income, without STCG, business income, foreign assets or director status. Use ITR-2 for capital gains above the ITR-1 limit, more than two houses, foreign assets or directors; ITR-3 for regular business or profession; ITR-4 for presumptive business up to ₹50 lakh; ITR-5 for firms and LLPs; ITR-6 for companies; and ITR-7 for trusts and exempt entities.' },
  { topic: 'Income Tax', tags: ['Act 2025', 'sections'], q: 'Why do section numbers look different from older books?', a: 'Tax Year 2026-27 follows the Income-tax Act, 2025. For example, standard deduction is section 19 (old 16(ia)), house property is sections 15 to 22 (old 22 to 27) and the default new regime is section 202 (old 115BAC). This platform shows the 2025 Act section first and the old section in brackets.' },
  { topic: 'Capital Gains', tags: ['capital gains', 'rates'], q: 'What are the main capital gains rates for Tax Year 2026-27?', a: 'Listed equity shares and equity mutual funds: STCG 20% and LTCG 12.5% above the ₹1,25,000 exemption. Land, building and gold: long-term 12.5% without indexation, or 20% with indexation for acquisitions before 23 July 2024. Debt funds are taxed at slab rates. Add 4% cess in every case.' },
  { topic: 'Practice Labs', tags: ['labs', 'cases'], q: 'How do the practice case labs work?', a: 'Each case lab gives fictional documents and checkable fields. Enter your answers, click Check to compare with the model working, and read the explanation. Use Show worked solution to learn the steps; only correct answers mark a case as passed and complete the lab.' },
  { topic: 'Practice Labs', tags: ['labs', 'progress'], q: 'Are lab grades saved on my browser?', a: 'Yes. Each lab attempt is saved under your student account in this browser, including inputs, checked cases and completion. Lab progress survives a business data reset. Resetting the lab clears only that lab attempt, and Reset all data clears everything.' },
  { topic: 'Learning Hub', tags: ['glossary', 'accounting'], q: 'Where can I find the accounting glossary?', a: 'Open the Learning Hub and choose the Glossary view. It has 50 accounting terms with definition, example, Tally group and double entry, plus search, A to Z letter buttons and a group filter.' },
  { topic: 'Income Tax', tags: ['reset', 'data'], q: 'What does reset do to my practice records and progress?', a: 'Reset business data clears the practice company, books and training records but keeps your Learning Path progress, quiz answers and lab attempts. Reset all data clears everything and starts from a fresh default state. Download a JSON backup first if you want to keep a copy.' },
  { topic: 'TDS & TCS', tags: ['TDS', 'calculator'], q: 'How does the TDS calculator decide the rate and threshold?', a: 'Choose the nature of payment, payer type, payee residential status, amount and whether PAN is furnished. The calculator applies the section rate and threshold, uses the higher rate or 20% when PAN is missing, and shows the deposit due date and late payment interest.' },
  { topic: 'Compliance', tags: ['compliance', 'GST', 'PF', 'ESI'], q: 'How do I check which registrations my business needs?', a: 'Use the compliance-checker lab. Enter business type, state, turnover, employee count and activities such as exports or e-commerce. It lists the registrations and returns that apply, with reasons and due dates; it is a study tool based on the classroom flow chart, not legal advice.' },
];
