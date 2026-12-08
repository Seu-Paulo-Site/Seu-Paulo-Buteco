import { z } from '@/firma/lib/validacao';
import { rota } from '@/firma/lib/api';
import { exigirApi } from '@/firma/lib/auth';
import { gerarPdfFechamento } from '@/firma/relatorios/pdf';
import { gerarXlsxFechamento } from '@/firma/relatorios/xlsx';
import { montarExtrato } from '@/firma/servicos/fechamento';

export const runtime = 'nodejs';

const params = z.object({
  mes: z.string().regex(/^\d{4}-\d{2}$/),
  formato: z.enum(['pdf', 'xlsx']),
  empresa: z.uuid().optional(),
});

/** Extrato do mês em PDF ou Excel. Gestor só baixa o da própria empresa. */
export const GET = rota(async (req: Request) => {
  const u = await exigirApi('admin', 'gestor');
  const p = params.parse(Object.fromEntries(new URL(req.url).searchParams));
  const empresaId = u.papel === 'gestor' ? u.empresaId! : p.empresa;
  if (!empresaId) return Response.json({ erro: 'Informe a empresa.' }, { status: 400 });

  const x = await montarExtrato(empresaId, p.mes);
  if (!x.empresa) return Response.json({ erro: 'Empresa não encontrada.' }, { status: 404 });
  const nome = `fechamento-${x.empresa.nomeFantasia.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}-${p.mes}`;
  const pdf = p.formato === 'pdf';
  const arquivo = pdf ? await gerarPdfFechamento(x) : await gerarXlsxFechamento(x);
  return new Response(new Uint8Array(arquivo), {
    headers: {
      'Content-Type': pdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${nome}.${p.formato}"`,
      'Cache-Control': 'private, no-store',
    },
  });
});
