// Offline browser verification for the portal, ITR utility, Learning Hub,
// Practice Labs and Learning Path flows. Not part of `npm test`.
// Run: node tests/e2e.mjs
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'http://127.0.0.1:4173/';
const PLAYWRIGHT = process.env.PLAYWRIGHT_MODULE || '/home/shyam/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';
const CHROMIUM = process.env.CHROMIUM_PATH || '/usr/bin/chromium';

const { chromium } = await import(PLAYWRIGHT);

let passed = 0;
const failures = [];
function check(cond, message) {
  if (cond) passed += 1;
  else { failures.push(message); console.log('FAIL', message); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(BASE);
      if (r.ok) return true;
    } catch { /* retry */ }
    await sleep(250);
  }
  return false;
}

const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, stdio: 'ignore' });
const stopServer = () => { try { server.kill(); } catch { /* ignore */ } };
process.on('exit', stopServer);

if (!(await waitForServer())) { console.error('Server did not start on port 4173'); stopServer(); process.exit(1); }

const browser = await chromium.launch({ executablePath: CHROMIUM, headless: true, args: ['--no-sandbox'] });
const errors = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

const ROUTES = new Set([
  'dashboard', 'sales', 'invoice', 'purchases', 'expenses', 'money', 'pnl', 'balance', 'daybook',
  'journal', 'ledger', 'group', 'builder', 'bankstmt', 'catalog', 'salesReport', 'aging', 'procurement',
  'contacts', 'objects', 'tds', 'it-portal', 'gst-portal', 'training', 'itr-utility', 'welcome', 'path',
  'practice-data', 'sample-documents', 'right-to-know', 'support', 'login', 'challans', 'notes', 'learning',
]);

