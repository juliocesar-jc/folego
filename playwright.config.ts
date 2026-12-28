import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/make-audio.ts',
  fullyParallel: true,
  snapshotPathTemplate: 'tests/e2e/fotos/{arg}{ext}',
  // No GitHub, o som falso às vezes atrasa: repete uma vez, e a repetição aparece no relatório.
  ...(process.env.CI ? { retries: 1, workers: 2, reporter: [['github'], ['list']] as ['github' | 'list'][] } : {}),
  use: { baseURL: 'http://localhost:4179', viewport: { width: 800, height: 340 }, permissions: ['microphone'] },
  projects: [
    { name: 'chrome', testIgnore: /safari/ },
    { name: 'safari', testMatch: /safari/, use: { ...devices['iPhone 15'], permissions: [] } },
  ],
  webServer: { command: 'npx vite build && npx vite preview --port 4179 --strictPort', url: 'http://localhost:4179', timeout: 180_000 },
})
