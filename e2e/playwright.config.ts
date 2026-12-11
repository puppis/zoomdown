// The desktop app driven by Playwright: the Windows tests of .github/workflows/windows-tests.yml.
// Run after `npm run build:app`: npx playwright test -c e2e/playwright.config.ts
// ZOOMDOWN_EXE names another build of the app than release/win-unpacked/ZoomDown.exe.
import { defineConfig } from '@playwright/test';
import { join } from 'node:path';

const results = join(__dirname, '..', 'e2e-results');

export default defineConfig({
  testDir: __dirname,
  testMatch: '*.spec.ts',
  // One app at a time: it holds a single-instance lock and a port.
  workers: 1,
  fullyParallel: false,
  timeout: 10 * 60 * 1000,
  expect: { timeout: 30 * 1000 },
  outputDir: join(results, 'playwright-output'),
  reporter: [
    ['list'],
    ['html', { outputFolder: join(results, 'report'), open: 'never' }],
    ['junit', { outputFile: join(results, 'playwright-junit.xml') }],
  ],
});
