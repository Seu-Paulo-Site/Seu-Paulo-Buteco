import { Check, Search, Upload, UserPlus, X } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { decidirFuncionario, novoCodigoConvite } from '@/firma/acoes/gestor';
import { exigir } from '@/firma/lib/auth';
import { urlPublica } from '@/firma/lib/email';
import { dataCurta, momento } from '@/firma/lib/tempo';
import { empresa, listarFuncionarios } from '@/firma/servicos/consultas';
import Avatar from '@/firma/ui/Avatar';
import BotaoAcao from '@/firma/ui/BotaoAcao';
import Copiar from '@/firma/ui/Copiar';
import Dialogo from '@/firma/ui/Dialogo';
import { Cabecalho } from '@/firma/ui/Painel';
import Vazio from '@/firma/ui/Vazio';
import { Importar, NovoFuncionario } from '../../_partes/Formularios';

export const metadata: Metadata = { title: 'Funcionários' };

const ABAS = [
  { id: 'ativos', nome: 'Liberados' },
  { id: 'desativados', nome: 'Desativados' },
  { id: 'recusados', nome: 'Recusados' },
] as const;

const ROTULO_STATUS = {
  aprovado: { nome: 'Liberado', classe: 'f-chip f-chip-ok' },
  aguardando: { nome: 'Esperando', classe: 'f-chip f-chip-alerta' },
  desativado: { nome: 'Desativado', classe: 'f-chip' },
  recusado: { nome: 'Recusado', classe: 'f-chip f-chip-erro' },
};

