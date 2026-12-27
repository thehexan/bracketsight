import { defineConfig } from '@playwright/test';
const executablePath = process.env['CHROMIUM_PATH'];
export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  use: { baseURL: 'http://localhost:4322', launchOptions: executablePath ? { executablePath } : {} },
  projects: ['chromium', 'firefox', 'webkit'].map((name) => ({ name, use: { browserName: name as 'chromium' } })),
  webServer: { command: 'npm run preview', url: 'http://localhost:4322/', reuseExistingServer: !process.env['CI'] },
});
