import 'server-only';
import { and, between, count, eq, max, sql } from 'drizzle-orm';
import { db, type DbOuTx, type Tx } from '../db';
import {
  arquivos,
  confirmacoes,
  convidados,
  empresas,
  funcionarios,
  refeicoes,
  usuarios,
  type Empresa,
} from '../db/schema';
import { auditar } from '../lib/auditoria';
import { lerToken } from '../lib/qr';
import { avaliarConvidado, avaliarFuncionario, MENSAGENS, type Motivo } from '../lib/regras';
import { agora as relogio, horaDe, limitesDoMes, momento } from '../lib/tempo';

export type Alvo =
  | { tipo: 'qr'; token: string }
  | { tipo: 'manual'; funcionarioId: string }
  | { tipo: 'convidado'; convidadoId: string };

export type Pessoa = {
  tipo: 'funcionario' | 'convidado';
  id: string;
  nome: string;
  empresa: string;
  setor: string | null;
  fotoId: string | null;
};

export type Resultado =
  | {
      status: 'liberado';
      pessoa: Pessoa;
      refeicao?: { id: string; hora: string; seq: number; repetido: boolean };
    }
  | { status: 'bloqueado'; motivo: Motivo; mensagem: string; pessoa?: Pessoa };

export type Pedido = {
  alvo: Alvo;
  idempotencyKey: string;
  atendenteId: string;
  tabletId: string | null;
  assinaturaPng?: Buffer | null;
  /** Hora em que o tablet leu. Só é usada quando o item veio da fila offline. */
  capturadaEm?: Date;
  offline?: boolean;
  agora?: Date;
};

const bloqueado = (motivo: Motivo, pessoa?: Pessoa, mensagem = MENSAGENS[motivo]): Resultado => ({
  status: 'bloqueado',
  motivo,
  mensagem,
  pessoa,
});

/** Itens da fila offline valem pela hora da leitura, dentro de uma janela razoável. */
function instanteDaLeitura(p: Pick<Pedido, 'offline' | 'capturadaEm' | 'agora'>): Date {
  const agora = p.agora ?? relogio();
  if (!p.offline || !p.capturadaEm) return agora;
  const diff = agora.getTime() - p.capturadaEm.getTime();
  return diff >= -120_000 && diff <= 48 * 3600_000 ? p.capturadaEm : agora;
}

async function carregarFuncionario(tx: DbOuTx, funcionarioId: string, travar: boolean) {
  const q = tx
    .select({ f: funcionarios, nome: usuarios.nome, usuarioAtivo: usuarios.ativo, empresa: empresas })
    .from(funcionarios)
    .innerJoin(usuarios, eq(usuarios.id, funcionarios.usuarioId))
    .innerJoin(empresas, eq(empresas.id, funcionarios.empresaId))
    .where(eq(funcionarios.id, funcionarioId));
  // FOR UPDATE na linha do funcionário: dois tablets (ou dois workers) com a mesma
  // pessoa entram em fila aqui, e o segundo já enxerga a refeição do primeiro.
  const [linha] = travar ? await q.for('update', { of: funcionarios }) : await q;
  return linha ?? null;
}

async function carregarConvidado(tx: DbOuTx, convidadoId: string, travar: boolean) {
  const q = tx
    .select({ c: convidados, empresa: empresas })
    .from(convidados)
    .innerJoin(empresas, eq(empresas.id, convidados.empresaId))
    .where(eq(convidados.id, convidadoId));
  const [linha] = travar ? await q.for('update', { of: convidados }) : await q;
  return linha ?? null;
}

const pessoaFuncionario = (l: NonNullable<Awaited<ReturnType<typeof carregarFuncionario>>>): Pessoa => ({
  tipo: 'funcionario',
  id: l.f.id,
  nome: l.f.anonimizadoEm ? 'Funcionário removido' : l.nome,
  empresa: l.empresa.nomeFantasia,
  setor: l.f.setor,
  fotoId: l.f.fotoId,
});

const pessoaConvidado = (l: NonNullable<Awaited<ReturnType<typeof carregarConvidado>>>): Pessoa => ({
  tipo: 'convidado',
  id: l.c.id,
  nome: l.c.nome,
  empresa: l.empresa.nomeFantasia,
  setor: 'Convidado',
  fotoId: null,
});

async function usoDoFuncionario(tx: DbOuTx, funcionarioId: string, data: string) {
  const { inicio, fim } = limitesDoMes(data.slice(0, 7));
  const [uso] = await tx
    .select({
      hoje: sql<number>`count(*) FILTER (WHERE ${refeicoes.data} = ${data})`.mapWith(Number),
      mes: count(),
    })
    .from(refeicoes)
    .where(
      and(
        eq(refeicoes.funcionarioId, funcionarioId),
        eq(refeicoes.status, 'valida'),
        between(refeicoes.data, inicio, fim),
      ),
    );
  const [conf] = await tx
    .select({ n: count() })
    .from(confirmacoes)
    .where(and(eq(confirmacoes.funcionarioId, funcionarioId), eq(confirmacoes.data, data)));
  return { usadasHoje: uso.hoje, usadasNoMes: uso.mes, confirmouHoje: conf.n > 0 };
}


