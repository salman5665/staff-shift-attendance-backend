import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4010',
  },
  webServer: {
    command: 'node tests/e2e/start-e2e-server.js',
    url: 'http://127.0.0.1:4010/health',
    reuseExistingServer: false,
    timeout: 60000,
  },
});
