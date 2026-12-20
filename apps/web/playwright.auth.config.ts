import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5179'

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 25_000,
  globalTimeout: 180_000,
  reporter: 'line',
  use: {
    baseURL,
    browserName: 'chromium',
    headless: true,
    // Keep Chromium's normal scrolling so the test can reserve a real gutter.
    launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
    serviceWorkers: 'block',
    acceptDownloads: false,
    screenshot: 'off',
    video: 'off',
    trace: 'off',
  },
  webServer: {
    command: 'pnpm --dir ../api exec tsx ../web/e2e/fixtures/auth-server.mjs',
    url: baseURL + '/__qa/ready',
    timeout: 45_000,
    reuseExistingServer: false,
    stdout: 'ignore',
    stderr: 'pipe',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
  },
})
