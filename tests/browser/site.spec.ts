import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { drift, everything, fakePad, plug, runTest } from './fake-pad.ts';
import { pages } from '../../src/data/pages.ts';
import { Session } from '../../src/lib/engine/session.ts';
import { unpack, type Recording } from '../../src/lib/storage/recording.ts';
import { profiles, simulate } from '../../src/lib/sim/simulate.ts';

const widths = [320, 360, 390, 430, 600, 768, 820, 844, 1024, 1280, 1440, 1920, 2560];
const paths = pages.map((p) => p.path);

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

test('nothing on any page moves when the fonts arrive late', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium reports layout shifts');
  test.setTimeout(120_000);
  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [1350, 940],
    [1920, 1080],
  ] as const) {
    const context = await browser.newContext({ viewport: { width, height }, baseURL: 'http://localhost:4322' });
    await context.route('**/*.woff2', async (route) => {
      await new Promise((r) => setTimeout(r, 250));
      await route.continue();
    });
    await context.addInitScript(() => {
      const shifts = ((window as unknown as { shifts: number[] }).shifts = []) as number[];
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) shifts.push((e as unknown as { value: number }).value);
      }).observe({ type: 'layout-shift', buffered: true });
    });
    for (const path of paths) {
      const page = await context.newPage();
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(80);
      const total = await page.evaluate(() =>
        (window as unknown as { shifts: number[] }).shifts.reduce((a, b) => a + b, 0),
      );
      expect.soft(total, `${path} at ${width}px`).toBeLessThan(0.05);
      await page.close();
    }
    await context.close();
  }
});
test('the menu fits on one line on every phone from 360 pixels', async ({ page }) => {
  for (const width of [360, 375, 390, 412, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const tops = await page
      .locator('.site-header nav a')
      .evaluateAll((l) => l.map((a) => a.getBoundingClientRect().top));
    expect(new Set(tops.map(Math.round)).size, `${width}px`).toBe(1);
  }
});
test('answers at the addresses that search engines and programs ask for', async ({ request }) => {
  for (const [path, type, part] of [
    ['/ads.txt', 'text/plain', 'google.com, pub-2801570923331123, DIRECT, f08c47fec0942fa0'],
    ['/robots.txt', 'text/plain', 'Sitemap: https://bracketsight.com/sitemap.xml'],
    ['/sitemap.xml', 'application/xml', '<loc>https://bracketsight.com/stick-drift-test/</loc>'],
    ['/sitemap.txt', 'text/plain', 'https://bracketsight.com/stick-drift-test/'],
    ['/llms.txt', 'text/plain', '# BracketSight'],
    ['/.well-known/security.txt', 'text/plain', 'Contact: mailto:info@bracketsight.com'],
    ['/site.webmanifest', 'application/manifest+json', '"icons"'],
    ['/favicon.ico', 'image/', ''],
    ['/apple-touch-icon.png', 'image/png', ''],
  ] as const) {
    const r = await request.get(path);
    expect(r.status(), path).toBe(200);
    expect(r.headers()['content-type'], path).toContain(type);
    if (part) expect(await r.text(), path).toContain(part);
  }
  for (const guess of ['/sitemap', '/sitemap_index.xml', '/sitemap-index.xml']) {
    const r = await request.get(guess, { maxRedirects: 0 });
    expect([r.status(), r.headers()['location']], guess).toEqual([301, '/sitemap.xml']);
  }
  // Addresses of the earlier site: one step to the page that replaced them, or 404 when nothing did.
  for (const from of ['/privacy', '/privacy/']) {
    const r = await request.get(from, { maxRedirects: 0 });
    expect([r.status(), r.headers()['location']], from).toEqual([301, '/privacy-policy/']);
  }
  for (const gone of ['/loans', '/paycheck/occupations', '/property/counties/nj/bergen'])
    expect((await request.get(gone, { maxRedirects: 0 })).status(), gone).toBe(404);
});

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
    // The real number of buttons, with plain labels.
    await page.evaluate(() => {
      window.pad!.buttons = Array.from({ length: 12 }, (_, i) => ({ pressed: i === 3, value: 0 }));
    });
    await expect(page.locator('[data-seen]')).toHaveText('1/12');
    await expect(page.locator('[data-last]')).toHaveText('Last: Button 4');
    await expect(page.getByRole('button', { name: 'Start full test' })).toHaveCount(0);
  });
  test('a real controller interrupts the example', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try a simulated example' }).click();
    await plug(page);
    await expect(page.getByRole('button', { name: 'Start full test' })).toBeVisible();
  });
  for (const [name, text] of [
    ['healthy', 'No offset seen in this position'],
    ['offset', 'Offset seen on both sticks'],
  ] as const) {
    test(`quick check reports a ${name} controller without calling it healthy`, async ({ page }) => {
      await page.goto('/');
      await runTest(page, profiles[name], [{ kind: 'quick' }], 'Start quick check');
      const result = page.getByRole('region', { name: 'Test result' });
      await expect(result.getByRole('heading', { level: 2 })).toHaveText(text);
      await expect(result).not.toContainText('looks healthy');
      await expect(page.getByRole('button', { name: 'Start full test' })).toBeVisible();
    });
  }
  test('shows two controllers and lets the person choose, but never during a test', async ({ page }) => {
    await page.goto('/');
    await plug(page);
    await expect(page.getByRole('status')).toContainText('Controller connected');
    const second = (pressed: boolean) =>
      page.evaluate((down) => {
        const first = window.pad!;
        const buttons = Array.from({ length: 17 }, () => ({ pressed: down, value: +down }));
        Object.defineProperty(navigator, 'getGamepads', {
          configurable: true,
          value: () => [first, { ...first, id: 'Second pad', index: 1, axes: [0.5, 0, 0, 0], buttons }],
        });
      }, pressed);
    await second(false);
    const which = page.getByRole('group', { name: 'Which controller do you want to test?' });
    await expect(which.getByRole('button', { name: '1: Test pad' })).toHaveAttribute('aria-pressed', 'true');
    await which.getByRole('button', { name: '2: Second pad' }).click();
    await expect(page.locator('[data-x]').first()).toHaveText('0.50');
    await expect(page.locator('[data-source-detail]')).toHaveText('Controller 2: Second pad');
    await which.getByRole('button', { name: '1: Test pad' }).click();
    // Pressing a button on the other one chooses it too.
    await second(true);
    await expect(page.locator('[data-source-detail]')).toHaveText('Controller 2: Second pad');
  });
  test('a second controller cannot join a test that is running', async ({ page }) => {
    await page.goto('/');
    await plug(page);
    await page.getByRole('button', { name: 'Start full test' }).click();
    await page.evaluate(() => {
      const first = window.pad!;
      const buttons = Array.from({ length: 17 }, () => ({ pressed: true, value: 1 }));
      Object.defineProperty(navigator, 'getGamepads', { value: () => [first, { ...first, index: 1, buttons }] });
    });
    await page.waitForTimeout(200);
    await expect(page.locator('[data-source-detail]')).toHaveText('Controller 1: Test pad');
    await expect(page.locator('[data-step]')).toContainText('Step 1 of 5');
  });
  test('helps when no controller is seen, and checks again on request', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Controller not detected?' }).click();
    const help = page.getByRole('region', { name: 'Find my controller' });
    await expect(help).toContainText('it does not see one yet');
    await help.getByRole('button', { name: 'Check again' }).click();
    await expect(help).toContainText('Checked at');
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
    await plug(page);
    await expect(help).toBeHidden();
  });
  test('time in the background never counts, and the same direction starts again', async ({ page }) => {
    await page.goto('/stick-drift-test/');
    await runTest(page, profiles.healthy, drift.slice(0, 1), 'Start full test');
    // Another test, interrupted while it records.
    await page.getByRole('button', { name: 'End test' }).click();
    await page.getByRole('button', { name: 'Start full test' }).click();
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.clock.runFor(100);
    await expect(page.getByRole('status')).toContainText('The page was in the background');
    await expect(page.locator('[data-count]')).toHaveText('Direction 1 of 8');
  });
  for (const [name, text] of [
    ['healthy', 'Both sticks settle near the center'],
    ['offset', 'A stick needs a closer look'],
    ['unstable', 'A stick does not settle in one place'],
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
    await page.goto('/#record');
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
    await page.getByRole('button', { name: 'Start full test' }).click();
    await expect(page.locator('[data-step]')).toHaveText('Step 1 of 2: left stick, release test');
    await page.getByRole('button', { name: 'Skip step' }).click();
    await expect(page.locator('[data-step]')).toContainText('Step 2 of 2');
    await page.getByRole('button', { name: 'Skip step' }).click();
    await expect(page.getByRole('heading', { name: 'The test is incomplete' })).toBeVisible();
    await page.getByRole('button', { name: 'Test again' }).click();
    await page.getByRole('button', { name: 'End test' }).click();
    await expect(page.getByRole('region', { name: 'Test result' })).toBeHidden();
  });
  test('on a phone the instruction and the dial are both visible during the test', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/');
    await plug(page);
    await page.getByRole('button', { name: 'Start full test' }).click();
    await expect(page.getByText('Push up, then let go')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.tool-dial')).toBeInViewport({ ratio: 0.99 });
    const dial = (await page.locator('.tool-dial').boundingBox())!;
    const bar = (await page.locator('.tool-action').boundingBox())!;
    expect(dial.y + dial.height).toBeLessThanOrEqual(bar.y + 1);
  });
  test('on a phone the button bar never covers the live numbers during a test', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await plug(page);
    await page.getByRole('button', { name: 'Start full test' }).click();
    await expect(page.getByRole('button', { name: 'End test' })).toBeVisible();
    const numbers = (await page.locator('[data-distance]').first().boundingBox())!;
    const bar = (await page.locator('.tool-action').boundingBox())!;
    expect(numbers.y + numbers.height).toBeLessThanOrEqual(bar.y);
  });
  test('the buttons keep their places from step to step', async ({ page }) => {
    await page.goto('/');
    await plug(page);
    await page.getByRole('button', { name: 'Start full test' }).click();
    for (const step of [1, 2, 3, 4]) {
      await expect(page.locator('[data-step]')).toContainText(`Step ${step} of 5`);
      await expect(page.locator('[data-second]')).toHaveText('Skip step');
      await expect(page.locator('[data-third]')).toHaveText('End test');
      await page.locator('[data-second]').click();
    }
    await expect(page.locator('[data-second]')).toBeHidden();
    await expect(page.locator('[data-third]')).toHaveText('End test');
  });
  test('a cable pulled during the test gives no result', async ({ page }) => {
    await page.goto('/');
    await plug(page);
    await page.getByRole('button', { name: 'Start full test' }).click();
    await expect(page.locator('[data-step]')).toBeVisible();
    await page.evaluate(() => {
      window.pad = null;
    });
    await expect(page.getByRole('status')).toContainText('has no result');
    await expect(page.getByRole('region', { name: 'Test result' })).toBeHidden();
  });
});

