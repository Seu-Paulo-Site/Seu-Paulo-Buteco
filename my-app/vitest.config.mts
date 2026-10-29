import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // PDF é gerado com JSX (react-pdf): runtime automático, como no Next.
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      // `server-only` lança erro fora do Next; nos testes ele é só um módulo vazio.
      'server-only': path.resolve(__dirname, 'tests/vazio.ts'),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    globalSetup: ['tests/global-setup.ts'],
    // Os testes de integração dividem o mesmo banco: um arquivo por vez.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
