// E2E do Gradus contra o build de produção (vite preview, base /rotina-ferias/).
// Rodar: npm run e2e   (no Claude Code ou no computador: npx playwright install chromium antes)
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/rotina-ferias/',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    locale: 'pt-BR',
    timezoneId: 'America/Cuiaba',
    trace: 'retain-on-failure',
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/rotina-ferias/',
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
