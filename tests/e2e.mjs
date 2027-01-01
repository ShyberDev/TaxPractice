// Offline browser verification for the portal, ITR utility, Learning Hub,
// Practice Labs and Learning Path flows. Not part of `npm test`.
// Run: node tests/e2e.mjs
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'http://127.0.0.1:4173/';

// Resolve Playwright portably: explicit env override, project devDependency
// (installed by `npm ci` in CI), or the cached local copy used on the original
// development machine. Chromium uses CHROMIUM_PATH when provided or present,
// otherwise Playwright's own downloaded browser (installed in CI).
async function loadPlaywright() {
  const tried = [];
  for (const spec of [
    process.env.PLAYWRIGHT_MODULE,
    'playwright',
    '/home/shyam/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs',
  ].filter(Boolean)) {
    try {
      return await import(spec);
    } catch (err) {
      tried.push(`${spec} (${err.code || err.message})`);
    }
  }
  throw new Error(`Playwright module not found. Run npm ci (tried: ${tried.join('; ')})`);
}
const { chromium } = await loadPlaywright();
const SYSTEM_CHROMIUM = fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '';
const launchOpts = { headless: true, args: ['--no-sandbox'] };
if (process.env.CHROMIUM_PATH) {
  launchOpts.executablePath = process.env.CHROMIUM_PATH;
} else {
  let bundled = '';
  try { bundled = chromium.executablePath(); } catch { /* no bundled browser */ }
  if (bundled && fs.existsSync(bundled)) {
    launchOpts.executablePath = bundled;
  } else if (SYSTEM_CHROMIUM) {
    launchOpts.executablePath = SYSTEM_CHROMIUM;
  }
}

function loadAxeSource() {
  for (const rel of [
    '../node_modules/axe-core/axe.min.js',
    '/home/shyam/untitled(workspace)/incometax,gst,tds,pf,esi and accounting and practice platform for students/node_modules/axe-core/axe.min.js',
  ]) {
    try {
      const full = rel.startsWith('/') ? rel : fileURLToPath(new URL(rel, import.meta.url));
      if (fs.existsSync(full)) return fs.readFileSync(full, 'utf8');
    } catch { /* try next */ }
  }
  return '';
}
const AXE_SOURCE = loadAxeSource();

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

