import { Check, QrCode } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { marcarPresenca } from '@/firma/acoes/funcionario';
import { exigir } from '@/firma/lib/auth';
import { primeiroNome } from '@/firma/lib/formatos';
import { janelaDoDia, permiteDia } from '@/firma/lib/regras';
import { dataPorExtenso, hora, horaDe, momento, nomeDoMes, somarDias } from '@/firma/lib/tempo';
import { pratoDoDia } from '@/firma/servicos/consultas';
import { confirmouHoje, meuCadastro, minhasRefeicoes } from '@/firma/servicos/eu';
import BotaoAcao from '@/firma/ui/BotaoAcao';
import { OndeAlmocarCurto } from '@/firma/ui/OndeAlmocar';
import Avaliar from './Avaliar';
import { preCarregarPapel } from '@/firma/ui/papel';

export const metadata: Metadata = { title: 'Início' };

export default async function InicioFuncionario() {
  preCarregarPapel();
  const u = await exigir('funcionario');
  const c = (await meuCadastro(u))!;
  const m = momento();
  const [prato, refeicoesMes, confirmei] = await Promise.all([
    pratoDoDia(m.data),
    minhasRefeicoes(c.f.id, m.competencia),
    confirmouHoje(c.f.id, m.data),
  ]);
  const validas = refeicoesMes.filter((r) => r.status === 'valida');
  const deHoje = validas.filter((r) => r.data === m.data);
  const janela = permiteDia(c.regra.dias, m.diaSemana) ? janelaDoDia(c.e, m.diaSemana) : null;
  const podeConfirmar = !!janela && m.minutos < c.e.confirmacaoAte && c.f.status === 'aprovado';
  // o almoço mais recente ainda sem nota, de até 7 dias atrás
  const paraAvaliar = validas.find((r) => r.nota == null && r.data >= somarDias(m.data, -7));
  const pratoAvaliado = paraAvaliar && paraAvaliar.data !== m.data ? await pratoDoDia(paraAvaliar.data) : prato;
  const restantes = c.regra.mensal != null ? Math.max(0, c.regra.mensal - validas.length) : null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-cream/55">{dataPorExtenso(m.data)[0].toUpperCase() + dataPorExtenso(m.data).slice(1)}</p>
        <h1 className="f-titulo mt-1 text-5xl">E aí, {primeiroNome(u.nome)}!</h1>
      </div>

      {c.f.status === 'desativado' && (
        <p className="f-erro">Seu almoço pela empresa está desativado. Qualquer dúvida, fale com o RH.</p>
      )}

      {/* O prato do dia é a primeira coisa que importa de manhã. */}
      <section aria-labelledby="prato" className="f-folha px-5 pt-5 pb-6">
        <h2 id="prato" className="relative font-mono text-xs tracking-wide text-ink/60">
          Prato do dia
        </h2>
        {prato ? (
          <div className="relative">
            <p className="font-display mt-2 text-[2.5rem] leading-[0.95] uppercase">{prato.nome}</p>
            {prato.descricao && <p className="mt-3 text-[0.9375rem] text-ink/75">{prato.descricao}</p>}
            <p className="mt-2 text-sm text-ink/60">Acompanha {prato.acompanhamentos}.</p>
          </div>
        ) : (
          <p className="relative mt-2 text-[0.9375rem] text-ink/70">
            {janela ? 'O prato de hoje ainda vai sair. Passa aqui de novo mais tarde!' : 'Hoje não tem almoço da firma. Bom descanso!'}
          </p>
        )}
      </section>

      {deHoje.length > 0 ? (
        <section className="f-card flex items-center gap-4 border-ok/40 bg-ok/15">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ok">
            <Check size={24} aria-hidden="true" />
          </span>
          <div>
            <p className="font-semibold">Almoço de hoje registrado</p>
            <p className="text-sm text-cream/65">Às {horaDe(deHoje[0].capturadaEm)}. Bom almoço!</p>
          </div>
        </section>
      ) : janela ? (
        <section aria-labelledby="vou" className="f-card flex flex-col gap-4">
          <div>
            <h2 id="vou" className="text-lg font-semibold">
              {confirmei ? 'Você confirmou: vem almoçar hoje' : 'Vai almoçar no Seu Paulo hoje?'}
            </h2>
            <p className="mt-1 text-sm text-cream/55">
              {podeConfirmar
                ? `Confirme até as ${hora(c.e.confirmacaoAte)} para a cozinha caprichar na quantidade.${c.e.exigeConfirmacao ? ' A sua empresa exige a confirmação.' : ''}`
                : `Confirmação encerrada às ${hora(c.e.confirmacaoAte)}. O almoço é das ${hora(janela.inicio)} às ${hora(janela.fim)}.`}
            </p>
          </div>
          {podeConfirmar &&
            (confirmei ? (
              <BotaoAcao acao={marcarPresenca} campos={{ vou: 'nao' }} className="f-btn f-btn-fantasma w-full">
                Mudei de ideia, não vou
              </BotaoAcao>
            ) : (
              <BotaoAcao acao={marcarPresenca} campos={{ vou: 'sim' }} className="f-btn f-btn-primario f-btn-grande w-full">
                Vou almoçar hoje
              </BotaoAcao>
            ))}
          <Link href="/firma/eu/qr" className="f-btn f-btn-creme f-btn-grande w-full">
            <QrCode size={20} aria-hidden="true" /> Abrir meu QR
          </Link>
        </section>
      ) : null}

      {paraAvaliar && (
        <Avaliar
          refeicaoId={paraAvaliar.id}
          prato={pratoAvaliado?.nome ?? null}
          quando={paraAvaliar.data === m.data ? 'hoje' : dataPorExtenso(paraAvaliar.data).split(',')[0]}
        />
      )}

      <section aria-labelledby="mes" className="grid grid-cols-2 gap-3">
        <h2 id="mes" className="sr-only">
          Seu mês
        </h2>
        <div className="f-card p-5">
          <p className="text-sm text-cream/55">Almoços em {nomeDoMes(m.competencia).split(' ')[0]}</p>
          <p className="f-numero mt-2 text-5xl">{validas.length}</p>
        </div>
        <div className="f-card p-5">
          <p className="text-sm text-cream/55">{restantes != null ? 'Restam no mês' : 'Limite por dia'}</p>
          <p className="f-numero mt-2 text-5xl text-amber">{restantes ?? c.regra.diario}</p>
        </div>
      </section>

      <OndeAlmocarCurto />
    </div>
  );
}
