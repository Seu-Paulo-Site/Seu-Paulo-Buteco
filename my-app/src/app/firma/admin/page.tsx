import { Star } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { exigir } from '@/firma/lib/auth';
import { primeiroNome, reais } from '@/firma/lib/formatos';
import { dataPorExtenso, limitesDoMes, momento, nomeDoMes } from '@/firma/lib/tempo';
import {
  avaliacoesRecentes,
  confirmadosDoDia,
  convidadosDoDia,
  mediaAvaliacoes,
  pratoDoDia,
  totaisPorEmpresa,
} from '@/firma/servicos/consultas';
import Numero from '@/firma/ui/Numero';
import { Cabecalho } from '@/firma/ui/Painel';
import Vazio from '@/firma/ui/Vazio';

export const metadata: Metadata = { title: 'Painel do restaurante' };

export default async function PainelAdmin() {
  const u = await exigir('admin');
  const m = momento();
  const { inicio, fim } = limitesDoMes(m.competencia);
  const [hoje, mes, confirmados, convidados, prato, notas, media] = await Promise.all([
    totaisPorEmpresa(m.data, m.data),
    totaisPorEmpresa(inicio, fim),
    confirmadosDoDia(m.data),
    convidadosDoDia(m.data),
    pratoDoDia(m.data),
    avaliacoesRecentes(6),
    mediaAvaliacoes(inicio, fim),
  ]);

  const nomes = new Map<string, string>();
  for (const l of [...mes, ...confirmados]) nomes.set(l.empresaId, l.empresa);
  const porEmpresa = [...nomes].map(([id, nome]) => ({
    id,
    nome,
    confirmados: confirmados.filter((c) => c.empresaId === id).length,
    hoje: hoje.find((h) => h.empresaId === id)?.quantidade ?? 0,
    mes: mes.find((h) => h.empresaId === id)?.quantidade ?? 0,
    receber: mes.find((h) => h.empresaId === id)?.totalCentavos ?? 0,
  }));
  const totalHoje = hoje.reduce((s, h) => s + h.quantidade, 0);
  const convidadosAtivos = convidados.filter((c) => !c.cancelado);
  const previsao = confirmados.filter((c) => !c.almocou).length + convidadosAtivos.filter((c) => !c.almocou).length;

  return (
    <>
      <Cabecalho
        titulo={`Fala, ${primeiroNome(u.nome)}!`}
        descricao={`${dataPorExtenso(m.data)[0].toUpperCase()}${dataPorExtenso(m.data).slice(1)}. O almoço das empresas parceiras, hoje e no mês.`}
      />

      <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero rotulo="Almoços hoje" valor={totalHoje} tom="ok" />
        <Numero rotulo="Ainda vêm hoje" valor={previsao} detalhe={`${confirmados.length} confirmaram${convidadosAtivos.length ? `, ${convidadosAtivos.length} convidados` : ''}`} />
        <Numero rotulo={`Almoços em ${nomeDoMes(m.competencia).split(' ')[0]}`} valor={mes.reduce((s, h) => s + h.quantidade, 0)} />
        <Numero rotulo="A receber no mês" valor={reais(mes.reduce((s, h) => s + h.totalCentavos, 0))} tom="alerta" />
      </div>

      <div className="grid gap-8 xl:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="empresas-hoje">
          <h2 id="empresas-hoje" className="mb-4 text-xl font-semibold">
            Por empresa
          </h2>
          {porEmpresa.length === 0 ? (
            <Vazio titulo="Nenhum almoço registrado este mês." />
          ) : (
            <div className="f-card overflow-x-auto p-0 pt-5">
              <table className="f-tabela min-w-[560px]">
                <thead>
                  <tr>
                    <th>Empresa</th>
                    <th className="num">Confirmados</th>
                    <th className="num">Hoje</th>
                    <th className="num">No mês</th>
                    <th className="num">A receber</th>
                  </tr>
                </thead>
                <tbody>
                  {porEmpresa.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <Link href={`/firma/admin/refeicoes?empresa=${e.id}`} className="font-medium hover:underline">
                          {e.nome}
                        </Link>
                      </td>
                      <td className="num">{e.confirmados}</td>
                      <td className="num f-numero text-xl text-ok-2">{e.hoje}</td>
                      <td className="num">{e.mes}</td>
                      <td className="num">{reais(e.receber)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="flex flex-col gap-8">
          <section className="f-card" aria-labelledby="prato">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="prato" className="text-sm text-cream/55">
                Prato de hoje
              </h2>
              <Link href="/firma/admin/cardapio" className="text-sm text-cream/60 underline-offset-4 hover:text-cream hover:underline">
                {prato ? 'Editar' : 'Cadastrar'}
              </Link>
            </div>
            {prato ? (
              <>
                <p className="f-titulo mt-3 text-3xl">{prato.nome}</p>
                <p className="mt-2 text-sm text-cream/60">{prato.descricao}</p>
                <p className="mt-1 text-[0.8125rem] text-cream/45">Com {prato.acompanhamentos}.</p>
              </>
            ) : (
              <p className="mt-3 text-[0.9375rem] text-amber">Ninguém cadastrou o prato de hoje. A turma tá esperando!</p>
            )}
          </section>

          <section className="f-card" aria-labelledby="avaliacoes">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 id="avaliacoes" className="text-lg font-semibold">
                Avaliações
              </h2>
              {media?.media != null && (
                <span className="flex items-center gap-1.5 text-sm text-cream/70">
                  <Star size={15} className="fill-amber text-amber" aria-hidden="true" />
                  {media.media.toFixed(1).replace('.', ',')} no mês ({media.total})
                </span>
              )}
            </div>
            {notas.length === 0 ? (
              <p className="text-sm text-cream/50">Nenhuma avaliação ainda.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {notas.map((a, i) => (
                  <li key={i} className="text-[0.9375rem]">
                    <p className="flex items-center gap-2">
                      <span className="text-amber" aria-label={`${a.nota} de 5`}>
                        {'★'.repeat(a.nota)}
                        <span className="text-cream/20">{'★'.repeat(5 - a.nota)}</span>
                      </span>
                      <span className="text-[0.8125rem] text-cream/45">{a.prato ?? 'Almoço'} · {a.empresa}</span>
                    </p>
                    {a.comentario && <p className="mt-1 text-cream/75">“{a.comentario}”</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
