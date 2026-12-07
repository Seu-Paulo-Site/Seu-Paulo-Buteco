import { Download } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { exigir } from '@/firma/lib/auth';
import { primeiroNome, reais } from '@/firma/lib/formatos';
import { dataPorExtenso, horaDe, limitesDoMes, momento, nomeDoMes } from '@/firma/lib/tempo';
import { confirmadosDoDia, empresa, listarFuncionarios, refeicoesDoPeriodo } from '@/firma/servicos/consultas';
import Calendario from '@/firma/ui/Calendario';
import Folha from '@/firma/ui/Folha';
import Numero from '@/firma/ui/Numero';
import { Cabecalho } from '@/firma/ui/Painel';
import { preCarregarPapel } from '@/firma/ui/papel';

export const metadata: Metadata = { title: 'Painel' };

const saudacao = (min: number) => (min < 12 * 60 ? 'Bom dia' : min < 18 * 60 ? 'Boa tarde' : 'Boa noite');

export default async function PainelGestor() {
  preCarregarPapel();
  const u = await exigir('gestor');
  const m = momento();
  const { inicio, fim } = limitesDoMes(m.competencia);
  const [e, doMes, confirmados, pessoas] = await Promise.all([
    empresa(u.empresaId!),
    refeicoesDoPeriodo(u.empresaId!, inicio, fim, true),
    confirmadosDoDia(m.data, u.empresaId!),
    listarFuncionarios(u.empresaId!, m.competencia),
  ]);
  const deHoje = doMes.filter((r) => r.data === m.data);
  const total = doMes.reduce((s, r) => s + r.valorCentavos, 0);
  const porDia = new Map<string, number>();
  for (const r of doMes) porDia.set(r.data, (porDia.get(r.data) ?? 0) + 1);
  const quemMais = [...pessoas].filter((p) => p.noMes > 0).sort((a, b) => b.noMes - a.noMes).slice(0, 8);
  const maiorUso = quemMais[0]?.noMes ?? 1;
  const liberados = pessoas.filter((p) => p.status === 'aprovado').length;

  return (
    <>
      <Cabecalho
        titulo={`${saudacao(m.minutos)}, ${primeiroNome(u.nome)}`}
        descricao={`${dataPorExtenso(m.data)[0].toUpperCase()}${dataPorExtenso(m.data).slice(1)}. O almoço da ${e!.nomeFantasia} no Seu Paulo, em tempo real.`}
      />

      <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero rotulo="Almoçaram hoje" valor={deHoje.length} detalhe={`de ${liberados} liberados`} tom="ok" />
        <Numero rotulo="Confirmaram hoje" valor={confirmados.length} detalhe="tocaram em “Vou almoçar”" />
        <Numero rotulo={`Almoços em ${nomeDoMes(m.competencia).split(' ')[0]}`} valor={doMes.length} />
        <Numero rotulo="Custo do mês até agora" valor={reais(total)} detalhe={`${reais(e!.valorRefeicaoCentavos)} por refeição`} tom="alerta" />
      </div>

      <div className="grid gap-8 xl:grid-cols-[1.2fr_1fr]">
        <section aria-labelledby="folha-hoje">
          <h2 id="folha-hoje" className="sr-only">
            Quem almoçou hoje
          </h2>
          <Folha
            titulo={`Lista almoço ${e!.nomeFantasia}`}
            subtitulo={`${dataPorExtenso(m.data)} · ${deHoje.length} ${deHoje.length === 1 ? 'almoço' : 'almoços'}`}
            vazia={m.minutos < 11 * 60 + 30 ? 'O almoço começa às 11h30. A folha enche sozinha.' : 'Ninguém da equipe passou no balcão ainda.'}
            linhas={deHoje.map((r) => ({
              id: r.id,
              nome: r.nome,
              hora: horaDe(r.capturadaEm),
              assinaturaId: r.assinaturaId,
              detalhe: r.metodo === 'manual' ? 'manual' : undefined,
            }))}
            acao={
              <a
                href={`/firma/api/relatorios/folha?data=${m.data}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-ink/25 px-3 py-1 text-xs font-semibold text-ink transition-colors hover:bg-ink/5"
              >
                <Download size={13} aria-hidden="true" /> Baixar em PDF
              </a>
            }
          />
        </section>

        <div className="flex flex-col gap-8">
          <section className="f-card" aria-labelledby="calendario">
            <div className="mb-5 flex items-baseline justify-between">
              <h2 id="calendario" className="text-lg font-semibold">
                {nomeDoMes(m.competencia)[0].toUpperCase() + nomeDoMes(m.competencia).slice(1)}
              </h2>
              <Link href="/firma/gestor/extrato" className="text-sm text-cream/60 underline-offset-4 hover:text-cream hover:underline">
                Ver extrato
              </Link>
            </div>
            <Calendario competencia={m.competencia} valores={porDia} hoje={m.data} rotulo={(n) => `${n} ${n === 1 ? 'almoço' : 'almoços'}`} />
          </section>

          <section className="f-card" aria-labelledby="consumo">
            <h2 id="consumo" className="mb-5 text-lg font-semibold">
              Quem mais almoçou no mês
            </h2>
            {quemMais.length === 0 ? (
              <p className="text-sm text-cream/50">Ninguém almoçou este mês ainda.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {quemMais.map((p) => (
                  <li key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5">
                    <Link href={`/firma/gestor/funcionarios/${p.id}`} className="truncate text-[0.9375rem] hover:underline">
                      {p.nome}
                    </Link>
                    <span className="f-numero text-lg">{p.noMes}</span>
                    <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-cream/8">
                      <span className="block h-full rounded-full bg-amber/80" style={{ width: `${(p.noMes / maiorUso) * 100}%` }} />
                    </span>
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
