import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

// Em dev o Next recarrega módulos a cada edição; sem isto cada reload abriria um pool novo.
const global_ = globalThis as unknown as { firmaPool?: Pool };

function criarPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL não definida');
  return new Pool({
    connectionString: url,
    // Serverless: poucas conexões por instância; o pooler do Supabase segura o resto.
    max: process.env.NODE_ENV === 'production' ? 3 : 10,
    // Supabase assina o certificado com CA própria. Com DATABASE_CA_CERT (o .crt que o
    // painel do Supabase oferece) a conexão é verificada; sem ele, só cifrada.
    ssl: url.includes('localhost')
      ? undefined
      : process.env.DATABASE_CA_CERT
        ? { ca: process.env.DATABASE_CA_CERT }
        : { rejectUnauthorized: false },
  });
}

export const pool = global_.firmaPool ?? criarPool();
if (process.env.NODE_ENV !== 'production') global_.firmaPool = pool;

export const db = drizzle(pool, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type DbOuTx = Db | Tx;
