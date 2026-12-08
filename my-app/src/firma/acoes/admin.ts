'use server';

import { randomInt } from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { senhaNova, z } from '../lib/validacao';
import { db } from '../db';
import { empresas, pratosDoDia, tablets, usuarios } from '../db/schema';
import { auditar } from '../lib/auditoria';
import { derrubarSessoes, exigir, hashSenha } from '../lib/auth';
import { sha256, tokenAleatorio } from '../lib/cripto';
import { enviarEmail, urlPublica } from '../lib/email';
import { criarLink } from '../lib/links';
import { paraCentavos, primeiroNome } from '../lib/formatos';
import { paraMinutos } from '../lib/tempo';
import { cancelarRefeicao } from '../servicos/checkin';
import { mascaraDeDias } from '../ui/Dias';
import type { Estado, EstadoBase } from '../ui/Formulario';

const admin = () => exigir('admin');
const idSchema = z.uuid();

/* ------------------------------------------------------------- empresas */

export async function decidirEmpresa(dados: FormData) {
  const a = await admin();
  const id = idSchema.parse(dados.get('id'));
  const status = z.enum(['ativa', 'recusada', 'desativada']).parse(dados.get('status'));
  const [e] = await db
    .update(empresas)
    // A data e o autor da aprovação ficam os da primeira vez: reativar não reescreve a história.
    .set({
      status,
      ...(status === 'ativa'
        ? { aprovadaEm: sql`coalesce(${empresas.aprovadaEm}, now())`, aprovadaPor: sql`coalesce(${empresas.aprovadaPor}, ${a.id}::uuid)` }
        : {}),
    })
    .where(eq(empresas.id, id))
    .returning();
  if (!e) return;
  await auditar(db, a, `empresa.${status}`, { entidade: 'empresa', entidadeId: id, empresaId: id });
  if (status === 'ativa') {
    await enviarEmail({
      para: e.email,
      assunto: 'Convênio aprovado no Seu Paulo!',
      texto: `Oi, ${primeiroNome(e.responsavel)}! A ${e.nomeFantasia} foi aprovada no Seu Paulo Empresas.\n\nEntre em ${urlPublica('/firma/entrar')} para liberar a equipe. O código de convite é ${e.codigoConvite}.`,
    });
  }
  revalidatePath('/firma/admin', 'layout');
}

const configSchema = z
  .object({
    valor: z.string().transform((v, ctx) => {
      const c = paraCentavos(v);
      if (c === null || c < 100 || c > 50000) {
        ctx.addIssue({ code: 'custom', message: 'Valor da refeição inválido.' });
        return z.NEVER;
      }
      return c;
    }),
    almocoInicio: z.string().regex(/^\d{2}:\d{2}$/),
    almocoFim: z.string().regex(/^\d{2}:\d{2}$/),
    limiteDiario: z.coerce.number().int().min(1).max(5),
    limiteMensal: z.union([z.literal(''), z.coerce.number().int().min(1).max(31)]),
    confirmacaoAte: z.string().regex(/^\d{2}:\d{2}$/),
  })
  .refine((d) => paraMinutos(d.almocoInicio) < paraMinutos(d.almocoFim), {
    message: 'O almoço precisa terminar depois de começar.',
  });

export async function salvarEmpresa(_: Estado, dados: FormData): Promise<Estado> {
  const a = await admin();
  const id = idSchema.parse(dados.get('id'));
  const r = configSchema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message };
  const dias = mascaraDeDias(dados.getAll('dias'));
  if (!dias) return { erro: 'Marque pelo menos um dia de almoço.' };

  const [antes] = await db.select().from(empresas).where(eq(empresas.id, id));
  if (!antes) return { erro: 'Empresa não encontrada.' };
  const novo = {
    valorRefeicaoCentavos: r.data.valor,
    diasPermitidos: dias,
    almocoInicio: paraMinutos(r.data.almocoInicio),
    almocoFim: paraMinutos(r.data.almocoFim),
    limiteDiarioPadrao: r.data.limiteDiario,
    limiteMensalPadrao: r.data.limiteMensal === '' ? null : r.data.limiteMensal,
    confirmacaoAte: paraMinutos(r.data.confirmacaoAte),
    aceitaConvidado: dados.get('aceitaConvidado') === 'on',
    exigeConfirmacao: dados.get('exigeConfirmacao') === 'on',
  };
  await db.transaction(async (tx) => {
    await tx.update(empresas).set(novo).where(eq(empresas.id, id));
    await auditar(tx, a, 'empresa.config', {
      entidade: 'empresa',
      entidadeId: id,
      empresaId: id,
      detalhes: { ...novo, valorAnteriorCentavos: antes.valorRefeicaoCentavos },
    });
  });
  revalidatePath(`/firma/admin/empresas/${id}`);
  return {
    ok:
      antes.valorRefeicaoCentavos !== novo.valorRefeicaoCentavos
        ? 'Salvo. O valor novo vale daqui pra frente; as refeições já registradas mantêm o valor antigo.'
        : 'Configuração salva.',
  };
}

