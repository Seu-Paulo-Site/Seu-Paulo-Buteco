import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { reais } from '../lib/formatos';
import { competenciaAnterior, dataCurta, dataHoraDe, DIAS_CURTOS, diaDaSemana, proximaCompetencia } from '../lib/tempo';
import type { Extrato } from '../servicos/fechamento';
import Numero from './Numero';
import Vazio from './Vazio';

export const STATUS_FECHAMENTO = {
  aberto: { nome: 'Em aberto', classe: 'f-chip f-chip-alerta' },
  enviado: { nome: 'Enviado', classe: 'f-chip' },
  pago: { nome: 'Pago', classe: 'f-chip f-chip-ok' },
} as const;

/** Troca de mês por link (?mes=AAAA-MM), sem passar do mês atual. */
export function SeletorMes({ competencia, atual, titulo, extra = '' }: { competencia: string; atual: string; titulo: string; extra?: string }) {
  return (
    <div className="flex items-center gap-2">
      <Link href={`?mes=${competenciaAnterior(competencia)}${extra}`} aria-label="Mês anterior" className="rounded-full p-2 text-cream/60 hover:bg-cream/5 hover:text-cream">
        <ChevronLeft size={20} />
      </Link>
      <span className="min-w-40 text-center text-lg font-semibold capitalize">{titulo}</span>
      {competencia < atual ? (
        <Link href={`?mes=${proximaCompetencia(competencia)}${extra}`} aria-label="Próximo mês" className="rounded-full p-2 text-cream/60 hover:bg-cream/5 hover:text-cream">
          <ChevronRight size={20} />
        </Link>
      ) : (
        <span className="w-9" />
      )}
    </div>
  );
}

/**
 * O extrato do mês. É a mesma tela para o restaurante e para o RH: os dois olham
 * os mesmos números, dia a dia e pessoa a pessoa.
 */
export default function ExtratoView({ x, baixar, acoes }: { x: Extrato; baixar: string; acoes?: ReactNode }) {
  const st = x.fechamento ? STATUS_FECHAMENTO[x.fechamento.status] : null;
  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero rotulo="Refeições" valor={x.quantidade} detalhe={x.convidados ? `${x.convidados} de convidados` : undefined} />
        <Numero rotulo="Total do mês" valor={reais(x.totalCentavos)} tom="alerta" />
        <Numero rotulo="Manuais no balcão" valor={x.manuais} detalhe="sem QR, conferido pela foto" />
        <div className="f-card flex flex-col gap-2">
          <span className="text-sm text-cream/55">Fechamento</span>
          {st ? <span className={`${st.classe} self-start`}>{st.nome}</span> : <span className="text-cream/60">Ainda não gerado</span>}
          {x.fechamento?.enviadoEm && <span className="text-[0.8125rem] text-cream/45">Enviado em {dataHoraDe(x.fechamento.enviadoEm)}</span>}
          {x.fechamento?.pagoEm && <span className="text-[0.8125rem] text-cream/45">Pago em {dataHoraDe(x.fechamento.pagoEm)}</span>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <a href={`${baixar}&formato=pdf`} className="f-btn f-btn-fantasma f-btn-pequeno">
          <FileText size={16} aria-hidden="true" /> Baixar PDF
        </a>
        <a href={`${baixar}&formato=xlsx`} className="f-btn f-btn-fantasma f-btn-pequeno">
          <FileSpreadsheet size={16} aria-hidden="true" /> Baixar Excel
        </a>
        {acoes}
      </div>

      {x.quantidade === 0 && x.canceladas.length === 0 ? (
        <Vazio titulo="Nenhuma refeição neste mês." />
      ) : (
        <div className="grid gap-8 xl:grid-cols-2">
          <section aria-labelledby="dia-a-dia">
            <h2 id="dia-a-dia" className="mb-3 text-lg font-semibold">
              Dia a dia
            </h2>
            <div className="f-card p-0 pt-4">
              <table className="f-tabela">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th className="num">Refeições</th>
                    <th className="num">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {x.porDia.map((d) => (
                    <tr key={d.data}>
                      <td>
                        {dataCurta(d.data)} <span className="text-cream/45">{DIAS_CURTOS[diaDaSemana(d.data)]}</span>
                      </td>
                      <td className="num">{d.quantidade}</td>
                      <td className="num">{reais(d.totalCentavos)}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold">
                    <td>Total</td>
                    <td className="num">{x.quantidade}</td>
                    <td className="num">{reais(x.totalCentavos)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
          <section aria-labelledby="por-pessoa">
            <h2 id="por-pessoa" className="mb-3 text-lg font-semibold">
              Funcionário a funcionário
            </h2>
            <div className="f-card p-0 pt-4">
              <table className="f-tabela">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th className="num">Refeições</th>
                    <th className="num">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {x.porPessoa.map((p, i) => (
                    <tr key={i}>
                      <td>
                        {p.nome}
                        <span className="block text-[0.8125rem] text-cream/45">{p.convidado ? 'Convidado' : (p.setor ?? '')}</span>
                      </td>
                      <td className="num">{p.quantidade}</td>
                      <td className="num">{reais(p.totalCentavos)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {x.canceladas.length > 0 && (
        <section aria-labelledby="canceladas">
          <h2 id="canceladas" className="mb-3 text-lg font-semibold">
            Canceladas pelo restaurante <span className="text-sm font-normal text-cream/50">(fora da conta)</span>
          </h2>
          <ul className="f-card divide-y divide-cream/6 p-0">
            {x.canceladas.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:justify-between">
                <span>
                  {dataCurta(r.data)} · {r.nome}
                </span>
                <span className="text-sm text-cream/55">{r.motivoCancelamento}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
