import 'server-only';
import { sql } from 'drizzle-orm';
import { db } from '../db';

/**
 * Conta tentativas por chave numa janela de tempo, no próprio Postgres
 * (funciona com vários processos sem precisar de Redis).
 * Devolve true enquanto a chave estiver dentro do limite.
 */
export async function dentroDoLimite(chave: string, maximo: number, janelaSegundos: number): Promise<boolean> {
  const { rows } = await db.execute<{ contagem: number }>(sql`
    INSERT INTO limites (chave, contagem, expira_em)
    VALUES (${chave}, 1, now() + make_interval(secs => ${janelaSegundos}))
    ON CONFLICT (chave) DO UPDATE SET
      contagem = CASE WHEN limites.expira_em < now() THEN 1 ELSE limites.contagem + 1 END,
      expira_em = CASE WHEN limites.expira_em < now() THEN EXCLUDED.expira_em ELSE limites.expira_em END
    RETURNING contagem
  `);
  return rows[0].contagem <= maximo;
}

export async function zerarLimite(chave: string) {
  await db.execute(sql`DELETE FROM limites WHERE chave = ${chave}`);
}
