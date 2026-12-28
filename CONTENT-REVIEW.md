# TaxPractice content review and governance

**TRAINING ONLY.** TaxPractice is a practice platform. Its study notes, calculators, labs, cases and legal terms are learning material, not legal or filing advice. Verify every figure against the current Act, Rules, Finance Act and official notifications before acting on a real matter.

## Current content snapshot

- **Content snapshot:** TY 2026-27 / AY 2027-28 (FY 2026-27).
- **Last reviewed:** 27 Dec 2026 (`2026-12-27`, source of truth: `CONTENT_SNAPSHOT.reviewedOn` in `src/content-meta.js`).
- **Next review due:** 27 Dec 2027 (`2027-12-27`, annual cycle, 365 days).
- **Visible in the app:** the reviewed date, next review date and status badge appear on the Learning overview (`#learning`), Right to Know (`#right-to-know`) and Help & Support (`#support`) pages via `contentMetaHtml()`.

When the review is due soon (30 days before the due date) or overdue, the badge changes to **Review due soon** or **Review overdue**. That is a prompt to complete the checklist below, not an automatic legal update.

## Annual review process

1. Open `src/content-meta.js` and note the current `reviewedOn` date and review cycle.
2. Work through the review checklist below against the current official sources (Income-tax Act, 2025 as notified, Finance Act, GST Act and rules, CBDT/CBIC notifications and circulars, EPFO/ESIC circulars).
3. Update study topics, guides, glossary, Right to Know cases and legal terms, sample documents, quiz questions, mock exam sections, calculators and practice labs where rules or figures changed.
4. Update any counts referenced in the Learning Hub, Help & Support, `README.md`, `CONTENT-REVIEW.md` and tests (labs, scenarios, legal terms, questions, taxpayers, documents).
5. Add a `CONTENT_CHANGELOG` entry in `src/content-meta.js` with the review date, version, title, summary and affected areas.
6. Set `CONTENT_SNAPSHOT.reviewedOn` and `snapshotDate` to the review date, then run `npm test` and the browser E2E suite.
7. Update the snapshot section and changelog below, then commit the review as one labelled change.

## Review checklist

- [ ] Confirm the assessment year, financial year and tax year labels match the current official notifications.
- [ ] Re-check slab rates, rebates, marginal relief, surcharge and cess figures against the current Act and Finance Act.
- [ ] Verify GST registration thresholds, return due dates, composition limits and blocked input tax credit rules.
- [ ] Verify TDS/TCS sections, thresholds, rates and deposit/return due dates.
- [ ] Verify PF wage ceiling, ESI wage limit and contribution rates effective for the wage month practised.
- [ ] Check capital gains holding periods, exemption limits and rates for listed equity, property and other assets.
- [ ] Run the unit and browser test suites; confirm counts in docs (labs, scenarios, legal terms, questions).
- [ ] Update CONTENT_SNAPSHOT.reviewedOn and add a CONTENT_CHANGELOG entry with the review date and changed areas.

The same checklist is mirrored in `CONTENT_REVIEW_CHECKLIST` in `src/content-meta.js`, and `tests/content-meta.test.js` fails if this document drifts from the metadata.

## Content areas covered

| Area | Where it lives | Review owner |
| --- | --- | --- |
| Learning Hub guides, topics, glossary and FAQ | `src/training/learn-data.js`, `src/training/tutor/guides.js`, `src/training/tutor/glossary.js` | Learning content |
| Question Bank and mock exams | `src/training/quiz-data.js`, `src/training/tutor/quiz.js`, `src/training/mock-data.js` | Learning content |
| Right to Know cases and legal terms | `src/training/right-to-know.js` | Learning content |
| Sample documents and Practice Vault | `src/training/sample-vault-data.js`, `src/training/sample-documents.js` | Learning content |
| Practice Labs | `src/training/tutor/labs/` | Subject tutors |
| Portal simulators, calculations and returns | `src/training/` and `src/calc.js` | Subject tutors |
| Help & Support workflow and shared register | `src/accounting.js`, `help-and-support/` | Maintainer |

## Changelog

### 2026.12.1 — 27 Dec 2026
Global search, faster first load and multi-language guide headings. Added one search box over guides, glossary, labs, questions, cases and legal terms. Large pages and training tabs now load on demand, shared rates live in one file, and Learning Hub guide titles and accounting glossary terms can switch from English to Telugu, Hindi, Bengali, Marathi, Tamil, Gujarati, Kannada, Malayalam, Odia, Punjabi, Assamese or Urdu.

### 2026.12 — 27 Dec 2026
Practice studio update: mock exams, backup safety and content review. Added timed mock exams, encrypted backup and restore preview, offline PWA support and accessibility improvements. Reviewed statutory notes for the Income-tax Act, 2025 naming used across lessons, GST returns and payroll practice.

### 2026.11 — 30 Nov 2026
New regime slabs, capital gains rates and payroll limits. Updated study notes and calculators for the TY 2026-27 new regime slabs, section 156 rebate and marginal relief, section 198 capital gains rates, TDS thresholds, and the ₹25,000 PF wage ceiling effective 17 September 2026.

### 2026.10 — 15 Oct 2026
Practice vault and Right to Know scenario library. Expanded anonymised real-world filing cases, legal terms, sample documents and applied accounting labs for classroom use.

## Notes for contributors

- Keep names, PAN, Aadhaar, TAN, GSTIN, TRN, ARN, challans and acknowledgements fictional and clearly dummy.
- Do not add real client facts, phone numbers, emails, external links or copied portal assets.
- Add new study cases as anonymised patterns and link them to the relevant guide or lab.
- Every content change that touches a rule or figure should state the source basis in the note and add a changelog entry.
