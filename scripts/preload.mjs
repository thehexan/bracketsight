// Names every script part of a page in its head, so that the browser fetches them together and not one after another.
// Runs at the end of every build, from astro.config.mjs.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';

const IMPORT = /(?:from|import)\s*"(\.\/[^"]+\.js)"/g;

/** All parts that a script needs before it can run. */
export function partsOf(dist, script, found = new Set()) {
  for (const [, relative] of readFileSync(join(dist, script), 'utf8').matchAll(IMPORT)) {
    const part = posix.join(posix.dirname(script), relative);
    if (found.has(part)) continue;
    found.add(part);
    partsOf(dist, part, found);
  }
  return found;
}

export function preloadParts(dist) {
  for (const file of readdirSync(dist, { recursive: true }).map(String)) {
    if (!file.endsWith('.html')) continue;
    const html = readFileSync(join(dist, file), 'utf8');
    const scripts = [...html.matchAll(/<script type="module" src="(\/[^"]+)"/g)].map((m) => m[1]);
    const parts = new Set(scripts.flatMap((s) => [...partsOf(dist, s)]));
    scripts.forEach((s) => parts.delete(s));
    const links = [...parts].map((p) => `<link rel="modulepreload" href="${p}">`).join('');
    if (links)
      writeFileSync(
        join(dist, file),
        html.replace('</head>', () => `${links}</head>`),
      );
  }
}
