import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90000,
  expect: { timeout: 15000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:5174',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 1000 },
  },
  webServer: [
    {
      command: 'node scripts/e2e-server.js',
      url: 'http://127.0.0.1:4101/api/v1/health',
      timeout: 180000,
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev -w @eventora/web -- --port 5174 --strictPort',
      url: 'http://127.0.0.1:5174',
      env: { API_PROXY_TARGET: 'http://127.0.0.1:4101' },
      timeout: 30000,
      reuseExistingServer: false,
    },
  ],
});
