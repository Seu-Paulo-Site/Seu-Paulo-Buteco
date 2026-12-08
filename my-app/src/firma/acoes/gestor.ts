'use server';

import ExcelJS from 'exceljs';
import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from '../lib/validacao';
import { db } from '../db';
import { convidados, empresas, funcionarios, usuarios } from '../db/schema';
import { auditar } from '../lib/auditoria';
import { derrubarSessoes, exigir } from '../lib/auth';
import { cifrar, hashCpf } from '../lib/cripto';
import { enviarEmail } from '../lib/email';
import { cpfValido, primeiroNome, soDigitos } from '../lib/formatos';
import { criarLink } from '../lib/links';
import { hoje } from '../lib/tempo';
import { mascaraDeDias } from '../ui/Dias';
import type { Estado, EstadoBase } from '../ui/Formulario';
import { gerarCodigoConvite } from '../servicos/empresas';

/** Gestor logado, com empresa. Toda consulta daqui pra baixo filtra por `empresaId`. */
async function gestor() {
  const u = await exigir('gestor');
  if (!u.empresaId) throw new Error('Gestor sem empresa');
  // Empresa em análise, recusada ou pausada não mexe em nada (a tela já esconde; aqui é a garantia).
  const [e] = await db.select({ status: empresas.status }).from(empresas).where(eq(empresas.id, u.empresaId));
  if (e?.status !== 'ativa') throw new Error('Empresa não está ativa');
  return { ...u, empresaId: u.empresaId };
}

async function funcionarioDaEmpresa(funcionarioId: string, empresaId: string) {
  const [f] = await db
    .select({ f: funcionarios, u: usuarios })
    .from(funcionarios)
    .innerJoin(usuarios, eq(usuarios.id, funcionarios.usuarioId))
    .where(and(eq(funcionarios.id, funcionarioId), eq(funcionarios.empresaId, empresaId)));
  return f ?? null;
}

const idSchema = z.uuid();

/* --------------------------------------------------- aprovar / desativar */

export async function decidirFuncionario(dados: FormData) {
  const g = await gestor();
  const id = idSchema.parse(dados.get('id'));
  const decisao = z.enum(['aprovado', 'recusado', 'desativado', 'reativar']).parse(dados.get('decisao'));
  const alvo = await funcionarioDaEmpresa(id, g.empresaId);
  if (!alvo) return;

  const status = decisao === 'reativar' ? 'aprovado' : decisao;
  await db.transaction(async (tx) => {
    await tx
      .update(funcionarios)
      .set({
        status,
        decididoEm: new Date(),
        decididoPor: g.id,
        desativadoEm: status === 'desativado' ? new Date() : null,
      })
      .where(eq(funcionarios.id, id));
    await auditar(tx, g, `funcionario.${decisao}`, { entidade: 'funcionario', entidadeId: id, empresaId: g.empresaId });
  });
  if (status === 'desativado' || status === 'recusado') await derrubarSessoes(alvo.u.id);
  if (status === 'aprovado' && alvo.u.email && decisao === 'aprovado') {
    await enviarEmail({
      para: alvo.u.email,
      assunto: 'Cadastro aprovado: bom almoço!',
      texto: `Oi, ${primeiroNome(alvo.u.nome)}! Seu cadastro no almoço do Seu Paulo foi aprovado. Abra a página, toque em "Meu QR" e mostre no balcão.`,
    });
  }
  revalidatePath('/firma/gestor', 'layout');
}

/* ------------------------------------------------------- regra individual */

const regraSchema = z.object({
  usarPadrao: z.enum(['sim', 'nao']),
  limiteDiario: z.coerce.number().int().min(1).max(5).optional(),
  limiteMensal: z.union([z.literal(''), z.coerce.number().int().min(1).max(31)]).optional(),
  setor: z.string().trim().max(60).optional(),
});

