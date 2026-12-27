// Draws the PNG icons and social image from the site itself. Needs `npm run preview` running.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const executablePath = process.env.CHROMIUM_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage({ colorScheme: 'light', bypassCSP: true });
const icon = readFileSync('public/icon.svg', 'utf8');
for (const [size, name] of [
  [180, 'apple-touch-icon'],
  [192, 'icon-192'],
  [512, 'icon-512'],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;background:#ff7538;display:grid">${icon}`);
  await page.screenshot({ path: `public/${name}.png` });
}
// Some programs ask for this address whatever the page says. An .ico file may simply hold a PNG.
await page.setViewportSize({ width: 48, height: 48 });
await page.setContent(`<body style="margin:0;display:grid">${icon}`);
const png = await page.screenshot({ omitBackground: true });
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2); // an icon
head.writeUInt16LE(1, 4); // holding one picture
head.writeUInt8(48, 6);
head.writeUInt8(48, 7);
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(png.length, 14);
head.writeUInt32LE(22, 18);
writeFileSync('public/favicon.ico', Buffer.concat([head, png]));
await page.setViewportSize({ width: 1200, height: 630 });
/** One picture for the site and one for each tool page, with that page's own drawing. */
const pictures = {
  og: ['/', 'See what your controller is really doing.'],
  'og/stick-drift-test': ['/stick-drift-test/', 'Is it stick drift? Test it.'],
  'og/fix-stick-drift': ['/stick-drift-test/', 'Find the right fix for stick drift.'],
  'og/controller-vibration-test': ['/controller-vibration-test/', 'Which vibration motor has failed?'],
  'og/controller-button-test': ['/controller-button-test/', 'Catch a button that skips.'],
  'og/xbox-controller-test': ['/xbox-controller-test/', 'Test an Xbox controller.'],
  'og/ps5-controller-test': ['/ps5-controller-test/', 'Test a PS5 controller.'],
  'og/used-controller-test': ['/used-controller-test/', 'Buying it used? Test it first.'],
  'og/fix-stick-drift/ps5': ['/ps5-controller-test/', 'Fix stick drift on a PS5 controller.'],
  'og/fix-stick-drift/xbox': ['/xbox-controller-test/', 'Fix stick drift on an Xbox controller.'],
};
mkdirSync('public/og/fix-stick-drift', { recursive: true });
for (const [name, [path, words]] of Object.entries(pictures)) {
  await page.goto(`http://localhost:4322${path}`);
  await page.evaluate((text) => {
    const pad = document.querySelector('.pad').outerHTML;
    const logo = document.querySelector('.logo').outerHTML;
    document.body.innerHTML = `<div id="og">${logo}<p>${text}</p>${pad}</div>`;
  }, words);
  await page.addStyleTag({
    content:
      '#og{height:630px;position:relative;overflow:hidden;background:var(--hot);color:var(--night);padding:52px 64px}#og>p{font:900 66px/1 var(--display);letter-spacing:-.03em;width:460px;margin-top:92px}#og .pad{position:absolute;right:-24px;top:68px;width:740px}',
  });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `public/${name}.png` });
}
await browser.close();
