import { and, asc, eq, gte } from 'drizzle-orm';
import type { Metadata } from 'next';
import { autorizarConvidado, cancelarConvidado } from '@/firma/acoes/gestor';
import { db } from '@/firma/db';
import { convidados, refeicoes } from '@/firma/db/schema';
import { exigir } from '@/firma/lib/auth';
import { dataPorExtenso, hoje, somarDias } from '@/firma/lib/tempo';
import { empresa } from '@/firma/servicos/consultas';
import { Enviar, Formulario } from '@/firma/ui/Formulario';
import { Cabecalho } from '@/firma/ui/Painel';
import Vazio from '@/firma/ui/Vazio';

export const metadata: Metadata = { title: 'Convidados' };

export default async function Convidados() {
  const u = await exigir('gestor');
  const dia = hoje();
  const [e, lista] = await Promise.all([
    empresa(u.empresaId!),
    db
      .select({ c: convidados, refeicaoId: refeicoes.id })
      .from(convidados)
      .leftJoin(refeicoes, and(eq(refeicoes.convidadoId, convidados.id), eq(refeicoes.status, 'valida')))
      .where(and(eq(convidados.empresaId, u.empresaId!), gte(convidados.data, somarDias(dia, -30))))
      .orderBy(asc(convidados.data), asc(convidados.nome)),
  ]);
  const proximos = lista.filter((l) => l.c.data >= dia);
  const passados = lista.filter((l) => l.c.data < dia).reverse();

  return (
    <>
      <Cabecalho
        titulo="Convidados"
        descricao="Visitante, cliente ou candidato que vai almoçar por conta da empresa. Vale só para o dia autorizado e entra no extrato do mês."
      />
      {!e!.aceitaConvidado ? (
        <Vazio titulo="Seu convênio ainda não inclui convidados.">
          Quer liberar? Combine com o Seu Paulo pelo WhatsApp (31) 7352-9146.
        </Vazio>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
          <section className="f-card self-start" aria-labelledby="novo">
            <h2 id="novo" className="mb-5 text-lg font-semibold">
              Autorizar convidado
            </h2>
            <Formulario acao={autorizarConvidado} className="flex flex-col gap-4">
              <div>
                <label htmlFor="c-nome" className="f-label">Nome</label>
                <input id="c-nome" name="nome" className="f-input" required />
              </div>
              <div>
                <label htmlFor="c-data" className="f-label">Dia</label>
                <input id="c-data" name="data" type="date" min={dia} defaultValue={dia} className="f-input" required />
              </div>
              <div>
                <label htmlFor="c-obs" className="f-label">Observação (opcional)</label>
                <input id="c-obs" name="observacao" placeholder="Ex.: cliente da obra do Centro" className="f-input" />
              </div>
              <Enviar>Autorizar</Enviar>
            </Formulario>
          </section>

          <div className="flex flex-col gap-10">
            <section aria-labelledby="proximos">
              <h2 id="proximos" className="mb-4 text-lg font-semibold">
                Hoje e próximos dias
              </h2>
              {proximos.length === 0 ? (
                <Vazio titulo="Nenhum convidado marcado.">A mesa tá pronta se precisar.</Vazio>
              ) : (
                <ul className="f-card divide-y divide-cream/6 p-0">
                  {proximos.map(({ c, refeicaoId }) => (
                    <li key={c.id} className="flex items-center justify-between gap-4 px-5 py-4">
                      <div>
                        <p className={c.canceladoEm ? 'text-cream/40 line-through' : 'font-medium'}>{c.nome}</p>
                        <p className="text-[0.8125rem] text-cream/50">
                          {c.data === dia ? 'Hoje' : dataPorExtenso(c.data)}
                          {c.observacao ? ` · ${c.observacao}` : ''}
                        </p>
                      </div>
                      {refeicaoId ? (
                        <span className="f-chip f-chip-ok">Já almoçou</span>
                      ) : c.canceladoEm ? (
                        <span className="f-chip">Cancelado</span>
                      ) : (
                        <form action={cancelarConvidado}>
                          <input type="hidden" name="id" value={c.id} />
                          <button className="f-btn f-btn-fantasma f-btn-pequeno">Cancelar</button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {passados.length > 0 && (
              <section aria-labelledby="passados">
                <h2 id="passados" className="mb-4 text-lg font-semibold text-cream/70">
                  Últimos 30 dias
                </h2>
                <ul className="f-card divide-y divide-cream/6 p-0 text-[0.9375rem]">
                  {passados.map(({ c, refeicaoId }) => (
                    <li key={c.id} className="flex items-center justify-between gap-4 px-5 py-3 text-cream/70">
                      <span>
                        {c.nome} <span className="text-cream/40">· {dataPorExtenso(c.data)}</span>
                      </span>
                      <span className="text-[0.8125rem]">{refeicaoId ? 'Almoçou' : c.canceladoEm ? 'Cancelado' : 'Não veio'}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      )}
    </>
  );
}