export async function salvarRegra(_: Estado, dados: FormData): Promise<Estado> {
  const g = await gestor();
  const id = idSchema.parse(dados.get('id'));
  const r = regraSchema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: 'Confere os limites: diário de 1 a 5, mensal de 1 a 31.' };
  if (!(await funcionarioDaEmpresa(id, g.empresaId))) return { erro: 'Funcionário não encontrado.' };

  const proprio = r.data.usarPadrao === 'nao';
  const dias = mascaraDeDias(dados.getAll('dias'));
  if (proprio && dias === 0) return { erro: 'Marque pelo menos um dia.' };
  const regra = proprio
    ? {
        diasPermitidos: dias,
        limiteDiario: r.data.limiteDiario ?? 1,
        limiteMensal: r.data.limiteMensal === '' || r.data.limiteMensal === undefined ? null : r.data.limiteMensal,
      }
    : { diasPermitidos: null, limiteDiario: null, limiteMensal: null };

  await db.transaction(async (tx) => {
    await tx.update(funcionarios).set({ ...regra, setor: r.data.setor || null }).where(eq(funcionarios.id, id));
    await auditar(tx, g, 'funcionario.regra', { entidade: 'funcionario', entidadeId: id, empresaId: g.empresaId, detalhes: regra });
  });
  revalidatePath(`/firma/gestor/funcionarios/${id}`);
  return { ok: proprio ? 'Regra própria salva.' : 'Pronto: segue o padrão da empresa.' };
}

/* --------------------------------------------- novo funcionário (manual) */

type NovaPessoa = { nome: string; cpf: string; telefone?: string; email?: string; setor?: string };

async function criarFuncionarioPeloRh(g: Awaited<ReturnType<typeof gestor>>, p: NovaPessoa, origem: 'manual' | 'csv') {
  const cpf = soDigitos(p.cpf);
  const email = p.email?.trim().toLowerCase() || null;
  const [ja] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.cpfHash, hashCpf(cpf)));
  if (ja) return { erro: 'CPF já cadastrado' as const };
  if (email) {
    const [jaEmail] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, email));
    if (jaEmail) return { erro: 'e-mail já em uso' as const };
  }
  const u = await db.transaction(async (tx) => {
    const [u] = await tx
      .insert(usuarios)
      .values({
        papel: 'funcionario',
        nome: p.nome.trim(),
        email,
        telefone: p.telefone ? soDigitos(p.telefone) : null,
        cpfCifrado: cifrar(cpf),
        cpfHash: hashCpf(cpf),
        empresaId: g.empresaId,
      })
      .returning();
    const [f] = await tx
      .insert(funcionarios)
      .values({
        usuarioId: u.id,
        empresaId: g.empresaId,
        origem,
        status: 'aprovado', // foi o próprio RH que cadastrou
        setor: p.setor?.trim() || null,
        decididoEm: new Date(),
        decididoPor: g.id,
      })
      .returning();
    await auditar(tx, g, 'funcionario.cadastrado', { entidade: 'funcionario', entidadeId: f.id, empresaId: g.empresaId, detalhes: { origem } });
    return u;
  });
  const link = await criarLink(u.id, 'ativacao');
  if (email) {
    await enviarEmail({
      para: email,
      assunto: 'Seu almoço no Seu Paulo está liberado',
      texto: `Oi, ${primeiroNome(u.nome)}! O RH liberou seu almoço no Seu Paulo Buteco. Crie sua senha (vale por 14 dias):\n\n${link}\n\nDepois é só entrar com o CPF.`,
    });
  }
  return { link, nome: u.nome, comEmail: !!email };
}

const pessoaSchema = z.object({
  nome: z.string().trim().min(5, 'Nome completo, por favor.').max(120),
  cpf: z.string().refine(cpfValido, 'CPF inválido.'),
  telefone: z.string().optional(),
  email: z.union([z.literal(''), z.email('E-mail inválido.')]).optional(),
  setor: z.string().max(60).optional(),
});

export type EstadoNovo = (EstadoBase & { link?: string }) | null;

export async function adicionarFuncionario(_: EstadoNovo, dados: FormData): Promise<EstadoNovo> {
  const g = await gestor();
  const r = pessoaSchema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message };
  const res = await criarFuncionarioPeloRh(g, r.data, 'manual');
  if ('erro' in res) return { erro: res.erro === 'CPF já cadastrado' ? 'Esse CPF já tem cadastro.' : 'Esse e-mail já está em uso.' };
  revalidatePath('/firma/gestor/funcionarios');
  return {
    ok: res.comEmail
      ? `${primeiroNome(res.nome)} já está liberado. Mandamos o link de senha por e-mail; se preferir, copie e mande pelo WhatsApp.`
      : `${primeiroNome(res.nome)} já está liberado. Mande o link abaixo pelo WhatsApp para criar a senha.`,
    link: res.link,
    resetar: true,
  };
}

