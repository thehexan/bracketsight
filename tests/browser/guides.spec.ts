import { expect, test } from '@playwright/test';
import { fakePad, plug } from './fake-pad.ts';

const DUALSENSE = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';

test('a guide opens the repair finder with its controller selected', async ({ page }) => {
  for (const [guide, family] of [
    ['/fix-stick-drift/ps5/', 'dualsense'],
    ['/fix-stick-drift/xbox/', 'xbox'],
  ] as const) {
    await page.goto(guide);
    await page.getByRole('link', { name: 'repair finder' }).click();
    await expect(page.getByLabel('Which controller is it?')).toHaveValue(family);
  }
  await page.goto('/');
  await page.goto('/fix-stick-drift/#not-a-controller');
  await expect(page.getByLabel('Which controller is it?')).toHaveValue('dualsense');
});

test('a guide leads back to the page above it, on screen and for search engines', async ({ page }) => {
  await page.goto('/fix-stick-drift/xbox/');
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  const crumbs = data['@graph'].find((n: { '@type': string }) => n['@type'] === 'BreadcrumbList').itemListElement;
  expect(crumbs.map((c: { name: string }) => c.name)).toEqual(['Home', 'Fix stick drift', 'Xbox stick drift']);
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('How to fix stick drift');
});

test('the PS5 page names the buttons as PlayStation does', async ({ page }) => {
  await fakePad(page);
  await page.goto('/ps5-controller-test/');
  await plug(page, 'standard', DUALSENSE);
  await page.getByRole('button', { name: 'Start the full test' }).click();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Skip this step' }).click();
  await expect(page.getByRole('list', { name: 'Buttons' }).getByRole('listitem').first()).toHaveText('Cross');
});

test('the checklist counts, and gives notes that also say what was not checked', async ({ page }) => {
  // Without permission to copy, the notes appear in a box.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } }),
  );
  await page.goto('/used-controller-test/');
  await page.getByRole('checkbox', { name: /USB port/ }).check();
  await page.getByRole('checkbox', { name: /Wireless/ }).check();
  await expect(page.getByText('2 of 8 checked')).toBeVisible();
  await page.getByRole('button', { name: 'Copy my notes' }).click();
  const box = page.getByRole('textbox', { name: 'Your notes' });
  await expect(box).toHaveValue(/Checked: USB port, Wireless\nNot checked: Charges or runs, .*Receipt/);
  await page.getByRole('button', { name: 'Copy my notes' }).click();
  await expect(box).toHaveCount(1);
});
