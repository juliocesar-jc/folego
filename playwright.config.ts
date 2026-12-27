import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/make-audio.ts',
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4179', viewport: { width: 800, height: 340 }, permissions: ['microphone'] },
  webServer: { command: 'npx vite build && npx vite preview --port 4179 --strictPort', url: 'http://localhost:4179' },
})
