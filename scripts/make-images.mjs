// Draws the PNG icons and social image from the site itself. Needs `npm run preview` running.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const executablePath = process.env.CHROMIUM_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage({ colorScheme: 'light', bypassCSP: true });
const icon = readFileSync('public/icon.svg', 'utf8');
for (const size of [180, 192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;background:#f4581c;display:grid">${icon}`);
  await page.screenshot({ path: `public/icon-${size}.png` });
}
await page.setViewportSize({ width: 1200, height: 630 });
await page.goto('http://localhost:4322/');
await page.evaluate(() => {
  const pad = document.querySelector('.pad').outerHTML;
  const logo = document.querySelector('.logo').outerHTML;
  document.body.innerHTML = `<div id="og">${logo}<p>See what your controller is really doing.</p>${pad}</div>`;
});
await page.addStyleTag({
  content:
    '#og{height:630px;position:relative;overflow:hidden;background:var(--hot);color:var(--night);padding:52px 64px}#og>p{font:900 66px/1 var(--display);letter-spacing:-.03em;width:460px;margin-top:92px}#og .pad{position:absolute;right:-24px;top:68px;width:740px}',
});
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og.png' });
await browser.close();
