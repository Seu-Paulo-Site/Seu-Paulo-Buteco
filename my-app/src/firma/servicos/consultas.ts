import 'server-only';
import { cache } from 'react';
import { and, asc, between, count, desc, eq, isNull, sql, sum } from 'drizzle-orm';
import { db } from '../db';
import {
  avaliacoes,
  confirmacoes,
  convidados,
  empresas,
  fechamentos,
  funcionarios,
  pratosDoDia,
  refeicoes,
  usuarios,
} from '../db/schema';
import { limitesDoMes } from '../lib/tempo';

/**
 * Leituras compartilhadas pelos painéis. Quem chama decide o escopo:
 * gestor sempre passa a própria empresa; o restaurante pode passar `null` (todas).
 */

const daEmpresa = (empresaId: string | null) => (empresaId ? eq(refeicoes.empresaId, empresaId) : undefined);

/** Uma busca por requisição: o layout do RH e a página pedem a mesma empresa. */
export const empresa = cache(async (empresaId: string) => {
  const [e] = await db.select().from(empresas).where(eq(empresas.id, empresaId));
  return e ?? null;
});

export async function listarFuncionarios(empresaId: string, competencia: string) {
  const { inicio, fim } = limitesDoMes(competencia);
  const uso = db
    .select({
      funcionarioId: refeicoes.funcionarioId,
      noMes: count().as('no_mes'),
      ultima: sql<string>`max(${refeicoes.data})`.as('ultima'),
    })
    .from(refeicoes)
    .where(and(eq(refeicoes.status, 'valida'), between(refeicoes.data, inicio, fim)))
    .groupBy(refeicoes.funcionarioId)
    .as('uso');
  return db
    .select({
      id: funcionarios.id,
      nome: usuarios.nome,
      email: usuarios.email,
      telefone: usuarios.telefone,
      ativado: sql<boolean>`${usuarios.senhaHash} IS NOT NULL`,
      status: funcionarios.status,
      origem: funcionarios.origem,
      setor: funcionarios.setor,
      fotoId: funcionarios.fotoId,
      regraPropria: sql<boolean>`${funcionarios.diasPermitidos} IS NOT NULL OR ${funcionarios.limiteDiario} IS NOT NULL OR ${funcionarios.limiteMensal} IS NOT NULL`,
      criadoEm: funcionarios.criadoEm,
      noMes: sql<number>`coalesce(${uso.noMes}, 0)`.mapWith(Number),
      ultima: uso.ultima,
    })
    .from(funcionarios)
    .innerJoin(usuarios, eq(usuarios.id, funcionarios.usuarioId))
    .leftJoin(uso, eq(uso.funcionarioId, funcionarios.id))
    .where(and(eq(funcionarios.empresaId, empresaId), isNull(funcionarios.anonimizadoEm)))
    .orderBy(asc(usuarios.nome));
}

export type LinhaRefeicao = Awaited<ReturnType<typeof refeicoesDoPeriodo>>[number];

/** Refeições (válidas e canceladas) de um período, com nome da pessoa. */
export async function refeicoesDoPeriodo(empresaId: string | null, inicio: string, fim: string, soValidas = false) {
  return db
    .select({
      id: refeicoes.id,
      data: refeicoes.data,
      capturadaEm: refeicoes.capturadaEm,
      seq: refeicoes.seq,
      valorCentavos: refeicoes.valorCentavos,
      metodo: refeicoes.metodo,
      offline: refeicoes.offline,
      status: refeicoes.status,
      motivoCancelamento: refeicoes.motivoCancelamento,
      assinaturaId: refeicoes.assinaturaId,
      empresaId: refeicoes.empresaId,
      empresa: empresas.nomeFantasia,
      funcionarioId: refeicoes.funcionarioId,
      convidadoId: refeicoes.convidadoId,
      setor: funcionarios.setor,
      fotoId: funcionarios.fotoId,
      nome: sql<string>`CASE
        WHEN ${funcionarios.anonimizadoEm} IS NOT NULL THEN 'Funcionário removido'
        ELSE coalesce(${usuarios.nome}, ${convidados.nome} || ' (convidado)') END`,
      atendente: sql<string>`(SELECT nome FROM usuarios a WHERE a.id = ${refeicoes.atendenteId})`,
    })
    .from(refeicoes)
    .innerJoin(empresas, eq(empresas.id, refeicoes.empresaId))
    .leftJoin(funcionarios, eq(funcionarios.id, refeicoes.funcionarioId))
    .leftJoin(usuarios, eq(usuarios.id, funcionarios.usuarioId))
    .leftJoin(convidados, eq(convidados.id, refeicoes.convidadoId))
    .where(and(daEmpresa(empresaId), between(refeicoes.data, inicio, fim), soValidas ? eq(refeicoes.status, 'valida') : undefined))
    .orderBy(asc(refeicoes.data), asc(refeicoes.capturadaEm));
}

