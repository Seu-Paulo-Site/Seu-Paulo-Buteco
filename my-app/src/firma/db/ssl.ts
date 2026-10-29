import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { ConnectionOptions } from 'node:tls';

/**
 * TLS do Postgres. Local (localhost) vai sem TLS; fora dele, a conexão é sempre
 * verificada. O Supabase assina o certificado com CA própria (Supabase Root 2021 CA,
 * pública, em certs/); DATABASE_CA_CERT troca por outra se um dia precisar.
 */
export function sslPara(url: string): ConnectionOptions | undefined {
  if (/@(localhost|127\.0\.0\.1)[:/]/.test(url)) return undefined;
  const ca = process.env.DATABASE_CA_CERT || readFileSync(path.join(process.cwd(), 'certs', 'supabase-root-2021.crt'), 'utf8');
  return { ca, rejectUnauthorized: true };
}
