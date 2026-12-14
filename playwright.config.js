import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  timeout: 120_000,
  reporter: [['list']],
  use: {
    headless: true, // never open a visible browser window (see CLAUDE.md)
    baseURL: 'http://localhost:5173',
    viewport: { width: 1280, height: 720 },
    // software WebGL, so it runs headless on any machine
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: {
    command: 'npx vite --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI, // reuses `npm run dev` if it is already running
  },
});
