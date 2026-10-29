import 'server-only';
import type { DbOuTx } from '../db';
import { auditoria, type Papel } from '../db/schema';

export type Ator = { id: string; papel: Papel } | null;

/**
 * Registra uma ação. `detalhes` nunca deve levar CPF, foto, senha ou token:
 * o log de auditoria é lido por mais gente do que os dados pessoais.
 */
export async function auditar(
  tx: DbOuTx,
  ator: Ator,
  acao: string,
  extra: {
    entidade?: string;
    entidadeId?: string;
    empresaId?: string | null;
    tabletId?: string | null;
    detalhes?: Record<string, unknown>;
  } = {},
) {
  await tx.insert(auditoria).values({
    atorId: ator?.id ?? null,
    papel: ator?.papel ?? null,
    acao,
    entidade: extra.entidade,
    entidadeId: extra.entidadeId,
    empresaId: extra.empresaId ?? null,
    tabletId: extra.tabletId ?? null,
    detalhes: extra.detalhes ?? null,
  });
}
