// Draws the PNG icons and social image from the site itself. Needs `npm run preview` running.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const executablePath = process.env.CHROMIUM_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage({ colorScheme: 'light', bypassCSP: true });
const icon = readFileSync('public/icon.svg', 'utf8');
for (const size of [180, 192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<body style="margin:0;background:#F6F7F5;display:grid;place-items:center;height:100vh"><div style="width:68%">${icon}</div>`,
  );
  await page.screenshot({ path: `public/icon-${size}.png` });
}
await page.setViewportSize({ width: 1200, height: 630 });
await page.goto('http://localhost:4322/');
await page.evaluate(() => {
  const dial = document.querySelector('.dial').outerHTML,
    logo = document.querySelector('.logo').outerHTML;
  document.body.innerHTML = `<div id="og">${logo}<p>See what your controller is really doing.</p><div>${dial}</div></div>`;
});
await page.addStyleTag({
  content:
    '#og{height:630px;position:relative;background:var(--surface);padding:64px}#og>p{font:600 56px/1.12 "Archivo Lab";font-stretch:116%;width:520px;margin-top:150px}#og>div{position:absolute;right:48px;top:45px;width:540px}',
});
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og.png' });
await browser.close();
