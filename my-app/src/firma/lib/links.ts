import 'server-only';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '../db';
import { links } from '../db/schema';
import { sha256, tokenAleatorio } from './cripto';
import { urlPublica } from './email';

/** Link de uso único para ativar a conta (quem foi cadastrado pelo gestor) ou trocar a senha. */
export async function criarLink(usuarioId: string, tipo: 'ativacao' | 'redefinicao') {
  const token = tokenAleatorio();
  const dias = tipo === 'ativacao' ? 14 : 1;
  // Um link novo invalida os anteriores do mesmo tipo.
  await db.update(links).set({ usadoEm: sql`now()` }).where(and(eq(links.usuarioId, usuarioId), eq(links.tipo, tipo), isNull(links.usadoEm)));
  await db.insert(links).values({ tokenHash: sha256(token), usuarioId, tipo, expiraEm: new Date(Date.now() + dias * 86400_000) });
  return urlPublica(`/firma/ativar?token=${token}`);
}

export async function lerLink(token: string) {
  const [l] = await db
    .select()
    .from(links)
    .where(and(eq(links.tokenHash, sha256(token)), isNull(links.usadoEm), gt(links.expiraEm, sql`now()`)));
  return l ?? null;
}