test('shows no number until its source is clear', async ({ page }) => {
  await fakePad(page);
  await page.goto('/');
  const numbers = page.locator('[data-distance], [data-seen]');
  await expect(numbers).toHaveText(['—', '—', '—']);
  await expect(page.locator('[data-source]')).toHaveText('Waiting for input');
  await page.getByRole('button', { name: 'Try a simulated example' }).click();
  await expect(page.locator('[data-source]')).toHaveText('Simulated example');
  await expect(numbers.first()).not.toHaveText('—');
  await page.getByRole('button', { name: 'Skip to the result' }).click();
  await expect(page.getByRole('region', { name: 'Test result' })).toContainText('not from yours');
  await expect(page.getByRole('button', { name: 'Copy a link to this result' })).toHaveCount(0);
  // A real controller clears everything that was simulated.
  await plug(page);
  await expect(page.locator('[data-source]')).toHaveText('Live');
  await expect(page.locator('[data-source-detail]')).toHaveText('Controller 1: Test pad');
  await expect(page.locator('[data-distance]')).toHaveText(['0.00', '0.00']);
  await expect(page.getByRole('region', { name: 'Test result' })).toBeHidden();
});
test('the buttons stay where they are while the instructions change', async ({ page }) => {
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.getByRole('button', { name: 'Try a simulated example' }).click();
    await expect(page.locator('[data-step]')).toBeVisible();
    // Every instruction of the test is put in place, without waiting for the example to reach it.
    const places = await page.evaluate(() => {
      const top = (s: string) => document.querySelector(s)!.getBoundingClientRect().top;
      const title = document.querySelector('[data-title]')!;
      return [
        'Hands off',
        'Push up, then let go',
        'Push down and right, then let go',
        'Circle clockwise, slowly',
        'Circle counterclockwise, slowly',
        'Keep circling, a little slower',
        'Press Right stick click',
        'Pull Right trigger all the way',
      ].map((words) => {
        title.textContent = words;
        return Math.round(top('[data-action]') - top('.stage'));
      });
    });
    expect(new Set(places).size, `${width}px: ${places.join(', ')}`).toBe(1);
  }
});
test('a double-click on a button never presses the one that takes its place', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try a simulated example' }).click();
  await page.getByRole('button', { name: 'Skip to the result' }).dblclick();
  await expect(page.getByRole('region', { name: 'Test result' })).toContainText('not from yours');
  await expect(page.getByRole('button', { name: 'Play it again' })).toBeVisible();
});
test('leaving the example brings back the empty start', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try a simulated example' }).click();
  await page.getByRole('button', { name: 'Exit the example' }).click();
  await expect(page.locator('[data-distance]')).toHaveText(['—', '—']);
  await expect(page.getByRole('status')).toContainText('Connect by USB or Bluetooth');
});
test('the connection step comes before the drawing on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const card = (await page.getByText('Connect by USB or Bluetooth').boundingBox())!;
  const drawing = (await page.locator('.tool-dial').boundingBox())!;
  expect(card.y + card.height).toBeLessThan(drawing.y);
  await expect(page.getByRole('button', { name: 'Controller not detected?' })).toBeInViewport({ ratio: 1 });
});
test('on a laptop the numbers are on the first screen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ['/', '/stick-drift-test/', '/xbox-controller-test/', '/ps5-controller-test/']) {
    await page.goto(path);
    await expect(page.locator('[data-distance]').first()).toBeInViewport({ ratio: 1 });
  }
});
test('the example runs the real test and is labelled as simulated', async ({ page }) => {
  await page.goto('/stick-drift-test/');
  await page.getByRole('button', { name: 'Try a simulated example' }).click();
  await expect(page.locator('[data-step]')).toContainText('Simulated example');
  await expect(page.getByRole('status')).toContainText('still rests 0.09', { timeout: 15_000 });
  await expect(page.getByRole('region', { name: 'Test result' })).toContainText('Simulated example');
});
test('the example can be skipped to its result', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try a simulated example' }).click();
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
  await expect(page.locator('[data-source]')).toHaveText('Simulated example');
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
  await page.getByRole('button', { name: 'Try a simulated example' }).click();
  await expect(page.getByRole('button', { name: 'Play it again' })).toBeVisible({ timeout: 500 });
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
  await page.getByRole('button', { name: 'Try a simulated example' }).click();
  await page.getByRole('button', { name: 'Skip to the result' }).click();
  await expect(page.getByRole('button', { name: 'Play it again' })).toBeVisible();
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
  for (const path of pages.filter((p) => p.kind !== 'trust' || p.path === '/about/').map((p) => p.path)) {
    await page.goto(path);
    const small = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          'button, .button, nav a, .logo, summary, select, input:not([type=radio], [type=checkbox]), fieldset label, .checklist label',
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