const browser = await chromium.launch(launchOpts);
const errors = [];
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await context.newPage();
// Serve axe-core as a same-origin script so the strict CSP allows it.
if (AXE_SOURCE) await context.route(BASE + '__axe.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: AXE_SOURCE }));
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

const ROUTES = new Set([
  'dashboard', 'sales', 'invoice', 'purchases', 'expenses', 'money', 'pnl', 'balance', 'daybook',
  'journal', 'ledger', 'group', 'builder', 'bankstmt', 'catalog', 'salesReport', 'aging', 'procurement',
  'contacts', 'objects', 'tds', 'it-portal', 'gst-portal', 'training', 'itr-utility', 'welcome', 'path',
  'practice-data', 'sample-documents', 'right-to-know', 'support', 'login', 'challans', 'notes', 'learning', 'mock-exam',
  'classroom', 'course-path', 'knowledge-graph',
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
async function auditA11y(label) {
  if (!AXE_SOURCE) { check(false, `${label}: axe-core not installed (run npm ci)`); return; }
  await page.addScriptTag({ url: BASE + '__axe.js' });
  const violations = await page.evaluate(async () => {
    const res = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } });
    return res.violations.map((v) => ({
      id: v.id, impact: v.impact, count: v.nodes.length,
      sample: v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')}: ${String(n.failureSummary || '').split('\n').slice(1, 2).join(' ')}`).join(' | '),
    }));
  });
  const detail = violations.map((v) => `${v.id}(${v.count}) ${v.sample}`).join('; ');
  check(violations.length === 0, `${label}: axe-core WCAG A/AA clean${detail ? ` — ${detail}` : ''}`);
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
await auditA11y('a11y login');
await click('#demoBtn');
await page.waitForSelector('#sidebar', { timeout: 8000 });
await sleep(200);
check(/Dashboard/.test(await txt()), 'demo login opens the app');
// Most flows below need every stage open. The lock flow gets its own section near the end.
await page.evaluate(() => {
  const key = 'taxpractice.state.v1';
  const data = JSON.parse(localStorage.getItem(key) || '{}');
  data.progression = { teacherUnlocked: true };
  localStorage.setItem(key, JSON.stringify(data));
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('#sidebar', { timeout: 8000 });
await sleep(160);

// 2. Route smoke test (desktop).
const smoke = [
  '#dashboard', '#sales', '#invoice', '#purchases', '#expenses', '#money', '#pnl', '#balance',
  '#daybook', '#journal', '#ledger', '#group', '#builder', '#bankstmt', '#catalog', '#salesReport',
  '#aging', '#procurement', '#contacts?type=Customer', '#contacts?type=Supplier', '#objects', '#tds',
  '#it-portal', '#it-portal?view=list', '#it-portal?view=pay', '#itr-utility', '#gst-portal', '#learning',
  '#training', '#training?tab=itax', '#training?tab=gstreg', '#training?tab=gstreg&step=a',
  '#training?tab=gstret', '#training?tab=gst2', '#training?tab=tds', '#training?tab=26as',
  '#training?tab=fastds', '#training?tab=pfesi', '#path', '#course-path', '#knowledge-graph', '#training?tab=learn',
  '#training?tab=learn&view=glossary', '#training?tab=learn&topic=itr-1', '#training?tab=quiz',
  '#training?tab=quiz&paper=salaried-20', '#training?tab=quiz&view=mistakes', '#training?tab=quiz&view=faq', '#training?tab=labs',
  '#practice-data', '#sample-documents', '#right-to-know', '#support', '#welcome', '#mock-exam', '#classroom',
];
for (const hash of smoke) {
  const before = errors.length;
  await go(hash);
  const t = await txt();
  check(t.length > 40, `${hash}: page rendered`);
  check(errors.length === before, `${hash}: no console/page errors (${errors.slice(before).join(' | ')})`);
  if (/^#(learning|training|it-portal|itr-utility|gst-portal|sample-documents|right-to-know|mock-exam|course-path|knowledge-graph)/.test(hash)) await assertBanner(hash);
  if (hash === '#learning') {
    check(/Learning command center|mastery path/i.test(t), '#learning: learning overview visible');
    check(/Daily missions/.test(t) && /Weekly missions/.test(t), '#learning: mission board visible');
  }
  if (hash === '#course-path') {
    check(/Learn every subject in one clear order/.test(t), '#course-path: ordered course path visible');
    check(/Course 1/i.test(t) && /Accounting & Business Records/.test(t), '#course-path: Accounting is the first course');
    check((await page.locator('[data-cp-course]').count()) >= 8, '#course-path: all course subjects render');
    check((await page.locator('[data-cp-lesson="accounting-basics"]').getAttribute('data-cp-status')) === 'available', '#course-path: first accounting lesson is available');
    check((await page.locator('[data-cp-lesson]').count()) >= 40, '#course-path: all guides are listed in order');
  }
  if (hash === '#knowledge-graph') {
    check((await page.locator('#kg-canvas').count()) === 1, '#knowledge-graph: canvas renders');
    check(/Explore connected knowledge/.test(t), '#knowledge-graph: details panel initial state renders');
    check((await page.locator('[data-kg-mode]').count()) === 2, '#knowledge-graph: Global and Local graph modes exist');
    check((await page.locator('#kg-subject option').count()) >= 8, '#knowledge-graph: subject filter uses real subjects');
  }
  if (/^#(it-portal|itr-utility|gst-portal)/.test(hash)) check(/Practice Portal/.test(t), `${hash}: Practice Portal label`);
  await collectBadLinks(hash);
}

// 3. Mobile 390 px layout checks.
await page.setViewportSize({ width: 390, height: 844 });
for (const hash of ['#dashboard', '#learning', '#path', '#course-path', '#knowledge-graph', '#training?tab=labs', '#training?tab=learn', '#training?tab=quiz&paper=salaried-20', '#it-portal', '#itr-utility', '#gst-portal', '#training?tab=labs&lab=itr1-cases', '#training?tab=labs&lab=tds-calculator', '#sample-documents', '#right-to-know', '#support', '#mock-exam', '#classroom']) {
  await go(hash);
  await noOverflow(`mobile ${hash}`);
  if (/^#(training|it-portal|itr-utility|gst-portal|sample-documents|right-to-know|mock-exam|classroom)/.test(hash)) await assertBanner(`mobile ${hash}`);
}
await page.setViewportSize({ width: 1440, height: 900 });
await sleep(150);

// 3b. Accessibility audit with axe-core (WCAG 2 A/AA) on key desktop and mobile screens.
await go('#classroom');
await auditA11y('a11y classroom empty');
for (const hash of ['#dashboard', '#learning', '#path', '#course-path', '#knowledge-graph', '#training?tab=quiz', '#training?tab=labs', '#mock-exam', '#practice-data', '#sample-documents', '#right-to-know', '#support', '#it-portal', '#itr-utility', '#gst-portal']) {
  await go(hash);
  await auditA11y(`a11y desktop ${hash}`);
}
await page.setViewportSize({ width: 390, height: 844 });
for (const hash of ['#dashboard', '#mock-exam', '#practice-data', '#learning']) {
  await go(hash);
  await auditA11y(`a11y mobile ${hash}`);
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

// 11. Practice Labs: all 20 labs open, selected interactions.
await go('#training?tab=labs');
const labIds = await page.evaluate(() => Array.from(document.querySelectorAll('[data-lab-card]')).map((a) => a.dataset.labCard));
check(labIds.length === 20, `lab catalogue shows 20 labs (got ${labIds.length})`);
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

// ---------------------------------------------------------------------------
// 14. State / UT switch, invoice terms, buyer search, shipping and terms.
// ---------------------------------------------------------------------------
const STATE_KEY = 'taxpractice.state.v1';
const readState = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), STATE_KEY);

await go('#dashboard');
check((await readState()).company.state === 'Telangana', 'fresh state starts in Telangana');
await page.selectOption('#dashState', 'Karnataka');
await sleep(350);
const switched = await readState();
check(switched.company.state === 'Karnataka' && switched.company.stateCode === '29', 'dashboard state switch saves Karnataka code 29');
check((await page.locator('#dashState').inputValue()) === 'Karnataka', 'dashboard state select keeps Karnataka after rerender');
check(/Karnataka/.test(await txt()) && /code 29/.test(await txt()), 'dashboard summary shows Karnataka and its code');
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.content', { timeout: 8000 });
await sleep(250);
check((await readState()).company.state === 'Karnataka', 'state / UT switch persists after reload');
await go('#invoice');
check(/Karnataka jurisdiction/.test(await page.locator('#inv-form textarea[name="terms"]').inputValue()), 'new invoice default terms follow the selected state');
await go('#practice-data');
check((await page.locator('#pfState').inputValue()) === 'Karnataka', 'Practice Data profile shows Karnataka');
await page.selectOption('#pfState', 'Telangana');
await page.locator('#profile-form button[type="submit"]').click();
await sleep(300);
const profileSaved = await readState();
check(profileSaved.company.state === 'Telangana' && profileSaved.company.stateCode === '36', 'profile form state change saves Telangana code 36');

// 15. Sample Documents: search, taxpayer filter, profession category, empty states, doc jump.
await go('#sample-documents');
check((await page.locator('#doc-list [data-doc-id]').count()) === 19, 'sample documents: 19 papers render');
check((await page.locator('#prof-list [data-prof-id]').count()) === 25, 'sample documents: 25 profession samples render');
await page.fill('#doc-search', 'restaurant');
await sleep(250);
check((await page.locator('#doc-list .doc-card:visible').count()) === 1, 'sample document search finds the restaurant record');
check(/1 of 19 sample documents shown/.test(await page.locator('#doc-count').innerText()), 'sample document count updates on search');
await page.fill('#doc-search', 'zzzz-no-document');
await sleep(200);
check((await page.locator('#doc-list .doc-card:visible').count()) === 0 && await page.locator('#doc-empty').isVisible(), 'sample document empty state appears');
await page.fill('#doc-search', '');
await page.locator('#vault-people [data-taxpayer="meera"]').click();
await sleep(200);
check((await page.locator('#doc-list .doc-card:visible').count()) === 5, 'taxpayer filter shows five Meera papers');
await page.locator('#vault-people [data-taxpayer="all"]').click();
await page.locator('#prof-cats [data-prof-cat="Salary"]').click();
await sleep(200);
check((await page.locator('#prof-list .prof-card:visible').count()) === 4, 'profession category filter shows four salary samples');
await page.locator('#prof-cats [data-prof-cat="All"]').click();
await page.fill('#prof-search', 'doctor');
await sleep(200);
check((await page.locator('#prof-list .prof-card:visible').count()) === 1, 'profession search finds the doctor sample');
await page.locator('[data-doc-jump="sunitha-reddy"]').first().click();
await sleep(300);
check((await page.locator('#prof-search').inputValue()) === '', 'doc jump clears the profession search');
check((await page.locator('#doc-list .doc-card:visible').count()) === 3, 'doc jump filters to three Sunitha papers');
check((await page.locator('#vault-people [data-taxpayer="sunitha-reddy"].active').count()) === 1, 'doc jump marks the taxpayer card active');

// 16. Right to Know: counts, search, category and status filters, empty states.
await go('#right-to-know');
const rtkMeta = await page.locator('[data-content-meta]').innerText();
check(/Last reviewed 27 Dec 2026/.test(rtkMeta) && /Next review 27 Dec 2027/.test(rtkMeta), 'Right to Know shows content snapshot and review dates');
const rtkMetaStatus = await page.locator('[data-content-meta] [data-review-status]').getAttribute('data-review-status');
check(['current', 'due-soon', 'overdue'].includes(rtkMetaStatus), 'Right to Know shows a content review status badge');
check((await page.locator('[data-rtk-case]').count()) === 43, 'Right to Know renders 43 cases');
check((await page.locator('[data-rtk-term]').count()) === 157, 'Right to Know renders 157 legal terms');
await page.fill('#rtk-search', 'GSTR-2B');
await sleep(250);
const rtkCasesFound = await page.locator('#rtk-cases [data-rtk-case]:visible').count();
const rtkTermsFound = await page.locator('#rtk-terms [data-rtk-term]:visible').count();
check(rtkCasesFound >= 1 && rtkCasesFound < 43, 'Right to Know search filters cases');
check(rtkTermsFound >= 1 && rtkTermsFound < 157, 'Right to Know search filters legal terms');
check(/of 43 cases · \d+ of 157 legal terms shown/.test(await page.locator('#rtk-count').innerText()), 'Right to Know count updates on search');
await page.fill('#rtk-search', '');
await page.locator('#rtk-cats [data-rtk-cat="GST"]').click();
await sleep(200);
check((await page.locator('#rtk-cases [data-rtk-case]:visible').count()) === 12, 'Right to Know GST category shows 12 cases');
await page.locator('#rtk-status [data-rtk-status="Unsolved"]').click();
await sleep(200);
const gstUnsolved = await page.locator('#rtk-cases [data-rtk-case]:visible').count();
check(gstUnsolved >= 1 && gstUnsolved < 12, 'Right to Know combines category and status filters');
await page.locator('#rtk-cats [data-rtk-cat="All"]').click();
await page.locator('#rtk-status [data-rtk-status="All"]').click();
await page.fill('#rtk-search', 'zzzz-nothing-matches');
await sleep(200);
check(await page.locator('#rtk-empty').isVisible() && await page.locator('#rtk-term-empty').isVisible(), 'Right to Know empty states appear');
await page.fill('#rtk-search', '');

// 17. Starter scenario, workspace theme, baseline XP, invoice shipping/terms/buyer search.
await go('#welcome');
check(await page.locator('[data-load-scenario="gst-goods-trader"]').count() === 1, 'welcome page offers starter scenarios');
await click('[data-load-scenario="gst-goods-trader"]');
await page.waitForFunction(() => location.hash === '#path', null, { timeout: 8000 });
await sleep(400);
const scenarioState = await readState();
check(scenarioState.setup.choice === 'scenario' && scenarioState.setup.scenarioId === 'gst-goods-trader', 'starter scenario choice is saved');
check((await page.locator('.shell').getAttribute('data-scenario-theme')) === 'emerald', 'scenario theme is applied to the workspace shell');
check(scenarioState.gamification.xp === 0, 'starter scenario baseline grants no XP');
const seededAwards = Object.values(scenarioState.gamification.awards || {});
check(seededAwards.length >= 3 && seededAwards.every((a) => a.seeded && a.xp === 0), 'starter records are baselined as seeded zero-XP awards');
await go('#learning');
check(/Emerald Bazaar workspace/i.test(await txt()), 'learning command center shows the scenario theme name');
check((await page.locator('[data-theme-swatch="emerald"].active').count()) === 1, 'active theme swatch matches the scenario theme');

await go('#invoice');
check(/Telangana jurisdiction/.test(await page.locator('#inv-form textarea[name="terms"]').inputValue()), 'scenario invoice terms default to the scenario state');
await page.fill('#buyerSearch', 'Bharat');
await sleep(200);
const visibleBuyers = await page.locator('#inv-form select[name="buyerPick"] option').evaluateAll((opts) => opts.filter((o) => o.value && !o.hidden && !o.disabled).map((o) => o.value));
check(visibleBuyers.length === 1 && visibleBuyers[0] === 'Bharat Hardware', 'buyer search filters the saved customer list');
await page.selectOption('#inv-form select[name="buyerPick"]', 'Bharat Hardware');
await sleep(250);
check(/Bharat Hardware/.test(await page.locator('#inv-form textarea[name="buyerName"]').inputValue()), 'choosing a buyer fills bill-to details');
check((await page.locator('#inv-form select[name="buyerState"]').inputValue()) === 'Karnataka', 'choosing a buyer fills place of supply');
check((await page.locator('#inv-form input[name="shipSame"]').isChecked()), 'ship-to-same checkbox starts checked');
check(await page.locator('#inv-form textarea[name="shipName"]').isDisabled(), 'shipping fields are disabled when ship-to-same is checked');
const copiedShipName = await page.locator('#inv-form textarea[name="shipName"]').inputValue();
check(/Bharat Hardware/.test(copiedShipName), 'ship-to copies the buyer name while ship-to-same is checked');
await page.uncheck('#inv-form input[name="shipSame"]');
await sleep(150);
check(!(await page.locator('#inv-form textarea[name="shipName"]').isDisabled()), 'shipping fields unlock when ship-to-same is unchecked');
await page.fill('#inv-form textarea[name="shipName"]', 'Bharat Hardware Warehouse\n45, Commercial Street, Bengaluru');
await page.fill('#inv-form input[name="shipGstin"]', '29AAAPA1003B1Z8');
await page.selectOption('#inv-form select[name="shipState"]', 'Karnataka');
await page.selectOption('#inv-form [data-lines] tr:first-child [data-line-item]', 'gst_item_1');
await sleep(200);
const termsBefore = await page.locator('#inv-form textarea[name="terms"]').inputValue();
await page.fill('#inv-form textarea[name="terms"]', `${termsBefore}\n5. E2E custom shipping term.`);
await page.fill('#inv-form textarea[name="notes"]', 'E2E shipping test invoice');
await page.fill('#inv-form [data-lines] tr:first-child [data-line="qty"]', '1');
await sleep(150);
check(await page.locator('#inv-form [data-total-igst]').isVisible(), 'inter-state buyer shows IGST instead of CGST / SGST');
check(/45/.test(await page.locator('#inv-form [data-total-igst]').innerText()), 'inter-state IGST amount updates on the invoice form');
await page.locator('#inv-form button[type="submit"]').click();
await page.waitForFunction(() => location.hash === '#sales', null, { timeout: 8000 });
await sleep(350);
const invoiceState = await readState();
const newInvoice = invoiceState.invoices.find((i) => i.notes === 'E2E shipping test invoice');
check(Boolean(newInvoice), 'saved invoice is stored');
check(newInvoice && newInvoice.buyerName.includes('Bharat Hardware') && newInvoice.buyerState === 'Karnataka', 'saved invoice keeps buyer details');
check(newInvoice && newInvoice.shipName.includes('Bharat Hardware Warehouse') && newInvoice.shipGstin === '29AAAPA1003B1Z8' && newInvoice.shipState === 'Karnataka', 'saved invoice keeps separate shipping details');
check(newInvoice && newInvoice.sameState === false && newInvoice.igst === 45 && newInvoice.total === 945, 'saved inter-state invoice totals use IGST');
check(newInvoice && /Telangana jurisdiction/.test(newInvoice.terms) && /E2E custom shipping term/.test(newInvoice.terms), 'saved invoice keeps default and edited terms');
check(invoiceState.gamification.xp === 5 && invoiceState.gamification.awards[`invoice:${newInvoice.id}`]?.xp === 5, 'saving an invoice awards 5 XP once');
check(/INV-0003/.test(await txt()), 'new invoice appears on the sales page');

// 18. Gamification: guide ticks, quiz answer, daily mission and idempotent reload.
await go('#training?tab=learn&topic=itr-1');
await click('[data-mark-learned]');
await sleep(300);
check((await readState()).gamification.awards['guide:itr-1']?.xp === 15, 'marking a guide studied awards 15 XP');
await go('#training?tab=learn&topic=gst-registration');
await click('[data-mark-learned]');
await sleep(350);
const afterGuides = await readState();
check(afterGuides.gamification.xp === 50, `two guides plus the invoice complete the warm-up mission (got ${afterGuides.gamification.xp} XP)`);
const missionAwardKey = Object.keys(afterGuides.gamification.awards).find((k) => k.startsWith('mission:daily:') && k.endsWith(':daily-xp'));
check(Boolean(missionAwardKey) && afterGuides.gamification.awards[missionAwardKey].xp === 15, 'daily warm-up mission is claimed once');
check(Boolean(afterGuides.gamification.badges['first-step'] && afterGuides.gamification.badges['guide-reader']), 'guide and base XP badges are recorded');
await go('#training?tab=quiz&cat=Accounting');
await page.locator('[data-qcard="acc-equation"] [data-opt="1"]').click();
await sleep(250);
check(/Correct\./.test(await page.locator('[data-qcard="acc-equation"]').innerText()), 'correct quiz answer gives feedback');
await go('#learning');
const learningMeta = await page.locator('[data-content-meta]').innerText();
check(/Last reviewed 27 Dec 2026/.test(learningMeta) && /Next review 27 Dec 2027/.test(learningMeta), 'learning overview shows content snapshot and review dates');
const learningMetaStatus = await page.locator('[data-content-meta] [data-review-status]').getAttribute('data-review-status');
check(['current', 'due-soon', 'overdue'].includes(learningMetaStatus), 'learning overview shows a content review status badge');
const afterQuiz = await readState();
check(afterQuiz.gamification.xp === 60, `correct quiz answer adds 10 XP (got ${afterQuiz.gamification.xp})`);
check(afterQuiz.gamification.awards['quiz:acc-equation:correct']?.xp === 10, 'quiz award is recorded in the ledger');
check(/60/.test(await page.locator('[data-stat="xp"]').innerText()), 'learning command center shows the updated XP total');
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.content', { timeout: 8000 });
await sleep(300);
const afterReload = await readState();
check(afterReload.gamification.xp === 60, 'XP total is unchanged after reload (no double awards)');
check(Object.values(afterReload.gamification.awards).filter((a) => a.label === 'Quiz answer correct').length === 1, 'quiz award is not duplicated on reload');

// 19. Help & Support: kind presets, TXT download, view/close, CSV escaping, backup and persistence.
await go('#support');
const supportMeta = await page.locator('[data-content-meta]').innerText();
check(/Last reviewed 27 Dec 2026/.test(supportMeta) && /Next review 27 Dec 2027/.test(supportMeta), 'Help & Support shows content snapshot and review dates');
const supportMetaStatus = await page.locator('[data-content-meta] [data-review-status]').getAttribute('data-review-status');
check(['current', 'due-soon', 'overdue'].includes(supportMetaStatus), 'Help & Support shows a content review status badge');
await click('[data-new-ticket]');
await page.waitForSelector('#tk-form');
check((await page.locator('#tk-form select[name="kind"]').inputValue()) === 'Issue or mistake', 'ticket kind starts as Issue or mistake');
check((await page.locator('#tk-form select[name="category"]').inputValue()) === 'Something is not working', 'issue presets category Something is not working');
check((await page.locator('#tk-form select[name="department"]').inputValue()) === 'Technical Support', 'issue presets department Technical Support');
await page.selectOption('#tk-form select[name="kind"]', 'Real-world case to add');
await sleep(100);
check((await page.locator('#tk-form select[name="category"]').inputValue()) === 'Right to Know case', 'real-world case presets category Right to Know case');
check((await page.locator('#tk-form select[name="department"]').inputValue()) === 'Learning content', 'real-world case presets department Learning content');
await page.selectOption('#tk-form select[name="kind"]', 'Suggestion or improvement');
await sleep(100);
check((await page.locator('#tk-form select[name="category"]').inputValue()) === 'Suggestion', 'suggestion presets category Suggestion');
check((await page.locator('#tk-form select[name="department"]').inputValue()) === 'General', 'suggestion presets department General');
await page.selectOption('#tk-form select[name="kind"]', 'Real-world case to add');
await sleep(100);
await page.selectOption('#tk-form select[name="category"]', 'GST and returns');
await page.fill('#tk-form input[name="subject"]', 'GST wrong GSTIN "case", test');
await page.fill('#tk-form textarea[name="body"]', 'Line one\nLine "two" with comma, and GSTIN.');
await page.fill('#tk-form input[name="tags"]', 'GSTIN, section 16');
await page.fill('#tk-form textarea[name="solution"]', 'Corrected in GSTR-1.');
const [ticketDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 8000 }),
  page.locator('#tk-form button:not([type="button"])').click(),
]);
const ticketFile = ticketDownload.suggestedFilename();
check(ticketFile === 'issue-TK-0001-gst-wrong-gstin-case-test.txt', `saved ticket downloads the expected TXT name (got ${ticketFile})`);
const ticketTxt = fs.readFileSync(await ticketDownload.path(), 'utf8');
for (const expected of [
  'Ticket: TK-0001', 'Kind: Real-world case to add', 'Category: GST and returns',
  'Department: Learning content', 'Subject: GST wrong GSTIN "case", test',
  'Line one', 'Line "two" with comma, and GSTIN.', 'Corrected in GSTR-1.',
  'help-and-support/issue-TK-0001-gst-wrong-gstin-case-test.txt',
  'TRAINING / PRACTICE NOTE:',
]) check(ticketTxt.includes(expected), `ticket TXT includes ${expected}`);
await sleep(250);
check((await page.locator('#tk-form').count()) === 0, 'saving a ticket closes the modal');
const supportState = await readState();
check(supportState.tickets.length === 1 && supportState.tickets[0].no === 'TK-0001', 'ticket is saved in localStorage');
check(supportState.tickets[0].department === 'Learning content' && supportState.tickets[0].category === 'GST and returns', 'ticket keeps the chosen category and department preset');
check(/TK-0001/.test(await txt()) && /GST wrong GSTIN "case", test/.test(await txt()), 'new ticket appears in the support list');
await click('[data-view-ticket]');
await page.waitForSelector('.modal', { timeout: 5000 });
check(/TK-0001/.test(await page.locator('.modal').innerText()) && /Corrected in GSTR-1\./.test(await page.locator('.modal').innerText()), 'ticket view modal shows the saved details');
check((await page.locator('.modal [data-close-ticket]').count()) === 1, 'open ticket offers Mark Closed');
check((await page.locator('.modal [data-copy-ticket-modal]').count()) === 1, 'open ticket offers Copy TXT');
await click('.modal [data-copy-ticket-modal]');
let copiedTicket = '';
for (let i = 0; i < 12; i += 1) {
  copiedTicket = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  if (copiedTicket.includes('TK-0001')) break;
  await sleep(120);
}
check(copiedTicket.includes('Ticket: TK-0001') && copiedTicket.includes('HOW IT WAS SOLVED / EXPECTED RESULT') && copiedTicket.includes('TRAINING / PRACTICE NOTE:'), 'Copy TXT copies the ticket text to the clipboard');
check((await page.locator('.modal').count()) === 1, 'Copy TXT keeps the ticket modal open');
await click('.modal [data-close-ticket]');
await sleep(300);
check((await readState()).tickets[0].status === 'Closed', 'ticket can be marked Closed');
const [csvDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 8000 }),
  page.locator('[data-dl-all-csv]').click(),
]);
check(csvDownload.suggestedFilename().startsWith('student-issues-'), 'CSV download has a dated file name');
const csvText = fs.readFileSync(await csvDownload.path(), 'utf8');
const csvLines = csvText.split('\n');
check(csvLines.length === 2, 'CSV holds a header plus one ticket row');
check(csvLines[0].startsWith('"ticket_no","date","student","kind"'), 'CSV carries the expected column headers');
check(/"GST wrong GSTIN ""case"", test"/.test(csvLines[1]), 'CSV escapes quotes in the subject');
check(/Line one Line ""two"" with comma, and GSTIN\./.test(csvLines[1]), 'CSV flattens newlines and escapes quotes in the situation');
check(csvLines[1].includes('help-and-support/issue-TK-0001-gst-wrong-gstin-case-test.txt'), 'CSV includes the suggested help-and-support file path');
check(/"Closed"/.test(csvLines[1]), 'CSV reflects the closed ticket status');
const [bundleDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 8000 }),
  page.locator('[data-dl-bundle]').click(),
]);
check(/^taxpractice-help-bundle-\d{4}-\d{2}-\d{2}\.json$/.test(bundleDownload.suggestedFilename()), 'contribution bundle download has a dated JSON name');
const bundle = JSON.parse(fs.readFileSync(await bundleDownload.path(), 'utf8'));
check(bundle.schema === 'taxpractice-help-bundle-v1' && Array.isArray(bundle.files) && bundle.files.length === 1, 'bundle stores the saved ticket files');
check(bundle.files[0].fileName === 'issue-TK-0001-gst-wrong-gstin-case-test.txt' && bundle.files[0].text.includes('Ticket: TK-0001') && bundle.files[0].text.includes('TRAINING / PRACTICE NOTE:'), 'bundle holds the ticket TXT content and file name');
check(bundle.csv === csvText, 'bundle CSV matches the downloaded CSV');
check(/TRAINING ONLY/.test(bundle.note) && Array.isArray(bundle.instructions) && bundle.instructions.length >= 3, 'bundle includes training note and upload instructions');
const [progressDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 8000 }),
  page.locator('[data-dl-progress]').click(),
]);
check(progressDownload.suggestedFilename().startsWith('taxpractice-progress-'), 'progress backup download has a descriptive file name');
const backup = JSON.parse(fs.readFileSync(await progressDownload.path(), 'utf8'));
check(backup.tickets.length === 1 && backup.tickets[0].no === 'TK-0001', 'progress backup includes the saved ticket');
check(backup.gamification.xp === 60 && backup.setup.scenarioId === 'gst-goods-trader', 'progress backup includes XP and scenario choice');
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.content', { timeout: 8000 });
await sleep(300);
check((await txt()).includes('GST wrong GSTIN "case", test') && /Closed/.test(await txt()), 'closed ticket persists on the support page after reload');

