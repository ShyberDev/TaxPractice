import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Size limits for the first screen. Pages load on demand, so app.js must not
// pull the heavy pages into the start-up static import graph. If this test
// fails, lazy-load the new page or move data out of the start-up path.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIRST_LOAD_BUDGET = 600 * 1024; // bytes of JavaScript parsed before the first screen
const FILE_LIMIT = 140 * 1024; // no single source module should grow past this

function staticImports(src) {
  const out = [];
  const re = /import\s+(?:[\w*\s{},$]+\s+from\s+)?['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(src))) out.push(m[1]);
  return out.filter((p) => p.startsWith('.'));
}

function closure(start) {
  const seen = new Set();
  const stack = [path.resolve(ROOT, start)];
  while (stack.length) {
    const file = stack.pop();
    if (seen.has(file) || !fs.existsSync(file)) continue;
    seen.add(file);
    const src = fs.readFileSync(file, 'utf8');
    for (const rel of staticImports(src)) {
      const target = path.resolve(path.dirname(file), rel);
      const js = target.endsWith('.js') ? target : `${target}.js`;
      if (!seen.has(js) && fs.existsSync(js)) stack.push(js);
    }
  }
  return seen;
}

test('source files stay under the per-file size limit', () => {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) files.push(full);
    }
  };
  walk(path.join(ROOT, 'src'));
  assert.ok(files.length >= 60);
  const heavy = files
    .map((file) => ({ file: path.relative(ROOT, file).split(path.sep).join('/'), bytes: fs.statSync(file).size }))
    .filter((row) => row.bytes > FILE_LIMIT);
  assert.deepEqual(
    heavy.map((row) => `${row.file} (${Math.round(row.bytes / 1024)} KB)`),
    [],
    `split or lazy-load modules above ${Math.round(FILE_LIMIT / 1024)} KB`,
  );
});

test('first screen stays within the JavaScript budget', () => {
  const files = [...closure('src/app.js')].sort();
  const bytes = files.reduce((sum, file) => sum + fs.statSync(file).size, 0);
  const kb = Math.round(bytes / 1024);
  assert.ok(
    bytes <= FIRST_LOAD_BUDGET,
    `first-load JavaScript is ${kb} KB, over the ${Math.round(FIRST_LOAD_BUDGET / 1024)} KB budget. Lazy-load a page or move data out of the start-up path.`,
  );
  assert.ok(files.length <= 40, `first-load import graph has ${files.length} files; keep it small`);
});

test('large pages and training tabs load on demand', () => {
  const app = fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8');
  for (const mod of ['training.js', 'training/itax.js', 'training/itr-utility.js', 'training/gstportal.js', 'training/practice-data.js', 'training/sample-documents.js', 'training/right-to-know.js', 'training/mock-exam.js', 'classroom.js']) {
    assert.match(app, new RegExp(`import\\('\\./${mod.replace('.', '\\.')}'\\)`), `${mod} should be loaded on demand in app.js`);
    assert.doesNotMatch(app, new RegExp(`from '\\./${mod.replace('.', '\\.')}'`), `${mod} should not be a static import in app.js`);
  }
  for (const big of ['accounting.js', 'training/right-to-know.js', 'training/sample-documents.js', 'training/itr-calc.js', 'training/itrfile.js', 'training/mock-exam.js', 'training/gst-practice-workbook.js']) {
    assert.ok(!closure('src/app.js').has(path.join(ROOT, 'src', big)), `${big} should not be in the first-load graph`);
  }
  const training = fs.readFileSync(path.join(ROOT, 'src', 'training.js'), 'utf8');
  for (const tab of ['gstreg.js', 'gstreturns.js', 'tds.js', 'pfesi.js', 'learn.js', 'quiz.js', 'labs.js']) {
    assert.match(training, new RegExp(`import\\('\\./training/${tab.replace('.', '\\.')}'\\)`), `training tab ${tab} should load on demand`);
  }
});
