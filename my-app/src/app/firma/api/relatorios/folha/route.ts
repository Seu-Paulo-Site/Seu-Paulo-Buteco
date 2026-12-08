import { inArray } from 'drizzle-orm';
import { z } from '@/firma/lib/validacao';
import { db } from '@/firma/db';
import { arquivos } from '@/firma/db/schema';
import { rota } from '@/firma/lib/api';
import { exigirApi } from '@/firma/lib/auth';
import { dataCurta, horaDe, momento } from '@/firma/lib/tempo';
import { gerarPdfFolha } from '@/firma/relatorios/pdf';
import { empresa as buscarEmpresa, refeicoesDoPeriodo } from '@/firma/servicos/consultas';

export const runtime = 'nodejs';

const params = z.object({ data: z.iso.date().optional(), empresa: z.uuid().optional() });

/** A lista do dia no formato da folha de papel, com as assinaturas do balcão. */
export const GET = rota(async (req: Request) => {
  const u = await exigirApi('admin', 'gestor');
  const p = params.parse(Object.fromEntries(new URL(req.url).searchParams));
  const empresaId = u.papel === 'gestor' ? u.empresaId! : p.empresa;
  if (!empresaId) return Response.json({ erro: 'Informe a empresa.' }, { status: 400 });
  const data = p.data ?? momento().data;

  const e = await buscarEmpresa(empresaId);
  if (!e) return Response.json({ erro: 'Empresa não encontrada.' }, { status: 404 });
  const lista = await refeicoesDoPeriodo(empresaId, data, data, true);
  const ids = lista.map((r) => r.assinaturaId).filter((x): x is string => !!x);
  const imgs = ids.length ? await db.select({ id: arquivos.id, dados: arquivos.dados }).from(arquivos).where(inArray(arquivos.id, ids)) : [];
  const porId = new Map(imgs.map((i) => [i.id, i.dados]));

  const pdf = await gerarPdfFolha(
    e.nomeFantasia,
    data,
    lista.map((r) => ({ nome: r.nome, hora: horaDe(r.capturadaEm), assinatura: r.assinaturaId ? (porId.get(r.assinaturaId) ?? null) : null })),
  );
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="lista-almoco-${dataCurta(data).replace(/\//g, '-')}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
});