// 20. Timed mock exam: start, answer, reload/resume, manual submit, TXT scorecard,
// review links, auto-submit on expiry, history/trends and zero XP impact.
await go('#mock-exam');
check(/TRAINING ONLY/.test(await txt()), 'mock exam hall shows TRAINING ONLY banner');
check((await page.locator('[data-start-mock]').count()) === 5, 'mock exam hall offers 5 full/sectional papers');
const beforeMock = await readState();
check(beforeMock.mockExams && Array.isArray(beforeMock.mockExams.attempts) && beforeMock.mockExams.attempts.length === 0, 'mock attempts start empty');
check(/Full mock exam/.test(await txt()) && /GST sectional mock/.test(await txt()), 'mock sections list titles');
check(/No backup|Download a backup|Mock exam hall/i.test(await txt()), 'mock hall renders setup copy');

await click('[data-start-mock="gst"]');
await page.waitForSelector('[data-mock-run]', { timeout: 6000 });
await sleep(200);
check(/\d{2}:\d{2}/.test(await page.locator('[data-mock-clock]').innerText()), 'mock timer shows MM:SS');
check(/Question 1 of 10/.test(await page.locator('[data-mock-progress]').innerText()), 'mock progress starts at question 1 of 10');
check((await page.locator('.mock-palette-btn').count()) === 10, 'question palette lists 10 questions');
await auditA11y('a11y mock active');

