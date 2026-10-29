import { and, asc, between } from 'drizzle-orm';
import type { Metadata } from 'next';
import { apagarPrato, salvarPrato } from '@/firma/acoes/admin';
import { db } from '@/firma/db';
import { pratosDoDia } from '@/firma/db/schema';
import { exigir } from '@/firma/lib/auth';
import { dataPorExtenso, diaDaSemana, momento, somarDias } from '@/firma/lib/tempo';
import BotaoAcao from '@/firma/ui/BotaoAcao';
import { Enviar, Formulario } from '@/firma/ui/Formulario';
import { Cabecalho } from '@/firma/ui/Painel';

export const metadata: Metadata = { title: 'Prato do dia' };

const ACOMPANHAMENTOS = 'arroz, feijão, farofa, ovo e salada';

export default async function Cardapio({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  await exigir('admin');
  const hoje = momento().data;
  const { dia } = await searchParams;
  const fim = somarDias(hoje, 13);
  const pratos = await db.select().from(pratosDoDia).where(and(between(pratosDoDia.data, hoje, fim))).orderBy(asc(pratosDoDia.data));
  const porData = new Map(pratos.map((p) => [p.data, p]));
  const dias = Array.from({ length: 14 }, (_, i) => somarDias(hoje, i)).filter((d) => diaDaSemana(d) !== 1); // segunda a casa fecha
  const editando = dia && dias.includes(dia) ? dia : (dias.find((d) => !porData.has(d)) ?? hoje);
  const atual = porData.get(editando);

  return (
    <>
      <Cabecalho
        titulo="Prato do dia"
        descricao="O que aparece de manhã para quem almoça pela empresa. O especial sempre vem com arroz, feijão, farofa, ovo e salada."
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
        <section aria-labelledby="semana">
          <h2 id="semana" className="mb-4 text-lg font-semibold">
            Próximas duas semanas
          </h2>
          <ul className="flex flex-col gap-2">
            {dias.map((d) => {
              const p = porData.get(d);
              const ativo = d === editando;
              return (
                <li key={d}>
                  <a
                    href={`?dia=${d}`}
                    aria-current={ativo ? 'true' : undefined}
                    className={`flex items-center justify-between gap-4 rounded-[14px] border px-5 py-3.5 transition-colors ${
                      ativo ? 'border-amber/60 bg-amber/10' : 'border-cream/8 bg-ink-2/70 hover:border-cream/20'
                    }`}
                  >
                    <span>
                      <span className="block text-sm text-cream/55">{d === hoje ? 'Hoje' : dataPorExtenso(d)}</span>
                      <span className={p ? 'font-medium' : 'text-amber'}>{p ? p.nome : 'Sem prato cadastrado'}</span>
                    </span>
                    <span className="text-sm text-cream/45">{p ? 'Editar' : 'Cadastrar'}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="f-card self-start lg:sticky lg:top-8" aria-labelledby="editar">
          <h2 id="editar" className="text-lg font-semibold">
            {editando === hoje ? 'Hoje' : dataPorExtenso(editando)}
          </h2>
          <Formulario key={editando} acao={salvarPrato} className="mt-5 flex flex-col gap-4">
            <input type="hidden" name="data" value={editando} />
            <div>
              <label className="f-label" htmlFor="nome">Prato</label>
              <input id="nome" name="nome" defaultValue={atual?.nome} placeholder="Ex.: Feijão tropeiro" className="f-input" required />
            </div>
            <div>
              <label className="f-label" htmlFor="descricao">Descrição (opcional)</label>
              <textarea id="descricao" name="descricao" defaultValue={atual?.descricao ?? ''} placeholder="Ex.: com bisteca, couve e torresmo" className="f-input" />
            </div>
            <div>
              <label className="f-label" htmlFor="acompanhamentos">Acompanha</label>
              <input id="acompanhamentos" name="acompanhamentos" defaultValue={atual?.acompanhamentos ?? ACOMPANHAMENTOS} className="f-input" />
            </div>
            <Enviar>Salvar prato</Enviar>
          </Formulario>
          {atual && (
            <div className="mt-3">
              <BotaoAcao acao={apagarPrato} campos={{ data: editando }} className="text-sm text-cream/50 underline-offset-4 hover:text-cream hover:underline">
                Tirar o prato deste dia
              </BotaoAcao>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
