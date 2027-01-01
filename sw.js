// TaxPractice service worker: precaches the static app shell, all source
// modules and local icons so the practice vault keeps working offline.
// Paths are relative to this file so the same worker works at a domain root
// and under the GitHub Pages project path. Bump CACHE_VERSION on releases.

const CACHE_VERSION = 'v15';
const CACHE_PREFIX = 'taxpractice-';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;
const SCOPE_URL = new URL('./', self.location).href;

// Security headers for every same-origin response the worker handles.
// GitHub Pages does not let the site set response headers, so the worker
// adds them for the installed app; server.mjs sends the same set locally.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()',
};
const FRAME_POLICY = "frame-ancestors 'none'";

function hardenResponse(response, navigation = false) {
  if (!response) return response;
  try {
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
    if (navigation) {
      const existing = headers.get('Content-Security-Policy') || '';
      if (!/frame-ancestors/i.test(existing)) {
        headers.set('Content-Security-Policy', existing ? `${existing}; ${FRAME_POLICY}` : FRAME_POLICY);
      }
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch {
    return response;
  }
}

const PRECACHE = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './assets/images/study-desk.jpg',
  './assets/images/glass-columns.jpg',
  './src/accounting.js',
  './src/app.js',
  './src/global-search.js',
  './src/i18n.js',
  './src/i18n/as.js',
  './src/i18n/bn.js',
  './src/i18n/gu.js',
  './src/i18n/hi.js',
  './src/i18n/kn.js',
  './src/i18n/ml.js',
  './src/i18n/mr.js',
  './src/i18n/or.js',
  './src/i18n/pa.js',
  './src/i18n/ta.js',
  './src/i18n/te.js',
  './src/i18n/content-te.js',
  './src/i18n/content-te-guides-1.js',
  './src/i18n/content-te-guides-2.js',
  './src/i18n/content-te-guides-3.js',
  './src/i18n/content-te-quiz-1.js',
  './src/i18n/content-te-quiz-2.js',
  './src/i18n/content-te-reference.js',
  './src/i18n/content-te-cases.js',
  './src/i18n/content-te-legal.js',
  './src/i18n/ur.js',
  './src/rates.js',
  './src/reports.js',
  './src/search-index.js',
  './src/classroom.js',
  './src/classroom-data.js',
  './src/content-meta.js',
  './src/approvals.js',
  './src/backup-crypto.js',
  './src/backup-info.js',
  './src/backup.js',
  './src/calc.js',
  './src/gamification.js',
  './src/progress.js',
  './src/pwa.js',
  './src/scenarios.js',
  './src/store.js',
  './src/training.js',
  './src/training/common.js',
  './src/training/progression.js',
  './src/training/guide-order.js',
  './src/training/curriculum.js',
  './src/training/knowledge-graph-data.js',
  './src/training/force-layout.js',
  './src/training/knowledge-graph.js',
  './src/training/course-path.js',
  './src/training/fastds.js',
  './src/training/form26as.js',
  './src/training/gst-summary.js',
  './src/training/gstportal.js',
  './src/training/gstreg.js',
  './src/training/gstreturns.js',
  './src/training/itax.js',
  './src/training/itr-calc.js',
  './src/training/itr-samples.js',
  './src/training/itr-schema.js',
  './src/training/itr-utility.js',
  './src/training/itrfile.js',
  './src/training/lab-progress.js',
  './src/training/labs.js',
  './src/training/mock-data.js',
  './src/training/mock-exam.js',
  './src/training/learn-data.js',
  './src/training/learn.js',
  './src/training/learning.js',
  './src/training/path.js',
  './src/training/pfesi.js',
  './src/training/portal.js',
  './src/training/practice-data.js',
  './src/training/quiz-data.js',
  './src/training/quiz.js',
  './src/training/revision-data.js',
  './src/training/right-to-know.js',
  './src/training/sample-documents.js',
  './src/training/sample-vault-data.js',
  './src/training/tds.js',
  './src/training/tutor/glossary.js',
  './src/training/tutor/guides.js',
  './src/training/tutor/labs/ais-lab.js',
  './src/training/tutor/labs/bank-vouchers.js',
  './src/training/tutor/labs/capital-gains-calculator.js',
  './src/training/tutor/labs/capital-gains.js',
  './src/training/tutor/labs/catalog.js',
  './src/training/tutor/labs/compliance-checker.js',
  './src/training/tutor/labs/deductions.js',
  './src/training/tutor/labs/gst-exam-problems.js',
  './src/training/tutor/labs/gst-practice-workbook.js',
  './src/training/tutor/labs/gst-registration-drill.js',
  './src/training/tutor/labs/house-property-calculator.js',
  './src/training/tutor/labs/house-property.js',
  './src/training/tutor/labs/itr-portal-registration.js',
  './src/training/tutor/labs/itr1-cases.js',
  './src/training/tutor/labs/painting-final-accounts.js',
  './src/training/tutor/labs/gst-invoice-accounting.js',
  './src/training/tutor/labs/depreciation-adjustments.js',
  './src/training/tutor/labs/tally-vouchers.js',
  './src/training/tutor/labs/tax-calculator.js',
  './src/training/tutor/labs/tds-calculator.js',
  './src/training/tutor/quiz.js',
  './src/training/welcome.js',
  './src/ui.js',
];

function absoluteUrl(path) {
  return new URL(path, SCOPE_URL).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE.map(absoluteUrl)))
      .then(() => {
        // Let the first install take over open pages; updates wait for the
        // user's "Reload to update" action (SKIP_WAITING message).
        if (!self.registration.active) return self.skipWaiting();
        return undefined;
      }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  // Only the app page on this origin may ask the worker to activate.
  if (event.origin !== self.location.origin) return;
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

async function cachedFallback(request) {
  const direct = await caches.match(request, { ignoreSearch: true });
  if (direct) return direct;
  if (request.mode === 'navigate') {
    const shell = await caches.match(absoluteUrl('./index.html'));
    if (shell) return shell;
    const root = await caches.match(absoluteUrl('./'));
    if (root) return root;
  }
  return Response.error();
}

// Static app files are served from the versioned cache first, so repeat
// visits and tab switches are fast and work offline. A new CACHE_VERSION
// installs a fresh cache and removes the old one.
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    } catch {
      // Ignore cache write failures (for example quota limits).
    }
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const staticFile = /\.(?:js|css|svg|png|webmanifest)$/i.test(url.pathname)
    || ['script', 'style', 'image', 'font', 'manifest'].includes(request.destination);
  if (staticFile && request.mode !== 'navigate') {
    event.respondWith(
      cacheFirst(request).catch(() => cachedFallback(request)).then((response) => hardenResponse(response)),
    );
    return;
  }
  // Pages stay network-first so online visits get fresh HTML; the cache is
  // the offline fallback.
  const network = fetch(request).then(async (response) => {
    if (response && response.ok) {
      try {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      } catch {
        // Ignore cache write failures (for example quota limits).
      }
    }
    return response;
  });
  event.respondWith(network.catch(() => cachedFallback(request)).then((response) => hardenResponse(response, true)));
});
