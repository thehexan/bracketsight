// Checks the built site against section 17 of SPEC.md. Run after `npm run build`.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { brotliCompressSync } from 'node:zlib';
import { join } from 'node:path';
import { publisher } from '../src/data/adsense.ts';
import { pages as known } from '../src/data/pages.ts';
import { problems, records } from '../src/data/tested-controllers.ts';
const dist = 'dist';
const site = 'https://bracketsight.com';
const production = process.env.SITE_ENV === 'production';
const files = readdirSync(dist, { recursive: true }).map(String);
const errors = [];
const paths = (...kinds) => known.filter((p) => kinds.includes(p.kind)).map((p) => p.path);
const hidden = paths('utility');
/** Section 10: ads stay on the testing and repair pages, never on the home page. */
const adPages = paths('tool', 'guide').filter((p) => p !== '/');
const linked = new Set();
const pages = new Map();
const titles = new Map();
const abouts = new Map();
const all = (html, re) => [...html.matchAll(re)].map((m) => m[1]);
for (const f of files.filter((x) => x.endsWith('.html'))) {
  const html = readFileSync(join(dist, f), 'utf8');
  const path =
    '/' +
    f
      .replaceAll('\\', '/')
      .replace(/index\.html$/, '')
      .replace(/\.html$/, '/');
  const robots = all(html, /<meta name="robots" content="([^"]*)"/g)[0] ?? '';
  const utility = hidden.includes(path);
  pages.set(path, { robots });
  const need = (ok, msg) => {
    if (!ok) errors.push(`${path}: ${msg}`);
  };
  need(all(html, /<title>([^<]+)<\/title>/g).length === 1, 'needs one title');
  const title = (all(html, /<title>([^<]+)<\/title>/g)[0] ?? '').replace(/&#?\w+;/g, '_');
  const about = (all(html, /<meta name="description" content="([^"]*)"/g)[0] ?? '').replace(/&#?\w+;/g, '_');
  need(title.length <= 60, `title is ${title.length} characters, over 60`);
  need(utility || (about.length >= 140 && about.length <= 155), `description is ${about.length} characters`);
  for (const [set, text, what] of [
    [titles, title, 'title'],
    [abouts, about, 'description'],
  ]) {
    if (set.has(text)) need(false, `same ${what} as ${set.get(text)}`);
    set.set(text, path);
  }
  need(!/ style="/.test(html), 'has an inline style, which the security policy blocks');
  // Astro drops a line break beside a tag, which glues two words together.
  const shown = html.replace(/<details[^]*?<\/details>/g, '');
  for (const m of shown.matchAll(/[\w,.;:](?:<a [^>]*>|<strong>)\w|<\/(?:a|strong)>\w/g))
    need(false, `a space is missing after "${shown.slice(m.index - 30, m.index + 1)}"`);
  // One account, once on each public page, and never where a private result is part of the address.
  const ads = all(html, /adsbygoogle\.js\?client=(ca-pub-\d+)"/g);
  need(ads.length === (production && !utility ? 1 : 0), `loads the ad script ${ads.length} times`);
  need(!/ca-pub-\d+/.test(html.replaceAll(`ca-${publisher}`, '')), 'names another AdSense account');
  // Google does not accept unfinished pages, and a promise about later goes out of date.
  const words = html.replace(/<details[^]*?<\/details>/g, '').replace(/<[^>]+>/g, ' ');
  need(!/coming soon|under construction|not in this version|in a future version/i.test(words), 'reads as unfinished');
  const image = all(html, /<meta property="og:image" content="([^"]*)"/g)[0] ?? '';
  need(existsSync(join(dist, image.replace(site, ''))), `sharing image is missing: ${image}`);
  if (html.includes('data-ad')) {
    need(adPages.includes(path), 'must not carry an ad');
    need(html.indexOf('data-ad') > html.indexOf('data-results'), 'has an ad above its tool');
  }
  need(all(html, /<h1[\s>]([^]*?)<\/h1>/g).length === 1, 'needs exactly one h1');
  if (!utility) need(html.includes(`<link rel="canonical" href="${site}${path}"`), 'canonical is wrong');
  need(
    production && !utility ? robots.startsWith('index') : robots.startsWith('noindex'),
    `unexpected robots value "${robots}"`,
  );
  need(!/the\.al\b/.test(html), 'mentions the upstream telemetry host');
  for (const j of all(html, /<script type="application\/ld\+json">([^]*?)<\/script>/g)) {
    try {
      JSON.parse(j);
    } catch {
      need(false, 'invalid structured data');
    }
  }
  for (const href of all(html, /\s(?:href|src)="(\/[^"#?]*)/g)) {
    const target = join(dist, href.endsWith('/') ? href + 'index.html' : href);
    need(existsSync(target), `broken link ${href}`);
    if (href !== path) linked.add(href);
  }
}
const listed = all(readFileSync(join(dist, 'sitemap.xml'), 'utf8'), /<loc>([^<]+)<\/loc>/g).map((u) =>
  u.replace(site, ''),
);
for (const p of listed) if (!pages.has(p)) errors.push(`sitemap lists missing page ${p}`);
for (const p of hidden) if (listed.includes(p)) errors.push(`sitemap lists ${p}`);
for (const p of pages.keys()) {
  if (hidden.includes(p)) continue;
  if (!listed.includes(p)) errors.push(`sitemap is missing ${p}`);
  if (!linked.has(p)) errors.push(`no internal link to ${p}`);
}

// Weight budgets, section 19: compressed bytes on first load, for each page.
const KB = 1024;
const budget = { html: 28, css: 0, js: 40, font: 30, page: 150 };
const size = (p) => {
  const b = readFileSync(join(dist, p));
  return p.endsWith('.woff2') ? b.length : brotliCompressSync(b).length;
};
const weights = {};
for (const f of files.filter((x) => x.endsWith('.html'))) {
  const html = readFileSync(join(dist, f), 'utf8');
  const w = { html: size(f), css: 0, js: 0, font: 0 };
  const seen = new Set();
  const addJs = (p) => {
    if (seen.has(p)) return;
    seen.add(p);
    w.js += size(p);
    for (const m of readFileSync(join(dist, p), 'utf8').matchAll(/from\s*"\.\/([^"]+)"|import\s*"\.\/([^"]+)"/g))
      addJs(join(p, '..', m[1] ?? m[2]));
  };
  all(html, /<script[^>]* src="(\/[^"]+)"/g).forEach(addJs);
  all(html, /<link rel="stylesheet" href="(\/[^"]+)"/g).forEach((p) => {
    w.css += size(p);
  });
  all(html, /<link rel="preload" href="(\/[^"]+\.woff2)"/g).forEach((p) => {
    w.font += size(p);
  });
  w.page = w.html + w.css + w.js + w.font;
  weights['/' + f.replace(/index\.html$/, '')] = w;
  for (const k of Object.keys(budget))
    if (w[k] > budget[k] * KB) errors.push(`${f}: ${k} is ${(w[k] / KB).toFixed(1)} KB, over ${budget[k]} KB`);
  if (/<img(?![^>]*\bwidth=)/.test(html)) errors.push(`${f}: image without a width`);
}
// Every address in both sitemaps is the same.
if (readFileSync(join(dist, 'sitemap.txt'), 'utf8').trim() !== listed.map((p) => site + p).join('\n'))
  errors.push('sitemap.txt and sitemap.xml are different');
