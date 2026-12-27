import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { HOLD_AT, TEST_MS, pace, prompts } from '../../src/lib/engine/taps.ts';
import { again, everything, fakePad, plug } from './fake-pad.ts';
import { profiles } from '../../src/lib/sim/simulate.ts';

const XBOX = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)';
const hold = (page: Page, i: number, down: boolean) =>
  page.evaluate(
    ([n, d]) => {
      window.pad!.buttons[n] = { pressed: d, value: +d };
    },
    [i, down] as const,
  );
/** Stops the clock and connects a controller, so that every tap lands at an exact time. */
const start = async (page: Page) => {
  await fakePad(page);
  await page.goto('/controller-button-test/');
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.waitForTimeout(100);
  await plug(page, 'standard', XBOX);
  // The first frame can still be on its way when the clock stops.
  await expect(async () => {
    await page.clock.runFor(50);
    await expect(page.getByRole('status')).toContainText('Controller connected', { timeout: 100 });
  }).toPass();
  await hold(page, 5, true);
  await page.clock.runFor(100);
  await hold(page, 5, false);
  await page.clock.runFor(100);
};

test('ten taps with one missing are reported as prompts and presses, not as a fault', async ({ page }) => {
  test.setTimeout(60_000);
  await start(page);
  await page.getByRole('button', { name: 'Test Right bumper' }).click();
  let now = 0;
  const until = async (t: number) => {
    await page.clock.runFor(t - now);
    now = t;
  };
  for (const [i, at] of prompts.entries()) {
    await until(at + 100);
    await expect(page.locator('[data-count]')).toHaveText(`Tap ${i + 1} of 10`);
    if (i !== 3) await hold(page, 5, true);
    await until(at + 250);
    await hold(page, 5, false);
  }
  await until(HOLD_AT + 100);
  await expect(page.getByRole('status')).toContainText('Hold it down');
  await hold(page, 5, true);
  await until(HOLD_AT + pace.holdMs + 100);
  await hold(page, 5, false);
  await until(TEST_MS + 200);
  const result = page.getByRole('region', { name: 'Button test result' });
  await expect(result.getByRole('heading', { level: 2 })).toHaveText('Right bumper: 10 prompts, 9 presses observed');
  await expect(result).toContainText('It is not a failure rate');
  await expect(result.getByRole('img', { name: /No press for tap 4/ })).toBeVisible();
  await result.getByLabel('I did not press at tap 4').check();
  await expect(result.getByRole('heading', { level: 2 })).toHaveText('Right bumper: 9 prompts, 9 presses observed');
  await expect(page.getByRole('button', { name: 'Test Left bumper next' })).toBeVisible();
  await page.clock.resume();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test('unplugging during the button test gives no result', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Test Right bumper' }).click();
  await page.clock.runFor(3000);
  await page.evaluate(() => {
    window.pad = null;
  });
  await page.clock.runFor(100);
  await expect(page.getByRole('status')).toContainText('has no result');
  await expect(page.getByRole('region', { name: 'Button test result' })).toBeHidden();
});

test('a buyer is asked for each button in turn, and a silent one is named in the result and in the link', async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  await fakePad(page);
  await page.goto('/used-controller-test/');
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.waitForTimeout(100);
  await plug(page, 'standard', XBOX);
  await page.clock.runFor(100);
  await again(page, profiles.healthy, everything.slice(0, 4), 'Start full test');
  await page.evaluate(() => {
    window.simFrames = null;
  });
  await expect(page.locator('[data-step]')).toHaveText('Step 5 of 5: buttons and triggers');
  let silent = '';
  for (let i = 0; i < 16; i++) {
    const asked = page.locator('[data-keys] .asked');
    const name = (await asked.textContent())!;
    if (i === 5) {
      silent = name;
      await page.getByRole('button', { name: 'It does not respond' }).click();
    } else {
      const n = await page.locator('[data-keys] li').evaluateAll((l) => l.findIndex((e) => e.matches('.asked')));
      await hold(page, n, true);
      await page.clock.runFor(100);
      await hold(page, n, false);
    }
    await page.clock.runFor(100);
  }
  const result = page.getByRole('region', { name: 'Test result' });
  await expect(result).toContainText('Skipped or not finished');
  await expect(result).toContainText('buttons and triggers (15 of 16 seen)');
  await expect(result).toContainText(`No full press from: ${silent}`);
  await page.clock.resume();
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error('no')) },
    }),
  );
  await page.getByRole('button', { name: 'Copy a link to this result' }).click();
  const url = await page.getByLabel('Link to this result').inputValue();
  const other = await (await browser.newContext()).newPage();
  await other.goto(url);
  await expect(other.locator('main')).toContainText(`No full press from: ${silent}`);
  await expect(other.locator('main')).toContainText('cannot prove which controller was tested');
  await expect(other.getByRole('link', { name: 'Run the same test yourself' })).toHaveAttribute(
    'href',
    '/used-controller-test/',
  );
  await other.context().close();
});
