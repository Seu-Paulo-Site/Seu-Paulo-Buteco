import { and, count, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/firma/db';
import { convidados, refeicoes } from '@/firma/db/schema';
import { gerarLote } from '@/firma/lib/qr';
import { cancelarRefeicao, registrar, type Alvo } from '@/firma/servicos/checkin';
import { chave, criarAtendente, criarEmpresa, criarFuncionario, QUARTA_12H30 } from './fabrica';

let atendenteId: string;
beforeAll(async () => {
  atendenteId = (await criarAtendente()).id;
});

const pedido = (alvo: Alvo, extra: Partial<Parameters<typeof registrar>[0]> = {}) => ({
  alvo,
  idempotencyKey: chave(),
  atendenteId,
  tabletId: null,
  agora: QUARTA_12H30,
  ...extra,
});

const validas = async (funcionarioId: string) =>
  (
    await db
      .select({ n: count() })
      .from(refeicoes)
      .where(and(eq(refeicoes.funcionarioId, funcionarioId), eq(refeicoes.status, 'valida')))
  )[0].n;

describe('check-in', () => {
  it('registra por QR e guarda o valor da época', async () => {
    const e = await criarEmpresa({ valorRefeicaoCentavos: 3290 });
    const { funcionario } = await criarFuncionario(e.id);
    const [t] = gerarLote(funcionario.id, QUARTA_12H30.getTime());
    const r = await registrar(pedido({ tipo: 'qr', token: t.token }));
    expect(r.status).toBe('liberado');
    const [ref] = await db.select().from(refeicoes).where(eq(refeicoes.funcionarioId, funcionario.id));
    expect(ref).toMatchObject({ valorCentavos: 3290, data: '2026-10-28', seq: 1, metodo: 'qr' });
  });

  it('o mesmo QR não vale duas vezes', async () => {
    const e = await criarEmpresa();
    const { funcionario } = await criarFuncionario(e.id, { limiteDiario: 3 });
    const [t] = gerarLote(funcionario.id, QUARTA_12H30.getTime());
    await registrar(pedido({ tipo: 'qr', token: t.token }));
    const r = await registrar(pedido({ tipo: 'qr', token: t.token }));
    expect(r).toMatchObject({ status: 'bloqueado', motivo: 'qr_usado' });
  });

  it('reenvio com a mesma Idempotency-Key devolve a mesma refeição', async () => {
    const e = await criarEmpresa();
    const { funcionario } = await criarFuncionario(e.id);
    const p = pedido({ tipo: 'manual', funcionarioId: funcionario.id });
    const a = await registrar(p);
    const b = await registrar(p);
    expect(a.status).toBe('liberado');
    expect(b).toMatchObject({ status: 'liberado', refeicao: { repetido: true } });
    expect(await validas(funcionario.id)).toBe(1);
  });

  it('20 requisições simultâneas, chaves diferentes: só 1 entra', async () => {
    const e = await criarEmpresa();
    const { funcionario } = await criarFuncionario(e.id);
    const [t] = gerarLote(funcionario.id, QUARTA_12H30.getTime(), 1);
    const resultados = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        registrar(
          pedido(i % 2 ? { tipo: 'manual', funcionarioId: funcionario.id } : { tipo: 'qr', token: t.token }),
        ),
      ),
    );
    expect(resultados.filter((r) => r.status === 'liberado')).toHaveLength(1);
    expect(await validas(funcionario.id)).toBe(1);
  });

  it('20 requisições simultâneas, mesma chave (tablet reenviando): 1 refeição, todas respondem liberado', async () => {
    const e = await criarEmpresa();
    const { funcionario } = await criarFuncionario(e.id);
    const p = pedido({ tipo: 'manual', funcionarioId: funcionario.id });
    const resultados = await Promise.all(Array.from({ length: 20 }, () => registrar(p)));
    expect(resultados.every((r) => r.status === 'liberado')).toBe(true);
    expect(await validas(funcionario.id)).toBe(1);
  });

  it('limite diário 2 com 20 simultâneas: exatamente 2', async () => {
    const e = await criarEmpresa({ limiteDiarioPadrao: 2 });
    const { funcionario } = await criarFuncionario(e.id);
    await Promise.all(
      Array.from({ length: 20 }, () => registrar(pedido({ tipo: 'manual', funcionarioId: funcionario.id }))),
    );
    const linhas = await db
      .select({ seq: refeicoes.seq })
      .from(refeicoes)
      .where(eq(refeicoes.funcionarioId, funcionario.id));
    expect(linhas.map((l) => l.seq).sort()).toEqual([1, 2]);
  });

  it('offline: vale a hora da leitura, mesmo sincronizando horas depois', async () => {
    const e = await criarEmpresa();
    const { funcionario } = await criarFuncionario(e.id);
    const [t] = gerarLote(funcionario.id, QUARTA_12H30.getTime());
    const r = await registrar(
      pedido(
        { tipo: 'qr', token: t.token },
        { offline: true, capturadaEm: QUARTA_12H30, agora: new Date(QUARTA_12H30.getTime() + 3 * 3600_000) },
      ),
    );
    expect(r.status).toBe('liberado');
    const [ref] = await db.select().from(refeicoes).where(eq(refeicoes.funcionarioId, funcionario.id));
    expect(ref.offline).toBe(true);
    expect(ref.capturadaEm.toISOString()).toBe(QUARTA_12H30.toISOString());
  });

  it('cancelamento libera nova refeição, sem reaproveitar o número', async () => {
    const e = await criarEmpresa();
    const { funcionario } = await criarFuncionario(e.id);
    const alvo = { tipo: 'manual' as const, funcionarioId: funcionario.id };
    const r = await registrar(pedido(alvo));
    if (r.status !== 'liberado') throw new Error('deveria liberar');
    expect(await cancelarRefeicao(r.refeicao!.id, atendenteId, 'Registrado por engano')).toEqual({ ok: true });
    expect(await registrar(pedido(alvo))).toMatchObject({ status: 'liberado', refeicao: { seq: 2 } });
  });

  it('convidado autorizado almoça uma vez, mesmo com dois pedidos simultâneos', async () => {
    const e = await criarEmpresa();
    const [c] = await db
      .insert(convidados)
      .values({ empresaId: e.id, nome: 'Visitante', data: '2026-10-28', autorizadoPor: atendenteId })
      .returning();
    const alvo = { tipo: 'convidado' as const, convidadoId: c.id };
    const [a, b] = await Promise.all([registrar(pedido(alvo)), registrar(pedido(alvo))]);
    expect([a.status, b.status].sort()).toEqual(['bloqueado', 'liberado']);
  });

  it('funcionário desativado é barrado com motivo', async () => {
    const e = await criarEmpresa();
    const { funcionario } = await criarFuncionario(e.id, { status: 'desativado' });
    expect(await registrar(pedido({ tipo: 'manual', funcionarioId: funcionario.id }))).toMatchObject({
      status: 'bloqueado',
      motivo: 'funcionario_desativado',
    });
  });
});
