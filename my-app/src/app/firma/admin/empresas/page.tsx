import { asc, sql } from 'drizzle-orm';
import type { Metadata } from 'next';
import { exigir } from '@/firma/lib/auth';
import Link from 'next/link';
import { decidirEmpresa } from '@/firma/acoes/admin';
import { db } from '@/firma/db';
import { empresas, funcionarios } from '@/firma/db/schema';
import { formatarCnpj, formatarTelefone, reais } from '@/firma/lib/formatos';
import { dataCurta, limitesDoMes, momento } from '@/firma/lib/tempo';
import { totaisPorEmpresa } from '@/firma/servicos/consultas';
import BotaoAcao from '@/firma/ui/BotaoAcao';
import { Cabecalho } from '@/firma/ui/Painel';
import Vazio from '@/firma/ui/Vazio';

export const metadata: Metadata = { title: 'Empresas' };

const STATUS = {
  ativa: { nome: 'Ativa', classe: 'f-chip f-chip-ok' },
  em_analise: { nome: 'Em análise', classe: 'f-chip f-chip-alerta' },
  recusada: { nome: 'Recusada', classe: 'f-chip f-chip-erro' },
  desativada: { nome: 'Pausada', classe: 'f-chip' },
};

export default async function Empresas() {
  await exigir('admin');
  const m = momento();
  const { inicio, fim } = limitesDoMes(m.competencia);
  const [lista, totais] = await Promise.all([
    db
      .select({
        e: empresas,
        funcionarios: sql<number>`(SELECT count(*) FROM ${funcionarios} f WHERE f.empresa_id = ${empresas.id} AND f.status = 'aprovado')`.mapWith(Number),
      })
      .from(empresas)
      .orderBy(asc(empresas.nomeFantasia)),
    totaisPorEmpresa(inicio, fim),
  ]);
  const porId = new Map(totais.map((t) => [t.empresaId, t]));
  const analise = lista.filter((l) => l.e.status === 'em_analise');
  const demais = lista.filter((l) => l.e.status !== 'em_analise');

  return (
    <>
      <Cabecalho titulo="Empresas parceiras" descricao="Aprove os cadastros, combine o valor da refeição e ajuste as regras de cada convênio." />

      {analise.length > 0 && (
        <section className="mb-10" aria-labelledby="analise">
          <h2 id="analise" className="mb-4 text-xl font-semibold">
            Esperando aprovação <span className="text-amber">({analise.length})</span>
          </h2>
          <ul className="grid gap-3 lg:grid-cols-2">
            {analise.map(({ e }) => (
              <li key={e.id} className="f-card flex flex-col gap-4">
                <div>
                  <p className="text-lg font-semibold">{e.nomeFantasia}</p>
                  <p className="text-[0.8125rem] text-cream/50">
                    {e.razaoSocial} · CNPJ {formatarCnpj(e.cnpj)}
                  </p>
                  <p className="mt-3 text-[0.9375rem] text-cream/75">
                    {e.responsavel} · {e.email} · {formatarTelefone(e.telefone)}
                  </p>
                  <p className="mt-1 text-[0.8125rem] text-cream/45">Cadastro em {dataCurta(momento(e.criadoEm).data)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <BotaoAcao acao={decidirEmpresa} campos={{ id: e.id, status: 'ativa' }} className="f-btn f-btn-ok f-btn-pequeno">
                    Aprovar
                  </BotaoAcao>
                  <BotaoAcao acao={decidirEmpresa} campos={{ id: e.id, status: 'recusada' }}>
                    Recusar
                  </BotaoAcao>
                  <Link href={`/firma/admin/empresas/${e.id}`} className="f-btn f-btn-fantasma f-btn-pequeno">
                    Configurar antes
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {demais.length === 0 ? (
        <Vazio titulo="Nenhuma empresa parceira ainda.">
          Mande o link seupaulobuteco.com.br/firma para o RH das empresas da região se cadastrar.
        </Vazio>
      ) : (
        <div className="f-card overflow-x-auto p-0 pt-5">
          <table className="f-tabela min-w-[720px]">
            <thead>
              <tr>
                <th>Empresa</th>
                <th>Situação</th>
                <th className="num">Valor</th>
                <th className="num">Liberados</th>
                <th className="num">Almoços no mês</th>
                <th className="num">A receber</th>
              </tr>
            </thead>
            <tbody>
              {demais.map(({ e, funcionarios: n }) => (
                <tr key={e.id} className="hover:bg-cream/[0.03]">
                  <td>
                    <Link href={`/firma/admin/empresas/${e.id}`} className="font-medium underline-offset-4 hover:underline">
                      {e.nomeFantasia}
                    </Link>
                    <span className="block text-[0.8125rem] text-cream/45">{e.responsavel}</span>
                  </td>
                  <td>
                    <span className={STATUS[e.status].classe}>{STATUS[e.status].nome}</span>
                  </td>
                  <td className="num">{reais(e.valorRefeicaoCentavos)}</td>
                  <td className="num">{n}</td>
                  <td className="num f-numero text-xl">{porId.get(e.id)?.quantidade ?? 0}</td>
                  <td className="num">{reais(porId.get(e.id)?.totalCentavos ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
