import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke tests (ADR 0023): a few journeys through the production build, in
 * Chromium, using only what a player can see and press. They run against
 * `vite preview`, so the dev-only demo bar is not there.
 */
const PORT = 4174;

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // A service worker would answer requests before page.route sees them; the PWA tests allow it (ADR 0026).
    serviceWorkers: 'block',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx vite build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
