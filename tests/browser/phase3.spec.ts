import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { again, drift, everything, fakePad, plug, runTest } from './fake-pad.ts';
import { Session } from '../../src/lib/engine/session.ts';
import { encode, type Saved } from '../../src/lib/storage/share.ts';
import { profiles, simulate, type Profile } from '../../src/lib/sim/simulate.ts';

const widths = [320, 360, 390, 430, 600, 768, 820, 844, 1024, 1280, 1440, 1920, 2560];
const fits = async (page: Page) => {
  for (const width of widths) {
    await page.setViewportSize({ width, height: width === 844 ? 390 : 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
  }
};
const clean = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
};
const measured = (p: Profile): Saved => {
  const s = new Session(everything);
  simulate(p, everything).forEach((f) => s.feed(f));
  return {
    at: Math.floor(Date.now() / 60000) * 60000,
    engine: s.result.engine,
    maker: 'PlayStation',
    action: '',
    sticks: s.result.sticks,
  };
};
const result = (page: Page) => page.getByRole('region', { name: 'Test result' });

test.describe('test, fix, prove', () => {
  test.beforeEach(async ({ page }) => {
    await fakePad(page);
  });

  test('a second test is compared with the first, and the link opens the same report', async ({
    page,
    browser,
    browserName,
  }) => {
    test.setTimeout(60_000);
    await page.goto('/stick-drift-test/');
    await runTest(page, profiles.offset, drift);
    await expect(result(page)).toContainText('This result is saved in this browser');
    await expect(result(page).getByRole('link', { name: 'Find the right fix' })).toBeVisible();
    await expect(result(page).locator('.plot')).toHaveCount(2);

    await again(page, profiles.healthy, drift, 'Test again');
    await expect(result(page)).toContainText('It reads better on the second run');
    await expect(result(page).getByRole('row', { name: /Offset.*Improved/ })).toHaveCount(2);
    await page.getByLabel('What did you do in between?').selectOption('Cleaned');
    await expect(result(page)).toContainText('Done in between: cleaned');
    // No next step is pushed on a healthy stick.
    await expect(result(page).getByRole('link', { name: 'Find the right fix' })).toHaveCount(0);

    await page.clock.resume();
    await clean(page);
    await fits(page);

    // A different connection is said before the difference is explained.
    await expect(result(page)).not.toContainText('Setup changed');

    // What the link shows can be read before it is copied.
    await page.getByText('What does the link show?').click();
    await expect(page.getByRole('row', { name: /Before: maker PlayStation/ })).toBeVisible();
    await expect(result(page)).toContainText('It leaves out the controller’s full name');

    // A browser that refuses the clipboard still hands over the link.
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('no')) },
      }),
    );
    await page.getByRole('button', { name: 'Copy a link to this result' }).click();
    const url = await page.getByLabel('Link to this result').inputValue();
    expect(url).not.toMatch(/054c|Test%20pad/);

    const other = await (await browser.newContext()).newPage();
    const asked: string[] = [];
    other.on('request', (r) => asked.push(r.url()));
    await other.goto(url);
    await expect(other.getByRole('heading', { level: 1 })).toHaveText('Before and after report');
    await expect(other.locator('main')).toContainText('not independently verified');
    await expect(other.locator('main')).toContainText('It reads better on the second run');
    if (browserName !== 'firefox')
      expect(asked.some((u) => new URL(u).pathname + new URL(u).search !== new URL(u).pathname)).toBe(false);
    await clean(other);
    await fits(other);
    await other.context().close();
  });

  test('says when the setup changed between two tests', async ({ page }) => {
    await page.goto('/stick-drift-test/');
    await runTest(page, profiles.offset, drift);
    await page.getByLabel('How is it connected?').selectOption('USB');
    await page.getByLabel('Your name for it').fill('Blue one');
    await page.getByLabel('Your name for it').blur();
    await again(page, profiles.healthy, drift, 'Test again');
    await expect(result(page)).toContainText('It reads better on the second run');
    await page.getByLabel('How is it connected?').selectOption('Bluetooth');
    await expect(result(page)).toContainText('The connection was USB and is now Bluetooth.');
    // The name stays on this device.
    await page.getByText('What does the link show?').click();
    await expect(page.getByRole('table', { name: 'In the link' })).not.toContainText('Blue one');
  });

  test('one direction can be repeated, and a release can be replayed', async ({ page }) => {
    await page.goto('/stick-drift-test/');
    await runTest(page, profiles.bouncy, drift);
    const replay = page.locator('.replay').first();
    await expect(replay).toContainText(/swung 0\.2\d past its resting place/);
    await replay.getByLabel('Try a deadzone').fill('0.4');
    await expect(replay).toContainText('would hide everything after this release');
    await replay.getByLabel('Try a deadzone').fill('0.05');
    await expect(replay).toContainText('is too small to hide this release');
    await page.getByRole('button', { name: 'Test again' }).click();
    await page.clock.runFor(100);
    await page.getByRole('button', { name: 'Repeat direction' }).click();
    await page.clock.runFor(100);
    await expect(page.locator('[data-count]')).toContainText('of 8');
  });

  test('saved tests can be opened, compared and deleted', async ({ page }) => {
    await page.goto('/stick-drift-test/');
    await runTest(page, profiles.unstable, drift);
    await expect(result(page)).toContainText('This result is saved');
    await page.clock.resume();
    await page.goto('/report/');
    await expect(page.getByRole('heading', { name: 'Left stick does not settle' })).toBeVisible();
    const numbers = page.getByRole('table', { name: 'Measurements' }).first();
    for (const row of ['Offset', 'Scatter', 'Jitter', 'Spikes'])
      await expect(numbers.getByRole('row', { name: new RegExp(row) })).toBeVisible();
    await clean(page);
    await page.getByRole('button', { name: 'Delete my data' }).click();
    await expect(page.getByRole('button', { name: /cannot be undone/ })).toBeVisible();
    await page.getByRole('button', { name: /cannot be undone/ }).click();
    await expect(page.locator('main')).toContainText('There are no saved tests yet');
    await page.reload();
    await expect(page.locator('main')).toContainText('There are no saved tests yet');
  });

  test('a saved full test keeps every measurement, and names never repeat', async ({ page }) => {
    await page.goto('/');
    await runTest(page, profiles.healthy, everything);
    await expect(result(page)).toContainText('This result is saved');
    await again(page, profiles.healthy, everything, 'Test again');
    await expect(result(page).getByLabel('Compare with')).toBeVisible();
    await page.clock.resume();
    await page.goto('/report/');
    for (const row of ['Suggested deadzone', 'Shortest reach', 'Longest reach', 'Difference from a circle', 'L2'])
      await expect(page.getByRole('row', { name: new RegExp(row) }).first()).toBeVisible();
    await expect(page.getByText('Every button was pressed and let go')).toBeVisible();
    const names = await page.locator('.fields select').first().locator('option').allTextContents();
    expect(names).toHaveLength(2);
    expect(new Set(names).size).toBe(2);
    await clean(page);
  });

  test('a refresh does not lose finished steps', async ({ page }) => {
    await page.goto('/stick-drift-test/');
    await plug(page);
    await page.getByRole('button', { name: 'Start full test' }).click();
    await page.getByRole('button', { name: 'Skip step' }).click();
    await expect(page.locator('[data-step]')).toContainText('Step 2 of 2');
    await page.waitForTimeout(200);
    await page.reload();
    await plug(page);
    await expect(page.getByRole('status')).toContainText('You have an unfinished test');
    await page.getByRole('button', { name: 'Continue the test' }).click();
    await expect(page.locator('[data-step]')).toContainText('Step 2 of 2');
    await page.getByRole('button', { name: 'End test' }).click();
    await page.reload();
    await plug(page);
    await expect(page.getByRole('status')).toContainText('Controller connected');
    await expect(page.getByRole('button', { name: 'Continue the test' })).toHaveCount(0);
  });

  test('results work for one visit when the browser blocks storage', async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, 'indexedDB', {
        get() {
          throw new Error('blocked');
        },
      }),
    );
    await page.goto('/stick-drift-test/');
    await runTest(page, profiles.offset, drift);
    await expect(result(page)).toContainText('Your browser is blocking storage');
    await again(page, profiles.healthy, drift, 'Test again');
    await expect(result(page)).toContainText('It reads better on the second run');
  });

  test('the drawing keeps its size when a controller connects', async ({ page }) => {
    for (const width of [390, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const before = (await page.locator('.tool-dial').boundingBox())!;
      await plug(page);
      await expect(page.getByRole('status')).toContainText('Controller connected');
      const after = (await page.locator('.tool-dial').boundingBox())!;
      expect([after.width, after.height].map(Math.round)).toEqual([before.width, before.height].map(Math.round));
    }
  });

  test('the finder is filled in from the last test and gives one action', async ({ page }) => {
    await page.goto('/stick-drift-test/');
    await runTest(page, profiles.unstable, drift);
    await expect(result(page)).toContainText('This result is saved');
    await page.clock.resume();
    await result(page).getByRole('link', { name: 'Find the right fix' }).click();
    const route = page.getByRole('region', { name: 'Recommended fix' });
    await expect(
      page.getByText(/From your test on .*: PlayStation controller, left stick does not settle/),
    ).toBeVisible();
    await expect(page.getByLabel('What did the test show?')).toHaveValue('unstable');
    await expect(route.getByRole('heading')).toHaveText('Clean around the stick first');
    // Questions that cannot change the answer are not asked.
    await expect(page.getByText('Can you solder?')).toBeHidden();
    await page.getByLabel('In several games').check();
    await page.getByLabel('Cleaned it').check();
    await page.getByLabel('Yes', { exact: true }).last().check();
    await expect(route.getByRole('heading')).toHaveText('Replace the stick yourself');
    await expect(route).toContainText('1 to 4 hours');
    await page.getByLabel('Which controller is it?').selectOption('edge');
    await expect(route.getByRole('heading')).toHaveText('Swap the stick module');
    await page.getByLabel('Yes', { exact: true }).first().check();
    await expect(route.getByRole('heading')).toHaveText('Ask for a warranty repair first');
    await page.getByLabel('In one game only').check();
    await expect(route.getByRole('heading')).toHaveText('Look in that game’s settings first');
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await expect(page.getByLabel('What did the test show?')).toBeFocused();
  });
});

