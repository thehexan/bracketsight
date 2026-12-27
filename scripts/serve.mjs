// Serves dist/ the way the real host does: applies _headers and _redirects, compresses, and answers 404 for unknown pages.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { brotliCompressSync } from 'node:zlib';
import { readHeaders, readRedirects } from './htaccess.mjs';
const port = Number(process.env.PORT ?? 4322);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};
const rules = readHeaders(readFileSync('dist/_headers', 'utf8')).map((h) => ({
  prefix: h.path.replace(/\*$/, ''),
  set: h.set,
}));
const moved = new Map(readRedirects(readFileSync('dist/_redirects', 'utf8')).map((r) => [r.from, r]));
createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const redirect = moved.get(path);
  if (redirect) {
    res.writeHead(redirect.status, { Location: redirect.to }).end();
    return;
  }
  let file = join('dist', path);
  let status = 200;
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!path.endsWith('/')) {
      res.writeHead(308, { Location: `${path}/` }).end();
      return;
    }
    file = join(file, 'index.html');
  }
  if (!existsSync(file) || path === '/_headers' || path === '/_redirects' || path.endsWith('.htaccess')) {
    file = 'dist/404.html';
    status = 404;
  }
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  for (const r of rules) if (path.startsWith(r.prefix)) for (const [k, v] of r.set) res.setHeader(k, v);
  res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
  let body = readFileSync(file);
  if (
    /html|css|javascript|svg|xml|plain|json/.test(String(res.getHeader('Content-Type'))) &&
    /\bbr\b/.test(req.headers['accept-encoding'] ?? '')
  ) {
    body = brotliCompressSync(body);
    res.setHeader('Content-Encoding', 'br');
  }
  res.writeHead(status).end(body);
}).listen(port, () => console.log(`http://localhost:${port}`));
