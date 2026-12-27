// Tells Bing and other IndexNow search engines which pages changed. Run by hand after a launch or a content change.
// Usage: node scripts/index-now.mjs /stick-drift-test/ /fix-stick-drift/     (no paths means every page)
const host = 'bracketsight.com';
/** Public on purpose. The matching file in public/ proves that we own the site. */
const key = '76502c823d88c473ddcb22b8180db94a';

const home = await (await fetch(`https://${host}/`)).text();
if (!home.includes('Controller Lab') || /content="noindex/.test(home))
  throw new Error('The Controller Lab is not live and open to search engines yet, so nothing was sent');
const sitemap = await (await fetch(`https://${host}/sitemap.xml`)).text();
const known = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const asked = process.argv.slice(2).map((p) => `https://${host}${p}`);
const unknown = asked.filter((u) => !known.includes(u));
if (unknown.length) throw new Error(`Not in the sitemap: ${unknown.join(', ')}`);

const answer = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key, urlList: asked.length ? asked : known }),
});
console.log(`IndexNow answered ${answer.status}. 200 and 202 both mean that it was accepted.`);
