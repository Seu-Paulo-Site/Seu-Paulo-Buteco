import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { exigir } from '@/firma/lib/auth';
import { competenciaAnterior, dataPorExtenso, horaDe, momento, nomeDoMes, proximaCompetencia } from '@/firma/lib/tempo';
import { meuCadastro, minhasRefeicoes } from '@/firma/servicos/eu';
import Calendario from '@/firma/ui/Calendario';
import Vazio from '@/firma/ui/Vazio';

export const metadata: Metadata = { title: 'Histórico' };

export default async function Historico({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const u = await exigir('funcionario');
  const c = (await meuCadastro(u))!;
  const m = momento();
  const { mes } = await searchParams;
  const competencia = mes && /^\d{4}-\d{2}$/.test(mes) && mes <= m.competencia ? mes : m.competencia;
  const refeicoes = await minhasRefeicoes(c.f.id, competencia);
  const validas = refeicoes.filter((r) => r.status === 'valida');
  const porDia = new Map<string, number>();
  for (const r of validas) porDia.set(r.data, (porDia.get(r.data) ?? 0) + 1);
  const titulo = nomeDoMes(competencia);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-2">
        <Link href={`?mes=${competenciaAnterior(competencia)}`} aria-label="Mês anterior" className="rounded-full p-2 text-cream/60 hover:bg-cream/5 hover:text-cream">
          <ChevronLeft size={22} />
        </Link>
        <h1 className="f-titulo text-center text-4xl">{titulo}</h1>
        {competencia < m.competencia ? (
          <Link href={`?mes=${proximaCompetencia(competencia)}`} aria-label="Próximo mês" className="rounded-full p-2 text-cream/60 hover:bg-cream/5 hover:text-cream">
            <ChevronRight size={22} />
          </Link>
        ) : (
          <span className="w-[38px]" />
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="f-card p-5">
          <p className="text-sm text-cream/55">Almoços</p>
          <p className="f-numero mt-2 text-5xl">{validas.length}</p>
        </div>
        <div className="f-card p-5">
          <p className="text-sm text-cream/55">{c.regra.mensal != null ? 'Restam no mês' : 'Sem limite no mês'}</p>
          <p className="f-numero mt-2 text-5xl text-amber">{c.regra.mensal != null ? Math.max(0, c.regra.mensal - validas.length) : '∞'}</p>
        </div>
      </div>

      <section className="f-card p-4" aria-label="Calendário">
        <Calendario competencia={competencia} valores={porDia} hoje={m.data} marcar rotulo={(n) => (n === 1 ? 'almoçou' : `${n} almoços`)} />
      </section>

      <section aria-labelledby="lista">
        <h2 id="lista" className="mb-3 text-lg font-semibold">
          Dia a dia
        </h2>
        {refeicoes.length === 0 ? (
          <Vazio titulo="Nenhum almoço neste mês.">Quando você almoçar no Seu Paulo, ele aparece aqui com data e hora.</Vazio>
        ) : (
          <ul className="f-card divide-y divide-cream/6 p-0">
            {refeicoes.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                <span className={r.status === 'cancelada' ? 'text-cream/40 line-through' : ''}>
                  <span className="block text-[0.9375rem]">{dataPorExtenso(r.data)}</span>
                  <span className="text-[0.8125rem] text-cream/50">às {horaDe(r.capturadaEm)}</span>
                </span>
                {r.status === 'cancelada' ? (
                  <span className="f-chip">Cancelado pelo restaurante</span>
                ) : r.nota ? (
                  <span className="flex items-center gap-1 text-sm text-amber" aria-label={`Você deu ${r.nota} estrelas`}>
                    <Star size={14} className="fill-amber" aria-hidden="true" />
                    {r.nota}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
