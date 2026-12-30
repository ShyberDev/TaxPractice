import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';

const root = new URL('../', import.meta.url);
const read = (rel) => fs.readFileSync(new URL(rel, root), 'utf8');
const exists = (rel) => fs.existsSync(new URL(rel, root));

function walk(dir, ext, out = []) {
  for (const entry of fs.readdirSync(new URL(dir, root), { withFileTypes: true })) {
    const rel = `${dir}${entry.name}`;
    if (entry.isDirectory()) walk(`${rel}/`, ext, out);
    else if (entry.name.endsWith(ext)) out.push(rel);
  }
  return out;
}

test('index.html has a strict CSP that matches the JSON-LD block', () => {
  const html = read('index.html');
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html);
  assert.ok(csp, 'CSP meta tag missing');
  const policy = csp[1];
  assert.match(policy, /default-src 'self'/);
  assert.match(policy, /object-src 'none'/);
  assert.match(policy, /base-uri 'self'/);
  assert.match(policy, /form-action 'self'/);
  assert.match(policy, /script-src-attr 'none'/);
  assert.match(policy, /frame-src 'none'/);
  assert.match(policy, /connect-src 'self'/);
  assert.match(policy, /worker-src 'self'/);
  assert.ok(!/script-src[^;]*'unsafe-inline'/.test(policy), 'script-src must not allow unsafe-inline');
  const ld = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(ld, 'JSON-LD block missing');
  const digest = crypto.createHash('sha256').update(ld[1], 'utf8').digest('base64');
  assert.ok(policy.includes(`'sha256-${digest}'`), 'CSP script hash must match the JSON-LD script');
});

test('index.html has complete metadata, static fallback content and structured data', () => {
  const html = read('index.html');
  assert.match(html, /<html lang="en-IN">/);
  assert.match(html, /<title>[^<]*TaxPractice[^<]*GST[^<]*Income Tax[^<]*<\/title>/);
  const desc = /<meta name="description" content="([^"]+)"/.exec(html);
  assert.ok(desc && desc[1].length >= 110 && desc[1].length <= 175, 'meta description should be a useful length');
  assert.match(desc[1], /GST/);
  assert.match(desc[1], /ITR/);
  assert.match(html, /<link rel="canonical" href="https:\/\/shyberdev\.github\.io\/TaxPractice\/">/);
  for (const prop of ['og:title', 'og:description', 'og:url', 'og:image', 'og:type']) {
    assert.ok(html.includes(`property="${prop}"`), `missing ${prop}`);
  }
  for (const name of ['twitter:card', 'twitter:title', 'twitter:description']) {
    assert.ok(html.includes(`name="${name}"`), `missing ${name}`);
  }
  const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]);
  const app = ld['@graph'].find((x) => x['@type'] === 'WebApplication');
  assert.ok(app, 'WebApplication structured data missing');
  assert.equal(app.url, 'https://shyberdev.github.io/TaxPractice/');
  assert.equal(app.offers.price, '0');
  assert.ok(html.includes('class="seo-fallback"'), 'static landing fallback missing');
  for (const term of ['GST', 'ITR-1', 'TDS', 'Practice labs', 'Mock exams']) {
    assert.ok(html.includes(term), `static landing content should include ${term}`);
  }
  assert.match(html, /TRAINING ONLY|Training only/i);
});

test('robots.txt, sitemap.xml and LICENSE are present and point to the live site', () => {
  assert.ok(exists('robots.txt'));
  assert.ok(exists('sitemap.xml'));
  assert.ok(exists('LICENSE'));
  const robots = read('robots.txt');
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Sitemap: https:\/\/shyberdev\.github\.io\/TaxPractice\/sitemap\.xml/);
  assert.match(robots, /Disallow: \/tests\//);
  const sitemap = read('sitemap.xml');
  assert.match(sitemap, /<loc>https:\/\/shyberdev\.github\.io\/TaxPractice\/<\/loc>/);
  const license = read('LICENSE');
  assert.match(license, /All rights reserved/);
  assert.match(license, /written permission/i);
});

