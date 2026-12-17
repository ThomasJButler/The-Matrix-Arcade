import { defineConfig } from '@playwright/test';
import suite from './playwright.config';

const port = 4180;
const chromium = suite.projects?.find((project) => project.name === 'chromium');

// the built site on its own port; bun run test:e2e never sees *.perf.ts
export default defineConfig({
  testDir: './e2e/perf',
  testMatch: '**/*.perf.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  timeout: 5 * 60 * 1000,
  use: {
    ...chromium?.use,
    baseURL: `http://localhost:${port}`,
    serviceWorkers: 'block',
  },
  webServer: {
    command: `bun run build && bun run preview --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 180 * 1000,
  },
  outputDir: 'test-results/perf',
});
