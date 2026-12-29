/** Several controllers, unknown layouts and stuck buttons, on each page that reads a controller. */
import { expect, test, type Page } from '@playwright/test';
import { everything, fakePad, plug, runTest } from './fake-pad.ts';
import { profiles } from '../../src/lib/sim/simulate.ts';

const XBOX = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)';
/** Two controllers whose buttons a test can hold down. */
const two = async (page: Page, second: number[] = []) => {
  await plug(page, 'standard', 'First pad', true);
  await page.evaluate((down) => {
    const first = window.pad!;
    const pads = [
      first,
      {
        ...first,
        id: 'Second pad',
        index: 1,
        buttons: first.buttons.map((_, i) => ({ pressed: down.includes(i), value: 0 })),
      },
    ] as (typeof first | null)[];
    Object.assign(window, { pads });
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
  }, second);
};
const press = (page: Page, which: number, button: number, down: boolean) =>
  page.evaluate(
    ([p, b, d]) => {
      const { pads } = window as unknown as { pads: { buttons: { pressed: boolean; value: number }[] }[] };
      pads[p]!.buttons[b] = { pressed: d, value: +d };
    },
    [which, button, down] as const,
  );
const unplug = (page: Page, which: number) =>
  page.evaluate((p) => {
    (window as unknown as { pads: unknown[] }).pads[p] = null;
  }, which);
const pages = ['/', '/controller-button-test/', '/controller-vibration-test/'];

test.beforeEach(({ page }) => fakePad(page));

for (const path of pages) {
  test(`${path} changes to the controller whose button was pressed`, async ({ page }) => {
    await page.goto(path);
    await two(page);
    await expect(page.locator('[data-source-detail]')).toHaveText('Controller 1: First pad');
    await press(page, 1, 2, true);
    await expect(page.locator('[data-source-detail]')).toHaveText('Controller 2: Second pad');
    // Button 3 of the second one stays down from here on, and does not take the page back.
    await press(page, 0, 0, true);
    await expect(page.locator('[data-source-detail]')).toHaveText('Controller 1: First pad');
    await page.waitForTimeout(300);
    await expect(page.locator('[data-source-detail]')).toHaveText('Controller 1: First pad');
  });
  test(`${path} says that the controller was unplugged, even when another one is connected`, async ({ page }) => {
    await page.goto(path);
    await two(page);
    await expect(page.locator('[data-source-detail]')).toHaveText('Controller 1: First pad');
    await unplug(page, 0);
    await expect(page.getByRole('status')).toContainText('Controller disconnected');
    await page.waitForTimeout(300);
    await expect(page.getByRole('status')).toContainText('another connected controller');
    await press(page, 1, 0, true);
    await expect(page.locator('[data-source-detail]')).toHaveText('Controller 2: Second pad');
  });
}
test('a stuck button does not keep the others from being tested', async ({ page }) => {
  await page.goto('/controller-button-test/');
  await two(page);
  await press(page, 0, 0, true);
  await expect(page.locator('[data-name]')).toHaveText('Bottom button');
  await press(page, 0, 5, true);
  await expect(page.locator('[data-name]')).toHaveText('Right shoulder');
  await press(page, 0, 5, false);
  await page.waitForTimeout(200);
  await expect(page.getByRole('button', { name: 'Test Right shoulder' })).toBeVisible();
});
test('the button test does not guess names on an unknown layout', async ({ page }) => {
  await page.goto('/controller-button-test/');
  await plug(page, '', XBOX);
  await expect(page.getByRole('status')).toContainText('numbers and no names');
  await page.evaluate(() => {
    window.pad!.buttons[4] = { pressed: true, value: 1 };
  });
  await expect(page.locator('[data-name]')).toHaveText('Button 5');
});
test('each case that is not supported says what to try', async ({ page }) => {
  await page.goto('/');
  await plug(page, '');
  await expect(page.getByRole('status')).toContainText('try a second browser');
  await page.reload();
  await page.evaluate(() => {
    window.pad = { connected: true, index: 0, id: 'Arcade stick', mapping: 'standard', axes: [], buttons: [] };
  });
  await expect(page.getByRole('status')).toContainText('reports no sticks');
  await expect(page.getByRole('status')).toContainText('try a second browser');
  await page.goto('/controller-vibration-test/');
  await plug(page);
  await expect(page.getByRole('status')).toContainText('Try Chrome or Edge with a USB cable');
});
for (const [name, text] of [
  ['weakTrigger', 'R2 reached 0.80'],
  ['sticky', 'R1: the browser saw a press and no release'],
] as const)
  test(`the full test reports a ${name} controller without calling it broken`, async ({ page }) => {
    await page.goto('/');
    await runTest(page, profiles[name], everything);
    const finish = page.getByRole('button', { name: 'Finish' });
    if (name === 'sticky') await finish.click();
    const result = page.getByRole('region', { name: 'Test result' });
    await expect(result).toContainText(text);
    await expect(result).not.toContainText('broken');
  });
test('the screen stays on during a test and only then', async ({ page }) => {
  await page.addInitScript(() => {
    const log: string[] = [];
    Object.assign(window, { log });
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: () => {
          log.push('on');
          return Promise.resolve({
            addEventListener: () => {},
            release: () => {
              log.push('off');
              return Promise.resolve();
            },
          });
        },
      },
    });
  });
  await page.goto('/');
  await plug(page);
  const log = () => page.evaluate(() => (window as unknown as { log: string[] }).log.join());
  expect(await log()).toBe('');
  await page.getByRole('button', { name: 'Start full test' }).click();
  await expect.poll(log).toBe('on');
  await page.getByRole('button', { name: 'End test' }).click();
  await expect.poll(log).toBe('on,off');
});