const activeBefore = await readState();
check(activeBefore.mockExams.active.sectionId === 'gst' && activeBefore.mockExams.active.questionIds.length === 10, 'GST mock attempt saved with 10 questions');
check(activeBefore.mockExams.active.endsAt - activeBefore.mockExams.active.startedAt === 15 * 60 * 1000, 'GST mock has a 15 minute timer');
if (await page.locator('[data-mock-q] [data-mock-opt]').count()) {
  await page.locator('[data-mock-q] [data-mock-opt]').first().click();
  await sleep(250);
} else {
  await page.fill('#mock-num-input', '1234');
  await click('[data-mock-save-num]');
  await sleep(250);
}
check(/1 answered/.test(await page.locator('[data-mock-progress]').innerText()), 'answering updates the progress count');
check((await page.locator('.mock-palette-btn.is-answered').count()) === 1, 'answered question is marked in the palette');
const activeAfterAnswer = await readState();
check(Object.keys(activeAfterAnswer.mockExams.active.answers).length === 1, 'mock answer is saved in localStorage');
check(activeAfterAnswer.gamification.xp === beforeMock.gamification.xp, 'answering a mock question gives no XP');
check(Object.keys(activeAfterAnswer.quiz.answered).length === Object.keys(beforeMock.quiz.answered).length, 'mock answers stay separate from quiz answers');
await click('[data-mock-next]');
await sleep(250);
check(/Question 2 of 10/.test(await page.locator('[data-mock-progress]').innerText()), 'next navigates to question 2');
check((await page.locator('.mock-palette-btn.is-current').innerText()).trim() === '2', 'palette tracks current question');

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-mock-run]', { timeout: 8000 });
await sleep(250);
check(/Question 2 of 10/.test(await page.locator('[data-mock-progress]').innerText()) && /1 answered/.test(await page.locator('[data-mock-progress]').innerText()), 'reload resumes the active mock at the saved question and answer');
check((await readState()).mockExams.active.endsAt === activeBefore.mockExams.active.endsAt, 'reload keeps the original timer deadline');

await click('.mock-pause-link');
check((await page.locator('[data-mock-resume]').count()) === 1, 'pausing shows the resume banner');
check(/timer keeps running/i.test(await page.locator('[data-mock-resume]').innerText()), 'resume banner explains the timer keeps running');
check((await readState()).mockExams.active !== null, 'pausing does not discard the active attempt');
await click('[data-mock-resume] a');
await page.waitForSelector('[data-mock-run]', { timeout: 6000 });
check(/Question 2 of 10/.test(await page.locator('[data-mock-progress]').innerText()), 'resume link returns to the active mock');

await click('[data-mock-submit]');
await page.waitForSelector('.modal [data-ok]', { timeout: 4000 });
check(/unanswered question/i.test(await page.locator('.modal').innerText()), 'manual submit warns about unanswered questions');
await click('.modal [data-ok]');
await page.waitForSelector('[data-mock-attempt-review]', { timeout: 8000 });
await sleep(250);
check(/\d+ \/ 10/.test(await page.locator('[data-mock-score]').innerText()), 'review shows score out of 10');
check(/Wrong-answer review/.test(await txt()), 'review shows wrong-answer section');
check((await page.locator('[data-mock-review]').count()) >= 9, 'review lists wrong and unanswered questions');
check((await page.locator('[data-mock-review] a[href^="#training?tab=learn&topic="]').count()) >= 9, 'each review item links to its guide');
check(/Correct answer/.test(await txt()) && /Explanation:/.test(await txt()), 'review shows correct answers and explanations');
await auditA11y('a11y mock review');
const firstAttemptState = await readState();
check(firstAttemptState.mockExams.active === null && firstAttemptState.mockExams.attempts.length === 1, 'manual submit stores one finished attempt and clears active');
const firstAttempt = firstAttemptState.mockExams.attempts[0];
check(firstAttempt.sectionId === 'gst' && firstAttempt.total === 10 && firstAttempt.answered === 1 && firstAttempt.autoSubmitted === false, 'submitted GST attempt stats are recorded');
check(firstAttemptState.gamification.xp === beforeMock.gamification.xp, 'submitting a mock attempt gives no XP');
check(Object.keys(firstAttemptState.quiz.answered).length === Object.keys(beforeMock.quiz.answered).length, 'mock submit does not touch quiz answers');
check(!Object.keys(firstAttemptState.quiz.answered).some((k) => firstAttempt.questionIds.includes(k)), 'mock questions never appear in quiz answers');

const [scoreDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 8000 }),
  page.locator('[data-mock-download-txt]').click(),
]);
const scoreName = scoreDownload.suggestedFilename();
check(/^taxpractice-mock-scorecard-gst-\d{4}-\d{2}-\d{2}\.txt$/.test(scoreName), `mock scorecard TXT has expected name (got ${scoreName})`);
const scoreText = fs.readFileSync(await scoreDownload.path(), 'utf8');
for (const expected of ['TAXPRACTICE MOCK EXAM SCORECARD', 'TRAINING ONLY', 'Section: GST sectional mock', '/ 10 (', 'Correct answer:', 'TRAINING / PRACTICE NOTE:']) {
  check(scoreText.includes(expected), `mock scorecard TXT includes ${expected}`);
}
check(scoreText.includes('#training?tab=learn&topic='), 'mock scorecard TXT includes guide links');
check((await page.locator('[data-mock-print]').count()) === 1, 'review offers a printable scorecard');

await go('#mock-exam?view=setup');
check((await page.locator('[data-mock-history-item]').count()) === 1, 'history lists the completed attempt');
const oneStats = await readState();
check(oneStats.mockExams.attempts.length === 1, 'history persists after navigation');
await auditA11y('a11y mock hall history');

await click('[data-start-mock="accounting"]');
await page.waitForSelector('[data-mock-run]', { timeout: 6000 });
await sleep(200);
check(/Question 1 of 4/.test(await page.locator('[data-mock-progress]').innerText()), 'accounting sectional mock has 4 questions');
check((await readState()).mockExams.active.sectionId === 'accounting', 'second active attempt saved');
// Simulate an attempt whose full duration elapsed in the past, then reload to
// exercise auto-submit. (Keep endsAt after startedAt so normalization keeps it.)
await page.evaluate((key) => {
  const d = JSON.parse(localStorage.getItem(key));
  const a = d.mockExams.active;
  a.startedAt = Date.now() - (a.durationSec * 1000 + 5000);
  a.endsAt = a.startedAt + a.durationSec * 1000;
  localStorage.setItem(key, JSON.stringify(d));
}, STATE_KEY);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-mock-attempt-review]', { timeout: 8000 });
await sleep(300);
check(/auto-submitted when the timer ended/i.test(await txt()), 'expired mock auto-submits with an explanatory note');
check(/0 \/ 4/.test(await page.locator('[data-mock-score]').innerText()), 'auto-submitted attempt scores zero when unanswered');
const secondAttemptState = await readState();
check(secondAttemptState.mockExams.active === null && secondAttemptState.mockExams.attempts.length === 2, 'auto-submit adds a second attempt and clears active');
const secondAttempt = secondAttemptState.mockExams.attempts[1];
check(secondAttempt.sectionId === 'accounting' && secondAttempt.autoSubmitted === true && secondAttempt.unanswered === 4, 'auto-submitted attempt is flagged and unanswered');
check(secondAttempt.gamification === undefined && secondAttemptState.gamification.xp === beforeMock.gamification.xp, 'auto-submit gives no XP');
await go('#mock-exam?view=setup');
check((await page.locator('[data-mock-history-item]').count()) === 2, 'history lists both attempts');
check(/Mock exam performance/.test(await txt()) && /Accounting/.test(await txt()), 'history shows trends and per-section stats');
await auditA11y('a11y mock hall two attempts');

// 21. Classroom: templates, JSON import, progress tracking, exports, worksheet and persistence.
await go('#classroom');
check(/TRAINING ONLY/.test(await txt()), 'classroom shows TRAINING ONLY banner');
const classMeta = await page.locator('[data-content-meta]').innerText();
check(/Last reviewed 27 Dec 2026/.test(classMeta) && /Next review 27 Dec 2027/.test(classMeta), 'classroom shows content snapshot dates');
check((await page.locator('[data-class-empty]').count()) === 1, 'classroom starts with an empty state');
check((await page.locator('[data-class-template]').count()) === 4, 'classroom offers four starter templates');
const classXpBefore = (await readState()).gamification.xp;
await click('[data-use-template="gst-returns-week"]');
await page.waitForSelector('[data-class-assignment]', { timeout: 5000 });
await sleep(220);
check((await page.locator('[data-class-assignment]').count()) === 1, 'adding a template creates one assignment');
const templateCardText = await page.locator('[data-class-assignment]').innerText();
check(/GST returns and input tax credit week/.test(templateCardText), 'template card shows the assignment title');
check((await page.locator('[data-class-assignment] [data-class-task]').count()) === 6, 'GST template lists six tasks');
check(/2 of 6 tasks complete/.test(templateCardText), 'template progress reflects the studied guide and submitted mock');
check((await page.locator('[data-class-task="read-registration"]').getAttribute('class') || '').includes('is-done'), 'studied guide task is marked done');
check((await page.locator('[data-class-task="mock-gst"]').getAttribute('class') || '').includes('is-done'), 'submitted mock task is marked done');
check((await page.locator('[data-class-task="quiz-gst"] [data-class-open]').getAttribute('href')) === '#training?tab=quiz&cat=GST', 'quiz task links to its Question Bank category');
check((await page.locator('[data-class-task="drill-registration"] [data-class-open]').getAttribute('href')) === '#training?tab=labs&lab=gst-registration-drill', 'lab task links to its Practice Lab');
check((await page.locator('[data-class-open]').count()) >= 5, 'non-manual tasks link into the app');
await auditA11y('a11y classroom template');
await click('[data-toggle-manual]');
await sleep(250);
let classState = await readState();
check(classState.classroom.assignments.length === 1 && classState.classroom.assignments[0].manual['manual-invoice'] === true, 'manual class task tick is saved locally');
check(/3 of 6 tasks complete/.test(await page.locator('[data-class-assignment]').innerText()), 'manual tick advances template progress');
check((await page.locator('[data-class-assignment] [data-class-pct]').innerText()) === '50%', 'template progress ring shows 50%');
check((await page.locator('[data-toggle-manual]').getAttribute('aria-pressed')) === 'true', 'manual task toggle exposes pressed state');

await click('[data-import-assignment]');
await page.waitForSelector('#class-import-form', { timeout: 5000 });
await page.locator('#class-import-form button[type="submit"]').click();
await sleep(150);
check(/Paste assignment JSON/.test(await page.locator('[data-import-error]').innerText()), 'empty assignment import shows a validation error');
await page.fill('#class-import-text', JSON.stringify({ schema: 'taxpractice-assignment-v0', title: 'Bad', tasks: [{ id: 'x', type: 'manual' }] }));
await page.locator('#class-import-form button[type="submit"]').click();
await sleep(150);
check(/must use schema/.test(await page.locator('[data-import-error]').innerText()), 'wrong assignment schema is rejected with a hint');
await click('.modal [data-close-modal]');
check((await page.locator('.modal').count()) === 0, 'closing import modal leaves assignments unchanged');
check((await readState()).classroom.assignments.length === 1, 'rejected imports do not change saved assignments');