test('source has no inline event handlers and service worker serves static files cache-first', () => {
  const files = ['index.html', ...walk('src/', '.js')];
  for (const file of files) {
    const text = read(file);
    assert.ok(!/\son(?:click|submit|error|load|change|input|focus|blur)=/i.test(text), `${file} has an inline event handler`);
  }
  const sw = read('sw.js');
  assert.match(sw, /async function cacheFirst/);
  assert.match(sw, /event\.respondWith\(\s*cacheFirst\(request\)/);
  assert.match(sw, /request\.mode !== 'navigate'/);
});

test('index.html loads no third-party code, frames or remote resources', () => {
  const html = read('index.html');
  assert.ok(!/<(?:iframe|object|embed|base)\b/i.test(html), 'frames, plugins and base tags are not allowed');
  const scripts = html.match(/<script\b[^>]*>/gi) || [];
  assert.equal(scripts.length, 2, 'only the app module and JSON-LD script are expected');
  const appScripts = scripts.filter((tag) => !/type="application\/ld\+json"/i.test(tag));
  assert.equal(appScripts.length, 1);
  assert.match(appScripts[0], /type="module" src="src\/app\.js"/);
  for (const tag of scripts) {
    const src = /\bsrc="([^"]+)"/.exec(tag);
    if (src) assert.ok(!/^(?:https?:)?\/\//i.test(src[1]), 'script src must be same-origin');
  }
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const rel = /rel="([^"]+)"/.exec(tag)?.[1] || '';
    const href = /href="([^"]+)"/.exec(tag)?.[1] || '';
    if (rel === 'canonical') {
      assert.equal(href, 'https://shyberdev.github.io/TaxPractice/');
      continue;
    }
    assert.ok(!/^(?:https?:)?\/\//i.test(href), `external resource link not allowed: ${tag}`);
  }
  const css = read('styles.css');
  assert.ok(!/url\(\s*['"]?https?:/i.test(css), 'CSS must not load remote resources');
  assert.ok(!/@import\s+(?:url\()?['"]?https?:/i.test(css), 'CSS must not import remote styles');
});

test('runtime code makes no network calls and runs no dynamic or hidden code', () => {
  const files = walk('src/', '.js');
  const alwaysBanned = [
    [/\bfetch\s*\(/, 'fetch call'],
    [/\bXMLHttpRequest\b/, 'XMLHttpRequest'],
    [/\bWebSocket\b/, 'WebSocket'],
    [/\bEventSource\b/, 'EventSource'],
    [/\bsendBeacon\b/, 'sendBeacon'],
    [/\beval\s*\(/, 'eval'],
    [/\bnew\s+Function\s*\(/, 'new Function'],
    [/\bdocument\.write\s*\(/, 'document.write'],
    [/\bimportScripts\s*\(/, 'importScripts'],
    [/\bimport\s*\(\s*['"]https?:/, 'remote dynamic import'],
    [/\bwindow\.open\s*\(/, 'window.open'],
  ];
  for (const file of files) {
    const text = read(file);
    for (const [re, label] of alwaysBanned) {
      const allowed = label === 'window.open' && file === 'src/ui.js';
      if (!allowed) assert.ok(!re.test(text), `${file} has ${label}`);
    }
    if (file !== 'src/pwa.js') {
      assert.ok(!/navigator\.serviceWorker\.register/.test(text), `${file} registers a service worker outside pwa.js`);
      assert.ok(!/\bpostMessage\s*\(/.test(text), `${file} posts a cross-window message outside pwa.js`);
    }
  }
});

test('service worker and local server add security headers and block hidden files', () => {
  const headers = [
    'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'X-Frame-Options',
    'Cross-Origin-Opener-Policy', 'Cross-Origin-Resource-Policy', 'Content-Security-Policy',
  ];
  const sw = read('sw.js');
  for (const header of headers) assert.ok(sw.includes(`'${header}'`), `sw.js should set ${header}`);
  assert.match(sw, /frame-ancestors 'none'/);
  assert.match(sw, /hardenResponse\(response/);
  assert.ok(!/\bimportScripts\s*\(/.test(sw), 'service worker must not import other scripts');
  assert.ok(!/import\s*\(/.test(sw), 'service worker must not use dynamic import');
  assert.ok(!/https?:\/\//.test(sw.replace(/\/\/.*$/gm, '')), 'service worker must not reference remote URLs');
  const server = read('server.mjs');
  for (const header of headers) assert.ok(server.includes(header), `server.mjs should send ${header}`);
  assert.match(server, /part\.startsWith\('\.'\)/);
  assert.match(read('src/ui.js'), /default-src 'none'; style-src 'unsafe-inline'; img-src data:/);
});

test('local login uses salted PBKDF2 hashing, crypto random IDs and safe route lookups', () => {
  const store = read('src/store.js');
  assert.match(store, /PBKDF2/);
  assert.match(store, /SHA-256/);
  assert.match(store, /PASSWORD_MIN_LENGTH = 8/);
  assert.match(store, /getRandomValues/);
  assert.ok(!/Math\.random/.test(store), 'store must not use Math.random');
  for (const file of walk('src/', '.js')) {
    assert.ok(!/Math\.random/.test(read(file)), `${file} must not use Math.random`);
  }
  const app = read('src/app.js');
  assert.match(app, /new Map\(\)/);
  assert.match(app, /Object\.hasOwn\(LAZY_ROUTES, route\)/);
  assert.match(read('sw.js'), /event\.origin !== self\.location\.origin/);
  assert.match(read('server.mjs'), /open\(target, 'r'\)/);
});

test('security policy and GitHub guardrails exist and actions are pinned to full SHAs', () => {
  assert.ok(exists('SECURITY.md'));
  const policy = read('SECURITY.md');
  assert.match(policy, /security\/advisories\/new/);
  assert.match(policy, /pull request/i);
  assert.match(policy, /protected/i);
  assert.match(policy, /CODEOWNERS/);
  assert.match(policy, /no analytics/i);
  assert.match(read('README.md'), /SECURITY\.md/);
  assert.match(read('.github/CODEOWNERS'), /\* @ShyberDev/);
  const workflows = walk('.github/workflows/', '.yml');
  assert.ok(workflows.includes('.github/workflows/ci.yml'));
  assert.ok(workflows.includes('.github/workflows/codeql.yml'));
  for (const file of workflows) {
    const text = read(file);
    for (const match of text.matchAll(/uses:\s*([^\s#]+)/g)) {
      const ref = match[1];
      if (ref.startsWith('./')) continue;
      const at = ref.lastIndexOf('@');
      assert.ok(at > 0, `${file}: action must be pinned: ${ref}`);
      assert.match(ref.slice(at + 1), /^[0-9a-f]{40}$/, `${file}: action must use a full commit SHA: ${ref}`);
    }
    if (file === '.github/workflows/ci.yml') assert.match(text, /persist-credentials: false/);
  }
});

test('GitHub Pages publishes only website files', () => {
  const pages = read('.github/workflows/pages.yml');
  assert.match(pages, /persist-credentials: false/);
  assert.match(pages, /upload-pages-artifact@[0-9a-f]{40}/);
  assert.match(pages, /deploy-pages@[0-9a-f]{40}/);
  const cp = /cp -R ([^\n]+) _site\//.exec(pages);
  assert.ok(cp, 'Pages workflow should copy site files into _site');
  const entries = cp[1].trim().split(/\s+/);
  for (const name of ['index.html', 'styles.css', 'sw.js', 'manifest.webmanifest', 'robots.txt', 'sitemap.xml', 'icons', 'src', 'assets']) {
    assert.ok(entries.includes(name), `Pages workflow must publish ${name}`);
  }
  for (const name of ['tests', 'tools', 'docs', '.github', 'node_modules', 'package.json', 'package-lock.json', 'server.mjs']) {
    assert.ok(!entries.includes(name), `Pages workflow must not publish ${name}`);
  }
});
