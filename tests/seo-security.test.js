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
  assert.match(sw, /event\.respondWith\(cacheFirst\(request\)/);
  assert.match(sw, /request\.mode !== 'navigate'/);
});
