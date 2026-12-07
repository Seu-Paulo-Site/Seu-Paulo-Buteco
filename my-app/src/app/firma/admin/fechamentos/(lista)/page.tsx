import { and, eq, inArray } from 'drizzle-orm';
import type { Metadata } from 'next';
import { exigir } from '@/firma/lib/auth';
import Link from 'next/link';
import { db } from '@/firma/db';
import { empresas, fechamentos } from '@/firma/db/schema';
import { reais } from '@/firma/lib/formatos';
import { limitesDoMes, momento, nomeDoMes } from '@/firma/lib/tempo';
import { totaisPorEmpresa } from '@/firma/servicos/consultas';
import { SeletorMes, STATUS_FECHAMENTO } from '@/firma/ui/Extrato';
import { Cabecalho } from '@/firma/ui/Painel';
import Vazio from '@/firma/ui/Vazio';
import AcoesFechamento from '../AcoesFechamento';

export const metadata: Metadata = { title: 'Fechamentos' };

export default async function Fechamentos({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await exigir('admin');
  const atual = momento().competencia;
  const { mes } = await searchParams;
  const competencia = mes && /^\d{4}-\d{2}$/.test(mes) && mes <= atual ? mes : atual;
  const { inicio, fim } = limitesDoMes(competencia);

  const [totais, ativas, feitos] = await Promise.all([
    totaisPorEmpresa(inicio, fim),
    db.select({ id: empresas.id, nome: empresas.nomeFantasia, email: empresas.email }).from(empresas).where(eq(empresas.status, 'ativa')),
    db.select().from(fechamentos).where(eq(fechamentos.competencia, competencia)),
  ]);
  // empresas ativas + qualquer uma que teve almoço no mês (mesmo se pausada depois)
  const ids = [...new Set([...ativas.map((a) => a.id), ...totais.map((t) => t.empresaId)])];
  const info = ids.length ? await db.select({ id: empresas.id, nome: empresas.nomeFantasia, email: empresas.email }).from(empresas).where(and(inArray(empresas.id, ids))) : [];
  const linhas = info
    .map((e) => ({ ...e, total: totais.find((t) => t.empresaId === e.id), fechamento: feitos.find((f) => f.empresaId === e.id) ?? null }))
    .sort((a, b) => (b.total?.totalCentavos ?? 0) - (a.total?.totalCentavos ?? 0));
  const somaMes = linhas.reduce((s, l) => s + (l.total?.totalCentavos ?? 0), 0);
  const recebido = linhas.filter((l) => l.fechamento?.status === 'pago').reduce((s, l) => s + l.fechamento!.totalCentavos, 0);

  return (
    <>
      <Cabecalho
        titulo="Fechamentos"
        descricao={`Gere o extrato de cada empresa, mande por e-mail com PDF e Excel e marque quando pagar. Em ${nomeDoMes(competencia)}: ${reais(somaMes)} no total, ${reais(recebido)} já recebidos.`}
        acao={<SeletorMes competencia={competencia} atual={atual} titulo={nomeDoMes(competencia)} />}
      />
      {competencia === atual && (
        <p className="mb-6 text-sm text-amber">O mês ainda não acabou: os totais vão mudar até o último almoço. O normal é fechar no dia 1º.</p>
      )}
      {linhas.length === 0 ? (
        <Vazio titulo="Nenhuma empresa com almoço neste mês." />
      ) : (
        <ul className="flex flex-col gap-3">
          {linhas.map((l) => {
            const st = l.fechamento ? STATUS_FECHAMENTO[l.fechamento.status] : null;
            return (
              <li key={l.id} className="f-card grid gap-4 lg:grid-cols-[1.2fr_auto_auto_1.4fr] lg:items-center">
                <div>
                  <Link href={`/firma/admin/fechamentos/${l.id}?mes=${competencia}`} className="text-lg font-semibold hover:underline">
                    {l.nome}
                  </Link>
                  <p className="text-[0.8125rem] text-cream/45">{l.email}</p>
                </div>
                <div className="lg:text-right">
                  <p className="f-numero text-3xl">{reais(l.total?.totalCentavos ?? 0)}</p>
                  <p className="text-[0.8125rem] text-cream/50">{l.total?.quantidade ?? 0} refeições</p>
                </div>
                <div>{st ? <span className={st.classe}>{st.nome}</span> : <span className="f-chip">Não gerado</span>}</div>
                <AcoesFechamento empresa={l.id} mes={competencia} status={l.fechamento?.status ?? null} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
