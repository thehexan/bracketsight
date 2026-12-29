import { expect, test } from '@playwright/test';
import { drift, fakePad, plug, runTest } from './fake-pad.ts';
import { profiles } from '../../src/lib/sim/simulate.ts';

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
  await page.getByRole('button', { name: 'Start full test' }).click();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Skip step' }).click();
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

test('each guide shows its drawings, who wrote it, and its two tools', async ({ page }) => {
  for (const [guide, drawings, family] of [
    ['/fix-stick-drift/ps5/', 4, 'dualsense'],
    ['/fix-stick-drift/xbox/', 2, 'xbox'],
  ] as const) {
    await page.goto(guide);
    await expect(page.locator('figure svg[role="img"]')).toHaveCount(drawings);
    await expect(page.locator('.updated')).toContainText(
      'By Ali Hassan, software developer and not a repair technician',
    );
    await expect(page.locator('.updated').getByRole('link', { name: 'Ali Hassan' })).toHaveAttribute('href', '/about/');
    const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
    const nodes = data['@graph'] as { '@type': string; '@id'?: string; name?: string; author?: { '@id': string } }[];
    const author = nodes.find((n) => n['@type'] === 'TechArticle')!.author!['@id'];
    expect(nodes.find((n) => n['@id'] === author)?.name).toBe('Ali Hassan');

    await page.getByRole('link', { name: 'Compare the costs' }).click();
    await expect(
      page.getByRole('heading', { name: 'Is it worth repairing, or should you replace it?' }),
    ).toBeInViewport();
    await page.getByLabel('Repair shop, in full').fill('40');
    await page.getByLabel('New controller').fill('75');
    await expect(page.getByText('Pay for a repair is the cheapest of these.')).toBeVisible();
    await page.goto(guide);
    await page.getByRole('link', { name: 'Find my next step' }).click();
    await expect(page.getByLabel('Which controller is it?')).toHaveValue(family);
  }
});

test('every test page leads to a repair, and every repair page leads back to a test', async ({ page }) => {
  const leads = async (path: string) =>
    page
      .goto(path)
      .then(() =>
        page.locator('main a').evaluateAll((l) => l.map((a) => new URL((a as HTMLAnchorElement).href).pathname)),
      );
  for (const path of [
    '/',
    '/stick-drift-test/',
    '/controller-button-test/',
    '/controller-vibration-test/',
    '/used-controller-test/',
  ])
    expect(await leads(path), path).toContain('/fix-stick-drift/');
  expect(await leads('/ps5-controller-test/')).toContain('/fix-stick-drift/ps5/');
  expect(await leads('/xbox-controller-test/')).toContain('/fix-stick-drift/xbox/');
  for (const path of ['/fix-stick-drift/', '/fix-stick-drift/ps5/', '/fix-stick-drift/xbox/'])
    expect(await leads(path), path).toContain('/stick-drift-test/');
});

test('drift on a PS5 controller leads to the PS5 guide', async ({ page }) => {
  await fakePad(page);
  await page.goto('/stick-drift-test/');
  await runTest(page, profiles.offset, drift);
  const result = page.getByRole('region', { name: 'Test result' });
  await expect(result).toContainText('test again after cleaning');
  await expect(result.getByRole('link', { name: 'PS5 stick drift steps' })).toHaveAttribute(
    'href',
    '/fix-stick-drift/ps5/',
  );
});