const importPayload = {
  schema: 'taxpractice-assignment-v1',
  id: 'e2e-class-1',
  title: 'E2E imported assignment',
  instructor: 'Practice faculty',
  className: 'Batch A',
  dueDate: '2027-01-15',
  instructions: 'Complete the tasks and bring your working.',
  tasks: [
    { id: 'read', title: 'Read GST registration guide', type: 'topic', target: 'gst-registration' },
    { id: 'quiz', title: 'Answer 2 GST questions', type: 'quiz', target: 'GST', count: 2 },
    { id: 'manual', title: 'Bring a fictional invoice', type: 'manual', target: 'Class worksheet' },
  ],
};
await click('[data-import-assignment]');
await page.waitForSelector('#class-import-form', { timeout: 5000 });
await page.setInputFiles('#class-import-file', { name: 'e2e-assignment.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(importPayload)) });
await page.waitForFunction(() => document.querySelector('#class-import-text')?.value.includes('E2E imported assignment'), null, { timeout: 4000 });
check(true, 'choosing an assignment JSON file fills the paste box');
await page.locator('#class-import-form button[type="submit"]').click();
await page.waitForFunction(() => !document.querySelector('.modal'), null, { timeout: 5000 });
await sleep(300);
check((await page.locator('[data-class-assignment]').count()) === 2, 'imported JSON adds a second assignment');
const importedText = await page.locator('[data-class-assignment="e2e-class-1"]').innerText();
check(/E2E imported assignment/i.test(importedText) && /Batch A/i.test(importedText) && /Practice faculty/i.test(importedText), 'imported assignment shows title, class and instructor');
check(/Due 15\/01\/2027/.test(importedText), 'imported assignment shows formatted due date');
check(/1 of 3 tasks complete/.test(importedText) && /33%/.test(importedText), 'imported assignment derives progress from saved study state');
check((await page.locator('[data-class-assignment="e2e-class-1"] [data-class-task]').count()) === 3, 'imported assignment renders its three tasks');

const [classProgressDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 8000 }),
  page.locator('[data-export-class-progress="e2e-class-1"]').click(),
]);
check(/^taxpractice-class-progress-e2e-class-1-\d{4}-\d{2}-\d{2}\.json$/.test(classProgressDownload.suggestedFilename()), 'per-assignment progress JSON has a descriptive name');
const classProgress = JSON.parse(fs.readFileSync(await classProgressDownload.path(), 'utf8'));
check(classProgress.schema === 'taxpractice-progress-v1' && classProgress.assignments.length === 1, 'progress JSON stores schema and one assignment');
check(classProgress.assignments[0].id === 'e2e-class-1' && classProgress.assignments[0].progress.done === 1 && classProgress.assignments[0].progress.total === 3, 'progress JSON carries per-task progress');
check(/TRAINING ONLY/.test(classProgress.note), 'progress JSON carries training-only note');

const [allClassDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 8000 }),
  page.locator('[data-dl-class-progress]').click(),
]);
check(/^taxpractice-class-progress-all-\d{4}-\d{2}-\d{2}\.json$/.test(allClassDownload.suggestedFilename()), 'all-progress JSON has a descriptive name');
const allClass = JSON.parse(fs.readFileSync(await allClassDownload.path(), 'utf8'));
check(allClass.summary.total === 2 && allClass.summary.active === 2 && allClass.summary.complete === 0, 'all-progress summary totals active assignments');
check(allClass.assignments.length === 2 && allClass.assignments.some((a) => a.id === 'e2e-class-1' && a.progress.done === 1), 'all-progress JSON includes each assignment');
check(allClass.assignments.some((a) => a.progress.done === 3 && a.progress.total === 6), 'all-progress JSON includes template progress');

const [assignmentDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 8000 }),
  page.locator('[data-export-assignment="e2e-class-1"]').click(),
]);
check(assignmentDownload.suggestedFilename() === 'taxpractice-assignment-e2e-class-1.json', 'assignment JSON download has expected name');
const sharedAssignment = JSON.parse(fs.readFileSync(await assignmentDownload.path(), 'utf8'));
check(sharedAssignment.schema === 'taxpractice-assignment-v1' && sharedAssignment.title === 'E2E imported assignment' && sharedAssignment.tasks.length === 3, 'downloaded assignment JSON round-trips');
check(sharedAssignment.manual === undefined && sharedAssignment.importedAt === undefined, 'shared assignment JSON omits local-only fields');

await context.addInitScript(() => { window.print = () => { window.__printCalled = true; }; });
const [worksheetPopup] = await Promise.all([
  context.waitForEvent('page', { timeout: 6000 }),
  page.locator('[data-print-worksheet="e2e-class-1"]').click(),
]);
await worksheetPopup.waitForLoadState('domcontentloaded').catch(() => {});
await sleep(450);
const sheetText = await worksheetPopup.locator('body').innerText().catch(() => '');
check(/TaxPractice classroom worksheet/.test(sheetText) && /E2E imported assignment/.test(sheetText), 'printable worksheet opens with assignment details');
check(/TRAINING ONLY/.test(sheetText) && /Your working \/ answer/.test(sheetText) && /TRAINING \/ PRACTICE NOTE/.test(sheetText), 'printable worksheet carries training note and working space');
check(await worksheetPopup.evaluate(() => window.__printCalled === true).catch(() => false), 'printable worksheet triggers the print dialog');
await worksheetPopup.close();

await click('[data-remove-assignment="e2e-class-1"]');
await page.waitForSelector('.modal [data-ok]', { timeout: 4000 });
await click('.modal [data-ok]');
await sleep(300);
check((await page.locator('[data-class-assignment]').count()) === 1, 'removing an assignment updates the list');
classState = await readState();
check(classState.classroom.assignments.length === 1 && classState.classroom.assignments[0].id.startsWith('gst-returns-week-'), 'removal persists and keeps the template assignment');
check(classState.gamification.xp === classXpBefore, 'classroom actions do not change XP');

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-class-assignment]', { timeout: 8000 });
await sleep(250);
check((await page.locator('[data-class-assignment]').count()) === 1 && /3 of 6 tasks complete/.test(await page.locator('[data-class-assignment]').innerText()), 'classroom assignment and manual tick persist after reload');
await auditA11y('a11y classroom populated');

// 22. Backup safety: confirm dialog offers backup-first, data modal has backup, and accessibility modal checks.
await go('#practice-data');
check((await page.locator('[data-vault-download-encrypted]').count()) === 1, 'vault offers encrypted backup download');
check(/Browser storage used/.test(await txt()), 'vault shows the browser storage meter');
await click('[data-vault-download-backup]');
await sleep(300);
check((await readState()).lastBackupAt.length > 10, 'downloading a backup records lastBackupAt');
await auditA11y('a11y practice data after backup');
await page.locator('#dataBtn').click();
await page.waitForSelector('.modal', { timeout: 5000 });
await auditA11y('a11y data modal');
// Modal keyboard: focus stays inside, Escape closes and focus returns to the opener.
check(await page.evaluate(() => Boolean(document.activeElement?.closest('.modal'))), 'opening the data modal moves focus inside it');
await page.keyboard.press('Shift+Tab');
check(await page.evaluate(() => Boolean(document.activeElement?.closest('.modal'))), 'Shift+Tab wraps focus inside the modal');
await page.keyboard.press('Escape');
await sleep(200);
check((await page.locator('.modal').count()) === 0, 'Escape closes the data modal');
check(await page.evaluate(() => document.activeElement?.id === 'dataBtn'), 'focus returns to the modal opener after close');

// 23. Mistake review & revision: collect wrong answers, weak-topic filter,
// inline retries, cleared event keys, mock misses, backup/restore and reset.
await go('#practice-data');
await click('[data-vault-reset-all]');
await page.waitForSelector('.modal [data-ok]', { timeout: 4000 });
await page.locator('.modal [data-backup-first]').uncheck();
await click('.modal [data-ok]');
await page.waitForFunction(() => location.hash === '#dashboard', null, { timeout: 8000 });
await sleep(450);
const cleanRevisionState = await readState();
check(cleanRevisionState.revision && Object.keys(cleanRevisionState.revision.cleared || {}).length === 0, 'reset all starts revision with an empty cleared map');
check(Object.keys(cleanRevisionState.quiz.answered).length === 0 && cleanRevisionState.mockExams.attempts.length === 0, 'reset all clears quiz answers and mock attempts behind revision');

await go('#training?tab=quiz&view=mistakes');
check((await page.locator('.sub-tabs .sub-tab').count()) === 3, 'question bank offers three sub-tabs including Mistakes');
check(/Mistakes\s*0/.test(await page.locator('.sub-tab.active').innerText()), 'Mistakes sub-tab is active with a zero count');
check(await page.locator('[data-rev-empty="none"]').isVisible(), 'revision view shows an empty state before any mistakes');
check((await page.locator('[data-rev-empty="none"] a[href="#training?tab=quiz"]').count()) === 1 && (await page.locator('[data-rev-empty="none"] a[href="#mock-exam"]').count()) === 1, 'empty revision view links to the Question Bank and mock exams');
check((await page.locator('[data-rev-stat="open"]').innerText()).trim() === '0' && (await page.locator('[data-rev-stat="resolved"]').innerText()).trim() === '0', 'revision summary starts at zero open and zero resolved');
await assertBanner('revision empty');
await collectBadLinks('revision empty');
await go('#training?tab=quiz');
check((await page.locator('[data-revise-mistakes]').count()) === 0, 'question bank hides the revise link when there are no mistakes');

// Three quiz mistakes across three weak topics, including a numeric question.
await go('#training?tab=quiz&cat=Accounting');
await click('[data-qcard="acc-equation"] [data-opt="0"]');
check(/Incorrect/.test(await page.locator('[data-qcard="acc-equation"]').innerText()), 'wrong Question Bank MCQ answer is recorded as incorrect');
await go('#training?tab=quiz&paper=individual-practical-20');
const revisionNumPractice = page.locator('[data-qcard="tut-individual-practical-20-03"]');
await revisionNumPractice.locator('[data-num-input]').fill('125000');
await revisionNumPractice.locator('[data-num-check]').click();
await sleep(220);
check(/Incorrect/.test(await revisionNumPractice.innerText()), 'wrong Question Bank numeric answer is recorded as incorrect');
await go('#training?tab=quiz&cat=GST');
await click('[data-qcard="gst-3b-due"] [data-opt="0"]');
await sleep(150);
const beforeRevision = await readState();
check(Object.keys(beforeRevision.quiz.answered).length === 3, 'three quiz mistakes are saved in the original quiz answers');
check(Object.keys(beforeRevision.revision.cleared).length === 0, 'new quiz mistakes start unresolved');
check(beforeRevision.gamification.xp === 0, 'wrong quiz answers award no XP');
const reviseLink = page.locator('[data-revise-mistakes]');
check((await reviseLink.count()) === 1 && /Revise 3 mistakes →/.test(await reviseLink.innerText()), 'Question Bank score panel offers Revise 3 mistakes');
check((await reviseLink.getAttribute('href')) === '#training?tab=quiz&view=mistakes', 'revise link targets the Mistakes sub-tab');
check((await page.locator('[data-mistakes-count]').innerText()).trim() === '3', 'Mistakes sub-tab shows the open mistake count');
await click('[data-revise-mistakes]');
await page.waitForSelector('[data-rev-card]', { timeout: 5000 });
await sleep(150);

