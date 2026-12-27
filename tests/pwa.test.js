import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (rel) => fs.readFileSync(new URL(rel, root), 'utf8');
const exists = (rel) => fs.existsSync(new URL(rel, root));
const BANNED = [
  /cadurganjali/i, /durganjali/i, /balusu/i, /whatsapp/i, /wa\.me/i,
  /9014644586/, /shyam@example\.com/i, /@gmail\.com/i,
  /https?:\/\//i, /www\./i, /\bdata:[a-z]/i, /javascript:/i,
];

test('web app manifest describes an offline-first standalone app with local icons', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.short_name, 'TaxPractice');
  assert.match(manifest.name, /TaxPractice/);
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
  assert.match(manifest.background_color, /^#[0-9a-f]{6}$/i);
  assert.match(manifest.description, /Training only|practice/i);
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);
  const sizes = new Set(manifest.icons.map((i) => i.sizes));
  for (const size of ['any', '192x192', '512x512']) assert.ok(sizes.has(size), `manifest should include ${size} icon`);
  for (const icon of manifest.icons) {
    assert.ok(icon.src && !/^(https?:|data:|\/)/i.test(icon.src), `icon src should be a relative local path: ${icon.src}`);
    assert.ok(exists(icon.src), `icon file missing: ${icon.src}`);
    assert.ok(fs.statSync(new URL(icon.src, root)).size > 100, `icon file empty: ${icon.src}`);
    assert.match(icon.type, /^image\/(svg\+xml|png)$/);
  }
  const text = read('manifest.webmanifest');
  for (const re of BANNED) assert.ok(!re.test(text), `manifest contains banned reference ${re}`);
});

test('branded icons are local text-monogram artwork without scripts or remote references', () => {
  const svg = read('icons/icon.svg');
  assert.match(svg, /<svg /);
  assert.match(svg, />TP<\/text>/);
  assert.ok(!/<script|<image|<foreignObject|xlink:href|href\s*=/i.test(svg));
  assert.ok(!/cadurganjali|durganjali|balusu|whatsapp/i.test(svg));
  for (const rel of ['icons/icon-192.png', 'icons/icon-512.png']) {
    const bytes = fs.readFileSync(new URL(rel, root));
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${rel} should be a PNG`);
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    const expected = rel.includes('192') ? 192 : 512;
    assert.equal(width, expected, `${rel} width`);
    assert.equal(height, expected, `${rel} height`);
  }
});

test('service worker precaches the complete source tree and required assets', () => {
  const sw = read('sw.js');
  const version = /CACHE_VERSION\s*=\s*'([^']+)'/.exec(sw);
  assert.ok(version && version[1].length >= 2, 'service worker should define CACHE_VERSION');
  const listMatch = /const PRECACHE = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(listMatch, 'PRECACHE list missing');
  const paths = [...listMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(paths.length >= 70, `expected a full precache list (got ${paths.length})`);
  assert.equal(new Set(paths).size, paths.length, 'PRECACHE should not contain duplicate paths');
  for (const required of ['./', './index.html', './styles.css', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png']) {
    assert.ok(paths.includes(required), `PRECACHE should include ${required}`);
  }
  const srcFiles = fs.readdirSync(new URL('src', root), { recursive: true })
    .filter((f) => f.endsWith('.js'))
    .map((f) => `./src/${String(f).split('\\').join('/')}`)
    .sort();
  assert.ok(srcFiles.length >= 60);
  for (const file of srcFiles) {
    assert.ok(paths.includes(file), `PRECACHE is missing ${file} — add it so offline use works`);
  }
  for (const path of paths) {
    if (path === './') continue;
    const rel = path.replace(/^\.\//, '');
    assert.ok(exists(rel), `PRECACHE path does not exist: ${path}`);
  }
  assert.match(sw, /addEventListener\('install'/);
  assert.match(sw, /addEventListener\('activate'/);
  assert.match(sw, /addEventListener\('fetch'/);
  assert.match(sw, /addEventListener\('message'/);
  assert.match(sw, /SKIP_WAITING/);
  assert.match(sw, /skipWaiting/);
  assert.match(sw, /clients\.claim/);
  assert.match(sw, /caches\.keys\(\)/);
  assert.match(sw, /caches\.match/);
  for (const re of BANNED) assert.ok(!re.test(sw), `service worker contains banned reference ${re}`);
});

test('index.html, app and PWA module wire the manifest, offline and update indicators', () => {
  const html = read('index.html');
  assert.ok(html.includes('rel="manifest" href="manifest.webmanifest"'));
  assert.ok(html.includes('rel="icon" type="image/svg+xml" href="icons/icon.svg"'));
  assert.ok(html.includes('name="theme-color"'));
  assert.ok(!/href="data:/i.test(html), 'favicon should use the local icon rather than a data URI');
  const app = read('src/app.js');
  assert.match(app, /initPwa\(\)/);
  assert.match(app, /id="offlineBanner"/);
  assert.match(app, /id="pwaUpdateBanner"/);
  assert.match(app, /data-pwa-reload/);
  assert.match(app, /activateUpdateAndReload/);
  assert.match(app, /syncPwaIndicators\(\)/);
  const pwa = read('src/pwa.js');
  assert.match(pwa, /serviceWorker\.register/);
  assert.match(pwa, /new URL\('\.\.\/sw\.js', import\.meta\.url\)/);
  assert.match(pwa, /navigator\.storage/);
  assert.match(pwa, /SKIP_WAITING/);
  for (const re of BANNED) assert.ok(!re.test(pwa), `pwa module contains banned reference ${re}`);
  const practice = read('src/training/practice-data.js');
  assert.match(practice, /requestPersistentStorage/);
  assert.match(practice, /data-storage-meter/);
});
