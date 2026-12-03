import type { ReactNode } from 'react';
import Logo from './Logo';
import Navegacao, { type ItemNav } from './Navegacao';

/**
 * Casca do gestor e do restaurante: trilho lateral no desktop, barra no topo com
 * rolagem horizontal no celular. Conteúdo alinhado à esquerda, largura de leitura.
 */
export default function Painel({
  itens,
  contexto,
  usuario,
  children,
}: {
  itens: ItemNav[];
  contexto: string;
  usuario: string;
  children: ReactNode;
}) {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[248px_1fr]">
      <aside className="f-vidro sticky top-0 z-30 border-x-0 border-t-0 lg:h-dvh lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-4 px-4 pt-3 lg:flex-col lg:items-start lg:px-5 lg:pt-7">
          {/* A barra fica presa no topo do celular: logo compacta para sobrar tela. */}
          <span className="lg:hidden">
            <Logo href={itens[0].href} compacto />
          </span>
          <span className="hidden lg:block">
            <Logo href={itens[0].href} />
          </span>
          <form action="/firma/sair" method="post" className="lg:hidden">
            <button className="f-btn f-btn-fantasma f-btn-pequeno">Sair</button>
          </form>
        </div>
        <p className="hidden px-5 pt-6 pb-2 text-[0.8125rem] text-cream/45 lg:block">{contexto}</p>
        <Navegacao itens={itens} />
        <div className="absolute inset-x-0 bottom-0 hidden border-t border-cream/8 p-5 lg:block">
          <p className="truncate text-sm text-cream/80">{usuario}</p>
          <form action="/firma/sair" method="post" className="mt-2">
            <button className="text-[0.8125rem] text-cream/50 underline-offset-4 hover:text-cream hover:underline">Sair</button>
          </form>
        </div>
      </aside>
      <main id="conteudo" className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 lg:py-12">
        {children}
      </main>
    </div>
  );
}

export function Cabecalho({ titulo, descricao, acao }: { titulo: string; descricao?: ReactNode; acao?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="f-titulo text-4xl sm:text-5xl">{titulo}</h1>
        {descricao && <p className="mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-cream/60">{descricao}</p>}
      </div>
      {acao && <div className="flex shrink-0 flex-wrap gap-2">{acao}</div>}
    </header>
  );
}
