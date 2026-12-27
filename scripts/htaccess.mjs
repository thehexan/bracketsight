// Writes the server settings for Hostinger (.htaccess) from public/_headers and public/_redirects, so that both
// kinds of host and the local server follow one list. Runs at the end of every build, from astro.config.mjs.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const site = 'https://bracketsight.com';
const quote = (v) => `"${v.replaceAll('"', '\\"')}"`;
const escape = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** [{ path: '/*', set: [['Name', 'value']] }] */
export function readHeaders(text) {
  const rules = [];
  for (const line of text.split('\n')) {
    if (line.startsWith('/')) rules.push({ path: line.trim(), set: [] });
    else if (line.trim() && !/^[!#]/.test(line.trim())) {
      const [, name, value] = line.trim().match(/^([^:]+): (.*)$/);
      rules.at(-1).set.push([name, value]);
    }
  }
  return rules;
}
/** [{ from, to, status }] */
export const readRedirects = (text) =>
  text
    .split('\n')
    .filter((line) => line.startsWith('/'))
    .map((line) => line.split(/\s+/))
    .map(([from, to, status]) => ({ from, to, status: Number(status) }));

const headerBlock = (set) => [
  '<IfModule mod_headers.c>',
  ...set.map(([k, v]) => `  Header always set ${k} ${quote(v)}`),
  '</IfModule>',
];

export function htaccess(headers, redirects) {
  const everywhere = headers.find((h) => h.path === '/*');
  const files = headers.filter((h) => !h.path.endsWith('*'));
  // Addresses are written out in full, because a server behind a CDN may think that the visitor came by http.
  const moved = new Map(redirects.map((r) => [r.from.replace(/\/$/, ''), r]));
  return `# Written by scripts/htaccess.mjs. Change public/_headers or public/_redirects instead.
Options -Indexes
DirectoryIndex index.html
ErrorDocument 404 /404.html
AddDefaultCharset utf-8
<IfModule mod_mime.c>
  AddType application/manifest+json .webmanifest
  AddType font/woff2 .woff2
  AddType image/x-icon .ico
  AddType text/javascript .js
</IfModule>
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteRule ^_(headers|redirects)$ - [R=404,L]
  RewriteRule (^|/)\\.ht - [R=404,L]
${[...moved].map(([from, r]) => `  RewriteRule ^${escape(from.slice(1))}/?$ ${site}${r.to} [R=${r.status},L]`).join('\n')}
  RewriteCond %{HTTP_HOST} ^www\\. [NC]
  RewriteRule ^(.*)$ ${site}/$1 [R=301,L]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^(.*[^/])$ ${site}/$1/ [R=301,L]
</IfModule>
${headerBlock(everywhere.set).join('\n')}
${files.map((h) => `<Files "${h.path.slice(1)}">\n${headerBlock(h.set).join('\n')}\n</Files>`).join('\n')}
`;
}

export function writeHtaccess(dist) {
  const read = (name) => readFileSync(join(dist, name), 'utf8');
  const headers = readHeaders(read('_headers'));
  writeFileSync(join(dist, '.htaccess'), htaccess(headers, readRedirects(read('_redirects'))));
  // A folder's own file is the most widely supported way to give it different headers.
  for (const { path, set } of headers.filter((h) => h.path !== '/*' && h.path.endsWith('*'))) {
    const folder = join(dist, path.replace(/\*$/, ''));
    if (existsSync(folder)) writeFileSync(join(folder, '.htaccess'), `${headerBlock(set).join('\n')}\n`);
  }
}
