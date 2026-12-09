import { defineConfig } from '@playwright/test';

// E2E_FIREBASE=1 runs the same suite against the Firebase Emulator Suite
// (start it first with `npm run dev:firebase`); otherwise the local sandbox backend is used.
const firebase = process.env.E2E_FIREBASE === '1';
const port = firebase ? 5175 : 5174;

export default defineConfig({
  testDir: './e2e',
  timeout: 240_000,
  expect: { timeout: firebase ? 20_000 : 5_000 },
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 1440, height: 900 },
    trace: 'off',
    // Set PW_CHROMIUM to use an already-installed Chromium instead of 'npx playwright install'.
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  webServer: {
    command: `npx vite --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
    env: firebase
      ? { VITE_USE_FIREBASE_EMULATORS: 'true', VITE_FIREBASE_PROJECT_ID: 'demo-tidewheel' }
      : { VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_PROJECT_ID: '', VITE_USE_FIREBASE_EMULATORS: 'false' },
  },
});