test('the finder never mentions calibration as the next step for a worn stick', async ({ page }) => {
  await page.goto('/fix-stick-drift/');
  const route = page.getByRole('region', { name: 'Recommended fix' });
  await expect(route.getByRole('link', { name: 'Start the stick drift test' })).toBeVisible();
  await page.getByLabel('What did the test show?').selectOption('unstable');
  for (const family of ['dualsense', 'edge', 'dualshock4', 'xbox', 'joycon', 'other']) {
    await page.getByLabel('Which controller is it?').selectOption(family);
    for (const done of ['Nothing yet', 'Cleaned it', 'Replaced the stick']) {
      await page.getByLabel(done).check();
      await expect(route.getByRole('heading')).not.toHaveText(/calibrate/i);
      await expect(route.locator('li').first()).toBeVisible();
    }
  }
  await fits(page);
  await clean(page);
});

test('the cost comparison sorts what was typed and flags what is not a price', async ({ page }) => {
  await page.goto('/fix-stick-drift/');
  await page.getByLabel('Alcohol and swabs').fill('6,50');
  await expect(page.getByText('Enter at least two prices')).toBeVisible();
  await page.getByLabel('Repair shop, in full').fill('$45');
  await page.getByLabel('New controller').fill('75');
  await expect(page.getByText('Clean it yourself is the cheapest of these')).toBeVisible();
  await expect(page.getByRole('row', { name: /Pay for a repair 45.00 60% of a new one/ })).toBeVisible();
  await page.getByLabel('Stick part and tools').fill('-5');
  await expect(page.getByText('The marked box is not a price')).toBeVisible();
  await expect(page.getByLabel('Stick part and tools')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('[data-cost-result] tbody tr')).toHaveCount(3);
});