/* -------------------------------------------------- importação CSV/Excel */

export type EstadoImportacao = EstadoBase & {
  criados?: { nome: string; link: string }[];
  falhas?: { linha: number; motivo: string }[];
};

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

function lerCsv(texto: string): string[][] {
  const sep = (texto.split('\n')[0].match(/;/g)?.length ?? 0) > (texto.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const linhas: string[][] = [];
  let atual: string[] = [];
  let campo = '';
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"'; // aspas duplas dentro de campo entre aspas
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) {
      atual.push(campo);
      campo = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      atual.push(campo);
      linhas.push(atual);
      atual = [];
      campo = '';
    } else campo += c;
  }
  if (campo || atual.length) linhas.push([...atual, campo]);
  return linhas.filter((l) => l.some((c) => c.trim()));
}

async function lerPlanilha(arquivo: File): Promise<string[][]> {
  const buffer = Buffer.from(await arquivo.arrayBuffer());
  if (/\.xlsx$/i.test(arquivo.name)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    const linhas: string[][] = [];
    ws?.eachRow((row) => {
      const valores = (row.values as unknown[]).slice(1).map((v) => (v == null ? '' : typeof v === 'object' && 'text' in (v as object) ? String((v as { text: unknown }).text) : String(v)));
      linhas.push(valores);
    });
    return linhas;
  }
  return lerCsv(buffer.toString('utf8').replace(/^﻿/, ''));
}

export async function importarFuncionarios(_: EstadoImportacao | null, dados: FormData): Promise<EstadoImportacao> {
  const g = await gestor();
  const arquivo = dados.get('arquivo');
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: 'Escolha a planilha (.csv ou .xlsx).' };
  if (arquivo.size > 2_000_000) return { erro: 'Planilha grande demais (máximo 2 MB).' };
  if (!/\.(csv|xlsx)$/i.test(arquivo.name)) return { erro: 'Formato não suportado. Use .csv ou .xlsx.' };

  let linhas: string[][];
  try {
    linhas = await lerPlanilha(arquivo);
  } catch {
    return { erro: 'Não conseguimos ler essa planilha. Salve de novo como .xlsx ou .csv e tente outra vez.' };
  }
  if (linhas.length < 2) return { erro: 'A planilha está vazia. A primeira linha deve ter os títulos das colunas.' };

  const cab = linhas[0].map(normalizar);
  const col = (...nomes: string[]) => cab.findIndex((c) => nomes.some((n) => c.startsWith(n)));
  const iNome = col('nome');
  const iCpf = col('cpf');
  const iTel = col('celular', 'telefone', 'whats');
  const iEmail = col('e-mail', 'email');
  const iSetor = col('setor', 'departamento', 'area');
  if (iNome < 0 || iCpf < 0) return { erro: 'Não achamos as colunas "nome" e "cpf" na primeira linha.' };
  if (linhas.length > 501) return { erro: 'Até 500 pessoas por planilha. Divida em partes.' };

  const criados: { nome: string; link: string }[] = [];
  const falhas: { linha: number; motivo: string }[] = [];
  for (let i = 1; i < linhas.length; i++) {
    const l = linhas[i];
    const p = pessoaSchema.safeParse({
      nome: l[iNome] ?? '',
      cpf: l[iCpf] ?? '',
      telefone: iTel >= 0 ? l[iTel] : undefined,
      email: iEmail >= 0 ? (l[iEmail] ?? '').trim() : undefined,
      setor: iSetor >= 0 ? l[iSetor] : undefined,
    });
    if (!p.success) {
      falhas.push({ linha: i + 1, motivo: p.error.issues[0].message });
      continue;
    }
    const res = await criarFuncionarioPeloRh(g, p.data, 'csv');
    if ('erro' in res) falhas.push({ linha: i + 1, motivo: String(res.erro) });
    else criados.push({ nome: res.nome, link: res.link });
  }
  revalidatePath('/firma/gestor/funcionarios');
  return {
    ok: `${criados.length} ${criados.length === 1 ? 'pessoa importada' : 'pessoas importadas'}${falhas.length ? `, ${falhas.length} com problema` : ''}.`,
    criados,
    falhas,
  };
}

/* -------------------------------------------------------- link de senha */

