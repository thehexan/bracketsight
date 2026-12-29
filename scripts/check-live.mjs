// Opens every page of a running site the way a visitor and the main crawlers do. Changes nothing.
// Usage: node scripts/check-live.mjs https://bracketsight.com   (or a preview, or http://localhost:4322)
const origin = (process.argv[2] ?? '').replace(/\/$/, '');
if (!/^https?:\/\//.test(origin)) throw new Error('Give the address of the site, such as https://bracketsight.com');
const errors = [];
const get = (path, agent) =>
  fetch(origin + path, {
    redirect: 'manual',
    headers: agent ? { 'user-agent': `Mozilla/5.0 (compatible; ${agent}/1.0)` } : {},
  });

const sitemap = await (await get('/sitemap.xml')).text();
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
if (paths.length < 10) errors.push(`the sitemap lists only ${paths.length} pages`);
for (const path of paths) {
  const r = await get(path);
  const html = await r.text();
  if (r.status !== 200) errors.push(`${path} answered ${r.status}`);
  if (!/<h1[\s>]/.test(html)) errors.push(`${path} has no main heading`);
}

for (const [from, to] of [
  ['/about-us', '/about/'],
  ['/contact-us', '/contact/'],
  ['/terms-and-conditions', '/terms/'],
  ['/privacy', '/privacy-policy/'],
  ['/privacy/', '/privacy-policy/'],
]) {
  const r = await get(from);
  if (r.status !== 301 || new URL(r.headers.get('location') ?? '', origin).pathname !== to)
    errors.push(`${from} from the earlier site does not lead to ${to}`);
}

for (const [path, part] of [
  ['/ads.txt', 'google.com, pub-'],
  ['/sitemap.txt', 'https://bracketsight.com/stick-drift-test/'],
  ['/llms.txt', '# BracketSight'],
  ['/.well-known/security.txt', 'Contact: '],
  ['/site.webmanifest', 'icons'],
  ['/favicon.ico', ''],
  ['/apple-touch-icon.png', ''],
]) {
  const r = await get(path);
  if (r.status !== 200 || !(await r.text()).includes(part)) errors.push(`${path} is missing or wrong (${r.status})`);
}

// The money tools of the earlier site have no equivalent here. 404 is what makes search engines drop them.
for (const path of ['/this-page-does-not-exist/', '/loans', '/paycheck/occupations', '/property/counties/nj/bergen']) {
  const { status } = await get(path);
  if (status !== 404) errors.push(`${path} answered ${status}, not 404`);
}

const robots = await (await get('/robots.txt')).text();
if (!robots.includes('Sitemap: ')) errors.push('robots.txt does not name the sitemap');
if (/^Disallow: \S/m.test(robots)) errors.push('robots.txt blocks something. The host may have added a rule');

/* Finds blocks by name only. It cannot prove that the real crawlers get through. */
const usual = (await (await get('/')).text()).length;
for (const agent of [
  'Googlebot',
  'Bingbot',
  'OAI-SearchBot',
  'Claude-SearchBot',
  'PerplexityBot',
  'Mediapartners-Google',
]) {
  const r = await get('/', agent);
  const size = (await r.text()).length;
  if (r.status !== 200 || Math.abs(size - usual) > usual * 0.1)
    errors.push(`${agent} gets a different answer (${r.status})`);
}

const front = await (await get('/')).text();
if (
  new URL(origin).hostname === 'bracketsight.com' &&
  (/content="noindex/.test(front) || front.includes('Private preview'))
)
  errors.push('the public site is a preview build, which search engines are told to ignore');

const headers = (await get('/')).headers;
for (const name of ['content-security-policy', 'x-content-type-options', 'referrer-policy'])
  if (!headers.get(name)) errors.push(`the ${name} header is missing`);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(
  `${paths.length} pages, the 404 page, robots.txt, ads.txt, both sitemaps, icons, 6 crawler names and the security headers are in order.`,
);
