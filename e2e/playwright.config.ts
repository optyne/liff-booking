import { defineConfig, devices } from '@playwright/test';

// 對「跑起來的整站」做瀏覽器端到端測試。
// 先用 docker compose -f docker-compose.full.yml up -d 起站(admin:18080 / liff:18081)。
export default defineConfig({
  testDir: './tests',
  timeout: 60000,
  expect: { timeout: 15000 },
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    headless: true,
    actionTimeout: 15000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
