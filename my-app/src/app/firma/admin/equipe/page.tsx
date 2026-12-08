import { asc, inArray } from 'drizzle-orm';
import type { Metadata } from 'next';
import { alternarTablet, alternarUsuario } from '@/firma/acoes/admin';
import { db } from '@/firma/db';
import { tablets, usuarios } from '@/firma/db/schema';
import { exigir } from '@/firma/lib/auth';
import { dataHoraDe } from '@/firma/lib/tempo';
import BotaoAcao from '@/firma/ui/BotaoAcao';
import Dialogo from '@/firma/ui/Dialogo';
import { Cabecalho } from '@/firma/ui/Painel';
import Vazio from '@/firma/ui/Vazio';
import { CodigoTablet, LinkSenhaEquipe, NovoAtendente } from './Formularios';

export const metadata: Metadata = { title: 'Balcão e equipe' };

export default async function Equipe() {
  const eu = await exigir('admin');
  const [lista, equipe] = await Promise.all([
    db.select().from(tablets).orderBy(asc(tablets.nome)),
    db.select().from(usuarios).where(inArray(usuarios.papel, ['atendente', 'admin'])).orderBy(asc(usuarios.papel), asc(usuarios.nome)),
  ]);

  return (
    <>
      <Cabecalho
        titulo="Balcão e equipe"
        descricao="Os tablets que registram o almoço e quem pode operar o balcão. Cada tablet é pareado uma vez, com um código de 6 números."
      />
      <div className="grid gap-8 xl:grid-cols-2">
        <section aria-labelledby="tablets">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id="tablets" className="text-xl font-semibold">
              Tablets
            </h2>
            <Dialogo titulo="Novo tablet" gatilho="Adicionar tablet" classeGatilho="f-btn f-btn-primario f-btn-pequeno">
              <CodigoTablet />
            </Dialogo>
          </div>
          {lista.length === 0 ? (
            <Vazio titulo="Nenhum tablet ainda.">Adicione o tablet do balcão para começar a registrar os almoços.</Vazio>
          ) : (
            <ul className="flex flex-col gap-2">
              {lista.map((t) => (
                <li key={t.id} className="f-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium">{t.nome}</p>
                    <p className="text-[0.8125rem] text-cream/50">
                      {!t.ativo ? 'Desativado' : t.tokenHash ? (t.ultimoContato ? `Visto ${dataHoraDe(t.ultimoContato)}` : 'Pareado') : 'Esperando pareamento'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {t.ativo && (
                      <Dialogo titulo={`Parear ${t.nome}`} gatilho="Gerar código" classeGatilho="f-btn f-btn-fantasma f-btn-pequeno">
                        <CodigoTablet id={t.id} />
                      </Dialogo>
                    )}
                    <BotaoAcao acao={alternarTablet} campos={{ id: t.id, ativo: t.ativo ? 'nao' : 'sim' }}>
                      {t.ativo ? 'Desativar' : 'Reativar'}
                    </BotaoAcao>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="equipe">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id="equipe" className="text-xl font-semibold">
              Equipe
            </h2>
            <Dialogo titulo="Novo acesso" gatilho="Adicionar pessoa" classeGatilho="f-btn f-btn-primario f-btn-pequeno">
              <NovoAtendente />
            </Dialogo>
          </div>
          <ul className="flex flex-col gap-2">
            {equipe.map((p) => (
              <li key={p.id} className="f-card flex items-center justify-between gap-4 p-5">
                <div>
                  <p className={p.ativo ? 'font-medium' : 'font-medium text-cream/40 line-through'}>{p.nome}</p>
                  <p className="text-[0.8125rem] text-cream/50">
                    {p.papel === 'admin' ? 'Restaurante (acesso total)' : 'Atendente do balcão'} · {p.email}
                  </p>
                </div>
                {p.id !== eu.id && (
                  <div className="flex flex-wrap items-start justify-end gap-2">
                    {p.ativo && <LinkSenhaEquipe id={p.id} />}
                    <BotaoAcao acao={alternarUsuario} campos={{ id: p.id, papel: p.papel, ativo: p.ativo ? 'nao' : 'sim' }}>
                      {p.ativo ? 'Desativar' : 'Reativar'}
                    </BotaoAcao>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
