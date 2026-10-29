import { defineConfig, devices } from '@playwright/test';

/**
 * Testes de ponta a ponta do Seu Paulo Empresas, contra o banco de dev (refeito pelo seed).
 * Os screenshots de cada tela vão para e2e/telas/.
 *
 * O relógio do servidor fica parado na última quarta-feira às 12h30 (FIRMA_AGORA):
 * assim o balcão sempre está no horário de almoço, rodando o teste a qualquer hora.
 */
function ultimaQuarta(): string {
  const hoje = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
  hoje.setDate(hoje.getDate() - ((hoje.getDay() - 3 + 7) % 7));
  const d = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  return `${d}T12:30:00-03:00`;
}
process.env.FIRMA_AGORA ||= ultimaQuarta();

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
    // Câmera falsa do Chromium: o leitor de QR abre como num tablet de verdade.
    permissions: ['camera'],
    launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: 'npm run dev -- --port 3118',
    url: 'http://localhost:3118/firma/entrar',
    reuseExistingServer: false,
    timeout: 120_000,
    env: { FIRMA_AGORA: process.env.FIRMA_AGORA },
  },
});
