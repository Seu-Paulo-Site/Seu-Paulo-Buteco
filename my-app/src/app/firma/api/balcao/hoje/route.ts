import { rota } from '@/firma/lib/api';
import { exigirBalcaoApi } from '@/firma/lib/auth';
import { horaDe, momento } from '@/firma/lib/tempo';
import { confirmadosDoDia, convidadosDoDia, pratoDoDia, refeicoesDoPeriodo } from '@/firma/servicos/consultas';

/** A folha do dia ao vivo, por empresa. O tablet consulta a cada poucos segundos. */
export const GET = rota(async () => {
  await exigirBalcaoApi();
  const { data } = momento();
  const [refeicoes, confirmados, convidados, prato] = await Promise.all([
    refeicoesDoPeriodo(null, data, data, true),
    confirmadosDoDia(data),
    convidadosDoDia(data),
    pratoDoDia(data),
  ]);
  const empresas = new Map<string, { id: string; nome: string; confirmados: number; pessoas: { id: string; nome: string; hora: string; metodo: string }[] }>();
  const da = (id: string, nome: string) => {
    if (!empresas.has(id)) empresas.set(id, { id, nome, confirmados: 0, pessoas: [] });
    return empresas.get(id)!;
  };
  for (const c of confirmados) da(c.empresaId, c.empresa).confirmados++;
  for (const r of refeicoes) da(r.empresaId, r.empresa).pessoas.push({ id: r.id, nome: r.nome, hora: horaDe(r.capturadaEm), metodo: r.metodo });
  for (const e of empresas.values()) e.pessoas.reverse(); // mais recente primeiro

  return Response.json({
    data,
    prato: prato?.nome ?? null,
    total: refeicoes.length,
    empresas: [...empresas.values()].sort((a, b) => b.pessoas.length - a.pessoas.length),
    convidados: convidados.filter((c) => !c.cancelado).map((c) => ({ id: c.id, nome: c.nome, empresa: c.empresa, observacao: c.observacao, almocou: c.almocou })),
  });
});
