import 'server-only';
import ExcelJS from 'exceljs';
import type { Extrato } from '../servicos/fechamento';
import { dataCurta, DIAS_CURTOS, diaDaSemana } from '../lib/tempo';

const MOEDA = '"R$" #,##0.00';
const VERMELHO = 'FFA42129';
const CREME = 'FFF7F2E8';

function cabecalho(ws: ExcelJS.Worksheet) {
  const r = ws.getRow(1);
  r.font = { bold: true, color: { argb: CREME } };
  r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: VERMELHO } };
  r.height = 20;
  ws.views = [{ state: 'frozen', ySplit: 1 }];
}

/**
 * Excel do fechamento. Totais com fórmula (SOMA), para quem conferir no RH ver de
 * onde vem cada número e poder filtrar à vontade.
 */
export async function gerarXlsxFechamento(x: Extrato): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Seu Paulo Empresas';
  wb.created = new Date();

  // Resumo na frente (as fórmulas apontam para a aba Dia a dia, criada logo abaixo)
  const ud = x.porDia.length + 1;
  const res = wb.addWorksheet('Resumo', { properties: { tabColor: { argb: VERMELHO } } });
  res.columns = [{ width: 28 }, { width: 40 }];
  const linhas: [string, ExcelJS.CellValue][] = [
    ['Seu Paulo Buteco — fechamento', ''],
    ['Empresa', x.empresa.razaoSocial],
    ['Nome fantasia', x.empresa.nomeFantasia],
    ['Competência', x.titulo],
    ['Refeições', { formula: `'Dia a dia'!C${ud + 1}` }],
    ['Total a pagar', { formula: `'Dia a dia'!D${ud + 1}` }],
    ['Convidados', x.convidados],
    ['Registradas manualmente', x.manuais],
    ['Canceladas (fora da conta)', x.canceladas.length],
    ['Situação', x.fechamento?.status === 'pago' ? 'Pago' : x.fechamento?.status === 'enviado' ? 'Enviado' : 'Aberto'],
  ];
  linhas.forEach(([a, b]) => res.addRow([a, b]));
  res.getRow(1).font = { bold: true, size: 14, color: { argb: VERMELHO } };
  res.getCell('B6').numFmt = MOEDA;
  res.getCell('B6').font = { bold: true, size: 13 };
  for (let i = 2; i <= linhas.length; i++) res.getCell(`A${i}`).font = { color: { argb: 'FF6B5E57' } };


  // Refeições, linha a linha: a base de tudo
  const det = wb.addWorksheet('Refeições');
  det.columns = [
    { header: 'Data', key: 'data', width: 12 },
    { header: 'Dia', key: 'dia', width: 6 },
    { header: 'Hora', key: 'hora', width: 8 },
    { header: 'Nome', key: 'nome', width: 34 },
    { header: 'Setor', key: 'setor', width: 22 },
    { header: 'Registro', key: 'metodo', width: 12 },
    { header: 'Situação', key: 'status', width: 34 },
    { header: 'Valor', key: 'valor', width: 12, style: { numFmt: MOEDA } },
  ];
  for (const r of x.refeicoes) {
    det.addRow({
      data: dataCurta(r.data),
      dia: DIAS_CURTOS[diaDaSemana(r.data)],
      hora: r.hora,
      nome: r.nome,
      setor: r.convidadoId ? 'Convidado' : (r.setor ?? ''),
      metodo: r.metodo === 'qr' ? 'QR' : r.metodo === 'manual' ? 'Manual' : 'Convidado',
      status: r.status === 'valida' ? 'Válida' : `Cancelada: ${r.motivoCancelamento ?? ''}`,
      // cancelada vale zero: continua visível, mas não entra na conta
      valor: r.status === 'valida' ? r.valorCentavos / 100 : 0,
    });
  }
  cabecalho(det);
  const ultimaDet = det.rowCount;
  const total = det.addRow({ nome: 'Total', valor: { formula: `SUM(H2:H${ultimaDet})` } });
  total.font = { bold: true };
  det.autoFilter = { from: 'A1', to: `H${ultimaDet}` };

  // Dia a dia
  const dias = wb.addWorksheet('Dia a dia');
  dias.columns = [
    { header: 'Data', key: 'data', width: 12 },
    { header: 'Dia', key: 'dia', width: 6 },
    { header: 'Refeições', key: 'q', width: 11 },
    { header: 'Valor', key: 'v', width: 14, style: { numFmt: MOEDA } },
  ];
  for (const d of x.porDia) dias.addRow({ data: dataCurta(d.data), dia: DIAS_CURTOS[diaDaSemana(d.data)], q: d.quantidade, v: d.totalCentavos / 100 });
  cabecalho(dias);
  dias.addRow({ data: 'Total', q: { formula: `SUM(C2:C${ud})` }, v: { formula: `SUM(D2:D${ud})` } }).font = { bold: true };

  // Por funcionário
  const pes = wb.addWorksheet('Por funcionário');
  pes.columns = [
    { header: 'Nome', key: 'nome', width: 34 },
    { header: 'Setor', key: 'setor', width: 22 },
    { header: 'Refeições', key: 'q', width: 11 },
    { header: 'Valor', key: 'v', width: 14, style: { numFmt: MOEDA } },
  ];
  for (const p of x.porPessoa) pes.addRow({ nome: p.nome, setor: p.convidado ? 'Convidado' : (p.setor ?? ''), q: p.quantidade, v: p.totalCentavos / 100 });
  cabecalho(pes);
  const up = pes.rowCount;
  pes.addRow({ nome: 'Total', q: { formula: `SUM(C2:C${up})` }, v: { formula: `SUM(D2:D${up})` } }).font = { bold: true };

  return Buffer.from(await wb.xlsx.writeBuffer());
}
