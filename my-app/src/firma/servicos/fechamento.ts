import 'server-only';
import { and, eq } from 'drizzle-orm';
import { db } from '../db';
import { fechamentos, type Empresa } from '../db/schema';
import { auditar } from '../lib/auditoria';
import { enviarEmail, urlPublica } from '../lib/email';
import { reais } from '../lib/formatos';
import { agora, horaDe, limitesDoMes, nomeDoMes } from '../lib/tempo';
import { gerarPdfFechamento } from '../relatorios/pdf';
import { gerarXlsxFechamento } from '../relatorios/xlsx';
import { empresa as buscarEmpresa, fechamentoDe, refeicoesDoPeriodo } from './consultas';

export type Extrato = Awaited<ReturnType<typeof montarExtrato>>;

/**
 * O extrato do mês de uma empresa: o mesmo números para o restaurante (que cobra)
 * e para o gestor (que confere). Canceladas aparecem, mas não somam.
 */
export async function montarExtrato(empresaId: string, competencia: string) {
  const e = (await buscarEmpresa(empresaId)) as Empresa;
  const { inicio, fim } = limitesDoMes(competencia);
  const [todas, fechamento] = await Promise.all([refeicoesDoPeriodo(empresaId, inicio, fim), fechamentoDe(empresaId, competencia)]);
  const validas = todas.filter((r) => r.status === 'valida');

  const porDia = new Map<string, { quantidade: number; totalCentavos: number }>();
  const porPessoa = new Map<string, { nome: string; setor: string | null; convidado: boolean; quantidade: number; totalCentavos: number }>();
  for (const r of validas) {
    const d = porDia.get(r.data) ?? { quantidade: 0, totalCentavos: 0 };
    d.quantidade++;
    d.totalCentavos += r.valorCentavos;
    porDia.set(r.data, d);
    const chave = r.funcionarioId ?? `c:${r.convidadoId}`;
    const p = porPessoa.get(chave) ?? { nome: r.nome, setor: r.setor, convidado: !!r.convidadoId, quantidade: 0, totalCentavos: 0 };
    p.quantidade++;
    p.totalCentavos += r.valorCentavos;
    porPessoa.set(chave, p);
  }

  return {
    empresa: e,
    competencia,
    titulo: nomeDoMes(competencia),
    fechamento,
    quantidade: validas.length,
    totalCentavos: validas.reduce((s, r) => s + r.valorCentavos, 0),
    convidados: validas.filter((r) => r.convidadoId).length,
    manuais: validas.filter((r) => r.metodo === 'manual').length,
    canceladas: todas.filter((r) => r.status === 'cancelada'),
    porDia: [...porDia].map(([data, v]) => ({ data, ...v })),
    porPessoa: [...porPessoa.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    refeicoes: todas.map((r) => ({ ...r, hora: horaDe(r.capturadaEm) })),
  };
}

type Ator = { id: string; papel: 'admin' };

/** Gera (ou atualiza, enquanto aberto) o fechamento com os totais do momento. */
export async function gerarFechamento(empresaId: string, competencia: string, ator: Ator) {
  const atual = await fechamentoDe(empresaId, competencia);
  if (atual && atual.status !== 'aberto') return { erro: 'Esse fechamento já foi enviado. Reabra antes de gerar de novo.' };
  const x = await montarExtrato(empresaId, competencia);
  const valores = { quantidade: x.quantidade, totalCentavos: x.totalCentavos, geradoEm: agora(), geradoPor: ator.id };
  await db
    .insert(fechamentos)
    .values({ empresaId, competencia, ...valores })
    .onConflictDoUpdate({ target: [fechamentos.empresaId, fechamentos.competencia], set: valores });
  await auditar(db, ator, 'fechamento.gerado', { entidade: 'fechamento', entidadeId: competencia, empresaId, detalhes: { quantidade: x.quantidade, totalCentavos: x.totalCentavos } });
  return { ok: `Fechamento de ${x.titulo} gerado: ${x.quantidade} refeições, ${reais(x.totalCentavos)}.` };
}

/** Manda o extrato (PDF + Excel) por e-mail para a empresa e marca como enviado. */
export async function enviarFechamento(empresaId: string, competencia: string, ator: Ator) {
  const g = await gerarFechamento(empresaId, competencia, ator);
  if ('erro' in g) return g;
  const x = await montarExtrato(empresaId, competencia);
  const [pdf, xlsx] = await Promise.all([gerarPdfFechamento(x), gerarXlsxFechamento(x)]);
  const nome = `fechamento-${x.empresa.nomeFantasia.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}-${competencia}`;
  const r = await enviarEmail({
    para: x.empresa.email,
    assunto: `Fechamento do almoço de ${x.titulo}: ${reais(x.totalCentavos)}`,
    texto: [
      `Oi, ${x.empresa.responsavel.split(' ')[0]}!`,
      '',
      `Segue o fechamento do almoço da ${x.empresa.nomeFantasia} no Seu Paulo em ${x.titulo}:`,
      `${x.quantidade} refeições, total de ${reais(x.totalCentavos)}.`,
      '',
      `O extrato dia a dia e funcionário a funcionário está nos anexos (PDF e Excel) e também em ${urlPublica('/firma/gestor/extrato?mes=' + competencia)}.`,
      '',
      'Qualquer dúvida, é só responder no WhatsApp (31) 7352-9146.',
      'Seu Paulo Buteco',
    ].join('\n'),
    anexos: [
      { filename: `${nome}.pdf`, content: pdf },
      { filename: `${nome}.xlsx`, content: xlsx },
    ],
  });
  if (!r.ok) return { erro: `Não deu para enviar o e-mail: ${r.erro}. O fechamento continua aberto.` };
  await db
    .update(fechamentos)
    .set({ status: 'enviado', enviadoEm: agora() })
    .where(and(eq(fechamentos.empresaId, empresaId), eq(fechamentos.competencia, competencia)));
  await auditar(db, ator, 'fechamento.enviado', { entidade: 'fechamento', entidadeId: competencia, empresaId, detalhes: { para: 'email da empresa' } });
  return { ok: `Enviado para ${x.empresa.email}.` };
}

export async function mudarStatusFechamento(empresaId: string, competencia: string, status: 'pago' | 'aberto', ator: Ator) {
  const atual = await fechamentoDe(empresaId, competencia);
  if (!atual) return { erro: 'Gere o fechamento primeiro.' };
  if (status === 'pago' && atual.status !== 'enviado') return { erro: 'Só marca como pago depois de enviado.' };
  await db
    .update(fechamentos)
    .set(status === 'pago' ? { status, pagoEm: agora() } : { status, enviadoEm: null, pagoEm: null })
    .where(eq(fechamentos.id, atual.id));
  await auditar(db, ator, status === 'pago' ? 'fechamento.pago' : 'fechamento.reaberto', { entidade: 'fechamento', entidadeId: competencia, empresaId });
  return { ok: status === 'pago' ? 'Marcado como pago.' : 'Fechamento reaberto. Gere e envie de novo quando terminar os ajustes.' };
}
