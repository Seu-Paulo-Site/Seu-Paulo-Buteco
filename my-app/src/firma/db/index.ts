import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
import { sslPara } from './ssl';

// Em dev o Next recarrega módulos a cada edição; sem isto cada reload abriria um pool novo.
const global_ = globalThis as unknown as { firmaPool?: Pool };

function criarPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL não definida');
  return new Pool({
    connectionString: url,
    // Serverless: poucas conexões por instância; o pooler do Supabase segura o resto.
    max: process.env.NODE_ENV === 'production' ? 3 : 10,
    ssl: sslPara(url),
  });
}

let real: Pool | undefined;
function obterPool(): Pool {
  if (!real) {
    real = global_.firmaPool ?? criarPool();
    if (process.env.NODE_ENV !== 'production') global_.firmaPool = real;
  }
  return real;
}

/** Repassa tudo para o objeto real, criado só no primeiro acesso. */
function preguicoso<T extends object>(criar: () => T, base: object = {}): T {
  let real: T | undefined;
  return new Proxy(base as T, {
    get(_, chave) {
      real ??= criar();
      const valor = Reflect.get(real, chave, real);
      return typeof valor === 'function' ? valor.bind(real) : valor;
    },
  });
}

const criarDb = () => drizzle(obterPool(), { schema });
export type Db = ReturnType<typeof criarDb>;

/**
 * Pool e Drizzle só nascem no primeiro uso: o build do Next carrega as rotas para
 * analisá-las e não pode depender do banco (nem da DATABASE_URL) para passar.
 * O Drizzle recebe o Pool real, então segue abrindo uma conexão dedicada em cada
 * transação (o FOR UPDATE do check-in depende disso).
 */
export const db: Db = preguicoso(criarDb);
export const pool: Pool = preguicoso(obterPool, Object.create(Pool.prototype));
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type DbOuTx = Db | Tx;
