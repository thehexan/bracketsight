import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { writeHtaccess } from './scripts/htaccess.mjs';
import { preloadParts } from './scripts/preload.mjs';
import owner from './src/data/owner.json' with { type: 'json' };

if (process.env.SITE_ENV === 'production') {
  const missing = Object.entries(owner)
    .filter(([, v]) => !String(v).trim())
    .map(([k]) => k);
  if (missing.length) throw new Error(`owner.json is missing: ${missing.join(', ')}`);
}

export default defineConfig({
  site: 'https://bracketsight.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  integrations: [
    {
      name: 'after-build',
      hooks: {
        'astro:build:done': ({ dir }) => {
          const dist = fileURLToPath(dir);
          preloadParts(dist);
          writeHtaccess(dist);
        },
      },
    },
  ],
  // The next page is fetched when somebody points at its link, so it opens almost at once.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // Styles are part of the page, so that it can be drawn from the first answer. Scripts stay separate files.
  vite: { build: { assetsInlineLimit: 0 } },
});
