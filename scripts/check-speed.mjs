// Runs Lighthouse on every tool and guide page, phone and desktop profile, and fails when the middle run misses a goal in section 19.
// Usage: node scripts/check-speed.mjs [runs]. Needs `npm run build` and Playwright's Chromium.
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import { pages } from '../src/data/pages.ts';

const paths = pages.filter((p) => p.kind === 'tool' || p.kind === 'guide').map((p) => p.path);
const runs = Number(process.argv[2] ?? 3);
const PORT = 4399;
const DEBUG = 9399;
/** Simulated connections. None of them stands for a country. */
const networks = {
  'slow 4G': { rttMs: 150, throughputKbps: 1638.4, cpuSlowdownMultiplier: 4 },
  desktop: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1 },
  ...(process.env.ALL_NETWORKS
    ? {
        broadband: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 4 },
        'very slow, 300 ms away': { rttMs: 300, throughputKbps: 700, cpuSlowdownMultiplier: 4 },
      }
    : {}),
};
/** A phone can look steady while a wide screen jumps, so both are measured. */
const DESKTOP = {
  formFactor: 'desktop',
  screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
};
const middle = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
const server = spawn('node', ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
const browser = await chromium.launch({ args: [`--remote-debugging-port=${DEBUG}`] });
const errors = [];
try {
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`http://localhost:${PORT}/`);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  for (const [network, throttling] of Object.entries(networks))
    for (const path of paths) {
      const all = [];
      for (let i = 0; i < runs; i++) {
        const { lhr } = await lighthouse(`http://localhost:${PORT}${path}`, {
          port: DEBUG,
          logLevel: 'error',
          throttling,
          ...(network === 'desktop' ? DESKTOP : {}),
          onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
        });
        const a = lhr.audits;
        all.push({
          performance: lhr.categories.performance.score * 100,
          lcp: a['largest-contentful-paint'].numericValue,
          cls: a['cumulative-layout-shift'].numericValue,
          tbt: a['total-blocking-time'].numericValue,
          accessibility: lhr.categories.accessibility.score * 100,
          practices: lhr.categories['best-practices'].score * 100,
          // Previews are noindex on purpose, so that one audit is left out.
          seo: lhr.categories.seo.auditRefs
            .filter((r) => r.id !== 'is-crawlable' && a[r.id].score !== null && a[r.id].score < 1)
            .map((r) => r.id),
        });
      }
      const m = Object.fromEntries(
        ['performance', 'lcp', 'cls', 'tbt', 'accessibility', 'practices'].map((k) => [
          k,
          middle(all.map((r) => r[k])),
        ]),
      );
      console.log(
        `${network} | ${path} | performance ${m.performance} | LCP ${(m.lcp / 1000).toFixed(2)} s | CLS ${m.cls.toFixed(3)} | blocking ${Math.round(m.tbt)} ms | accessibility ${m.accessibility} | best practices ${m.practices} | SEO problems: ${all[0].seo.join(', ') || 'none'}`,
      );
      if (network !== 'slow 4G' && network !== 'desktop') continue;
      const need = (ok, what) => {
        if (!ok) errors.push(`${path} on ${network}: ${what}`);
      };
      need(m.performance >= 95, `performance is ${m.performance}`);
      need(m.lcp <= 2000, `LCP is ${Math.round(m.lcp)} ms`);
      need(m.cls <= 0.05, `CLS is ${m.cls}`);
      need(m.tbt <= 200, `blocking time is ${Math.round(m.tbt)} ms`);
      need(m.accessibility === 100, `accessibility is ${m.accessibility}`);
      need(!all[0].seo.length, `SEO: ${all[0].seo.join(', ')}`);
    }
} finally {
  await browser.close();
  server.kill();
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
