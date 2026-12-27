import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { drift, everything, fakePad, plug, runTest } from './fake-pad.ts';
import { Session } from '../../src/lib/engine/session.ts';
import { unpack, type Recording } from '../../src/lib/storage/recording.ts';
import { profiles, simulate } from '../../src/lib/sim/simulate.ts';

const widths = [320, 360, 390, 430, 600, 768, 820, 844, 1024, 1280, 1440, 1920, 2560];
const paths = [
  '/',
  '/stick-drift-test/',
  '/fix-stick-drift/',
  '/xbox-controller-test/',
  '/controller-vibration-test/',
  '/report/',
  '/about/',
  '/how-we-test/',
  '/contact/',
  '/privacy-policy/',
  '/cookie-policy/',
  '/terms/',
  '/disclaimer/',
  '/affiliate-disclosure/',
  '/accessibility/',
  '/licenses/',
  '/offline/',
  '/404/',
];

for (const path of paths) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${path} passes accessibility checks in ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
    });
  }
  test(`${path} never scrolls sideways`, async ({ page }) => {
    await page.goto(path);
    for (const width of widths) {
      await page.setViewportSize({ width, height: width === 844 ? 390 : 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
    }
  });
}

const move = (page: Page, axes: number[]) =>
  page.evaluate((a) => {
    window.pad!.axes = a;
  }, axes);

test.describe('with a fake controller', () => {
  test.beforeEach(async ({ page }) => {
    await fakePad(page);
  });

  test('follows both sticks and handles a disconnect', async ({ page }) => {
    await page.goto('/');
    await plug(page);
    await expect(page.getByRole('status')).toContainText('Controller connected');
    await move(page, [0.6, -0.8, 0, 0.3]);
    // Both sticks show their numbers at once, on every screen size.
    await expect(page.locator('[data-distance]')).toHaveText(['1.00', '0.30']);
    await expect(page.locator('[data-y]').first()).toHaveText('\u22120.80');
    await expect(page.locator('[data-cap]').first()).toHaveAttribute('transform', 'translate(24 -32)');
    await page.evaluate(() => {
      window.pad = null;
    });
    await expect(page.getByRole('status')).toContainText('Controller disconnected');
    await plug(page);
    await expect(page.getByRole('status')).toContainText('Controller connected');
  });
  test('does not guess names or offer the guided test for an unknown layout', async ({ page }) => {
    await page.goto('/');
    await plug(page, '');
    await expect(page.getByRole('status')).toContainText('unknown layout');
    await expect(page.getByText('Axes 1 and 2')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start the full test' })).toHaveCount(0);
  });
  test('a real controller interrupts the example', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Play the example' }).click();
    await plug(page);
    await expect(page.getByRole('button', { name: 'Start the full test' })).toBeVisible();
  });
  for (const [name, text] of [
    ['healthy', 'No offset seen in this position'],
    ['offset', 'Offset seen on both sticks'],
  ] as const) {
    test(`quick check reports a ${name} controller without calling it healthy`, async ({ page }) => {
      await page.goto('/');
      await runTest(page, profiles[name], [{ kind: 'quick' }], 'Start the quick check');
      const result = page.getByRole('region', { name: 'Test result' });
      await expect(result.getByRole('heading', { level: 2 })).toHaveText(text);
      await expect(result).not.toContainText('looks healthy');
      await expect(page.getByRole('button', { name: 'Start the full test' })).toBeVisible();
    });
  }
  test('switches to a second controller when it is used', async ({ page }) => {
    await page.goto('/');
    await plug(page);
    await expect(page.getByRole('status')).toContainText('Controller connected');
    await page.evaluate(() => {
      const first = window.pad!;
      const pressed = Array.from({ length: 17 }, () => ({ pressed: true, value: 1 }));
      Object.defineProperty(navigator, 'getGamepads', {
        value: () => [first, { ...first, index: 1, axes: [0.5, 0, 0, 0], buttons: pressed }],
      });
    });
    await expect(page.locator('[data-x]').first()).toHaveText('0.50');
  });
  for (const [name, text] of [
    ['healthy', 'Both sticks look healthy'],
    ['offset', 'A stick needs a closer look'],
    ['unstable', 'A stick likely has dirt or wear'],
  ] as const) {
    test(`drift test reports a ${name} controller`, async ({ page }) => {
      await page.goto('/stick-drift-test/');
      await runTest(page, profiles[name], drift);
      const result = page.getByRole('region', { name: 'Test result' });
      await expect(result.getByRole('heading', { level: 2 })).toHaveText(text);
      await expect(page.getByRole('status')).toContainText(text);
    });
  }
  test('full test covers sticks, range, buttons and triggers, and can be recorded', async ({ page }) => {
    await page.goto('/');
    await runTest(page, profiles.short, everything);
    await page.clock.resume(); // The accessibility checker needs running timers.
    const result = page.getByRole('region', { name: 'Test result' });
    await expect(result).toContainText('Falls short of the edge in places');
    await expect(result).toContainText('Every button was pressed and let go');
    await expect(result).toContainText('L2');
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
    for (const width of widths) {
      await page.setViewportSize({ width, height: width === 844 ? 390 : 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await page.getByText('Recording tool').click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save recording' }).click();
    const recording = JSON.parse(readFileSync(await (await download).path(), 'utf8')) as Recording;
    expect(recording.sampleRate).toBeGreaterThan(55);
    expect(recording.sampleRate).toBeLessThan(65);
    const replay = new Session(recording.stages);
    recording.frames.forEach((f) => replay.feed(unpack(f)));
    expect(replay.result.sticks.map((s) => [s.rest?.verdict, s.range?.verdict])).toEqual([
      ['healthy', 'short'],
      ['healthy', 'short'],
    ]);
  });
  test('an unclear result asks for a repeat, then admits the cause is unclear', async ({ page }) => {
    await page.goto('/stick-drift-test/');
    await runTest(page, profiles.jumpy, drift);
    const result = page.getByRole('region', { name: 'Test result' });
    await expect(result).toContainText('Run the test again');
    await expect(result).not.toContainText('cause is unclear');
    await expect(page.getByRole('button', { name: 'Test again' })).toBeVisible();
    // Start the button and the simulated stick together, so neither runs ahead.
    await page.locator('[data-action]').evaluate((b: HTMLButtonElement) => {
      window.startedAt = performance.now();
      b.click();
    });
    await page.clock.runFor(simulate(profiles.jumpy, drift).length * (1000 / 60) + 500);
    await expect(result).toContainText('the cause is unclear');
    await expect(result.getByRole('table', { name: 'Measurements' }).getByRole('row', { name: /Spikes/ })).toHaveCount(
      2,
    );
  });
  test('skipped steps give no verdict, and stopping keeps nothing', async ({ page }) => {
    await page.goto('/stick-drift-test/');
    await plug(page);
    await page.getByRole('button', { name: 'Start the full test' }).click();
    await expect(page.locator('[data-step]')).toHaveText('Step 1 of 2: left stick, at rest');
    await page.getByRole('button', { name: 'Skip this step' }).click();
    await expect(page.locator('[data-step]')).toContainText('Step 2 of 2');
    await page.getByRole('button', { name: 'Skip this step' }).click();
    await expect(page.getByRole('heading', { name: 'The test is incomplete' })).toBeVisible();
    await page.getByRole('button', { name: 'Test again' }).click();
    await page.getByRole('button', { name: 'Stop the test' }).click();
    await expect(page.getByRole('region', { name: 'Test result' })).toBeHidden();
  });
  test('on a phone the instruction and the dial are both visible during the test', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/');
    await plug(page);
    await page.getByRole('button', { name: 'Start the full test' }).click();
    await expect(page.getByText('Push up, then let go')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.tool-dial')).toBeInViewport({ ratio: 0.99 });
    const dial = (await page.locator('.tool-dial').boundingBox())!;
    const bar = (await page.locator('.tool-action').boundingBox())!;
    expect(dial.y + dial.height).toBeLessThanOrEqual(bar.y + 1);
  });
  test('on a phone the button bar never covers the live numbers', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await plug(page);
    await page.locator('.tool-dial').evaluate((e) => e.scrollIntoView({ block: 'start', behavior: 'instant' }));
    const numbers = (await page.locator('[data-distance]').first().boundingBox())!;
    const bar = (await page.locator('.tool-action').boundingBox())!;
    expect(numbers.y + numbers.height).toBeLessThanOrEqual(bar.y);
  });
  test('a cable pulled during the test gives no result', async ({ page }) => {
    await page.goto('/');
    await plug(page);
    await page.getByRole('button', { name: 'Start the full test' }).click();
    await expect(page.locator('[data-step]')).toBeVisible();
    await page.evaluate(() => {
      window.pad = null;
    });
    await expect(page.getByRole('status')).toContainText('has no result');
    await expect(page.getByRole('region', { name: 'Test result' })).toBeHidden();
  });
});

test('the example runs the real test and is labelled as simulated', async ({ page }) => {
  await page.goto('/stick-drift-test/');
  await page.getByRole('button', { name: 'Play the example' }).click();
  await expect(page.locator('[data-step]')).toContainText('Simulated example');
  await expect(page.getByRole('status')).toContainText('still rests 0.09', { timeout: 15_000 });
  await expect(page.getByRole('region', { name: 'Test result' })).toContainText('Simulated example');
});
test('the example can be skipped to its result', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Play the example' }).click();
  await page.getByRole('button', { name: 'Skip to the result' }).click();
  await expect(page.getByRole('region', { name: 'Test result' })).toContainText('Rests off center, but steadily');
});
test('a stick on the drawing can be moved by hand, and the worn one does not come back', async ({ page }) => {
  await page.goto('/');
  const left = page.getByRole('application', { name: /Left stick/ });
  await left.focus();
  await page.keyboard.down('ArrowRight');
  await expect(page.locator('[data-distance]').first()).toHaveText('1.00');
  await page.keyboard.up('ArrowRight');
  await expect(page.locator('[data-distance]').first()).toHaveText('0.09');
  await expect(page.getByRole('status')).toContainText('this simulated stick still rests 0.09');
  const box = (await page.getByRole('application', { name: /Right stick/ }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width, box.y + box.height / 2);
  await expect(page.locator('[data-distance]').nth(1)).toHaveText('1.00');
  await page.mouse.up();
  await expect(page.locator('[data-distance]').nth(1)).toHaveText('0.01');
});
test('reduced motion skips the animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Play the example' }).click();
  await expect(page.getByRole('button', { name: 'Play the example again' })).toBeVisible({ timeout: 500 });
});
test('explains a browser without controller support', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'getGamepads', { value: undefined }));
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('cannot read controllers');
});
test('remembers the theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
test('makes no request to another site', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost:4322')) outside.push(r.url());
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  expect(outside).toEqual([]);
});
test('works under the security headers without console errors', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  page.on('pageerror', (e) => problems.push(e.message));
  const response = await page.goto('/', { waitUntil: 'networkidle' });
  expect(response!.headers()['content-security-policy']).toContain("default-src 'self'");
  await page.getByRole('button', { name: 'Play the example' }).click();
  await page.getByRole('button', { name: 'Skip to the result' }).click();
  await expect(page.getByRole('button', { name: 'Play the example again' })).toBeVisible();
  expect(problems).toEqual([]);
});
test('files are cached for a year and pages are not', async ({ page, request }) => {
  await page.goto('/');
  const font = await page.locator('link[rel=preload]').first().getAttribute('href');
  expect((await request.get(font!)).headers()['cache-control']).toContain('immutable');
  expect((await request.get('/')).headers()['cache-control']).toContain('must-revalidate');
  expect((await request.get('/no-such-page/')).status()).toBe(404);
});
test('works with storage blocked and with JavaScript off', async ({ browser }) => {
  const blocked = await browser.newPage();
  await blocked.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
    }),
  );
  await blocked.goto('http://localhost:4322/');
  await blocked.getByRole('button', { name: /theme/ }).click();
  await expect(blocked.locator('html')).toHaveAttribute('data-theme', /dark|light/);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto('http://localhost:4322/');
  await expect(plain.locator('noscript p')).toBeVisible();
  await context.close();
  await blocked.close();
});
test('every control is at least 44 pixels tall, and large text still fits', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const path of [
    '/',
    '/stick-drift-test/',
    '/fix-stick-drift/',
    '/controller-vibration-test/',
    '/report/',
    '/about/',
  ]) {
    await page.goto(path);
    const small = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          'button, .button, nav a, .logo, summary, select, input:not([type=radio]), fieldset label',
        ),
      ]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.height > 0 && r.height < 44;
        })
        .map((e) => e.textContent),
    );
    expect(small).toEqual([]);
    await page.evaluate(() => {
      document.body.style.fontSize = '34px';
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});
