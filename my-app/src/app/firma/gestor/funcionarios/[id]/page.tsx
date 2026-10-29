import { and, eq } from 'drizzle-orm';
import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { decidirFuncionario, salvarRegra } from '@/firma/acoes/gestor';
import { db } from '@/firma/db';
import { funcionarios, usuarios } from '@/firma/db/schema';
import { exigir } from '@/firma/lib/auth';
import { decifrar } from '@/firma/lib/cripto';
import { formatarTelefone, mascararCpf, reais } from '@/firma/lib/formatos';
import { dataPorExtenso, horaDe, limitesDoMes, momento, nomeDoMes } from '@/firma/lib/tempo';
import { empresa, refeicoesDoPeriodo } from '@/firma/servicos/consultas';
import Avatar from '@/firma/ui/Avatar';
import BotaoAcao from '@/firma/ui/BotaoAcao';
import Dias from '@/firma/ui/Dias';
import { Enviar, Formulario } from '@/firma/ui/Formulario';
import Vazio from '@/firma/ui/Vazio';
import { LinkSenha } from '../../_partes/Formularios';

export const metadata: Metadata = { title: 'Funcionário' };

export default async function Funcionario({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigir('gestor');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  // Sempre filtrado pela empresa do gestor: id de outra empresa dá 404.
  const [linha] = await db
    .select({ f: funcionarios, u: usuarios })
    .from(funcionarios)
    .innerJoin(usuarios, eq(usuarios.id, funcionarios.usuarioId))
    .where(and(eq(funcionarios.id, id), eq(funcionarios.empresaId, u.empresaId!)));
  if (!linha || linha.f.anonimizadoEm) notFound();
  const { f, u: pessoa } = linha;

  const m = momento();
  const { inicio, fim } = limitesDoMes(m.competencia);
  const [e, refeicoes] = await Promise.all([
    empresa(u.empresaId!),
    refeicoesDoPeriodo(u.empresaId!, inicio, fim).then((r) => r.filter((x) => x.funcionarioId === f.id)),
  ]);
  const validas = refeicoes.filter((r) => r.status === 'valida');
  const proprio = f.diasPermitidos !== null || f.limiteDiario !== null || f.limiteMensal !== null;

  return (
    <>
      <Link href="/firma/gestor/funcionarios" className="mb-6 inline-flex items-center gap-2 text-sm text-cream/55 hover:text-cream">
        <ArrowLeft size={16} aria-hidden="true" /> Funcionários
      </Link>

      <header className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-center">
        <Avatar nome={pessoa.nome} fotoId={f.fotoId} tamanho={88} />
        <div className="flex-1">
          <h1 className="f-titulo text-4xl sm:text-5xl">{pessoa.nome}</h1>
          <p className="mt-2 text-[0.9375rem] text-cream/55">
            {[f.setor, pessoa.cpfCifrado && `CPF ${mascararCpf(decifrar(pessoa.cpfCifrado))}`, pessoa.telefone && formatarTelefone(pessoa.telefone), pessoa.email]
              .filter(Boolean)
              .join('   ·   ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {f.status === 'aprovado' && (
            <BotaoAcao acao={decidirFuncionario} campos={{ id: f.id, decisao: 'desativado' }}>
              Desativar
            </BotaoAcao>
          )}
          {(f.status === 'desativado' || f.status === 'recusado') && (
            <BotaoAcao acao={decidirFuncionario} campos={{ id: f.id, decisao: 'reativar' }} className="f-btn f-btn-ok f-btn-pequeno">
              Liberar de novo
            </BotaoAcao>
          )}
          {f.status === 'aguardando' && (
            <BotaoAcao acao={decidirFuncionario} campos={{ id: f.id, decisao: 'aprovado' }} className="f-btn f-btn-ok f-btn-pequeno">
              Aprovar
            </BotaoAcao>
          )}
        </div>
      </header>

      {f.status === 'desativado' && (
        <p className="f-erro mb-8">Desativado: não consegue almoçar pela empresa. O histórico continua no extrato.</p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <section className="f-card" aria-labelledby="regra">
          <h2 id="regra" className="text-xl font-semibold">
            Regra de almoço
          </h2>
          <Formulario acao={salvarRegra} className="mt-6 flex flex-col gap-6">
            <input type="hidden" name="id" value={f.id} />
            <fieldset className="flex flex-col gap-3">
              <legend className="sr-only">Tipo de regra</legend>
              <label className="flex cursor-pointer items-start gap-3">
                <input type="radio" name="usarPadrao" value="sim" defaultChecked={!proprio} className="mt-1 accent-[#d9a441]" />
                <span>
                  <span className="block">Seguir o padrão da empresa</span>
                  <span className="text-[0.8125rem] text-cream/50">
                    {e!.limiteDiarioPadrao} por dia
                    {e!.limiteMensalPadrao ? `, até ${e!.limiteMensalPadrao} no mês` : ', sem limite no mês'}
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3">
                <input type="radio" name="usarPadrao" value="nao" defaultChecked={proprio} className="mt-1 accent-[#d9a441]" />
                <span>Regra própria para esta pessoa</span>
              </label>
            </fieldset>
            <div className="flex flex-col gap-5 border-l border-cream/10 pl-5">
              <div>
                <span className="f-label">Dias liberados</span>
                <Dias name="dias" mascara={f.diasPermitidos ?? e!.diasPermitidos} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="f-label" htmlFor="limiteDiario">Almoços por dia</label>
                  <input id="limiteDiario" name="limiteDiario" type="number" min={1} max={5} defaultValue={f.limiteDiario ?? e!.limiteDiarioPadrao} className="f-input" />
                </div>
                <div>
                  <label className="f-label" htmlFor="limiteMensal">Máximo no mês</label>
                  <input id="limiteMensal" name="limiteMensal" type="number" min={1} max={31} defaultValue={f.limiteMensal ?? e!.limiteMensalPadrao ?? ''} placeholder="Sem limite" className="f-input" />
                </div>
              </div>
              <div>
                <label className="f-label" htmlFor="setor">Setor</label>
                <input id="setor" name="setor" defaultValue={f.setor ?? ''} className="f-input" />
              </div>
            </div>
            <Enviar className="f-btn f-btn-primario self-start">Salvar regra</Enviar>
          </Formulario>
        </section>

        <aside className="flex flex-col gap-6">
          <section className="f-card">
            <h2 className="text-sm text-cream/55">Em {nomeDoMes(m.competencia)}</h2>
            <p className="f-numero mt-2 text-5xl">{validas.length}</p>
            <p className="mt-1 text-[0.8125rem] text-cream/45">
              {validas.length === 1 ? 'almoço' : 'almoços'} · {reais(validas.reduce((s, r) => s + r.valorCentavos, 0))}
            </p>
          </section>
          <section className="f-card">
            <h2 className="mb-2 text-[0.9375rem] font-medium">Acesso</h2>
            <p className="mb-4 text-[0.8125rem] leading-relaxed text-cream/50">
              {pessoa.senhaHash
                ? 'Já criou a senha. Se esqueceu, gere um link para trocar.'
                : 'Ainda não criou a senha. Mande o link de ativação.'}
            </p>
            <LinkSenha id={f.id} ativado={!!pessoa.senhaHash} />
          </section>
        </aside>
      </div>

      <section className="mt-10" aria-labelledby="historico">
        <h2 id="historico" className="mb-4 text-xl font-semibold">
          Almoços em {nomeDoMes(m.competencia)}
        </h2>
        {refeicoes.length === 0 ? (
          <Vazio titulo="Nenhum almoço este mês." />
        ) : (
          <ul className="f-card divide-y divide-cream/6 p-0">
            {refeicoes.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <span className={r.status === 'cancelada' ? 'text-cream/40 line-through' : ''}>
                  {dataPorExtenso(r.data)} <span className="text-cream/45">às {horaDe(r.capturadaEm)}</span>
                </span>
                <span className="flex items-center gap-2 text-[0.8125rem] text-cream/50">
                  {r.status === 'cancelada' ? <span className="f-chip">Cancelado</span> : r.metodo === 'manual' ? <span className="f-chip f-chip-alerta">Manual</span> : null}
                  {reais(r.valorCentavos)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
