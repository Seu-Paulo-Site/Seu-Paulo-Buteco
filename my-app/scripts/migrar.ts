// Aplica as migrações de ./drizzle. Uso: npm run db:migrate [-- --test]
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { config } from 'dotenv';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { sslPara } from '../src/firma/db/ssl';

config({ path: '.env.local' });

/**
 * Em produção o Empresas divide o banco com o Seu Paulo Delivery e vive no schema
 * "empresas" (o usuário empresas_app tem search_path=empresas). O drizzle-kit gera
 * as migrações citando "public", então elas são reescritas numa cópia temporária.
 */
function pastaDeMigracoes(schema: string) {
  if (schema === 'public') return { pasta: 'drizzle', limpar: () => {} };
  if (!/^[a-z_][a-z0-9_]*$/.test(schema)) throw new Error('DATABASE_SCHEMA inválido: ' + schema);
  const pasta = mkdtempSync(path.join(tmpdir(), 'firma-migracoes-'));
  cpSync('drizzle', pasta, { recursive: true });
  for (const arquivo of readdirSync(pasta).filter((nome) => nome.endsWith('.sql'))) {
    const caminho = path.join(pasta, arquivo);
    const sql = readFileSync(caminho, 'utf8')
      .replaceAll('"public".', `"${schema}".`)
      .replace(/\bSCHEMA public\b/g, `SCHEMA "${schema}"`);
    writeFileSync(caminho, sql);
  }
  return { pasta, limpar: () => rmSync(pasta, { recursive: true, force: true }) };
}

export async function migrar(url: string, schema = process.env.DATABASE_SCHEMA || 'public') {
  const pool = new Pool({ connectionString: url, max: 1, ssl: sslPara(url) });
  const { pasta, limpar } = pastaDeMigracoes(schema);
  try {
    await migrate(drizzle(pool), { migrationsFolder: pasta });
  } finally {
    limpar();
    await pool.end();
  }
}

if (process.argv[1]?.includes('migrar')) {
  const url = process.argv.includes('--test') ? process.env.DATABASE_URL_TEST : process.env.DATABASE_URL;
  migrar(url!).then(() => console.log('Migrações aplicadas.'));
}
