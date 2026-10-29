'use server';

import { and, eq, inArray, isNotNull, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '../db';
import { arquivos, avaliacoes, confirmacoes, empresas, funcionarios, refeicoes, sessoes, usuarios } from '../db/schema';
import { auditar } from '../lib/auditoria';
import { conferirSenha, encerrarSessao, exigir, hashSenha } from '../lib/auth';
import { agora, momento, somarDias } from '../lib/tempo';
import type { Estado } from '../ui/Formulario';

/** Funcionário logado e o cadastro dele. Tudo aqui mexe só nos próprios dados. */
async function eu() {
  const u = await exigir('funcionario');
  const [f] = await db.select().from(funcionarios).where(eq(funcionarios.usuarioId, u.id));
  if (!f) redirect('/firma/entrar');
  return { u, f };
}

export async function marcarPresenca(dados: FormData) {
  const { u, f } = await eu();
  const vou = dados.get('vou') === 'sim';
  const m = momento();
  const [e] = await db.select().from(empresas).where(eq(empresas.id, f.empresaId));
  // depois do horário limite a cozinha já se planejou: não muda mais
  if (f.status !== 'aprovado' || m.minutos >= e.confirmacaoAte) return;
  if (vou) {
    await db.insert(confirmacoes).values({ funcionarioId: f.id, data: m.data }).onConflictDoNothing();
  } else {
    await db.delete(confirmacoes).where(and(eq(confirmacoes.funcionarioId, f.id), eq(confirmacoes.data, m.data)));
  }
  await auditar(db, { id: u.id, papel: 'funcionario' }, vou ? 'presenca.confirmada' : 'presenca.desmarcada', { empresaId: f.empresaId, detalhes: { data: m.data } });
  revalidatePath('/firma/eu');
}

const avaliacaoSchema = z.object({
  refeicaoId: z.uuid(),
  nota: z.coerce.number().int().min(1).max(5),
  comentario: z.string().trim().max(400).optional(),
});

export async function avaliar(_: Estado, dados: FormData): Promise<Estado> {
  const { u, f } = await eu();
  const r = avaliacaoSchema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: 'Escolha de 1 a 5 estrelas.' };
  // só a própria refeição, válida, dos últimos 7 dias
  const [ref] = await db
    .select({ id: refeicoes.id, data: refeicoes.data })
    .from(refeicoes)
    .where(and(eq(refeicoes.id, r.data.refeicaoId), eq(refeicoes.funcionarioId, f.id), eq(refeicoes.status, 'valida')));
  if (!ref) return { erro: 'Refeição não encontrada.' };
  if (ref.data < somarDias(momento().data, -7)) return { erro: 'Dá para avaliar até 7 dias depois do almoço.' };
  const [nova] = await db
    .insert(avaliacoes)
    .values({ refeicaoId: ref.id, nota: r.data.nota, comentario: r.data.comentario || null })
    .onConflictDoNothing()
    .returning();
  if (!nova) return { erro: 'Esse almoço já foi avaliado.' };
  await auditar(db, { id: u.id, papel: 'funcionario' }, 'refeicao.avaliada', { entidade: 'refeicao', entidadeId: ref.id, empresaId: f.empresaId });
  revalidatePath('/firma/eu', 'layout');
  return { ok: r.data.nota >= 4 ? 'Valeu demais! A cozinha agradece.' : 'Valeu pela sinceridade. A gente vai melhorar.' };
}

const senhaSchema = z.object({
  atual: z.string().min(1, 'Digite a senha atual.'),
  nova: z.string().min(8, 'A senha nova precisa de 8 caracteres ou mais.').max(128),
});

export async function trocarSenha(_: Estado, dados: FormData): Promise<Estado> {
  const { u } = await eu();
  const r = senhaSchema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message };
  const [atual] = await db.select({ senhaHash: usuarios.senhaHash }).from(usuarios).where(eq(usuarios.id, u.id));
  if (!(await conferirSenha(atual.senhaHash, r.data.atual))) return { erro: 'A senha atual não confere.' };
  await db.update(usuarios).set({ senhaHash: await hashSenha(r.data.nova) }).where(eq(usuarios.id, u.id));
  // derruba os outros aparelhos, mantém este
  await db.delete(sessoes).where(and(eq(sessoes.usuarioId, u.id), ne(sessoes.id, u.sessaoId)));
  await auditar(db, { id: u.id, papel: 'funcionario' }, 'senha.trocada');
  return { ok: 'Senha trocada. Os outros aparelhos vão pedir login de novo.', resetar: true };
}

/**
 * Exclusão a pedido (LGPD): apaga nome, CPF, contato, foto, assinaturas e senha.
 * As refeições ficam, sem identificação, porque são a base da cobrança da empresa.
 */
export async function excluirMeusDados(_: Estado, dados: FormData): Promise<Estado> {
  const { u, f } = await eu();
  if (String(dados.get('confirmacao') ?? '').trim().toUpperCase() !== 'EXCLUIR') {
    return { erro: 'Digite EXCLUIR para confirmar.' };
  }
  await db.transaction(async (tx) => {
    const assinaturas = await tx
      .select({ id: refeicoes.assinaturaId })
      .from(refeicoes)
      .where(and(eq(refeicoes.funcionarioId, f.id), isNotNull(refeicoes.assinaturaId)));
    await tx.update(refeicoes).set({ assinaturaId: null }).where(eq(refeicoes.funcionarioId, f.id));
    await tx.delete(confirmacoes).where(eq(confirmacoes.funcionarioId, f.id));
    await tx
      .update(funcionarios)
      .set({ fotoId: null, setor: null, status: 'desativado', desativadoEm: agora(), anonimizadoEm: agora() })
      .where(eq(funcionarios.id, f.id));
    const ids = [f.fotoId, ...assinaturas.map((a) => a.id)].filter((x): x is string => !!x);
    if (ids.length) await tx.delete(arquivos).where(inArray(arquivos.id, ids));
    await tx
      .update(usuarios)
      .set({ nome: 'Funcionário removido', email: null, telefone: null, cpfCifrado: null, cpfHash: null, senhaHash: null, ativo: false })
      .where(eq(usuarios.id, u.id));
    await tx.delete(sessoes).where(eq(sessoes.usuarioId, u.id));
    await auditar(tx, { id: u.id, papel: 'funcionario' }, 'lgpd.exclusao', { entidade: 'funcionario', entidadeId: f.id, empresaId: f.empresaId });
  });
  await encerrarSessao();
  redirect('/firma?excluido=1');
}
