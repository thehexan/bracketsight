import { defineConfig } from 'astro/config';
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
  build: { format: 'directory', inlineStylesheets: 'never' },
  // Nothing is inlined, so the Content Security Policy can stay strict.
  vite: { build: { assetsInlineLimit: 0 } },
});