async function go(hash) {
  await page.goto(BASE + hash, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.content, .login-wrap', { timeout: 8000 });
  await sleep(120);
}
async function txt() { return page.locator('body').innerText(); }
async function click(sel) {
  const loc = page.locator(sel).first();
  await loc.waitFor({ state: 'visible', timeout: 6000 });
  await loc.click();
  await sleep(150);
}
async function assertBanner(label) {
  const t = await txt();
  check(/TRAINING ONLY/.test(t), `${label}: TRAINING ONLY banner visible`);
}
async function noOverflow(label) {
  const res = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check(res.sw <= res.iw + 1, `${label}: no horizontal overflow (${res.sw} <= ${res.iw})`);
}
async function collectBadLinks(label) {
  const links = await page.evaluate(() => Array.from(document.querySelectorAll('a[href]')).map((a) => a.getAttribute('href')));
  for (const href of links) {
    if (!href || !href.startsWith('#')) continue;
    check(href !== '#' && href !== '#/', `${label}: no dead link ${href}`);
    const route = href.slice(1).split('?')[0];
    if (route) check(ROUTES.has(route), `${label}: known internal route ${href}`);
  }
}

// 1. Login demo.
await go('#login');
await click('#demoBtn');
await page.waitForSelector('#sidebar', { timeout: 8000 });
await sleep(200);
check(/Dashboard/.test(await txt()), 'demo login opens the app');

// 2. Route smoke test (desktop).
const smoke = [
  '#dashboard', '#sales', '#invoice', '#purchases', '#expenses', '#money', '#pnl', '#balance',
  '#daybook', '#journal', '#ledger', '#group', '#builder', '#bankstmt', '#catalog', '#salesReport',
  '#aging', '#procurement', '#contacts?type=Customer', '#contacts?type=Supplier', '#objects', '#tds',
  '#it-portal', '#it-portal?view=list', '#it-portal?view=pay', '#itr-utility', '#gst-portal', '#learning',
  '#training', '#training?tab=itax', '#training?tab=gstreg', '#training?tab=gstreg&step=a',
  '#training?tab=gstret', '#training?tab=gst2', '#training?tab=tds', '#training?tab=26as',
  '#training?tab=fastds', '#training?tab=pfesi', '#path', '#training?tab=learn',
  '#training?tab=learn&view=glossary', '#training?tab=learn&topic=itr-1', '#training?tab=quiz',
  '#training?tab=quiz&paper=salaried-20', '#training?tab=quiz&view=faq', '#training?tab=labs',
  '#practice-data', '#support', '#welcome',
];
for (const hash of smoke) {
  const before = errors.length;
  await go(hash);
  const t = await txt();
  check(t.length > 40, `${hash}: page rendered`);
  check(errors.length === before, `${hash}: no console/page errors (${errors.slice(before).join(' | ')})`);
  if (/^#(learning|training|it-portal|itr-utility|gst-portal)/.test(hash)) await assertBanner(hash);
  if (hash === '#learning') {
    check(/Learning command center|mastery path/i.test(t), '#learning: learning overview visible');
    check(/Daily missions/.test(t) && /Weekly missions/.test(t), '#learning: mission board visible');
  }
  if (/^#(it-portal|itr-utility|gst-portal)/.test(hash)) check(/Practice Portal/.test(t), `${hash}: Practice Portal label`);
  await collectBadLinks(hash);
}

// 3. Mobile 390 px layout checks.
await page.setViewportSize({ width: 390, height: 844 });
for (const hash of ['#dashboard', '#learning', '#path', '#training?tab=labs', '#training?tab=learn', '#training?tab=quiz&paper=salaried-20', '#it-portal', '#itr-utility', '#gst-portal', '#training?tab=labs&lab=itr1-cases', '#training?tab=labs&lab=tds-calculator']) {
  await go(hash);
  await noOverflow(`mobile ${hash}`);
  if (/^#(training|it-portal|itr-utility|gst-portal)/.test(hash)) await assertBanner(`mobile ${hash}`);
}
await page.setViewportSize({ width: 1440, height: 900 });
await sleep(150);

// 4. IT portal: register an individual taxpayer.
await go('#it-portal');
await click('[data-reg-tp]');
await page.waitForSelector('#tp-form');
await click('[data-gen-pan]');
await page.fill('#tp-last', 'Sharma');
await page.fill('#tp-first', 'Ravi');
await page.fill('#tp-dob', '1990-06-15');
await page.fill('#tp-mobile', '9000000001');
await page.fill('#tp-email', 'ravi@example.com');
await page.fill('#tp-pin', '500001');
await page.locator('#tp-form button:not([type="button"])').click();
await sleep(350);
check(!(await page.locator('#tp-form').count()), 'taxpayer registration closes modal');
await go('#it-portal');
check(/Ravi|Sharma|AAAPA/i.test(await txt()), 'registered taxpayer appears on portal');

// 5. ITR utility flow with an ITR-1 case: validate, save, reload, open portal, e-verify.
await go('#itr-utility');
await click('[data-load-case="p1"]');
await page.waitForFunction(() => /itr-utility\?r=/.test(location.hash), null, { timeout: 6000 });
await sleep(300);
const utilityHash = await page.evaluate(() => location.hash);
await page.selectOption('#sec-verification select[data-field="capacity"]', 'Self');
await page.fill('#sec-verification input[data-field="place"]', 'Hyderabad');
await page.fill('#sec-verification input[data-field="date"]', '2026-12-25');
await page.locator('#sec-verification input[type="checkbox"]').first().check();
await sleep(150);
await click('[data-validate]');
await sleep(200);
await click('[data-save]');
await sleep(250);
const savedLabel = await page.locator('[data-saved-label]').first().innerText();
check(savedLabel.trim().length > 0, 'ITR utility saved label is set');
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.itr-layout', { timeout: 8000 });
await sleep(250);
check(new URLSearchParams(await page.evaluate(() => location.hash.split('?')[1] || '')).get('r') === new URLSearchParams(utilityHash.split('?')[1] || '').get('r'), 'ITR draft reload keeps the same record');
await click('[data-open-portal]');
await page.waitForFunction(() => /it-portal\?view=review/.test(location.hash), null, { timeout: 6000 });
await sleep(300);
check(/Review|Verification|e-Verify/i.test(await txt()), 'ITR review page opens');
await click('[data-verify]');
await page.waitForSelector('[data-do-verify]', { timeout: 5000 });
await page.locator('#decl').check();
await click('[data-do-verify]');
await page.waitForFunction(() => /it-portal\?view=view/.test(location.hash), null, { timeout: 6000 });
await sleep(350);
const ackText = await txt();
check(/Filed|Acknowledgement/i.test(ackText), 'e-Verify files the return');
check(/Practice acknowledgement|TRAINING ONLY/i.test(ackText), 'acknowledgement carries the practice note');
await go(utilityHash);
await sleep(300);
const filedText = await txt();
check(/Filed/.test(filedText), 'filed utility opens as read-only');
check(await page.locator('[data-save]').count() === 0, 'filed utility has no save draft action');

// 6. Sample ITR-5 opens with a subset note, validates, and ITR-2 shows payable/payment flow.
await go('#itr-utility');
await click('[data-load-sample="sample-itr5"]');
await page.waitForFunction(() => /itr-utility\?r=/.test(location.hash), null, { timeout: 6000 });
await sleep(350);
check(/practice subset|subset|core workflow/i.test(await txt()), 'ITR-5 sample shows subset note');
await click('[data-validate]');
await sleep(200);
await go('#itr-utility');
await click('[data-load-sample="sample-itr2"]');
await page.waitForFunction(() => /itr-utility\?r=/.test(location.hash), null, { timeout: 6000 });
await sleep(350);
await click('[data-open-portal]');
await page.waitForFunction(() => /it-portal\?view=review/.test(location.hash), null, { timeout: 6000 });
await sleep(300);
const itr2Text = await txt();
check(/Pay Now/i.test(itr2Text), 'ITR-2 payable draft shows Pay Now');
await click('[data-pay-now]');
await page.waitForSelector('#epay-form', { timeout: 5000 });
await page.locator('#epay-form button:not([type="button"])').click();
await sleep(400);
check(/challan|Paid/i.test(await txt()), 'challan 280 payment records a paid challan');

// 7. Which ITR helper and non-individual taxpayer registration.
await go('#it-portal');
await click('[data-which-itr]');
await sleep(200);
check(await page.locator('.modal').count() > 0, 'Which ITR helper opens');
const closeBtn = page.locator('.modal [data-close-modal]').first();
if (await closeBtn.count()) await closeBtn.click();
await sleep(150);
await click('[data-reg-tp]');
await page.waitForSelector('#tp-form');
await page.selectOption('#tp-type', 'Company');
await sleep(100);
check(await page.locator('#tp-entity').isVisible(), 'company registration shows entity name field');
await page.locator('#tp-form [data-close-modal]').first().click();
await sleep(150);

// 8. GST portal dashboard and registration Part A -> Part B -> pending -> approval.
await go('#gst-portal');
check(/GST — Practice Portal/.test(await txt()), 'GST practice portal masthead');
await go('#training?tab=gstreg&step=a');
check(await page.locator('#gstreg-a').count() === 1, 'GST Part A form renders');
await page.fill('#gstreg-a input[name="pan"]', 'AAAPA1234A');
await page.fill('#gstreg-a input[name="legalName"]', 'Practice Traders');
await page.fill('#gstreg-a input[name="tradeName"]', 'Practice Traders');
await page.fill('#gstreg-a input[name="email"]', 'trader@example.com');
await page.fill('#gstreg-a input[name="mobile"]', '9000000002');
await page.locator('#gstreg-a button[type="submit"]').click();
await page.waitForFunction(() => /gstreg&id=/.test(location.hash), null, { timeout: 6000 });
await sleep(300);
await page.waitForSelector('#gstreg-b', { timeout: 6000 });
await page.selectOption('#gstreg-b select[name="b_constitution"]', { index: 1 });
await page.selectOption('#gstreg-b select[name="b_reason"]', { index: 1 });
await page.fill('#gstreg-b input[name="b_promoterFirst"]', 'Ravi');
await page.fill('#gstreg-b input[name="b_promoterLast"]', 'Sharma');
await page.fill('#gstreg-b input[name="b_promoterAadhaar"]', '123456789012');
await page.fill('#gstreg-b input[name="b_signatoryName"]', 'Ravi Sharma');
await page.fill('#gstreg-b input[name="b_placeAddress"]', '12 Practice Street');
await page.fill('#gstreg-b input[name="b_placePincode"]', '500001');
await page.fill('#gstreg-b textarea[name="b_goods"]', '1006 | Rice | KGS | 5');
await page.check('#gstreg-b input[name="b_declaration"]');
await page.locator('#gstreg-b button[type="submit"]').click();
await page.waitForFunction(() => /Pending|Awaiting approval/i.test(document.body.innerText), null, { timeout: 6000 }).catch(() => {});
await sleep(400);
check(/Awaiting approval|Pending approval/i.test(await txt()), 'GST Part B submit waits for approval');
check(await page.locator('[data-approval-box]').count() === 1, 'GST approval countdown is shown');
// Move the local due time into the past and reload to exercise the auto-approval path.
await page.evaluate(() => {
  const keys = Object.keys(localStorage).filter((k) => k.startsWith('taxpractice.state'));
  for (const k of keys) {
    try {
      const d = JSON.parse(localStorage.getItem(k));
      for (const app of (d?.training?.gstApplications || [])) {
        if (app.status === 'Pending') { app.approvalDueAt = Date.now() - 1000; app.approvalStartedAt = Date.now() - 31000; }
      }
      localStorage.setItem(k, JSON.stringify(d));
    } catch { /* ignore other keys */ }
  }
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.content', { timeout: 8000 });
await sleep(1200);
const approvedText = await txt();
check(/Approved/.test(approvedText) && /GSTIN/i.test(approvedText), 'GST application auto-approves after timer');
await go('#gst-portal');
check(/GSTIN:\s*[0-9A-Z]{15}/.test(await txt()), 'GST portal shows the approved GSTIN');
// GST returns smoke pages render for the approved GSTIN.
await go('#training?tab=gstret');
check(/GSTR-1/i.test(await txt()) && !/No approved GSTIN/i.test(await txt()), 'GST returns page works with approved GSTIN');

// 9. Learning Hub: guide sections, mark studied, glossary search, FAQ search.
await go('#training?tab=learn&topic=itr-1');
const guideBody = await txt();
check(/Documents|Key facts|Due dates/i.test(guideBody), 'rich guide sections render');
await click('[data-mark-learned]');
await sleep(200);
check(/Remove studied mark/.test(await txt()), 'guide marks as studied');
await go('#training?tab=learn&view=glossary');
const glCountBefore = await page.locator('#glossary-grid [data-term]').count();
await page.fill('#glossary-search', 'depreciation');
await page.locator('#glossary-form').evaluate((f) => f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
await sleep(250);
const glCountAfter = await page.locator('#glossary-grid [data-term]').count();
check(glCountBefore >= 40 && glCountAfter >= 1 && glCountAfter < glCountBefore, 'glossary search filters terms');
await go('#training?tab=quiz&view=faq');
check(/FAQ|Frequently/i.test(await txt()), 'FAQ view renders');
await page.fill('#faq-search', 'TRN');
await sleep(250);
check(await page.locator('.faq-item').count() >= 1, 'FAQ search returns matching items');

// 10. Question bank: MCQ answer, numeric question and paper filter.
await go('#training?tab=quiz&paper=individual-practical-20');
check(await page.locator('[data-qcard][data-qtype="number"]').count() >= 1, 'numeric question paper shows numeric cards');
const numCard = page.locator('[data-qcard][data-qtype="number"]').first();
const numInput = numCard.locator('[data-num-input]');
await numInput.fill('125000');
await numCard.locator('[data-num-check]').click();
await sleep(250);
check(/Expected|Correct|correct/i.test(await numCard.innerText()), 'numeric answer check gives feedback');
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.content');
await sleep(250);
check((await page.locator('[data-num-input]').first().inputValue()) === '125000', 'numeric answer persists after reload');
await go('#training?tab=quiz&paper=salaried-20');
const card = page.locator('[data-qcard]').first();
check(await card.count() === 1, 'paper filter shows questions');
await page.locator('[data-qcard][data-qtype="mcq"] [data-opt]').first().click();
await sleep(200);
check(/Correct|Not quite|Wrong|Answer/i.test(await page.locator('[data-qcard]').first().innerText()), 'MCQ answer gives feedback');
await go('#training?tab=quiz');
await page.fill('#quiz-search', 'ITR');
await sleep(250);
check((await page.locator('#quiz-list [data-qcard]').count()) >= 1, 'quiz search returns questions');

// 11. Practice Labs: all 18 labs open, selected interactions.
await go('#training?tab=labs');
const labIds = await page.evaluate(() => Array.from(document.querySelectorAll('[data-lab-card]')).map((a) => a.dataset.labCard));
check(labIds.length === 18, `lab catalogue shows 18 labs (got ${labIds.length})`);
for (const id of labIds) {
  const before = errors.length;
  await go(`#training?tab=labs&lab=${encodeURIComponent(id)}`);
  await page.waitForFunction(() => { const b = document.querySelector('#lab-body'); return b && !/Loading lab/.test(b.innerText); }, null, { timeout: 8000 }).catch(() => {});
  await sleep(150);
  const t = await txt();
  check(t.length > 100 && /TRAINING ONLY/.test(t), `lab ${id}: opens with training banner`);
  check(errors.length === before, `lab ${id}: no errors (${errors.slice(before).join(' | ')})`);
}

// Case lab: reveal and check feedback.
await go('#training?tab=labs&lab=itr1-cases');
await page.waitForSelector('[data-check-case]', { timeout: 6000 });
await click('[data-reveal]');
check(await page.locator('.lab-solution-wrap').count() >= 1, 'case lab reveals worked solution');
await click('[data-check-case]');
check(/correct|Case passed|Fix the marked/i.test(await page.locator('[data-case-feedback], .lab-case').first().innerText()), 'case lab check gives feedback');

// Calculator lab: load example, calculate, persist, then reset.
await go('#training?tab=labs&lab=tds-calculator');
await page.waitForSelector('[data-calc-run]', { timeout: 6000 });
await click('[data-example="0"]');
await click('[data-calc-run]');
await sleep(250);
check(!/Enter values and press Calculate/.test(await page.locator('#calc-result').innerText()), 'TDS calculator shows a result');
const tdsResult = await page.locator('#calc-result').innerText();
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('#calc-result', { timeout: 6000 });
await sleep(250);
check((await page.locator('#calc-result').innerText()).slice(0, 80) === tdsResult.slice(0, 80), 'TDS calculator result persists after reload');
await go('#training?tab=labs&lab=compliance-checker');
await page.waitForSelector('[data-calc-run]', { timeout: 6000 });
await click('[data-example="1"]');
await click('[data-calc-run]');
await sleep(250);
check(/GST|Registration|ITR/i.test(await page.locator('#calc-result').innerText()), 'compliance checker shows registrations');

// Workbook: check a question and show feedback.
await go('#training?tab=labs&lab=gst-practice-workbook');
await page.waitForSelector('[data-check-wb]', { timeout: 6000 });
await click('[data-check-wb]');
await sleep(250);
check(/All parts correct|Some parts are wrong/i.test(await page.locator('[data-wb-feedback]').first().innerText()), 'GST workbook check gives feedback');

// Voucher lab: correct Tally entry and bank practice entry.
await go('#training?tab=labs&lab=tally-vouchers');
await page.waitForSelector('[data-check-voucher]', { timeout: 6000 });
await page.selectOption('#v-type', 'Payment');
await page.selectOption('#v-dr', 'Wages');
await page.selectOption('#v-cr', 'Bank');
await page.fill('#v-amt', '2500');
await click('[data-check-voucher]');
await sleep(250);
check(/Correct entry/.test(await page.locator('[data-voucher]').innerText()), 'Tally voucher check accepts balanced entry');
check(/Trading:|P&L:|Balance Sheet:/.test(await page.locator('[data-voucher]').innerText()), 'Tally voucher shows statement effect');
await go('#training?tab=labs&lab=bank-vouchers');
await page.waitForSelector('[data-v-entry="10"]', { timeout: 6000 });
await click('[data-v-entry="10"]');
await page.selectOption('#v-type', 'Receipt');
await page.selectOption('#v-dr', 'Bank');
await page.selectOption('#v-cr', 'Sundry Debtors');
await page.fill('#v-amt', '36000');
await click('[data-check-voucher]');
await sleep(250);
check(/Correct entry/.test(await page.locator('[data-voucher]').innerText()), 'bank practice voucher accepted');

// Final accounts statement question.
await go('#training?tab=labs&lab=painting-final-accounts');
await page.waitForSelector('[data-st-q="q01"]', { timeout: 6000 });
await page.fill('[data-st-q="q01"]', '935000');
await click('[data-check-st="q01"]');
await sleep(250);
check(/Correct\./.test(await page.locator('[data-st-q-wrap="q01"]').innerText()), 'final accounts check accepts a correct answer');

// Simulator: load profile and complete GST registration drill.
await go('#training?tab=labs&lab=gst-registration-drill');
await page.waitForSelector('[data-sim-profile]', { timeout: 6000 });
await click('[data-sim-profile="0"]');
for (let i = 0; i < 10; i += 1) {
  if (await page.locator('[data-sim-next]').count() === 0) break;
  for (const cb of await page.locator('#lab-body [data-sim-input][type="checkbox"]').all()) {
    if (!(await cb.isChecked())) await cb.check();
  }
  await click('[data-sim-next]');
  await sleep(220);
}
check(/completed|TRN|practice/i.test(await page.locator('#lab-body').innerText()) && await page.locator('[data-sim-next]').count() === 0, 'GST registration simulator reaches completion');

// AIS lab entries and links.
await go('#training?tab=labs&lab=ais-lab');
await page.waitForSelector('#lab-body', { timeout: 6000 });
await sleep(250);
check(/AIS|TDS|SFT/i.test(await page.locator('#lab-body').innerText()), 'AIS lab renders statement entries');

// Learning Path: Exercise Files track ticks from completed labs.
await go('#path');
await page.evaluate(() => document.querySelector('[data-track="exercise-files"]')?.scrollIntoView());
check(await page.locator('[data-track="exercise-files"]').count() === 1, 'Exercise Files optional track is on the path');
const exTrackText = await page.locator('[data-track="exercise-files"]').innerText();
check(/Optional track/i.test(exTrackText), 'Exercise Files is marked optional');
check(parseInt((exTrackText.match(/(\d+) of 8/) || [])[1] || '0', 10) >= 1, 'Exercise Files step ticks after lab completion');
check(/25 of 29|29 of 29|of 29 core/.test(await page.locator('[data-path-hero]').innerText()), 'core path total remains 29');
check(/FAST-DS 2026/.test(await page.locator('[data-path-hero]').innerText()) && /Exercise Files/.test(await page.locator('[data-path-hero]').innerText()), 'both optional tracks shown in hero');

// Reset one lab with confirmation and verify its step unticks.
await go('#training?tab=labs&lab=compliance-checker');
await page.waitForSelector('[data-reset-lab]', { timeout: 6000 });
await click('[data-reset-lab]');
await page.waitForSelector('[data-ok]', { timeout: 4000 });
await click('[data-ok]');
await sleep(350);
await go('#path');
const exAfterReset = await page.locator('[data-track="exercise-files"]').innerText();
check(!/Check a business compliance profile[\s\S]{0,200}Done/.test(exAfterReset), 'resetting a lab clears that step');

// 12. Reset practice books keeps study progress (quiz/guide/labs); reset all clears.
await go('#practice-data');
await click('[data-vault-reset-books]');
await page.waitForSelector('[data-ok]', { timeout: 4000 });
await click('[data-ok]');
await sleep(400);
await go('#training?tab=learn&view=glossary');
await go('#training?tab=learn&topic=itr-1');
check(/Remove studied mark/.test(await txt()), 'reset practice books keeps studied guide');
await go('#practice-data');
await click('[data-vault-reset-all]');
await page.waitForSelector('[data-ok]', { timeout: 4000 });
await click('[data-ok]');
await sleep(450);
await go('#training?tab=labs&lab=tds-calculator');
await page.waitForSelector('#calc-result', { timeout: 6000 });
check(/Enter values and press Calculate/.test(await page.locator('#calc-result').innerText()), 'reset everything clears labs');

// 13. Backup/restore round-trip is covered by unit tests; check backup button exists with login state.
await go('#practice-data');
check(await page.locator('[data-vault-download-backup]').count() === 1, 'backup download action is present');

// Final error check and summary.
check(errors.length === 0, `no console/page errors during the run (${errors.slice(0, 5).join(' | ')})`);
await browser.close();
stopServer();
console.log(`\nPlaywright checks: ${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(failures.map((f) => ` - ${f}`).join('\n')); process.exit(1); }
