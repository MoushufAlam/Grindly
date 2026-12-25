import { defineConfig, devices } from '@playwright/test';

// Needs the backend running in the dev profile with LOG_FILE set, so the test can read emailed links.
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  use: {
    baseURL: 'http://localhost:5173',
    ...devices['Pixel 5'],
    viewport: { width: 360, height: 740 },
    // Locally use the installed Edge; CI downloads Chromium.
    channel: process.env.CI ? undefined : 'msedge',
    screenshot: 'only-on-failure',
  },
  webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: !process.env.CI },
});
