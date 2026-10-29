import ExcelJS from 'exceljs';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/firma/db';
import { empresas } from '@/firma/db/schema';
import { gerarPdfFechamento } from '@/firma/relatorios/pdf';
import { gerarXlsxFechamento } from '@/firma/relatorios/xlsx';
import { cancelarRefeicao, registrar } from '@/firma/servicos/checkin';
import { gerarFechamento, montarExtrato, mudarStatusFechamento } from '@/firma/servicos/fechamento';
import { chave, criarAtendente, criarEmpresa, criarFuncionario, QUARTA_12H30 } from './fabrica';

const QUINTA_12H30 = new Date('2026-10-29T15:30:00Z');

describe('fechamento do mês', () => {
  let atendenteId: string;
  let empresaId: string;
  let canceladaId: string;

  beforeAll(async () => {
    atendenteId = (await criarAtendente()).id;
    const e = await criarEmpresa({ valorRefeicaoCentavos: 2500 });
    empresaId = e.id;
    const a = (await criarFuncionario(e.id)).funcionario;
    const b = (await criarFuncionario(e.id)).funcionario;
    const p = (alvo: string, agora: Date) =>
      registrar({ alvo: { tipo: 'manual', funcionarioId: alvo }, idempotencyKey: chave(), atendenteId, tabletId: null, agora });
    await p(a.id, QUARTA_12H30);
    const r = await p(b.id, QUARTA_12H30);
    if (r.status !== 'liberado') throw new Error('deveria liberar');
    canceladaId = r.refeicao!.id;
    // o restaurante muda o valor no meio do mês
    await db.update(empresas).set({ valorRefeicaoCentavos: 3000 }).where(eq(empresas.id, e.id));
    await p(a.id, QUINTA_12H30);
    await cancelarRefeicao(canceladaId, atendenteId, 'teste de cancelamento');
  });

  it('soma só as válidas, cada uma com o valor da época', async () => {
    const x = await montarExtrato(empresaId, '2026-10');
    expect(x.quantidade).toBe(2);
    expect(x.totalCentavos).toBe(2500 + 3000);
    expect(x.canceladas).toHaveLength(1);
    expect(x.porDia.map((d) => d.data)).toEqual(['2026-10-28', '2026-10-29']);
  });

  it('gera, trava depois de enviado e só paga depois de enviar', async () => {
    const ator = { id: atendenteId, papel: 'admin' as const };
    expect(await gerarFechamento(empresaId, '2026-10', ator)).toHaveProperty('ok');
    expect(await mudarStatusFechamento(empresaId, '2026-10', 'pago', ator)).toHaveProperty('erro');
  });

  it('cancelar depois do fechamento enviado é bloqueado', async () => {
    const ator = { id: atendenteId, papel: 'admin' as const };
    await db.execute(`UPDATE fechamentos SET status = 'enviado' WHERE empresa_id = '${empresaId}'` as never);
    const x = await montarExtrato(empresaId, '2026-10');
    const valida = x.refeicoes.find((r) => r.status === 'valida')!;
    expect(await cancelarRefeicao(valida.id, atendenteId, 'tarde demais')).toMatchObject({ ok: false });
    expect(await mudarStatusFechamento(empresaId, '2026-10', 'pago', ator)).toHaveProperty('ok');
  });

  it('Excel tem as abas e o total por fórmula', async () => {
    const x = await montarExtrato(empresaId, '2026-10');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await gerarXlsxFechamento(x)) as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Resumo', 'Refeições', 'Dia a dia', 'Por funcionário']);
    const total = wb.getWorksheet('Resumo')!.getCell('B6').value as { formula: string };
    expect(total.formula).toBe("'Dia a dia'!D4");
    const dias = wb.getWorksheet('Dia a dia')!;
    expect(dias.getCell('D2').value).toBe(25);
    expect(dias.getCell('D3').value).toBe(30);
    expect((dias.getCell('D4').value as { formula: string }).formula).toBe('SUM(D2:D3)');
  });

  it('PDF sai com cara de PDF', async () => {
    const pdf = await gerarPdfFechamento(await montarExtrato(empresaId, '2026-10'));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(5000);
  });
});
