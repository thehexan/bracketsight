import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { expect, test } from '@playwright/test';
import { everything, fakePad, plug, runTest } from './fake-pad.ts';
import { pages } from '../../src/data/pages.ts';
import { profiles } from '../../src/lib/sim/simulate.ts';

const XBOX = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)';

test.describe('the Xbox page', () => {
  test.beforeEach(async ({ page }) => fakePad(page));

  test('draws an Xbox layout and names its buttons', async ({ page }) => {
    await page.goto('/xbox-controller-test/');
    await expect(page.locator('[data-pad] .letter')).toHaveText(['Y', 'B', 'A', 'X']);
    // The left stick sits higher than the right one.
    const [left, right] = await page
      .locator('[data-dial]')
      .evaluateAll((d) => d.map((e) => e.getBoundingClientRect().y));
    expect(left!).toBeLessThan(right! - 20);
    await plug(page, 'standard', XBOX);
    await expect(page.getByRole('status')).toContainText('Controller connected');
    await page.getByRole('button', { name: 'Start full test' }).click();
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Skip step' }).click();
    await expect(page.getByRole('list', { name: 'Buttons' }).getByRole('listitem').first()).toHaveText('A');
    await expect(page.getByRole('list', { name: 'Buttons' })).toContainText('Left bumper');
  });

  test('looks closely at the stick that is being tested', async ({ page }) => {
    await page.goto('/xbox-controller-test/');
    await plug(page, 'standard', XBOX);
    await page.getByRole('button', { name: 'Start full test' }).click();
    const box = () => page.locator('[data-pad]').getAttribute('viewBox');
    await expect.poll(async () => Number((await box())!.split(' ')[2])).toBe(340);
    const [x, y, w, h] = (await box())!.split(' ').map(Number);
    expect([x! + w! / 2, y! + h! / 2].map(Math.round)).toEqual([235, 245]);
  });

  test('gives a full result', async ({ page }) => {
    await page.goto('/xbox-controller-test/');
    await runTest(page, profiles.short, everything);
    await expect(page.getByRole('region', { name: 'Test result' })).toContainText('Falls short of the edge in places');
  });
});

const ports: Record<string, number> = { chromium: 4331, firefox: 4332, webkit: 4333 };
test('a page that was opened once works after the server is gone', async ({ page, browserName }) => {
  // Its own server, really shut down. Pretending to be offline does not reach service workers in every browser.
  const origin = `http://localhost:${ports[browserName]}`;
  const server = spawn('node', ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(ports[browserName]) } });
  try {
    await expect
      .poll(() =>
        fetch(origin).then(
          (r) => r.status,
          () => 0,
        ),
      )
      .toBe(200);
    await page.goto(`${origin}/stick-drift-test/`);
    const kept = () =>
      page.evaluate(async () => {
        if (!(await caches.has('bs-pages'))) return [];
        return (await (await caches.open('bs-pages')).keys()).map((r) => new URL(r.url).pathname);
      });
    await expect.poll(kept).toEqual(expect.arrayContaining(['/offline/', '/stick-drift-test/', '/theme.js']));
    await expect.poll(async () => (await kept()).filter((p) => /_astro.*\.js$/.test(p)).length).toBeGreaterThan(1);
  } finally {
    const gone = once(server, 'exit');
    server.kill();
    await gone;
  }
  await page.reload();
  await page.getByRole('button', { name: 'Try a simulated example' }).click();
  await page.getByRole('button', { name: 'Skip to the result' }).click();
  await expect(page.getByRole('region', { name: 'Test result' })).toContainText('Rests off center');
  // A page that was never opened gets an explanation, not a browser error.
  await page.goto(`${origin}/about/`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You are offline');
});

test('each tool and guide has its own sharing picture and says what it is to search engines', async ({
  page,
  request,
}) => {
  const pictures = new Set<string>();
  const own = pages.filter((p) => p.kind === 'tool' || p.kind === 'guide');
  for (const { path, kind } of own) {
    await page.goto(path);
    const image = (await page.locator('meta[property="og:image"]').getAttribute('content'))!;
    pictures.add(image);
    expect((await request.get(new URL(image).pathname)).status()).toBe(200);
    const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
    expect(data['@graph'].map((n: { '@type': string }) => n['@type'])).toContain(
      kind === 'tool' ? 'WebApplication' : 'TechArticle',
    );
  }
  expect(pictures.size).toBe(own.length);
});

test('the private build loads no ad script, and saved results keep the strict policy', async ({ page, request }) => {
  await page.goto('/stick-drift-test/');
  await expect(page.locator('script[src*="googlesyndication"], [data-ad]')).toHaveCount(0);
  expect(await (await request.get('/ads.txt')).text()).toContain('pub-2801570923331123, DIRECT');
  const policy = async (path: string) => (await request.get(path)).headers()['content-security-policy'];
  expect(await policy('/')).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval' https:");
  expect(await policy('/report/')).toContain("script-src 'self';");
});
