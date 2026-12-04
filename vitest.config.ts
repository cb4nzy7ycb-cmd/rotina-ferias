// Testes de unidade (Vitest) só em src/. Os de ponta a ponta ficam em e2e/ e rodam com o Playwright.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['src/**/*.test.ts'] },
});