check((await page.locator('[data-rev-card]').count()) === 3, 'revision queue lists all three quiz mistakes');
check((await page.locator('[data-rev-card] [data-rev-source="quiz"]').count()) === 3 && (await page.locator('[data-rev-card] [data-rev-source="mock"]').count()) === 0, 'quiz mistakes show Question Bank source badges');
const accHead = await page.locator('[data-rev-card="acc-equation"] .quiz-qhead').innerText();
check(/Accounting/.test(accHead) && /Easy/.test(accHead), 'revision cards show category and difficulty');
check((await page.locator('[data-rev-card="acc-equation"] [data-rev-opt]').count()) === 4, 'MCQ revision card offers inline options');
check((await page.locator('[data-rev-card="tut-individual-practical-20-03"] [data-rev-num-input]').count()) === 1 && (await page.locator('[data-rev-card="tut-individual-practical-20-03"] [data-rev-num-check]').count()) === 1, 'numeric revision card offers inline numeric answering');
check((await page.locator('[data-rev-stat="open"]').innerText()).trim() === '3' && (await page.locator('[data-rev-stat="resolved"]').innerText()).trim() === '0', 'revision summary shows three open mistakes');
const revisionChipTexts = await page.locator('.revision-topics .chip').allInnerTexts();
check(revisionChipTexts.length === 4 && revisionChipTexts.some((t) => /Accounting\s*1/.test(t)) && revisionChipTexts.some((t) => /GST\s*1/.test(t)) && revisionChipTexts.some((t) => /Income Tax\s*1/.test(t)) && revisionChipTexts.some((t) => /All\s*3/.test(t)), 'weak-topic chips count open mistakes per topic');
check((await page.locator('.revision-topics').getAttribute('aria-label')) === 'Filter mistakes by weak topic', 'weak-topic chips are labelled as a filter group');
await auditA11y('a11y revision populated');
await page.setViewportSize({ width: 390, height: 844 });
await sleep(150);
await noOverflow('mobile revision populated');
await auditA11y('a11y mobile revision populated');
await page.setViewportSize({ width: 1440, height: 900 });
await sleep(150);

// Topic filter, wrong retry, Try again, then resolving Accounting.
await click('[data-rev-topic="Accounting"]');
await page.waitForFunction(() => /view=mistakes&topic=Accounting/.test(location.hash), null, { timeout: 5000 });
await sleep(200);
check((await page.locator('[data-rev-card]').count()) === 1 && (await page.locator('[data-rev-card="acc-equation"]').count()) === 1, 'clicking a weak-topic chip filters the queue');
check((await page.locator('[data-rev-topic="Accounting"]').getAttribute('class') || '').includes('active'), 'active topic chip reflects the current filter');
const accRevisionCard = page.locator('[data-rev-card="acc-equation"]');
await accRevisionCard.locator('[data-rev-opt="0"]').click();
await sleep(220);
const wrongFeedback = await accRevisionCard.locator('[data-rev-feedback]').innerText();
check(/Not quite/.test(wrongFeedback) && /Correct answer: B\. Assets = Liabilities \+ Capital/.test(wrongFeedback), 'wrong revision attempt shows the correct answer');
check(/Assets = Liabilities \+ Capital \(equity\)/.test(wrongFeedback) && (await accRevisionCard.locator('[data-rev-feedback] a[href="#training?tab=learn&topic=accounting-basics"]').count()) === 1, 'wrong revision attempt shows the explanation and guide link');
check((await accRevisionCard.locator('[data-rev-retry]').count()) === 1 && (await accRevisionCard.getAttribute('data-rev-result')) === 'wrong', 'wrong revision attempt offers Try again');
const afterWrongRevision = await readState();
check((await page.locator('[data-rev-stat="open"]').innerText()).trim() === '3' && Object.keys(afterWrongRevision.revision.cleared).length === 0, 'wrong revision attempt does not resolve or persist anything');
check(JSON.stringify(afterWrongRevision.quiz.answered) === JSON.stringify(beforeRevision.quiz.answered) && afterWrongRevision.gamification.xp === beforeRevision.gamification.xp, 'wrong revision attempt leaves original quiz answers and XP unchanged');
await accRevisionCard.locator('[data-rev-retry]').click();
await sleep(180);
check((await accRevisionCard.locator('[data-rev-opt]').count()) === 4 && (await accRevisionCard.locator('[data-rev-feedback]').innerText()).trim() === '' && (await accRevisionCard.getAttribute('data-rev-result')) === 'open', 'Try again resets the card for a fresh attempt');
await accRevisionCard.locator('[data-rev-opt="1"]').click();
await sleep(280);
check((await accRevisionCard.getAttribute('data-rev-resolved')) === 'true' && /marked as resolved in revision/.test(await accRevisionCard.locator('[data-rev-feedback]').innerText()), 'correct revision attempt marks the mistake resolved');
check((await accRevisionCard.locator('[data-rev-feedback] a[href="#training?tab=learn&topic=accounting-basics"]').count()) === 1, 'resolved revision card links to its guide');
check((await page.locator('[data-rev-stat="open"]').innerText()).trim() === '2' && (await page.locator('[data-rev-stat="resolved"]').innerText()).trim() === '1', 'resolving a mistake updates open and resolved summary counts');
check((await page.locator('[data-mistakes-count]').innerText()).trim() === '2', 'resolving a mistake updates the Mistakes tab count');
check((await page.locator('[data-rev-topic="Accounting"]').count()) === 0 && (await page.locator('.revision-topics .chip').count()) === 3, 'weak-topic chips update after resolving a topic');
check((await page.locator('[data-rev-resolved] [data-rev-resolved-item]').count()) === 1, 'resolved section lists the revised question');
const afterFirstResolve = await readState();
check(Object.keys(afterFirstResolve.revision).join(',') === 'cleared' && Object.keys(afterFirstResolve.revision.cleared).join(',') === 'acc-equation' && /^quiz:/.test(afterFirstResolve.revision.cleared['acc-equation']), 'revision persists only the cleared event key');
check(JSON.stringify(afterFirstResolve.quiz.answered) === JSON.stringify(beforeRevision.quiz.answered) && afterFirstResolve.gamification.xp === beforeRevision.gamification.xp, 'revising keeps original quiz answers, accuracy and XP unchanged');

// Reload on a resolved topic to exercise the filter empty state, then clear numeric and GST.
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.content', { timeout: 8000 });
await sleep(200);
check(await page.locator('[data-rev-empty="filter"]').isVisible(), 'filter empty state appears when a topic has no open mistakes');
const filterEmptyCopy = await page.locator('[data-rev-empty="filter"]').innerText();
check(/No open mistakes in Accounting right now/.test(filterEmptyCopy) && /2 open mistakes remain in other topics/.test(filterEmptyCopy), 'filter empty state explains other open topics');
await click('[data-rev-empty="filter"] a[href="#training?tab=quiz&view=mistakes"]');
await page.waitForFunction(() => !/topic=/.test(location.hash), null, { timeout: 5000 });
await sleep(220);
check((await page.locator('[data-rev-card]').count()) === 2, 'Show all mistakes returns to the full revision queue');

const numericRevisionCard = page.locator('[data-rev-card="tut-individual-practical-20-03"]');
await numericRevisionCard.locator('[data-rev-num-input]').fill('125000');
await numericRevisionCard.locator('[data-rev-num-check]').click();
await sleep(220);
const numericWrongFeedback = await numericRevisionCard.locator('[data-rev-feedback]').innerText();
check(/Not quite/.test(numericWrongFeedback) && /Your answer: ₹1,25,000/.test(numericWrongFeedback) && /Correct answer: ₹74,100/.test(numericWrongFeedback), 'wrong numeric revision attempt shows formatted answers');
check((await numericRevisionCard.locator('[data-rev-retry]').count()) === 1, 'wrong numeric revision attempt offers Try again');
await numericRevisionCard.locator('[data-rev-retry]').click();
await sleep(180);
await numericRevisionCard.locator('[data-rev-num-input]').fill('74100.5');
await numericRevisionCard.locator('[data-rev-num-input]').press('Enter');
await sleep(280);
check((await numericRevisionCard.getAttribute('data-rev-resolved')) === 'true' && /marked as resolved in revision/.test(await numericRevisionCard.locator('[data-rev-feedback]').innerText()), 'numeric answer within tolerance resolves the mistake via Enter');
check((await page.locator('[data-rev-stat="open"]').innerText()).trim() === '1' && (await page.locator('[data-rev-stat="resolved"]').innerText()).trim() === '2', 'numeric resolution updates summary counts');
const afterNumericResolve = await readState();
check(Object.keys(afterNumericResolve.revision.cleared).length === 2 && /^quiz:/.test(afterNumericResolve.revision.cleared['tut-individual-practical-20-03']), 'numeric resolution adds its cleared event key');
check(JSON.stringify(afterNumericResolve.quiz.answered) === JSON.stringify(beforeRevision.quiz.answered) && afterNumericResolve.gamification.xp === beforeRevision.gamification.xp, 'numeric revision keeps original numeric answer and XP');

const gstRevisionCard = page.locator('[data-rev-card="gst-3b-due"]');
await gstRevisionCard.locator('[data-rev-opt="2"]').click();
await sleep(280);
check((await gstRevisionCard.getAttribute('data-rev-resolved')) === 'true', 'final quiz mistake resolves in revision');
check((await page.locator('[data-rev-stat="open"]').innerText()).trim() === '0' && (await page.locator('[data-rev-stat="resolved"]').innerText()).trim() === '3', 'resolving all mistakes zeros the open count');
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.content', { timeout: 8000 });
await sleep(280);
check(await page.locator('[data-rev-empty="caught-up"]').isVisible(), 'all caught up empty state appears once every mistake is resolved');
check(/All caught up/.test(await page.locator('[data-rev-empty="caught-up"]').innerText()) && /resolved all 3 collected mistakes/.test(await page.locator('[data-rev-empty="caught-up"]').innerText()), 'caught-up state explains resolved mistakes');
check((await page.locator('[data-rev-resolved] [data-rev-resolved-item]').count()) === 3 && (await page.locator('[data-rev-card]').count()) === 0, 'resolved questions stay listed while the queue is empty');
const allResolved = await readState();
check(Object.keys(allResolved.revision.cleared).length === 3 && Object.keys(allResolved.quiz.answered).length === 3, 'all three clears persist alongside the original quiz answers');
check(JSON.stringify(allResolved.quiz.answered) === JSON.stringify(beforeRevision.quiz.answered), 'all original quiz answers stay unchanged after revision');

