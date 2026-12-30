# Security Policy

TaxPractice is a static, offline-first training app. All practice data stays in
the browser. The code is public on GitHub Pages, so the security goals are:

- Only the repository owner (`@ShyberDev`) can approve or merge a change.
- No one can add a script, tracker, hidden code or remote request without the
  owner's review on GitHub.
- The app makes no network calls at runtime and loads no third-party files.

## Report a vulnerability

Do not open a public issue for a security problem.

Use GitHub private vulnerability reporting:
<https://github.com/ShyberDev/TaxPractice/security/advisories/new>

Include the steps to reproduce, the affected page or file, the browser, and the
impact you expect. Please use a dummy student account and dummy data only. I
will review the report on GitHub as soon as possible.

## Supported versions

Only the latest commit on `main` is supported. The live site is
<https://shyberdev.github.io/TaxPractice/>.

## How code can be changed

1. Changes go through GitHub only: a pull request from a branch, or a commit by
   the owner (`@ShyberDev`).
2. `main` is protected. Other accounts cannot push to it, force-push it, or
   delete it. Their changes need a pull request and must pass CI.
3. Every pull request is reviewed by the owner before merge. `.github/CODEOWNERS`
   requests the owner as reviewer for every file.
4. Code from email, chat, ZIP files, unknown links, pull requests from unknown
   forks, or pasted snippets must not be applied without a full review.
5. GitHub Actions are pinned to full commit SHAs in `.github/workflows/`. A
   workflow change needs extra review because it runs with repository access.
6. GitHub Pages deploys only the website files (`index.html`, `styles.css`,
   `sw.js`, the manifest, `robots.txt`, `sitemap.xml`, `icons/` and `src/`)
   through `.github/workflows/pages.yml`. Tests, tools and repository metadata
   are not published on the live site.

## What CI and the tests block

`npm test` scans all source files and fails on any of these:

- External URLs, `www.` links, `data:` URLs, or `javascript:` URLs in app code.
- Network calls (`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`,
  `sendBeacon`) in app code. Only the service worker uses `fetch`, and only for
  same-origin files.
- Dynamic code execution (`eval`, `new Function`, `document.write`,
  `importScripts`).
- Inline event handlers or raw HTML and scripts inside tutor data files.
- Direct browser storage writes outside `src/store.js`.
- New files missing from the service worker `PRECACHE` list.
- A weak Content-Security-Policy or a JSON-LD hash mismatch in `index.html`.
- Unpinned GitHub Actions or a missing CodeQL workflow.

Browser E2E tests run every flow on the real app and check accessibility.

## Built-in protections

- **Strict Content-Security-Policy** in `index.html`: only same-origin scripts,
  one hashed JSON-LD block, no inline script attributes (`script-src-attr
  'none'`), no frames (`frame-src 'none'`), no objects or plugins
  (`object-src 'none'`), `base-uri 'self'` and `form-action 'self'`.
- **Security headers** added by `sw.js` on the live site and by `server.mjs`
  locally: `X-Content-Type-Options: nosniff`, `Referrer-Policy`,
  `Permissions-Policy` (camera, microphone, location, payment and sensors are
  blocked), `X-Frame-Options: DENY`, `frame-ancestors 'none'`, and
  cross-origin isolation headers.
- **No tracking**: no analytics, cookies, ads, third-party fonts, CDNs, or
  fingerprinting. Student data is stored only in local browser storage.
- **Local student login**: there is no server login, admin route, API or
  database. Student accounts and practice data live only in this browser.
  Passwords are salted PBKDF2-SHA-256 hashes (WebCrypto, 210,000 iterations),
  old weak hashes are upgraded on the next successful sign-in, and new
  passwords need at least 8 characters. This protects the stored password
  value; anyone with access to this browser profile can still read or change
  local data. The teacher unlock code controls practice stage locks only and is
  visible in the public client code, so it is not real access control.
- **Safe print view**: the print window is detached from the app and gets its
  own no-script Content-Security-Policy.
- **Code scanning**: GitHub CodeQL runs on pushes, pull requests and weekly.
- **Dependency updates**: Dependabot keeps the pinned Actions and dev tools
  current.
- **No runtime dependencies**: the app uses native browser ES modules only.
  `playwright` and `axe-core` are test-only dev tools.

## Copying and privacy limits

GitHub Pages serves the app files to every browser. No client-side app can
fully hide its code or study content. A public repository also exposes the
source. Real copy protection needs a private repository and a hosted build. The
security policy above protects the site from unreviewed changes, injected code
and data leaks; it cannot make public code secret.
