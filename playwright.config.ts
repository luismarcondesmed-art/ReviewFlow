import { defineConfig, devices } from '@playwright/test';

// End-to-end tests for the 3.0 app (/nova). They run against the Vite dev server with the
// in-memory store (VITE_RF3_LOCAL=true), so they never touch Firebase.
const PORT = 4310;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', locale: 'pt-BR' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/nova/`,
    env: { VITE_RF3_LOCAL: 'true' },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
