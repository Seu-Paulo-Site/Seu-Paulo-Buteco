import Link from 'next/link';
import type { ReactNode } from 'react';
import Logo from './Logo';

/** Casca das páginas de entrada e cadastro: logo no topo, uma coluna estreita. */
export default function Publica({
  titulo,
  descricao,
  children,
  largura = 'max-w-md',
}: {
  titulo: string;
  descricao?: ReactNode;
  children: ReactNode;
  largura?: string;
}) {
  return (
    <div className="flex min-h-dvh flex-col px-4 py-8 sm:px-8">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Logo />
        <Link href="/" className="text-sm text-cream/55 underline-offset-4 hover:text-cream hover:underline">
          Site do Seu Paulo
        </Link>
      </header>
      <main id="conteudo" className={`mx-auto w-full ${largura} flex-1 py-12 sm:py-16`}>
        <h1 className="f-titulo text-4xl sm:text-5xl">{titulo}</h1>
        {descricao && <p className="mt-4 text-[0.9375rem] leading-relaxed text-cream/60">{descricao}</p>}
        <div className="mt-8">{children}</div>
      </main>
    </div>
  );
}