/* ------------------------------------------------------------- cardápio */

const pratoSchema = z.object({
  data: z.iso.date(),
  nome: z.string().trim().min(3, 'Dê um nome ao prato.').max(120),
  descricao: z.string().trim().max(400).optional(),
  acompanhamentos: z.string().trim().min(3).max(200),
});

export async function salvarPrato(_: Estado, dados: FormData): Promise<Estado> {
  const a = await admin();
  const r = pratoSchema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message };
  const valores = { ...r.data, descricao: r.data.descricao || null, atualizadoPor: a.id, atualizadoEm: new Date() };
  await db.insert(pratosDoDia).values(valores).onConflictDoUpdate({ target: pratosDoDia.data, set: valores });
  await auditar(db, a, 'prato.salvo', { entidade: 'prato', entidadeId: r.data.data });
  revalidatePath('/firma/admin/cardapio');
  return { ok: 'Prato salvo. Quem abrir a página já vê.' };
}

export async function apagarPrato(dados: FormData) {
  const a = await admin();
  const data = z.iso.date().parse(dados.get('data'));
  await db.delete(pratosDoDia).where(eq(pratosDoDia.data, data));
  await auditar(db, a, 'prato.removido', { entidade: 'prato', entidadeId: data });
  revalidatePath('/firma/admin/cardapio');
}

/* ---------------------------------------------------------- refeições */

export async function cancelar(_: Estado, dados: FormData): Promise<Estado> {
  const a = await admin();
  const id = idSchema.safeParse(dados.get('id'));
  const motivo = String(dados.get('motivo') ?? '').trim();
  if (!id.success) return { erro: 'Refeição inválida.' };
  if (motivo.length < 5) return { erro: 'Escreva o motivo do cancelamento (fica na auditoria).' };
  const r = await cancelarRefeicao(id.data, a.id, motivo.slice(0, 300));
  if (!r.ok) return { erro: r.erro };
  revalidatePath('/firma/admin', 'layout');
  return { ok: 'Refeição cancelada. Ela sai do fechamento e fica registrada na auditoria.' };
}

/* --------------------------------------------------- atendentes e tablets */

const atendenteSchema = z.object({
  nome: z.string().trim().min(3, 'Nome do atendente.').max(80),
  email: z.email('E-mail inválido.'),
  senha: senhaNova,
  papel: z.enum(['atendente', 'admin']),
});

export async function criarAtendente(_: Estado, dados: FormData): Promise<Estado> {
  const a = await admin();
  const r = atendenteSchema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message };
  const email = r.data.email.toLowerCase();
  const [ja] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, email));
  if (ja) return { erro: 'Esse e-mail já tem acesso.' };
  const [u] = await db
    .insert(usuarios)
    .values({ papel: r.data.papel, nome: r.data.nome, email, senhaHash: await hashSenha(r.data.senha) })
    .returning();
  await auditar(db, a, 'equipe.criado', { entidade: 'usuario', entidadeId: u.id, detalhes: { papel: u.papel } });
  revalidatePath('/firma/admin/equipe');
  return { ok: `${primeiroNome(u.nome)} já pode entrar com o e-mail e a senha.`, resetar: true };
}