test('damaged and hostile report links fail safely', async ({ page }) => {
  const good = encode([measured(profiles.offset)]);
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('dialog', (d) => {
    problems.push('dialog');
    void d.dismiss();
  });
  for (const bad of [
    good.slice(0, -4),
    `${good}AA`,
    'nonsense',
    '%E0%A4%A',
    '<img src=x onerror=alert(1)>',
    'A'.repeat(20_000),
  ]) {
    await page.goto('/about/');
    await page.goto(`/report/#${bad}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This link is damaged');
    await expect(page.getByRole('link', { name: 'Test a controller' })).toBeVisible();
  }
  await page.goto('/about/');
  await page.goto(`/report/#${good}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test result');
  await expect(page.locator('.plot')).toHaveCount(4);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  expect(problems).toEqual([]);
});

test.describe('vibration', () => {
  test.beforeEach(async ({ page }) => {
    await fakePad(page);
    await page.goto('/controller-vibration-test/');
  });
  const felt = (page: Page) => page.getByRole('group', { name: 'Your answer' });

  test('runs one motor at a time, then four rising steps', async ({ page }) => {
    await plug(page, 'standard', 'Pad', true);
    await page.getByRole('button', { name: 'Start the vibration test' }).click();
    await felt(page).getByRole('button', { name: 'Left side' }).click();
    await expect(page.locator('[data-step]')).toContainText('Step 2 of 3');
    await felt(page).getByRole('button', { name: 'Right side' }).click();
    await page.getByRole('button', { name: 'Yes' }).click();
    await expect(page.getByRole('heading', { name: 'Both motors work, and the strength rises' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Vibration result' })).toContainText(
      'You felt the low, heavy motor on the left',
    );
    const e = await page.evaluate(() => window.effects);
    expect(e.map((x) => [x.strongMagnitude, x.weakMagnitude])).toEqual([
      [1, 0],
      [0, 1],
      [0.25, 0.25],
      [0.5, 0.5],
      [0.75, 0.75],
      [1, 1],
    ]);
    expect(e.every((x) => x.duration <= 1000)).toBe(true);
    await clean(page);
    await fits(page);
  });
  test('draws both motors whole, with nothing cut off at the edge', async ({ page }) => {
    const cut = await page.locator('[data-pad]').evaluate((svg) => {
      const box = svg.getBoundingClientRect();
      return [...svg.querySelectorAll('.wave')].filter((w) => {
        // Half of the widest line, and the distance the drawing shakes.
        const r = w.getBoundingClientRect();
        const room = 6 * (box.width / 930);
        return r.left - room < box.left || r.right + room > box.right || r.bottom + room > box.bottom;
      }).length;
    });
    expect(cut).toBe(0);
  });
  test('adds a step for each trigger when the browser can run them', async ({ page }) => {
    await plug(page, 'standard', 'Xbox pad', 'triggers');
    await expect(page.getByRole('status')).toContainText('five short steps');
    await page.getByRole('button', { name: 'Start the vibration test' }).click();
    await felt(page).getByRole('button', { name: 'Left side' }).click();
    await expect(page.locator('[data-step]')).toContainText('Step 2 of 5');
    await felt(page).getByRole('button', { name: 'Right side' }).click();
    await page.getByRole('button', { name: 'Yes' }).click();
    await expect(page.locator('[data-step]')).toContainText('Step 4 of 5: left trigger');
    await page.getByRole('button', { name: 'Yes' }).click();
    await expect(page.locator('[data-step]')).toContainText('Step 5 of 5: right trigger');
    await page.getByRole('button', { name: 'No', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'The right trigger was not felt' })).toBeVisible();
    const last = (await page.evaluate(() => window.effects)).slice(-2);
    expect(last.map((e) => [e.leftTrigger, e.rightTrigger, e.strongMagnitude, e.weakMagnitude])).toEqual([
      [1, 0, 0, 0],
      [0, 1, 0, 0],
    ]);
    await clean(page);
  });
  test('names the motor that was not felt', async ({ page }) => {
    await plug(page, 'standard', 'Pad', true);
    await page.getByRole('button', { name: 'Start the vibration test' }).click();
    await felt(page).getByRole('button', { name: 'Nowhere' }).click();
    await expect(page.locator('[data-step]')).toContainText('Step 2 of 3');
    await felt(page).getByRole('button', { name: 'Both sides' }).click();
    await page.getByRole('button', { name: 'Yes' }).click();
    await expect(page.getByRole('heading', { name: 'The low, heavy motor was not felt' })).toBeVisible();
  });
  test('says so when the browser refuses to run a motor', async ({ page }) => {
    await plug(page, 'standard', 'Pad', true);
    await page.evaluate(() => {
      (window.pad!.vibrationActuator as { playEffect: unknown }).playEffect = () => Promise.reject(new Error('no'));
    });
    await page.getByRole('button', { name: 'Start the vibration test' }).click();
    await expect(page.getByRole('status')).toContainText('could not run the motor');
    await expect(page.getByRole('button', { name: 'Start the vibration test' })).toBeVisible();
  });
  test('stops the motors on request and when the controller is unplugged', async ({ page }) => {
    await plug(page, 'standard', 'Pad', true);
    await page.getByRole('button', { name: 'Start the vibration test' }).click();
    const before = await page.evaluate(() => window.stopped);
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    expect(await page.evaluate(() => window.stopped)).toBeGreaterThan(before);
    await expect(page.getByRole('status')).toContainText('Test stopped');
    await page.evaluate(() => {
      window.pad = null;
    });
    await expect(page.getByRole('status')).toContainText('Controller disconnected');
  });
  test('explains a browser or controller without motors, and never shows a dead button', async ({ page }) => {
    await plug(page, 'standard', 'Pad', false);
    await expect(page.getByRole('status')).toContainText('cannot run this controller’s motors');
    await expect(page.getByRole('button', { name: 'Start the vibration test' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Show me how it works' }).click();
    await expect(page.locator('[data-step]')).toContainText('Nothing will vibrate');
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect(page.locator('[data-step]')).toBeHidden();
  });
});
