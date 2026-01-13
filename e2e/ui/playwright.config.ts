import { defineConfig, devices } from '@playwright/test'
import { UI_BASE_URL } from 'e2e-infrastructure'

/**
 * Playwright E2E Test Configuration
 *
 * Backend (Flowise Server + PostgreSQL via Testcontainers) is started
 * programmatically in global-setup.ts. Only the Frontend UI dev server
 * is started via webServer config.
 */
export default defineConfig({
  testDir: './tests',

  /* Global setup/teardown - starts PostgreSQL + Flowise Server */
  globalSetup: require.resolve('./global-setup.ts'),
  globalTeardown: require.resolve('./global-teardown.ts'),

  /* Run tests in files in parallel */
  fullyParallel: true,

  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,

  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,

  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,

  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [
    ['list'],
    ...(process.env.CI ? [['github']] : [])
  ],

  /* Shared settings for all the projects below. */
  use: {
    /* Base URL for UI tests */
    baseURL: process.env.BASE_URL || UI_BASE_URL,

    /* Collect trace when retrying the failed test. */
    trace: 'on-first-retry',

    /* Take screenshots on failure */
    screenshot: 'only-on-failure',

    /* Video on failure */
    video: 'retain-on-failure',
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],

  /* Start Frontend UI dev server with API proxy pointing to E2E backend (port 3002) */
  webServer: {
    command: 'VITE_API_PORT=3002 pnpm --filter flowise-ui dev',
    url: UI_BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
})