export async function gerarLinkSenha(_: EstadoNovo, dados: FormData): Promise<EstadoNovo> {
  const g = await gestor();
  const alvo = await funcionarioDaEmpresa(idSchema.parse(dados.get('id')), g.empresaId);
  if (!alvo) return { erro: 'Funcionário não encontrado.' };
  const tipo = alvo.u.senhaHash ? 'redefinicao' : 'ativacao';
  const link = await criarLink(alvo.u.id, tipo);
  await auditar(db, g, 'funcionario.link_senha', { entidade: 'funcionario', entidadeId: alvo.f.id, empresaId: g.empresaId });
  if (alvo.u.email) {
    await enviarEmail({
      para: alvo.u.email,
      assunto: tipo === 'ativacao' ? 'Crie sua senha do almoço' : 'Link para trocar sua senha',
      texto: `Oi, ${primeiroNome(alvo.u.nome)}! Use este link para ${tipo === 'ativacao' ? 'criar' : 'trocar'} sua senha:\n\n${link}`,
    });
  }
  return { ok: alvo.u.email ? 'Link criado e enviado por e-mail.' : 'Link criado. Copie e mande pelo WhatsApp.', link };
}

/* --------------------------------------------------------- convite e empresa */

export async function novoCodigoConvite() {
  const g = await gestor();
  await db.transaction(async (tx) => {
    await tx.update(empresas).set({ codigoConvite: await gerarCodigoConvite(tx) }).where(eq(empresas.id, g.empresaId));
    await auditar(tx, g, 'empresa.novo_codigo', { empresaId: g.empresaId });
  });
  revalidatePath('/firma/gestor', 'layout');
}

const contatoSchema = z.object({
  responsavel: z.string().trim().min(3).max(120),
  email: z.email('E-mail inválido.'),
  telefone: z.string().refine((t) => [10, 11].includes(soDigitos(t).length), 'Telefone com DDD.'),
});

export async function salvarContato(_: Estado, dados: FormData): Promise<Estado> {
  const g = await gestor();
  const r = contatoSchema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message };
  await db
    .update(empresas)
    .set({ responsavel: r.data.responsavel, email: r.data.email.toLowerCase(), telefone: soDigitos(r.data.telefone) })
    .where(eq(empresas.id, g.empresaId));
  await auditar(db, g, 'empresa.contato', { empresaId: g.empresaId });
  revalidatePath('/firma/gestor/empresa');
  return { ok: 'Dados de contato salvos. O fechamento do mês vai para esse e-mail.' };
}

/* ------------------------------------------------------------- convidados */

const convidadoSchema = z.object({
  nome: z.string().trim().min(3, 'Nome do convidado, por favor.').max(120),
  data: z.iso.date('Data inválida.'),
  observacao: z.string().trim().max(160).optional(),
});

export async function autorizarConvidado(_: Estado, dados: FormData): Promise<Estado> {
  const g = await gestor();
  const r = convidadoSchema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message };
  if (r.data.data < hoje()) return { erro: 'Essa data já passou.' };
  const [e] = await db.select().from(empresas).where(eq(empresas.id, g.empresaId));
  if (!e.aceitaConvidado) return { erro: 'O convênio da sua empresa não inclui convidados. Fale com o Seu Paulo.' };
  const [c] = await db
    .insert(convidados)
    .values({ empresaId: g.empresaId, nome: r.data.nome, data: r.data.data, observacao: r.data.observacao || null, autorizadoPor: g.id })
    .returning();
  await auditar(db, g, 'convidado.autorizado', { entidade: 'convidado', entidadeId: c.id, empresaId: g.empresaId, detalhes: { data: c.data } });
  revalidatePath('/firma/gestor/convidados');
  return { ok: `${primeiroNome(c.nome)} está autorizado. No balcão, é só dizer o nome e a empresa.`, resetar: true };
}

export async function cancelarConvidado(dados: FormData) {
  const g = await gestor();
  const id = idSchema.parse(dados.get('id'));
  await db
    .update(convidados)
    .set({ canceladoEm: new Date() })
    .where(and(eq(convidados.id, id), eq(convidados.empresaId, g.empresaId), isNull(convidados.canceladoEm)));
  await auditar(db, g, 'convidado.cancelado', { entidade: 'convidado', entidadeId: id, empresaId: g.empresaId });
  revalidatePath('/firma/gestor/convidados');
}

