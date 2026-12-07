import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

const appConfig = defineConfig({
  plugins: [react(), tailwindcss()],
  css: { postcss: { plugins: [] } },
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: {
    port: 5180, host: true,
    proxy: { '/api/painel/reservas': process.env.SITE_DEV_ORIGIN || 'http://127.0.0.1:3000' },
  },
});

export default defineConfig(({ mode }) => {
  const siteUrl = process.env.DELIVERY_SUPABASE_URL?.trim();
  const siteKey = process.env.DELIVERY_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (siteUrl || siteKey || process.env.VERCEL_ENV === 'production') {
    if (!siteUrl || !siteKey || !/^sb_publishable_[\w-]+$/.test(siteKey)) {
      throw new Error('Configure a URL e a chave pública do Supabase do Delivery.');
    }
    process.env.VITE_SUPABASE_URL = siteUrl;
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = siteKey;
  }
  const variables = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_');
  for (const [name, value] of Object.entries(variables)) {
    const key = value.trim();
    const jwtPayload = key.split('.')[1];
    const legacySecret = jwtPayload &&
      /"role"\s*:\s*"service_role"/.test(Buffer.from(jwtPayload, 'base64url').toString('utf8'));
    if (key.startsWith('sb_secret_') || legacySecret) {
      throw new Error(`${name} contém uma chave secreta. Configure apenas a chave pública no frontend.`);
    }
  }
  return appConfig;
});