export async function alternarUsuario(dados: FormData) {
  const a = await admin();
  const id = idSchema.parse(dados.get('id'));
  if (id === a.id) return; // não se desativa sozinho
  const ativo = dados.get('ativo') === 'sim';
  await db
    .update(usuarios)
    .set({ ativo })
    .where(and(eq(usuarios.id, id), eq(usuarios.papel, dados.get('papel') === 'admin' ? 'admin' : 'atendente')));
  if (!ativo) await derrubarSessoes(id);
  await auditar(db, a, ativo ? 'equipe.ativado' : 'equipe.desativado', { entidade: 'usuario', entidadeId: id });
  revalidatePath('/firma/admin/equipe');
}

export type EstadoLinkSenha = (EstadoBase & { link?: string }) | null;

/**
 * Link de uso único (24 h) para a pessoa criar uma senha nova: atendente, outra pessoa
 * do restaurante ou o RH de uma empresa. A própria senha se troca em "Minha conta".
 */
export async function gerarLinkSenhaEquipe(_: EstadoLinkSenha, dados: FormData): Promise<EstadoLinkSenha> {
  const a = await admin();
  const id = idSchema.safeParse(dados.get('id'));
  if (!id.success) return { erro: 'Pessoa não encontrada.' };
  if (id.data === a.id) return { erro: 'Para a sua própria senha, use Minha conta.' };
  const [alvo] = await db
    .select()
    .from(usuarios)
    .where(and(eq(usuarios.id, id.data), inArray(usuarios.papel, ['gestor', 'atendente', 'admin'])));
  if (!alvo) return { erro: 'Pessoa não encontrada.' };
  if (!alvo.ativo) return { erro: 'Esse acesso está desativado. Reative antes de mandar o link.' };
  const link = await criarLink(alvo.id, 'redefinicao');
  await auditar(db, a, 'equipe.link_senha', { entidade: 'usuario', entidadeId: alvo.id, empresaId: alvo.empresaId });
  if (alvo.email) {
    await enviarEmail({
      para: alvo.email,
      assunto: 'Link para trocar sua senha',
      texto: `Oi, ${primeiroNome(alvo.nome)}! Use este link para criar uma senha nova no Seu Paulo Empresas. Ele vale por 24 horas e só funciona uma vez:\n\n${link}`,
    });
  }
  return { ok: alvo.email ? 'Link criado e enviado por e-mail. Vale por 24 horas.' : 'Link criado. Vale por 24 horas.', link };
}

export type EstadoTablet = (EstadoBase & { codigo?: string }) | null;

/** Cria o tablet e devolve um código de 6 dígitos, válido por 15 min, para parear no aparelho. */
export async function criarTablet(_: EstadoTablet, dados: FormData): Promise<EstadoTablet> {
  const a = await admin();
  const nome = String(dados.get('nome') ?? '').trim().slice(0, 60);
  const id = dados.get('id');
  if (!id && nome.length < 2) return { erro: 'Dê um nome para o tablet (ex.: Balcão da entrada).' };
  const codigo = String(randomInt(100000, 1000000));
  const valores = { codigoHash: sha256(codigo), codigoExpiraEm: new Date(Date.now() + 15 * 60_000) };
  let tabletId: string;
  if (id) {
    tabletId = idSchema.parse(id);
    await db.update(tablets).set(valores).where(eq(tablets.id, tabletId));
  } else {
    [{ id: tabletId }] = await db.insert(tablets).values({ nome, ...valores }).returning({ id: tablets.id });
  }
  await auditar(db, a, 'tablet.codigo', { entidade: 'tablet', entidadeId: tabletId, tabletId });
  revalidatePath('/firma/admin/equipe');
  return { ok: 'No tablet, abra seupaulobuteco.com.br/firma/balcao e digite o código (vale 15 minutos):', codigo };
}

export async function alternarTablet(dados: FormData) {
  const a = await admin();
  const id = idSchema.parse(dados.get('id'));
  const ativo = dados.get('ativo') === 'sim';
  // Desativar também troca o token: o aparelho perde o acesso na hora.
  await db
    .update(tablets)
    .set({ ativo, ...(ativo ? {} : { tokenHash: sha256(tokenAleatorio()) }) })
    .where(eq(tablets.id, id));
  await auditar(db, a, ativo ? 'tablet.ativado' : 'tablet.desativado', { entidade: 'tablet', entidadeId: id, tabletId: id });
  revalidatePath('/firma/admin/equipe');
}