type Avaliacao =
  | { ok: true; pessoa: Pessoa; empresa: Empresa; funcionarioId: string | null; convidadoId: string | null; jti: string | null }
  | { ok: false; resultado: Resultado };

/** Lê o alvo e aplica todas as regras. Com `travar`, segura a linha até o fim da transação. */
async function avaliar(tx: DbOuTx, alvo: Alvo, quando: Date, travar: boolean): Promise<Avaliacao> {
  const m = momento(quando);
  let funcionarioId: string;
  let jti: string | null = null;

  if (alvo.tipo === 'convidado') {
    const l = await carregarConvidado(tx, alvo.convidadoId, travar);
    if (!l) return { ok: false, resultado: bloqueado('nao_encontrado') };
    const pessoa = pessoaConvidado(l);
    const [ja] = await tx
      .select({ n: count() })
      .from(refeicoes)
      .where(and(eq(refeicoes.convidadoId, l.c.id), eq(refeicoes.status, 'valida')));
    const v = avaliarConvidado(
      l.empresa,
      { data: l.c.data, cancelado: l.c.canceladoEm !== null, jaAlmocou: ja.n > 0 },
      m.data,
      m,
    );
    if (!v.ok) return { ok: false, resultado: bloqueado(v.motivo, pessoa, v.mensagem) };
    return { ok: true, pessoa, empresa: l.empresa, funcionarioId: null, convidadoId: l.c.id, jti: null };
  }

  if (alvo.tipo === 'qr') {
    const lido = lerToken(alvo.token, quando.getTime());
    if (!lido.ok) return { ok: false, resultado: bloqueado(lido.motivo) };
    funcionarioId = lido.funcionarioId;
    jti = lido.jti;
  } else {
    funcionarioId = alvo.funcionarioId;
  }

  const l = await carregarFuncionario(tx, funcionarioId, travar);
  if (!l) return { ok: false, resultado: bloqueado('nao_encontrado') };
  const pessoa = pessoaFuncionario(l);

  if (jti) {
    const [usado] = await tx.select({ id: refeicoes.id }).from(refeicoes).where(eq(refeicoes.tokenJti, jti));
    if (usado) return { ok: false, resultado: bloqueado('qr_usado', pessoa) };
  }

  const uso = await usoDoFuncionario(tx, funcionarioId, m.data);
  const v = avaliarFuncionario(
    l.empresa,
    {
      status: l.f.status,
      usuarioAtivo: l.usuarioAtivo,
      diasPermitidos: l.f.diasPermitidos,
      limiteDiario: l.f.limiteDiario,
      limiteMensal: l.f.limiteMensal,
    },
    { diaSemana: m.diaSemana, minutos: m.minutos, ...uso },
  );
  if (!v.ok) return { ok: false, resultado: bloqueado(v.motivo, pessoa, v.mensagem) };
  return { ok: true, pessoa, empresa: l.empresa, funcionarioId, convidadoId: null, jti };
}

/** Só confere, não grava nada. É o que pinta a tela de verde ou vermelho antes da assinatura. */
export async function conferir(alvo: Alvo, agora = relogio()): Promise<Resultado> {
  const a = await avaliar(db, alvo, agora, false);
  return a.ok ? { status: 'liberado', pessoa: a.pessoa } : a.resultado;
}

async function porChave(tx: DbOuTx, chave: string): Promise<Resultado | null> {
  const [r] = await tx.select().from(refeicoes).where(eq(refeicoes.idempotencyKey, chave));
  if (!r) return null;
  const pessoa = r.funcionarioId
    ? pessoaFuncionario((await carregarFuncionario(tx, r.funcionarioId, false))!)
    : pessoaConvidado((await carregarConvidado(tx, r.convidadoId!, false))!);
  if (r.status === 'cancelada') return bloqueado('nao_encontrado', pessoa, 'Essa refeição foi cancelada pelo restaurante.');
  return {
    status: 'liberado',
    pessoa,
    refeicao: { id: r.id, hora: horaDe(r.capturadaEm), seq: r.seq, repetido: true },
  };
}

function violacaoUnica(err: unknown): string | null {
  const e = (err as { cause?: { code?: string; constraint?: string } })?.cause ?? (err as { code?: string; constraint?: string });
  return e?.code === '23505' ? (e.constraint ?? 'desconhecida') : null;
}

/**
 * Registra a refeição. Seguro contra reenvio e concorrência:
 * 1. a Idempotency-Key faz o mesmo pedido devolver a mesma refeição;
 * 2. o FOR UPDATE serializa pedidos da mesma pessoa entre processos;
 * 3. as constraints únicas (pessoa+dia+seq, QR, convidado) são a última barreira.
 */
