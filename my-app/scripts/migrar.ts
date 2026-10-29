// Aplica as migrações de ./drizzle. Uso: npm run db:migrate [-- --test]
import { config } from 'dotenv';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { sslPara } from '../src/firma/db/ssl';

config({ path: '.env.local' });

export async function migrar(url: string) {
  const pool = new Pool({ connectionString: url, max: 1, ssl: sslPara(url) });
  await migrate(drizzle(pool), { migrationsFolder: 'drizzle' });
  await pool.end();
}

if (process.argv[1]?.includes('migrar')) {
  const url = process.argv.includes('--test') ? process.env.DATABASE_URL_TEST : process.env.DATABASE_URL;
  migrar(url!).then(() => console.log('Migrações aplicadas.'));
}
