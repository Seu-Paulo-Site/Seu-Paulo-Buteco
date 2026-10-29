import 'server-only';
import { and, between, desc, eq, sql } from 'drizzle-orm';
import { cache } from 'react';
import { db } from '../db';
import { avaliacoes, confirmacoes, empresas, funcionarios, refeicoes, usuarios } from '../db/schema';
import type { UsuarioLogado } from '../lib/auth';
import { limitesEfetivos } from '../lib/regras';
import { limitesDoMes } from '../lib/tempo';

/** O cadastro do funcionário logado, com a empresa e a regra que vale para ele. */
export const meuCadastro = cache(async (u: UsuarioLogado) => {
  const [l] = await db
    .select({ f: funcionarios, e: empresas, telefone: usuarios.telefone, email: usuarios.email, cpfCifrado: usuarios.cpfCifrado })
    .from(funcionarios)
    .innerJoin(empresas, eq(empresas.id, funcionarios.empresaId))
    .innerJoin(usuarios, eq(usuarios.id, funcionarios.usuarioId))
    .where(eq(funcionarios.usuarioId, u.id));
  if (!l) return null;
  const regra = limitesEfetivos(l.e, {
    status: l.f.status,
    usuarioAtivo: true,
    diasPermitidos: l.f.diasPermitidos,
    limiteDiario: l.f.limiteDiario,
    limiteMensal: l.f.limiteMensal,
  });
  return { ...l, regra };
});

/** As refeições do funcionário num mês (só as dele), com a avaliação se houver. */
export async function minhasRefeicoes(funcionarioId: string, competencia: string) {
  const { inicio, fim } = limitesDoMes(competencia);
  return db
    .select({
      id: refeicoes.id,
      data: refeicoes.data,
      capturadaEm: refeicoes.capturadaEm,
      status: refeicoes.status,
      metodo: refeicoes.metodo,
      nota: avaliacoes.nota,
    })
    .from(refeicoes)
    .leftJoin(avaliacoes, eq(avaliacoes.refeicaoId, refeicoes.id))
    .where(and(eq(refeicoes.funcionarioId, funcionarioId), between(refeicoes.data, inicio, fim)))
    .orderBy(desc(refeicoes.capturadaEm));
}

export async function confirmouHoje(funcionarioId: string, data: string) {
  const [r] = await db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(confirmacoes)
    .where(and(eq(confirmacoes.funcionarioId, funcionarioId), eq(confirmacoes.data, data)));
  return r.n > 0;
}