export async function registrar(p: Pedido): Promise<Resultado> {
  const quando = instanteDaLeitura(p);
  const m = momento(quando);

  const repetido = await porChave(db, p.idempotencyKey);
  if (repetido) return repetido;

  try {
    return await db.transaction(async (tx) => {
      const a = await avaliar(tx, p.alvo, quando, true);
      // A chave é conferida de novo depois da trava: um reenvio simultâneo cai aqui.
      const jaFeito = await porChave(tx, p.idempotencyKey);
      if (jaFeito) return jaFeito;

      if (!a.ok) {
        await auditar(tx, { id: p.atendenteId, papel: 'atendente' }, 'checkin.recusado', {
          entidade: a.resultado.pessoa?.tipo,
          entidadeId: a.resultado.pessoa?.id,
          tabletId: p.tabletId,
          detalhes: { motivo: (a.resultado as { motivo: string }).motivo, metodo: p.alvo.tipo, offline: !!p.offline },
        });
        return a.resultado;
      }

      const seq = await proximoSeq(tx, a.funcionarioId, m.data);
      let assinaturaId: string | null = null;
      if (p.assinaturaPng?.length) {
        const [arq] = await tx
          .insert(arquivos)
          .values({ tipo: 'assinatura', mime: 'image/png', dados: p.assinaturaPng })
          .returning({ id: arquivos.id });
        assinaturaId = arq.id;
      }

      const [ref] = await tx
        .insert(refeicoes)
        .values({
          empresaId: a.empresa.id,
          funcionarioId: a.funcionarioId,
          convidadoId: a.convidadoId,
          data: m.data,
          seq,
          capturadaEm: quando,
          offline: !!p.offline,
          valorCentavos: a.empresa.valorRefeicaoCentavos,
          atendenteId: p.atendenteId,
          tabletId: p.tabletId,
          metodo: p.alvo.tipo,
          assinaturaId,
          idempotencyKey: p.idempotencyKey,
          tokenJti: a.jti,
        })
        .returning();

      await auditar(tx, { id: p.atendenteId, papel: 'atendente' }, 'refeicao.registrada', {
        entidade: 'refeicao',
        entidadeId: ref.id,
        empresaId: a.empresa.id,
        tabletId: p.tabletId,
        detalhes: { metodo: p.alvo.tipo, offline: !!p.offline, seq, data: m.data },
      });

      return {
        status: 'liberado' as const,
        pessoa: a.pessoa,
        refeicao: { id: ref.id, hora: horaDe(quando), seq, repetido: false },
      };
    });
  } catch (err) {
    const c = violacaoUnica(err);
    if (!c) throw err;
    // Corrida perdida para outro processo: a outra requisição já gravou.
    if (c.includes('idempotency')) return (await porChave(db, p.idempotencyKey))!;
    if (c.includes('token_jti')) return bloqueado('qr_usado');
    if (c.includes('convidado')) return bloqueado('convidado_ja_almocou');
    return bloqueado('ja_almocou_hoje');
  }
}

async function proximoSeq(tx: Tx, funcionarioId: string | null, data: string) {
  if (!funcionarioId) return 1;
  // Conta canceladas também: o número nunca é reaproveitado, e a constraint continua valendo.
  const [r] = await tx
    .select({ m: max(refeicoes.seq) })
    .from(refeicoes)
    .where(and(eq(refeicoes.funcionarioId, funcionarioId), eq(refeicoes.data, data)));
  return (r.m ?? 0) + 1;
}

/** Cancela (nunca apaga). Só o restaurante, com motivo, e só com o mês ainda em aberto. */
export async function cancelarRefeicao(refeicaoId: string, adminId: string, motivo: string) {
  return db.transaction(async (tx) => {
    const [r] = await tx.select().from(refeicoes).where(eq(refeicoes.id, refeicaoId)).for('update');
    if (!r) return { ok: false as const, erro: 'Refeição não encontrada.' };
    if (r.status === 'cancelada') return { ok: false as const, erro: 'Essa refeição já está cancelada.' };
    const fechado = await tx.execute<{ status: string }>(sql`
      SELECT status FROM fechamentos
      WHERE empresa_id = ${r.empresaId} AND competencia = ${r.data.slice(0, 7)} AND status <> 'aberto'`);
    if (fechado.rows.length) {
      return { ok: false as const, erro: 'O fechamento desse mês já foi enviado. Reabra o fechamento antes.' };
    }
    await tx
      .update(refeicoes)
      .set({ status: 'cancelada', canceladaEm: new Date(), canceladaPor: adminId, motivoCancelamento: motivo })
      .where(eq(refeicoes.id, refeicaoId));
    await auditar(tx, { id: adminId, papel: 'admin' }, 'refeicao.cancelada', {
      entidade: 'refeicao',
      entidadeId: refeicaoId,
      empresaId: r.empresaId,
      detalhes: { motivo, data: r.data },
    });
    return { ok: true as const };
  });
}

