import { and, asc, eq } from 'drizzle-orm';
import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { LinkSenhaEquipe } from '@/app/firma/admin/equipe/Formularios';
import { db } from '@/firma/db';
import { usuarios } from '@/firma/db/schema';
import { exigir } from '@/firma/lib/auth';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { decidirEmpresa, salvarEmpresa } from '@/firma/acoes/admin';
import { formatarCnpj, formatarTelefone } from '@/firma/lib/formatos';
import { janelaDoDia } from '@/firma/lib/regras';
import { DIAS_CURTOS, hora, paraHHMM } from '@/firma/lib/tempo';
import { empresa } from '@/firma/servicos/consultas';
import BotaoAcao from '@/firma/ui/BotaoAcao';
import Dias from '@/firma/ui/Dias';
import { Enviar, Formulario } from '@/firma/ui/Formulario';
import Toggle from '@/firma/ui/Toggle';

export const metadata: Metadata = { title: 'Configurar empresa' };

export default async function ConfigEmpresa({ params }: { params: Promise<{ id: string }> }) {
  await exigir('admin');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const e = await empresa(id);
  if (!e) notFound();
  const rh = await db
    .select({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email, ativo: usuarios.ativo })
    .from(usuarios)
    .where(and(eq(usuarios.empresaId, e.id), eq(usuarios.papel, 'gestor')))
    .orderBy(asc(usuarios.nome));

  return (
    <>
      <Link href="/firma/admin/empresas" className="mb-6 inline-flex items-center gap-2 text-sm text-cream/55 hover:text-cream">
        <ArrowLeft size={16} aria-hidden="true" /> Empresas
      </Link>
      <header className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="f-titulo text-4xl sm:text-5xl">{e.nomeFantasia}</h1>
          <p className="mt-3 text-[0.9375rem] text-cream/55">
            {e.razaoSocial} · CNPJ {formatarCnpj(e.cnpj)}
            <br />
            {e.responsavel} · {e.email} · {formatarTelefone(e.telefone)}
          </p>
        </div>
        {e.status !== 'ativa' ? (
          <BotaoAcao acao={decidirEmpresa} campos={{ id: e.id, status: 'ativa' }} className="f-btn f-btn-ok f-btn-pequeno">
            {e.status === 'em_analise' ? 'Aprovar' : 'Reativar'}
          </BotaoAcao>
        ) : (
          <BotaoAcao acao={decidirEmpresa} campos={{ id: e.id, status: 'desativada' }}>
            Pausar convênio
          </BotaoAcao>
        )}
      </header>

      {rh.length > 0 && (
        <section className="f-card mb-6" aria-labelledby="acesso-rh">
          <h2 id="acesso-rh" className="text-lg font-semibold">
            Acesso do RH
          </h2>
          <p className="mt-1 text-sm text-cream/55">Esqueceu a senha? Gere um link de uso único (vale 24 horas) e mande para a pessoa.</p>
          <ul className="mt-4 flex flex-col divide-y divide-cream/8">
            {rh.map((g) => (
              <li key={g.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className={g.ativo ? 'font-medium' : 'font-medium text-cream/40 line-through'}>{g.nome}</p>
                  <p className="text-[0.8125rem] text-cream/50">{g.email}</p>
                </div>
                {g.ativo && <LinkSenhaEquipe id={g.id} />}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Formulario acao={salvarEmpresa} className="grid gap-6 lg:grid-cols-2">
        <input type="hidden" name="id" value={e.id} />
        <section className="f-card flex flex-col gap-5" aria-labelledby="valor">
          <h2 id="valor" className="text-lg font-semibold">
            Valor e limites
          </h2>
          <div>
            <label className="f-label" htmlFor="valor-ref">Valor da refeição (R$)</label>
            <input
              id="valor-ref"
              name="valor"
              inputMode="decimal"
              defaultValue={(e.valorRefeicaoCentavos / 100).toFixed(2).replace('.', ',')}
              className="f-input f-numero text-2xl"
            />
            <p className="f-ajuda">Mudou o valor? Só vale daqui pra frente. O que já foi registrado fica com o valor da época.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="f-label" htmlFor="limiteDiario">Almoços por dia (padrão)</label>
              <input id="limiteDiario" name="limiteDiario" type="number" min={1} max={5} defaultValue={e.limiteDiarioPadrao} className="f-input" />
            </div>
            <div>
              <label className="f-label" htmlFor="limiteMensal">Máximo no mês (padrão)</label>
              <input id="limiteMensal" name="limiteMensal" type="number" min={1} max={31} defaultValue={e.limiteMensalPadrao ?? ''} placeholder="Sem limite" className="f-input" />
            </div>
          </div>
          <Toggle name="aceitaConvidado" rotulo="Aceita convidados" ajuda="O RH autoriza por data e o almoço entra na conta da empresa." marcado={e.aceitaConvidado} />
          <Toggle name="exigeConfirmacao" rotulo="Exige confirmação de presença" ajuda="Sem o 'Vou almoçar hoje' até o horário limite, o balcão barra." marcado={e.exigeConfirmacao} />
          <div>
            <label className="f-label" htmlFor="confirmacaoAte">Confirmação até</label>
            <input id="confirmacaoAte" name="confirmacaoAte" type="time" defaultValue={paraHHMM(e.confirmacaoAte)} className="f-input sm:w-40" />
          </div>
        </section>

        <section className="f-card flex flex-col gap-5" aria-labelledby="agenda">
          <h2 id="agenda" className="text-lg font-semibold">
            Dias e horário
          </h2>
          <div>
            <span className="f-label">Dias de almoço</span>
            <Dias name="dias" mascara={e.diasPermitidos} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="f-label" htmlFor="almocoInicio">Das</label>
              <input id="almocoInicio" name="almocoInicio" type="time" defaultValue={paraHHMM(e.almocoInicio)} className="f-input" />
            </div>
            <div>
              <label className="f-label" htmlFor="almocoFim">Até</label>
              <input id="almocoFim" name="almocoFim" type="time" defaultValue={paraHHMM(e.almocoFim)} className="f-input" />
            </div>
          </div>
          <div className="rounded-[14px] bg-ink/50 p-4">
            <p className="mb-3 text-[0.8125rem] text-cream/50">Janela que vale no balcão (o combinado, dentro do horário da casa):</p>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-3">
              {[2, 3, 4, 5, 6, 0].map((d) => {
                const j = e.diasPermitidos & (1 << d) ? janelaDoDia(e, d) : null;
                return (
                  <li key={d} className={j ? '' : 'text-cream/35'}>
                    <span className="inline-block w-9 text-cream/55">{DIAS_CURTOS[d]}</span>
                    {j ? `${hora(j.inicio)}–${hora(j.fim)}` : 'sem almoço'}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <div className="lg:col-span-2">
          <Enviar className="f-btn f-btn-primario f-btn-grande">Salvar configuração</Enviar>
        </div>
      </Formulario>
    </>
  );
}
