import { createServer } from 'node:http';
import { open } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 4173);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

// Same security headers that sw.js adds on the live site. The full CSP lives
// in index.html; this header adds the frame rule that a meta tag cannot set.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()',
  'Content-Security-Policy': "frame-ancestors 'none'",
};

async function readTarget(target) {
  let handle = await open(target, 'r');
  try {
    let info = await handle.stat();
    let finalPath = target;
    if (info.isDirectory()) {
      await handle.close();
      handle = null;
      finalPath = join(target, 'index.html');
      handle = await open(finalPath, 'r');
      info = await handle.stat();
    }
    const data = await handle.readFile();
    return { data, filePath: finalPath };
  } finally {
    if (handle) await handle.close().catch(() => {});
  }
}

createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    // Never serve hidden files or folders such as .git, .github or .cache.
    if (urlPath.split('/').includes('..') || urlPath.split('/').some((part) => part.startsWith('.'))) {
      res.writeHead(403, SECURITY_HEADERS); res.end('Forbidden'); return;
    }
    const target = normalize(join(root, urlPath === '/' ? 'index.html' : urlPath));
    const base = root.endsWith(sep) ? root : root + sep;
    if (!target.startsWith(base)) {
      res.writeHead(403, SECURITY_HEADERS); res.end('Forbidden'); return;
    }
    // Read from one opened file handle so the file cannot change between the
    // type check and the read.
    const { data, filePath } = await readTarget(target);
    res.writeHead(200, {
      'Content-Type': types[extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
    res.end('Not found');
  }
}).listen(port, () => {
  console.log(`Tax Practice Platform running at http://localhost:${port}`);
});