for (const f of files.filter((x) => /^og.*\.png$/.test(x)))
  if (statSync(join(dist, f)).size > 150 * KB) errors.push(`${f} is over 150 KB`);
if (!/aboutads\.info/.test(readFileSync(join(dist, 'privacy-policy/index.html'), 'utf8')))
  errors.push('the privacy policy does not say how to turn off personalized ads');

// Section 22: pages may not repeat each other. Legal pages are exempt.
for (const line of readFileSync(join(dist, '_redirects'), 'utf8').split('\n')) {
  if (!line.startsWith('/')) continue;
  const [from, to] = line.split(/\s+/);
  if (!pages.has(to) && !existsSync(join(dist, to)))
    errors.push(`_redirects sends ${from} to ${to}, which does not exist`);
  if (pages.has(from)) errors.push(`_redirects hides the page ${from}`);
}

// "Tested by us" may only come from a complete record of a real test.
for (const r of records) errors.push(...problems(r));
for (const [p] of pages) {
  const html = readFileSync(join(dist, p === '/404/' ? '404.html' : join(p, 'index.html')), 'utf8');
  if (!records.length && /<strong>Tested by us/.test(html)) errors.push(`${p} says "Tested by us" without a record`);
}

// The host reads these, so a build without them would lose the security policy and the redirects.
for (const [file, part] of [
  ['.htaccess', 'Content-Security-Policy'],
  ['.htaccess', 'ErrorDocument 404 /404.html'],
  ['_astro/.htaccess', 'immutable'],
  ['report/.htaccess', "script-src 'self';"],
  ['ads.txt', publisher],
  ['sitemap.txt', `${site}/stick-drift-test/`],
  ['.well-known/security.txt', 'Contact: mailto:'],
  ['robots.txt', `Sitemap: ${site}/sitemap.xml`],
])
  if (!existsSync(join(dist, file)) || !readFileSync(join(dist, file), 'utf8').includes(part))
    errors.push(`${file} is missing, or has no "${part}"`);

const legal = [
  '/privacy-policy/',
  '/cookie-policy/',
  '/terms/',
  '/disclaimer/',
  '/affiliate-disclosure/',
  '/licenses/',
];
const phrases = listed
  .filter((p) => !legal.includes(p))
  .map((p) => {
    const main = readFileSync(join(dist, p, 'index.html'), 'utf8').match(/<main[^]*?<\/main>/)[0];
    const words = main
      .replace(/<details[^]*?<\/details>/g, ' ')
      .replace(/<div class="status">[^]*?<div class="results/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .toLowerCase()
      .match(/[a-z0-9.']+/g);
    return { p, set: new Set(words.slice(0, -7).map((_, i) => words.slice(i, i + 8).join(' '))) };
  });
let worst = 0;
phrases.forEach((a, i) =>
  phrases.slice(i + 1).forEach((b) => {
    const share = [...a.set].filter((x) => b.set.has(x)).length / Math.min(a.set.size, b.set.size);
    worst = Math.max(worst, share);
    if (share > 0.15) errors.push(`${a.p} and ${b.p} share ${Math.round(share * 100)}% of their phrases`);
  }),
);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
const home = weights['/'];
console.log(
  `${pages.size} pages checked. Home page: ${Object.entries(home)
    .map(([k, v]) => `${k} ${(v / KB).toFixed(1)} KB`)
    .join(
      ', ',
    )}. Heaviest page: ${(Math.max(...Object.values(weights).map((w) => w.page)) / KB).toFixed(1)} KB. Most repeated text between two pages: ${Math.round(worst * 100)}%.`,
);