/** Total por empresa num período (só válidas). */
export async function totaisPorEmpresa(inicio: string, fim: string) {
  return db
    .select({
      empresaId: refeicoes.empresaId,
      empresa: empresas.nomeFantasia,
      quantidade: count(),
      totalCentavos: sum(refeicoes.valorCentavos).mapWith(Number),
    })
    .from(refeicoes)
    .innerJoin(empresas, eq(empresas.id, refeicoes.empresaId))
    .where(and(eq(refeicoes.status, 'valida'), between(refeicoes.data, inicio, fim)))
    .groupBy(refeicoes.empresaId, empresas.nomeFantasia)
    .orderBy(desc(count()));
}

export async function totalDaEmpresa(empresaId: string, inicio: string, fim: string) {
  const [t] = await db
    .select({ quantidade: count(), totalCentavos: sum(refeicoes.valorCentavos).mapWith(Number) })
    .from(refeicoes)
    .where(and(eq(refeicoes.empresaId, empresaId), eq(refeicoes.status, 'valida'), between(refeicoes.data, inicio, fim)));
  return { quantidade: t.quantidade, totalCentavos: t.totalCentavos ?? 0 };
}

/** Quem tocou em "Vou almoçar hoje", por empresa. É a previsão da cozinha. */
export async function confirmadosDoDia(data: string, empresaId: string | null = null) {
  return db
    .select({
      empresaId: funcionarios.empresaId,
      empresa: empresas.nomeFantasia,
      funcionarioId: funcionarios.id,
      nome: usuarios.nome,
      almocou: sql<boolean>`EXISTS (SELECT 1 FROM refeicoes r WHERE r.funcionario_id = ${funcionarios.id} AND r.data = ${data} AND r.status = 'valida')`,
    })
    .from(confirmacoes)
    .innerJoin(funcionarios, eq(funcionarios.id, confirmacoes.funcionarioId))
    .innerJoin(usuarios, eq(usuarios.id, funcionarios.usuarioId))
    .innerJoin(empresas, eq(empresas.id, funcionarios.empresaId))
    .where(and(eq(confirmacoes.data, data), empresaId ? eq(funcionarios.empresaId, empresaId) : undefined))
    .orderBy(asc(empresas.nomeFantasia), asc(usuarios.nome));
}

export async function convidadosDoDia(data: string, empresaId: string | null = null) {
  return db
    .select({
      id: convidados.id,
      nome: convidados.nome,
      observacao: convidados.observacao,
      data: convidados.data,
      empresaId: convidados.empresaId,
      empresa: empresas.nomeFantasia,
      cancelado: sql<boolean>`${convidados.canceladoEm} IS NOT NULL`,
      almocou: sql<boolean>`EXISTS (SELECT 1 FROM refeicoes r WHERE r.convidado_id = ${convidados.id} AND r.status = 'valida')`,
    })
    .from(convidados)
    .innerJoin(empresas, eq(empresas.id, convidados.empresaId))
    .where(and(eq(convidados.data, data), empresaId ? eq(convidados.empresaId, empresaId) : undefined))
    .orderBy(asc(convidados.nome));
}

export async function pratoDoDia(data: string) {
  const [p] = await db.select().from(pratosDoDia).where(eq(pratosDoDia.data, data));
  return p ?? null;
}

export async function avaliacoesRecentes(limite = 8, empresaId: string | null = null) {
  return db
    .select({
      nota: avaliacoes.nota,
      comentario: avaliacoes.comentario,
      criadoEm: avaliacoes.criadoEm,
      data: refeicoes.data,
      empresa: empresas.nomeFantasia,
      prato: pratosDoDia.nome,
    })
    .from(avaliacoes)
    .innerJoin(refeicoes, eq(refeicoes.id, avaliacoes.refeicaoId))
    .innerJoin(empresas, eq(empresas.id, refeicoes.empresaId))
    .leftJoin(pratosDoDia, eq(pratosDoDia.data, refeicoes.data))
    .where(empresaId ? eq(refeicoes.empresaId, empresaId) : undefined)
    .orderBy(desc(avaliacoes.criadoEm))
    .limit(limite);
}

export async function mediaAvaliacoes(inicio: string, fim: string) {
  const [m] = await db
    .select({ media: sql<number | null>`avg(${avaliacoes.nota})`.mapWith((v) => (v == null ? null : Number(v))), total: count() })
    .from(avaliacoes)
    .innerJoin(refeicoes, eq(refeicoes.id, avaliacoes.refeicaoId))
    .where(between(refeicoes.data, inicio, fim));
  return m;
}

export async function fechamentoDe(empresaId: string, competencia: string) {
  const [f] = await db
    .select()
    .from(fechamentos)
    .where(and(eq(fechamentos.empresaId, empresaId), eq(fechamentos.competencia, competencia)));
  return f ?? null;
}

export async function pendentesDeAprovacao(empresaId: string) {
  const [r] = await db
    .select({ n: count() })
    .from(funcionarios)
    .where(and(eq(funcionarios.empresaId, empresaId), eq(funcionarios.status, 'aguardando')));
  return r.n;
}
