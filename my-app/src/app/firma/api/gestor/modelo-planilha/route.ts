import ExcelJS from 'exceljs';
import { exigir } from '@/firma/lib/auth';

/** Planilha modelo para importar funcionários. */
export async function GET() {
  await exigir('gestor');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Funcionários');
  ws.columns = [
    { header: 'nome', width: 32 },
    { header: 'cpf', width: 18 },
    { header: 'celular', width: 18 },
    { header: 'email', width: 30 },
    { header: 'setor', width: 18 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.addRow(['Maria Aparecida da Silva', '529.982.247-25', '(31) 98888-7777', 'maria@empresa.com.br', 'Obra Centro']);
  const buffer = await wb.xlsx.writeBuffer();
  return new Response(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="modelo-funcionarios.xlsx"',
    },
  });
}
