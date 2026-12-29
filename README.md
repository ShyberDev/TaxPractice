# TaxPractice — GST, Income Tax & Accounting Practice

An offline-friendly, installable browser practice platform for students of Indian tax, GST, payroll and accounting. All records stay in the browser. Nothing is uploaded or filed.

**Live app:** <https://shyberdev.github.io/TaxPractice/>

## What is included

- **Practice books:** sales, purchases, expenses, receipts and payments, bank statement, journal, ledger, profit and loss, balance sheet, contacts, items and reports.
- **GST:** registration drill, GSTR-1 and GSTR-3B practice returns, annual return and GST portal screens.
- **Income Tax:** ITR-1 to ITR-7 utility, tax computation, challans, review, e-verification and practice acknowledgement.
- **TDS / TCS:** TAN registration, challan payment, quarterly statement and Form 168 / 26AS practice.
- **FAST-DS 2026:** practice deposit screens and computation.
- **PF / ESI:** establishment setup, employees, salary calculation and ECR practice.
- **Learning Hub:** six modules, staged lessons, quizzes, guides, glossary and FAQ.
- **Stage locks and learning paths:** the eight subjects are separate paths. Only the first guide of each path starts open; marking a guide studied unlocks the next guide in that path, its quiz questions and its linked lab. A practice paper unlocks when all guides in its path are complete. Sectional mocks unlock with their paths and the full mock unlocks after three complete paths. A hidden Teacher access switch on Training Home opens every stage for a class.
- **Practice Labs:** 20 hands-on labs — case workbooks, calculators, simulators, vouchers, applied accounting, final accounts and glossary.
- **Sample Documents:** 19 marked practice papers across seven taxpayers, plus 25 profession samples and 11 practice lab names, with search, taxpayer and profession filters.
- **Right to Know:** 43 real-world tax and compliance scenarios (35 solved and 8 unsolved) and 157 plain-language legal terms across GST, Income Tax, TDS, MSME and company compliance.
- **Help & Support:** save support tickets locally, copy or download a ticket as TXT, export all tickets as CSV or a one-file contribution bundle, and contribute reviewed cases or corrections through the `help-and-support/` folder and `.github/ISSUE_TEMPLATE/` issue forms.
- **Mock Exams:** timed full mock (20 questions, 30 minutes) and sectional papers for GST, Income Tax, TDS & payroll and Accounting, with a question palette, auto-submit when time expires, attempt history and trends, wrong-answer review with guide links, and TXT or printable scorecards. Mock scores stay separate from XP.
- **Mistake review & revision:** wrong Question Bank answers and mock exam misses collect into an offline revision queue with weak-topic filters, inline MCQ and numeric retries, explanations and guide links. Correcting a mistake in revision marks it resolved without changing original quiz scores or mock attempt history.
- **Classroom assignments:** add starter templates or import instructor assignment JSON (schema `taxpractice-assignment-v1`), track progress from real lab, guide, quiz and mock records or manual class tasks, and export progress JSON or print a worksheet. Nothing is sent to an instructor.
- **Practice vault:** four starter scenarios with their own workspace themes, versioned JSON backup and restore with preview, optional passphrase-encrypted backup, backup-first confirmations, a last-backup reminder and a browser storage usage meter, plus multiple local student accounts.
- **Offline PWA:** web app manifest, local branded icons, a versioned service worker that precaches the app shell and all source modules, offline and update indicators, and optional persistent browser storage.
- **All states and UTs:** all 28 states and 8 union territories are available for the business profile, place of supply, GST and invoice defaults.
- **Invoices:** buyer search from saved contacts, optional separate shipping details, and editable terms that default to the selected state's jurisdiction.
- **Progress:** XP, levels, streaks, badges, daily and weekly missions, and module mastery, separate from mock exam attempts and classroom tracking.
- **Accessibility:** keyboard focus trapping and restoration in dialogs, Escape to close, `prefers-reduced-motion` styling, and automated WCAG A/AA checks with axe-core in browser tests.
- **Content review:** visible content snapshot and review dates on Learning, Right to Know, Help & Support and Classroom, with a published changelog and annual review checklist in [`CONTENT-REVIEW.md`](CONTENT-REVIEW.md).
- **Search:** one Search button in the top bar finds guides, glossary terms, Practice Labs, questions, Right to Know cases and legal terms. The search index loads on demand.
- **Faster first load:** large pages and training tabs load on demand. The start-up JavaScript stays inside the size budget checked by `tests/bundle-budget.test.js`.
- **Shared rates:** income tax slabs, rebate and cess, and PF / ESI ceilings and rates live in `src/rates.js`. The calculators read that one file, and a test fails if the content review date is overdue.
- **Language model:** the top bar language selector switches Learning Hub guide titles, guide headings and accounting glossary term names. English is the default. Telugu and Hindi come next, then Bengali, Marathi, Tamil, Gujarati, Kannada, Malayalam, Odia, Punjabi, Assamese and Urdu. Each language pack loads on demand so the first screen stays small. The study text stays in English. The choice is saved in the student state.