export default async function Funcionarios({ searchParams }: { searchParams: Promise<{ ver?: string; q?: string }> }) {
  const u = await exigir('gestor');
  const { ver = 'ativos', q = '' } = await searchParams;
  const m = momento();
  const [e, todos] = await Promise.all([empresa(u.empresaId!), listarFuncionarios(u.empresaId!, m.competencia)]);

  const esperando = todos.filter((f) => f.status === 'aguardando');
  const status = ver === 'desativados' ? 'desativado' : ver === 'recusados' ? 'recusado' : 'aprovado';
  const busca = q.trim().toLowerCase();
  const lista = todos.filter((f) => f.status === status && (!busca || f.nome.toLowerCase().includes(busca) || f.setor?.toLowerCase().includes(busca)));
  const linkConvite = urlPublica(`/firma/cadastro/funcionario?codigo=${e!.codigoConvite}`);

  return (
    <>
      <Cabecalho
        titulo="Funcionários"
        descricao="Quem pode almoçar no Seu Paulo pela empresa. Ninguém é apagado: quem sai da empresa é desativado e o histórico continua no extrato."
        acao={
          <>
            <Dialogo titulo="Importar planilha" gatilho={<><Upload size={16} aria-hidden="true" /> Importar planilha</>}>
              <Importar />
            </Dialogo>
            <Dialogo
              titulo="Novo funcionário"
              classeGatilho="f-btn f-btn-primario"
              gatilho={<><UserPlus size={16} aria-hidden="true" /> Adicionar</>}
            >
              <NovoFuncionario />
            </Dialogo>
          </>
        }
      />

      <section className="f-card mb-8 grid gap-6 lg:grid-cols-[auto_1fr] lg:items-center" aria-labelledby="convite">
        <div>
          <h2 id="convite" className="text-sm text-cream/55">
            Código de convite
          </h2>
          <p className="f-numero mt-2 text-5xl tracking-[0.08em] text-amber">{e!.codigoConvite}</p>
        </div>
        <div className="flex flex-col gap-3 lg:pl-8">
          <p className="text-sm leading-relaxed text-cream/60">
            Mande o link no grupo da equipe. Quem se cadastrar por ele aparece aqui para você aprovar.
          </p>
          <Copiar texto={linkConvite} rotulo="Copiar link" />
          <form action={novoCodigoConvite}>
            <button className="text-[0.8125rem] text-cream/50 underline-offset-4 hover:text-cream hover:underline">
              Trocar o código (o antigo para de funcionar)
            </button>
          </form>
        </div>
      </section>

      {esperando.length > 0 && (
        <section className="mb-10" aria-labelledby="esperando">
          <h2 id="esperando" className="mb-4 text-xl font-semibold">
            Esperando sua aprovação <span className="text-amber">({esperando.length})</span>
          </h2>
          <ul className="flex flex-col gap-2">
            {esperando.map((f) => (
              <li key={f.id} className="f-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                <div className="flex flex-1 items-center gap-4">
                  <Avatar nome={f.nome} fotoId={f.fotoId} tamanho={48} />
                  <div>
                    <p className="font-medium">{f.nome}</p>
                    <p className="text-[0.8125rem] text-cream/50">
                      Cadastrou-se em {dataCurta(momento(f.criadoEm).data)}
                      {f.fotoId ? '' : ' · sem foto'}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <BotaoAcao acao={decidirFuncionario} campos={{ id: f.id, decisao: 'recusado' }}>
                    <X size={15} aria-hidden="true" /> Recusar
                  </BotaoAcao>
                  <BotaoAcao acao={decidirFuncionario} campos={{ id: f.id, decisao: 'aprovado' }} className="f-btn f-btn-ok f-btn-pequeno">
                    <Check size={15} aria-hidden="true" /> Aprovar
                  </BotaoAcao>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav className="f-rolagem-x flex gap-2" aria-label="Filtrar">
          {ABAS.map((a) => (
            <Link
              key={a.id}
              href={`?ver=${a.id}`}
              aria-current={ver === a.id ? 'page' : undefined}
              className={`f-chip h-9 px-4 ${ver === a.id ? 'bg-cream text-ink' : 'hover:bg-cream/15'}`}
            >
              {a.nome} <span className="opacity-60">{todos.filter((f) => f.status === (a.id === 'ativos' ? 'aprovado' : a.id === 'desativados' ? 'desativado' : 'recusado')).length}</span>
            </Link>
          ))}
        </nav>
        <form className="relative sm:w-72" role="search">
          <input type="hidden" name="ver" value={ver} />
          <Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-cream/40" aria-hidden="true" />
          <input name="q" defaultValue={q} placeholder="Buscar por nome ou setor" aria-label="Buscar" className="f-input min-h-10 pl-11 text-sm" />
        </form>
      </div>

      {lista.length === 0 ? (
        <Vazio titulo={busca ? 'Ninguém com esse nome por aqui.' : 'Ninguém nessa lista.'}>
          {ver === 'ativos' && !busca ? 'Mande o código de convite para a equipe ou importe a planilha do RH.' : null}
        </Vazio>
      ) : (
        <div className="f-card overflow-x-auto p-0 pt-5">
          {/* No celular cabem pessoa, situação e almoços; regra e último almoço ficam na ficha. */}
          <table className="f-tabela sm:min-w-[640px]">
            <thead>
              <tr>
                <th>Pessoa</th>
                <th>Situação</th>
                <th className="hidden sm:table-cell">Regra</th>
                <th className="num">
                  <span className="sm:hidden">No mês</span>
                  <span className="hidden sm:inline">Almoços no mês</span>
                </th>
                <th className="hidden sm:table-cell">Último</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((f) => (
                <tr key={f.id} className="transition-colors hover:bg-cream/[0.03]">
                  <td>
                    <Link href={`/firma/gestor/funcionarios/${f.id}`} className="flex items-center gap-3">
                      <Avatar nome={f.nome} fotoId={f.fotoId} tamanho={36} />
                      <span>
                        <span className="block font-medium underline-offset-4 hover:underline">{f.nome}</span>
                        <span className="block text-[0.8125rem] text-cream/45">{f.setor ?? 'Sem setor'}</span>
                      </span>
                    </Link>
                  </td>
                  <td>
                    <span className={ROTULO_STATUS[f.status].classe}>{ROTULO_STATUS[f.status].nome}</span>
                    {!f.ativado && f.status === 'aprovado' && (
                      <span className="mt-1 block text-[0.8125rem] text-cream/45 sm:mt-0 sm:ml-2 sm:inline">sem senha ainda</span>
                    )}
                  </td>
                  <td className="hidden text-cream/70 sm:table-cell">{f.regraPropria ? 'Própria' : 'Padrão'}</td>
                  <td className="num f-numero text-xl">{f.noMes}</td>
                  <td className="hidden text-cream/60 sm:table-cell">{f.ultima ? dataCurta(f.ultima) : 'Ainda não'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
