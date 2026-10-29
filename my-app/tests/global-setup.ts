import { config } from 'dotenv';
import { Pool } from 'pg';
import { migrar } from '../scripts/migrar';

/** Zera o banco de teste e aplica as migrações antes da rodada. */
export default async function () {
  config({ path: '.env.local', quiet: true });
  const url = process.env.DATABASE_URL_TEST;
  if (!url?.includes('test')) throw new Error('DATABASE_URL_TEST precisa apontar para um banco de teste');
  const pool = new Pool({ connectionString: url, max: 1 });
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;');
  await pool.end();
  await migrar(url);
}