// Mock exam misses are labelled distinctly, combine with a quiz source, and
// a fresh mock miss reopens a question that was already resolved in revision.
await go('#mock-exam');
await click('[data-start-mock="accounting"]');
await page.waitForSelector('[data-mock-run]', { timeout: 6000 });
await sleep(220);
await page.locator('[data-mock-q] [data-mock-opt]').first().click();
await sleep(220);
check(/1 answered/.test(await page.locator('[data-mock-progress]').innerText()), 'mock mistake flow answers one question');
await click('[data-mock-submit]');
await page.waitForSelector('.modal [data-ok]', { timeout: 4000 });
await click('.modal [data-ok]');
await page.waitForSelector('[data-mock-attempt-review]', { timeout: 8000 });
await sleep(280);
check(/0 \/ 4/.test(await page.locator('[data-mock-score]').innerText()), 'wrong plus unanswered mock answers score zero');
const mockReviseLink = page.locator('[data-mock-revise]');
check((await mockReviseLink.count()) === 1 && /Revise these mistakes →/.test(await mockReviseLink.innerText()) && (await mockReviseLink.getAttribute('href')) === '#training?tab=quiz&view=mistakes', 'mock review scorecard offers Revise these mistakes');
await click('[data-mock-revise]');
await page.waitForSelector('[data-rev-card]', { timeout: 5000 });
await sleep(200);
check((await page.locator('[data-rev-card]').count()) === 4, 'mock misses add four revision cards');
check((await page.locator('[data-rev-stat="open"]').innerText()).trim() === '4' && (await page.locator('[data-rev-stat="resolved"]').innerText()).trim() === '2', 'mock misses update revision open and resolved counts');
check((await page.locator('[data-rev-card] [data-rev-source="mock"]').count()) === 4 && (await page.locator('[data-rev-card] [data-rev-source="quiz"]').count()) === 1, 'mock and quiz sources are labelled on derived mistakes');
const combinedRevisionCard = page.locator('[data-rev-card="acc-equation"]');
check((await combinedRevisionCard.locator('[data-rev-source="quiz"]').count()) === 1 && (await combinedRevisionCard.locator('[data-rev-source="mock"]').count()) === 1, 'a question wrong in quiz and mock is one combined card');
const reopenedKey = await combinedRevisionCard.getAttribute('data-rev-key');
check(reopenedKey !== allResolved.revision.cleared['acc-equation'] && /mock:/.test(reopenedKey), 'a new mock miss reopens the resolved question with a fresh event key');
check((await page.locator('[data-rev-resolved] [data-rev-resolved-item="acc-equation"]').count()) === 0, 'reopened question leaves the resolved list');
const mockSourceTexts = await page.locator('[data-rev-card] [data-rev-source="mock"]').allInnerTexts();
check(mockSourceTexts.filter((t) => /Mock exam · wrong/.test(t)).length === 1 && mockSourceTexts.filter((t) => /Mock exam · unanswered/.test(t)).length === 3, 'mock misses are labelled distinctly as wrong or unanswered');
check((await page.locator('.revision-topics .chip').count()) === 2 && /Accounting\s*4/.test(await page.locator('.revision-topics .chip').last().innerText()), 'mock misses collect under their weak topic');
const afterMockRevision = await readState();
check(Object.keys(afterMockRevision.quiz.answered).length === 3 && afterMockRevision.gamification.xp === 0 && afterMockRevision.mockExams.attempts.length === 1, 'mock misses add no XP or quiz answers and keep one attempt');

// Backup includes revision clears; reset clears them; restore brings them back.
await go('#practice-data');
const [revisionBackupDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 8000 }),
  page.locator('[data-vault-download-backup]').click(),
]);
const revisionBackupText = fs.readFileSync(await revisionBackupDownload.path(), 'utf8');
const revisionBackup = JSON.parse(revisionBackupText);
check(revisionBackup.revision && Object.keys(revisionBackup.revision.cleared || {}).length === 3, 'downloaded backup includes revision clears');
check(['acc-equation', 'gst-3b-due', 'tut-individual-practical-20-03'].every((id) => typeof revisionBackup.revision.cleared[id] === 'string' && revisionBackup.revision.cleared[id].length > 0), 'backup stores cleared event keys for revised questions');
await sleep(300);
await click('[data-vault-reset-all]');
await page.waitForSelector('.modal [data-ok]', { timeout: 4000 });
await page.locator('.modal [data-backup-first]').uncheck();
await click('.modal [data-ok]');
await page.waitForFunction(() => location.hash === '#dashboard', null, { timeout: 8000 });
await sleep(450);
const afterRevisionReset = await readState();
check(afterRevisionReset.revision && Object.keys(afterRevisionReset.revision.cleared || {}).length === 0, 'reset all clears revision history');
check(Object.keys(afterRevisionReset.quiz.answered).length === 0 && afterRevisionReset.mockExams.attempts.length === 0, 'reset all clears quiz answers and mock attempts behind the mistakes');
await go('#practice-data');
await page.fill('#vault-backup-text', revisionBackupText);
await click('#vault-import-backup');
await page.waitForSelector('.modal [data-confirm-restore]', { timeout: 5000 });
check(/Restore backup — preview/.test(await page.locator('.modal').innerText()) && /Backup format/.test(await page.locator('.modal').innerText()), 'restore preview summarises the backup before replacing data');
await page.locator('.modal [data-backup-first]').uncheck();
await click('.modal [data-confirm-restore]');
await page.waitForFunction(() => !document.querySelector('.modal'), null, { timeout: 5000 });
await sleep(350);
const restoredRevisionState = await readState();
check(restoredRevisionState.revision && Object.keys(restoredRevisionState.revision.cleared).length === 3, 'restore brings back revision clears');
check(['acc-equation', 'gst-3b-due', 'tut-individual-practical-20-03'].every((id) => restoredRevisionState.revision.cleared[id] === revisionBackup.revision.cleared[id]), 'restored revision event keys match the backup');
check(Object.keys(restoredRevisionState.quiz.answered).length === 3 && restoredRevisionState.mockExams.attempts.length === 1, 'restore brings back quiz answers and mock attempt history');
await go('#training?tab=quiz&view=mistakes');
check((await page.locator('[data-rev-card]').count()) === 4 && (await page.locator('[data-rev-stat="open"]').innerText()).trim() === '4' && (await page.locator('[data-rev-stat="resolved"]').innerText()).trim() === '2', 'restored mistakes derive the same open and resolved counts');
check((await page.locator('[data-rev-source="mock"]').count()) === 4, 'restored mock mistakes keep their source badges');

// 24. Global search: one dialog over guides, glossary, labs, questions, cases and legal terms.
await go('#dashboard');
await click('#searchBtn');
await page.waitForSelector('#global-search-input', { timeout: 6000 });
await page.fill('#global-search-input', 'depreciation');
await sleep(300);
check((await page.locator('.global-search-item').count()) > 0, 'global search lists results for depreciation');
const searchKinds = await page.locator('.global-search-item').evaluateAll((els) => els.map((e) => e.dataset.searchKind));
check(searchKinds.includes('Glossary') && searchKinds.includes('Lab'), 'global search mixes glossary and lab results');
await auditA11y('a11y global search');
await page.fill('#global-search-input', 'ITR-4');
await sleep(250);
const itr4Result = page.locator('.global-search-item[href="#training?tab=learn&topic=itr-4"]');
check((await itr4Result.count()) >= 1, 'global search finds the ITR-4 guide');
await itr4Result.first().click();
await page.waitForFunction(() => location.hash === '#training?tab=learn&topic=itr-4', null, { timeout: 6000 });
await page.waitForSelector('.guide-main', { timeout: 8000 });
await sleep(250);
check(/ITR-4 SUGAM/.test(await txt()), 'clicking a search result opens the guide');
check((await page.locator('.modal').count()) === 0, 'opening a search result closes the search dialog');
await go('#right-to-know?q=assessment');
await sleep(250);
check((await page.locator('#rtk-search').inputValue()) === 'assessment', 'Right to Know accepts a search word from the link');
check(/of 43 cases/.test(await page.locator('#rtk-count').innerText()) && !/^43 of 43/.test(await page.locator('#rtk-count').innerText()), 'Right to Know link prefilters the cases and terms');

// 25. Language model: selector order, Telugu, Hindi, other Indian languages and back to English.
await go('#training?tab=learn');
const langOrder = await page.locator('#langSelect option').evaluateAll((opts) => opts.slice(0, 3).map((o) => o.value));
check(langOrder.join(',') === 'en,te,hi', 'language list starts with English, Telugu and Hindi');
check((await page.locator('#langSelect').inputValue()) === 'en', 'English is the default language');
await page.selectOption('#langSelect', 'te');
await page.waitForFunction(() => document.querySelector('#langSelect')?.dataset.lang === 'te', null, { timeout: 6000 });
await sleep(280);
check(/ITR-4 సుగమ్/.test(await page.locator('[data-topic-card="itr-4"] h3').innerText()), 'Telugu option shows Telugu guide titles');
check(/ITR-4 SUGAM/.test(await page.locator('[data-topic-card="itr-4"] .topic-en-title').innerText()), 'Telugu option keeps the English title under the Telugu one');
check((await readState()).lang === 'te', 'Telugu choice is saved in the student state');
check((await page.locator('#langSelect').getAttribute('aria-label')) === 'గైడ్ భాషను ఎంచుకోండి', 'language selector label follows the selected language');
await click('#searchBtn');
await page.waitForSelector('#global-search-input', { timeout: 6000 });
await page.fill('#global-search-input', 'ITR-4');
await sleep(300);
const teSearchTitle = page.locator('.global-search-item[href="#training?tab=learn&topic=itr-4"] b');
check(/ITR-4 సుగమ్/.test(await teSearchTitle.innerText()), 'global search shows Telugu guide titles');
check((await teSearchTitle.getAttribute('lang')) === 'te', 'translated search titles carry the language attribute');
await page.keyboard.press('Escape');
await sleep(150);
await go('#training?tab=learn&view=glossary');
await sleep(220);
check(/తరుగుదల/.test(await page.locator('[data-term="acc-term-26"] h3').innerText()), 'Telugu option shows Telugu glossary term names');
check(/Depreciation/.test(await page.locator('[data-term="acc-term-26"] [data-term-en]').innerText()), 'Telugu option keeps the English glossary term');
check(/ఉపయోగం, సమయం/.test(await page.locator('[data-term="acc-term-26"] p').innerText()), 'Telugu option shows the Telugu glossary definition');
await go('#training?tab=learn&topic=itr-4');
await sleep(220);
check(/ITR-4 సుగమ్/.test(await txt()), 'Telugu option shows the Telugu title on the guide page');
check(/చిన్న వ్యాపారాలు \(సెకన్ 44AD\)/.test(await page.locator('.guide-main .card p').first().innerText()), 'Telugu option shows the Telugu guide summary');
check((await page.locator('[data-lang-note]').count()) === 0, 'Telugu guide page no longer says the study text stays in English');
check(/డ్రాఫ్ట్ మెషిన్ అనువాదం/.test(await page.locator('[data-content-review-note]').innerText()), 'Telugu pages show the translation review hint');
await go('#training?tab=quiz');
await sleep(320);
check(/తెలంగాణ వంటి సాధారణ-కేటగిరీ/.test(await page.locator('.quiz-q').first().innerText()), 'Telugu option shows Telugu quiz questions');
await go('#training?tab=quiz&view=faq');
await sleep(260);
check(/ఇది అధికారిక GST/.test(await page.locator('.faq-q').first().innerText()), 'Telugu option shows Telugu FAQ answers');
await go('#training?tab=labs');
await sleep(300);
check(/ప్రాక్టీస్ కేసులు/.test(await page.locator('[data-lab-card="itr1-cases"] h3').innerText()), 'Telugu option shows Telugu lab descriptions');
await go('#right-to-know');
await sleep(300);
check(/అంతర్-రాష్ట్ర విక్రయం IGST/.test(await page.locator('[data-rtk-case="gst-wrong-place-of-supply"] h3').innerText()), 'Telugu option shows Telugu Right to Know cases');
await go('#training?tab=learn&topic=itr-4');
await sleep(260);
check((await page.locator('#langSelect').inputValue()) === 'te', 'language selector keeps the saved Telugu choice after navigation');
await page.selectOption('#langSelect', 'hi');
await page.waitForFunction(() => document.querySelector('#langSelect')?.dataset.lang === 'hi', null, { timeout: 6000 });
await sleep(280);
check(/आईटीआर-4 सुगम/.test(await txt()), 'Hindi option shows Hindi guide titles on the guide page');
check((await page.locator('[data-lang-note]').count()) === 1, 'Hindi guide page still notes that the study text stays in English for now');
check((await readState()).lang === 'hi', 'Hindi choice is saved in the student state');
await page.selectOption('#langSelect', 'ta');
await page.waitForFunction(() => document.querySelector('#langSelect')?.dataset.lang === 'ta', null, { timeout: 6000 });
await sleep(280);
check(/ITR-4 சுகம்/.test(await txt()), 'Tamil option loads its guide title on demand');
await page.selectOption('#langSelect', 'en');
await page.waitForFunction(() => document.querySelector('#langSelect')?.dataset.lang === 'en', null, { timeout: 6000 });
await sleep(280);
check(/ITR-4 SUGAM/.test(await txt()) && (await page.locator('[data-lang-note]').count()) === 0, 'English option restores English headings');
check((await readState()).lang === 'en', 'English choice is saved in the student state');