## Demo login

- Student ID: `SHYAMSAI`
- Password: `demo123`
- Or press **Enter Demo Studio**.

All names, PANs, GSTINs, TANs, challans and acknowledgements are dummy practice values.

## Run locally

The site is static and has no runtime npm dependencies or external network calls. Use any static file server that supports ES modules.

```bash
node server.mjs    # http://localhost:4173
```

### Tests and CI

Unit tests use Node's built-in test runner. Browser E2E tests use Playwright and axe-core as dev dependencies; the script starts `server.mjs` itself.

```bash
npm ci
npx playwright install chromium
npm test            # unit tests
npm run test:e2e    # browser E2E and accessibility checks
```

`tests/e2e.mjs` uses `CHROMIUM_PATH` when set, otherwise Playwright's bundled Chromium when installed, otherwise `/usr/bin/chromium`. `.github/workflows/ci.yml` runs `npm ci`, installs Chromium, runs both test suites on pushes and pull requests, and uploads `test-results/` artifacts on failure.

## Content review

Study figures and rules are learning notes only. The current snapshot (TY 2026-27 / AY 2027-28), review date, annual review process, checklist and public changelog live in [`CONTENT-REVIEW.md`](CONTENT-REVIEW.md) and `src/content-meta.js`. Update both together and run both test suites after any statutory change.

## Deploy

This repository is served directly by GitHub Pages from the `main` branch root. Push to `main` to update the live site. The service worker bump in `sw.js` (`CACHE_VERSION`) when assets change and make sure new `src/**/*.js` files are added to its `PRECACHE` list.

## Disclaimer

This is a training-only practice platform. It is not the Income Tax, GST, EPFO or ESIC portal. Statutory rates and rules are simplified for practice. Verify against the current Act, Rules and official notifications before any real filing or payment.

## Security and change policy

See [SECURITY.md](SECURITY.md). Report security problems through GitHub private vulnerability reporting. Only the repository owner (`@ShyberDev`) approves and merges changes. `main` is protected, so other accounts must use a pull request and pass CI. CI checks that the app makes no external requests, has no trackers, no dynamic code, no hidden code, a strict Content-Security-Policy, pinned GitHub Actions and CodeQL scanning. The app loads no third-party scripts, fonts or analytics. GitHub Pages cannot hide public files; real copy protection needs a private repository.

## License

Copyright (c) 2026 ShyberDev. All rights reserved. See [LICENSE](LICENSE). The code and study content are not open source; do not copy or redistribute them without written permission.

## Search and sharing

The page includes a canonical URL, Open Graph and Twitter cards, JSON-LD structured data, a static no-script landing summary, `robots.txt` and `sitemap.xml` for search engines. Update the canonical URL if the site moves to a custom domain.
