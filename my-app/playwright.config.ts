import { defineConfig, devices } from '@playwright/test';

/**
 * Testes de ponta a ponta do Seu Paulo Empresas, contra o banco de dev (refeito pelo seed).
 * Os screenshots de cada tela vão para e2e/telas/.
 */
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/preparar.ts',
  fullyParallel: false,
  workers: 1,
  // Em dev cada rota compila na primeira visita: folga para isso.
  timeout: 180_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3118',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: 'dark',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: 'npm run dev -- --port 3118',
    url: 'http://localhost:3118/firma/entrar',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