// 26. Keyboard-only path: mock exam options, palette and submit; revision retry.
async function tabTo(selector, label, max = 170) {
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    const hit = await page.evaluate((sel) => {
      const el = document.activeElement;
      return Boolean(el && el.matches && el.matches(sel) && el.offsetParent !== null);
    }, selector);
    if (hit) {
      check(true, `${label}: Tab reaches ${selector}`);
      return true;
    }
  }
  check(false, `${label}: Tab could not reach ${selector}`);
  return false;
}

await go('#mock-exam');
await page.locator('[data-start-mock="accounting"]').focus();
await page.keyboard.press('Enter');
await page.waitForSelector('[data-mock-run]', { timeout: 8000 });
await sleep(250);
check((await page.locator('[data-mock-q]').count()) === 1, 'keyboard: Enter starts the accounting mock');
const mockAttemptsBefore = (await readState()).mockExams.attempts.length;
if (await tabTo('[data-mock-opt]', 'keyboard mock')) {
  await page.keyboard.press('Enter');
  await sleep(320);
  check(/1 answered/.test(await page.locator('[data-mock-progress]').innerText()), 'keyboard: Enter selects the focused answer option');
}
if (await tabTo('[data-mock-goto="1"]', 'keyboard mock palette')) {
  await page.keyboard.press('Enter');
  await sleep(320);
  check(/Question 2 of 4/.test(await page.locator('[data-mock-progress]').innerText()), 'keyboard: Enter on a palette button moves to that question');
}
if (await tabTo('[data-mock-submit]', 'keyboard mock submit')) {
  await page.keyboard.press('Enter');
  await page.waitForSelector('.modal [data-ok]', { timeout: 5000 });
  await page.keyboard.press('Tab');
  const focusedOk = await page.evaluate(() => document.activeElement?.matches?.('.modal [data-ok]'));
  check(focusedOk === true, 'keyboard: Tab moves from Cancel to the confirm button');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-mock-attempt-review]', { timeout: 8000 });
  await sleep(300);
  check(/\d+ \/ 4/.test(await page.locator('[data-mock-score]').innerText()), 'keyboard: confirm submits the mock and shows the scorecard');
  check((await readState()).mockExams.attempts.length === mockAttemptsBefore + 1, 'keyboard: submitted mock attempt is saved');
}

await go('#training?tab=quiz&view=mistakes');
await page.waitForSelector('[data-rev-card]', { timeout: 8000 });
await sleep(250);
const revCard = page.locator('[data-rev-card="acc-equation"]');
check((await revCard.count()) === 1, 'keyboard: Accounting mistake card is in the revision queue');
if (await tabTo('[data-rev-card="acc-equation"] [data-rev-opt="1"]', 'keyboard revision')) {
  await page.keyboard.press('Enter');
  await sleep(350);
  check((await revCard.getAttribute('data-rev-resolved')) === 'true', 'keyboard: Enter on the correct option resolves the mistake');
}
await auditA11y('a11y revision after keyboard resolve');

// 27. Learning path stage locks and the hidden teacher unlock switch.
await page.evaluate(() => {
  const key = 'taxpractice.state.v1';
  const data = JSON.parse(localStorage.getItem(key) || '{}');
  data.learn = { learned: {}, checks: {}, lastTopic: '' };
  data.quiz = { answered: {}, sessions: [] };
  data.labs = { attempts: {} };
  data.mockExams = { active: null, attempts: [] };
  data.progression = { teacherUnlocked: false };
  localStorage.setItem(key, JSON.stringify(data));
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.content, .login-wrap', { timeout: 8000 });
await sleep(200);
await go('#training?tab=learn');
await sleep(280);
check((await page.locator('[data-topic-card="gst-registration"]').getAttribute('data-locked')) === 'false', 'lock: first GST guide starts open');
check((await page.locator('[data-topic-card="gst-returns"]').getAttribute('data-locked')) === 'true', 'lock: second GST guide starts locked');
check((await page.locator('[data-topic-card="income-tax-act-2025"]').getAttribute('data-locked')) === 'false', 'lock: first Income Tax guide (tax law basics) starts open');
check((await page.locator('[data-topic-card="salary-hra"]').getAttribute('data-locked')) === 'true', 'lock: second Income Tax guide starts locked');
check(/🔒/.test(await page.locator('[data-topic-card="gst-returns"]').innerText()), 'lock: locked guide card shows a lock symbol');
await go('#training?tab=learn&topic=gst-returns');
await sleep(240);
check((await page.locator('[data-lock-card]').count()) === 1, 'lock: locked guide URL shows a lock page');
check((await page.locator('[data-lock-card] a[href="#training?tab=learn&topic=gst-registration"]').count()) === 1, 'lock: lock page links to the guide to finish first');
await go('#training?tab=learn&topic=gst-registration');
await sleep(240);
await click('[data-mark-learned]');
await sleep(300);
await go('#training?tab=learn&topic=gst-returns');
await sleep(240);
check((await page.locator('[data-lock-card]').count()) === 0, 'lock: studying a guide opens the next guide in that path');
await go('#training?tab=learn');
await sleep(260);
check((await page.locator('[data-topic-card="gst-composition"]').getAttribute('data-locked')) === 'true', 'lock: the third guide stays locked until the second is studied');
await go('#training?tab=quiz&cat=GST');
await sleep(260);
check((await page.locator('[data-qcard="gst-goods-threshold"]').getAttribute('data-locked')) !== 'true', 'lock: questions for a studied guide open');
check((await page.locator('.quiz-card.is-locked').count()) > 0, 'lock: questions for other guides show a lock card');
await go('#training?tab=quiz&paper=gst-basics-30');
await sleep(240);
check((await page.locator('[data-lock-card]').count()) === 1, 'lock: practice paper stays locked until its whole path is complete');
await go('#training?tab=itax');
await sleep(240);
check((await page.locator('[data-lock-card]').count()) === 1, 'lock: practice module stays locked until its guide is studied');
check((await page.locator('a.tab.is-locked').count()) > 0, 'lock: locked practice tabs show a lock');
await go('#training?tab=labs&lab=house-property');
await sleep(260);
check((await page.locator('[data-lock-card]').count()) === 1, 'lock: linked lab stays locked until its guide is studied');
await go('#training?tab=labs');
await sleep(260);
check((await page.locator('[data-lab-card="house-property"]').getAttribute('data-locked')) === 'true', 'lock: lab catalogue shows locked labs');
await go('#mock-exam?view=setup');
await sleep(260);
check((await page.locator('[data-mock-section="full"]').getAttribute('data-locked')) === 'true' && (await page.locator('[data-start-mock="full"]').count()) === 0, 'lock: full mock stays locked until three paths are complete');
await go('#path');
await sleep(240);
check((await page.locator('.path-step.is-locked').count()) > 0, 'lock: Learning Path steps show a lock until their guide is studied');
await go('#training');
await sleep(240);
check(/Student mode/.test(await page.locator('[data-teacher-status]').innerText()), 'lock: Training Home shows student mode');
check((await page.locator('[data-module-card="gstreg"]').getAttribute('data-locked')) === 'false', 'lock: a studied guide opens its practice module card');
check((await page.locator('[data-module-card="itax"]').getAttribute('data-locked')) === 'true', 'lock: other practice module cards show a lock');
await click('[data-teacher-access]');
await page.waitForSelector('#teacher-code', { timeout: 5000 });
await page.fill('#teacher-code', 'wrong-code');
await page.locator('#teacher-unlock-form button[type="submit"]').click();
await sleep(200);
check(!(await page.locator('[data-teacher-error]').getAttribute('hidden')), 'lock: wrong teacher code shows an error');
await page.fill('#teacher-code', 'TP-TEACHER-2026');
await page.locator('#teacher-unlock-form button[type="submit"]').click();
await sleep(350);
check(/ON — all stages open/.test(await page.locator('[data-teacher-status]').innerText()), 'lock: correct teacher code turns on the teacher switch');
await go('#training?tab=learn&topic=itr-2');
await sleep(240);
check((await page.locator('[data-lock-card]').count()) === 0, 'lock: teacher unlock opens any guide');
await go('#mock-exam?view=setup');
await sleep(240);
check((await page.locator('[data-start-mock="full"]').count()) === 1, 'lock: teacher unlock opens mock tests');
await go('#training');
await sleep(240);
await click('[data-teacher-access]');
await page.waitForSelector('[data-teacher-off]', { timeout: 5000 });
await click('[data-teacher-off]');
await sleep(300);
check(/Student mode/.test(await page.locator('[data-teacher-status]').innerText()), 'lock: teacher switch can be turned off again');
await go('#training?tab=learn');
await sleep(260);
check((await page.locator('[data-topic-card="itr-2"]').getAttribute('data-locked')) === 'true', 'lock: turning off the teacher switch locks stages again');

// Final error check and summary.
check(errors.length === 0, `no console/page errors during the run (${errors.slice(0, 5).join(' | ')})`);
if (failures.length) {
  try {
    const outDir = path.join(ROOT, 'test-results');
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'e2e-failures.txt'), failures.join('\n') + '\n');
    await page.screenshot({ path: path.join(outDir, 'e2e-final.png'), fullPage: true });
  } catch { /* artifact capture is best-effort */ }
}
await browser.close();
stopServer();
console.log(`\nPlaywright checks: ${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(failures.map((f) => ` - ${f}`).join('\n')); process.exit(1); }
