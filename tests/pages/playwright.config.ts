import { defineConfig } from '@playwright/test';
import config from '../../playwright.config';

const baseURL = 'http://127.0.0.1:4174/game/';

export default defineConfig({
  ...config,
  testDir: '.',
  projects: [{ name: 'pages' }],
  globalSetup: '../browser/startup.ts',
  outputDir: '../../test-results/pages',
  use: { ...config.use, baseURL },
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 4174 --strictPort --base=/game/',
    cwd: '../..',
    url: baseURL,
    reuseExistingServer: false,
  },
});
