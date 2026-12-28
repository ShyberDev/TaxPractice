// Content governance metadata: snapshot date, review due date and public
// changelog for study content. Pure data/helpers (no DOM or storage).
// Statutory figures stay learning notes only — verify current law before use.

export const CONTENT_SNAPSHOT = {
  assessmentYear: 'AY 2027-28',
  financialYear: 'FY 2026-27',
  taxYearLabel: 'TY 2026-27',
  snapshotDate: '2026-12-27',
  reviewedOn: '2026-12-27',
  reviewCycleDays: 365,
};

export const CONTENT_CHANGELOG = [
  {
    version: '2026.12.1',
    date: '2026-12-27',
    title: 'Global search, faster first load and multi-language guide headings',
    details: 'Added one search box over guides, glossary, labs, questions, cases and legal terms. Large pages and training tabs now load on demand, shared rates live in one file, and Learning Hub guide titles and accounting glossary terms can switch from English to Telugu, Hindi, Bengali, Marathi, Tamil, Gujarati, Kannada, Malayalam, Odia, Punjabi, Assamese or Urdu.',
    areas: ['Learning', 'GST', 'Income Tax', 'Payroll', 'Accounting'],
  },
  {
    version: '2026.12',
    date: '2026-12-27',
    title: 'Practice studio update: mock exams, backup safety and content review',
    details: 'Added timed mock exams, encrypted backup and restore preview, offline PWA support and accessibility improvements. Reviewed statutory notes for the Income-tax Act, 2025 naming used across lessons, GST returns and payroll practice.',
    areas: ['Income Tax', 'GST', 'TDS & TCS', 'Payroll & Social Security', 'Accounting'],
  },
  {
    version: '2026.11',
    date: '2026-11-30',
    title: 'New regime slabs, capital gains rates and payroll limits',
    details: 'Updated study notes and calculators for the TY 2026-27 new regime slabs, section 156 rebate and marginal relief, section 198 capital gains rates, TDS thresholds, and the ₹25,000 PF wage ceiling effective 17 September 2026.',
    areas: ['Income Tax', 'Capital Gains', 'TDS & TCS', 'Payroll & Social Security'],
  },
  {
    version: '2026.10',
    date: '2026-10-15',
    title: 'Practice vault and Right to Know scenario library',
    details: 'Expanded anonymised real-world filing cases, legal terms, sample documents and applied accounting labs for classroom use.',
    areas: ['GST', 'Income Tax', 'Accounting', 'Registrations', 'Compliance'],
  },
];

export const CONTENT_REVIEW_CHECKLIST = [
  'Confirm the assessment year, financial year and tax year labels match the current official notifications.',
  'Re-check slab rates, rebates, marginal relief, surcharge and cess figures against the current Act and Finance Act.',
  'Verify GST registration thresholds, return due dates, composition limits and blocked input tax credit rules.',
  'Verify TDS/TCS sections, thresholds, rates and deposit/return due dates.',
  'Verify PF wage ceiling, ESI wage limit and contribution rates effective for the wage month practised.',
  'Check capital gains holding periods, exemption limits and rates for listed equity, property and other assets.',
  'Run the unit and browser test suites; confirm counts in docs (labs, scenarios, legal terms, questions).',
  'Update CONTENT_SNAPSHOT.reviewedOn and add a CONTENT_CHANGELOG entry with the review date and changed areas.',
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 24 * 60 * 60 * 1000;

function parseDay(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!match) return NaN;
  const ms = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(ms) ? ms : NaN;
}

export function formatContentDate(iso) {
  const ms = parseDay(iso);
  if (!Number.isFinite(ms)) return String(iso || '—');
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function addDaysISO(iso, days) {
  const ms = parseDay(iso);
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms + Math.round(Number(days) || 0) * DAY_MS);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

export function contentReviewStatus(nowISO = new Date().toISOString().slice(0, 10), snapshot = CONTENT_SNAPSHOT) {
  const reviewedMs = parseDay(snapshot.reviewedOn);
  const nowMs = parseDay(String(nowISO || '').slice(0, 10));
  const cycle = Math.max(1, Number(snapshot.reviewCycleDays) || 365);
  const dueOn = Number.isFinite(reviewedMs) ? addDaysISO(snapshot.reviewedOn, cycle) : '';
  if (!Number.isFinite(reviewedMs) || !Number.isFinite(nowMs)) {
    return { reviewedOn: snapshot.reviewedOn, dueOn, daysUntilDue: 0, status: 'unknown', label: 'Review date unavailable' };
  }
  const daysUntilDue = Math.round((parseDay(dueOn) - nowMs) / DAY_MS);
  const status = daysUntilDue < 0 ? 'overdue' : daysUntilDue <= 30 ? 'due-soon' : 'current';
  const label = status === 'overdue' ? 'Review overdue' : status === 'due-soon' ? 'Review due soon' : 'Current snapshot';
  return { reviewedOn: snapshot.reviewedOn, dueOn, daysUntilDue, status, label };
}

export function contentMetaLine(snapshot = CONTENT_SNAPSHOT) {
  const dueOn = addDaysISO(snapshot.reviewedOn, snapshot.reviewCycleDays);
  return `Content snapshot ${snapshot.taxYearLabel} · Last reviewed ${formatContentDate(snapshot.reviewedOn)} · Next review ${formatContentDate(dueOn)}`;
}

export function contentMetaHtml(nowISO) {
  const status = contentReviewStatus(nowISO);
  return `<span class="content-meta-text">${contentMetaLine()}</span>`
    + ` <span class="badge ${status.status === 'overdue' ? 'bad' : status.status === 'due-soon' ? 'warn' : 'ok'}" data-review-status="${status.status}">${status.label}</span>`;
}

export function latestChangelog(limit = 3) {
  const parsed = Number(limit);
  const n = Number.isFinite(parsed) ? Math.max(1, Math.round(parsed)) : 3;
  return CONTENT_CHANGELOG.slice(0, n);
}
