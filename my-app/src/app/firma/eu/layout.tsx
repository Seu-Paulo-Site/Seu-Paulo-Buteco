import type { Viewport } from 'next';
import { Hourglass } from 'lucide-react';
import { redirect } from 'next/navigation';
import { exigir } from '@/firma/lib/auth';
import { primeiroNome } from '@/firma/lib/formatos';
import { meuCadastro } from '@/firma/servicos/eu';
import Logo from '@/firma/ui/Logo';
import Abas from './Abas';

export const viewport: Viewport = { themeColor: '#121010' };

/** Área do funcionário: uma coluna de celular (até 480px), abas embaixo, ao alcance do polegar. */
export default async function LayoutFuncionario({ children }: { children: React.ReactNode }) {
  const u = await exigir('funcionario');
  const c = await meuCadastro(u);
  if (!c) redirect('/firma/entrar');

  const esperando = c.f.status === 'aguardando' || c.f.status === 'recusado';
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col">
      <header className="flex items-center justify-between px-4 pt-5 pb-2">
        <Logo href="/firma/eu" compacto />
        <span className="text-sm text-cream/55">{c.e.nomeFantasia}</span>
      </header>
      <main id="conteudo" className="flex-1 px-4 pt-4 pb-28">
        {esperando ? (
          <section className="flex flex-col gap-5 pt-10">
            <Hourglass size={36} className="text-amber" aria-hidden="true" />
            <h1 className="f-titulo text-5xl">
              {c.f.status === 'recusado' ? 'Cadastro não aprovado' : `Quase lá, ${primeiroNome(u.nome)}!`}
            </h1>
            <p className="text-lg leading-relaxed text-cream/70">
              {c.f.status === 'recusado'
                ? `O RH da ${c.e.nomeFantasia} não aprovou este cadastro. Se achar que é engano, fale com eles.`
                : `Seu cadastro foi para o RH da ${c.e.nomeFantasia}. Assim que aprovarem, seu QR aparece aqui. Enquanto isso, dá uma olhada no prato do dia lá no Instagram do Seu Paulo.`}
            </p>
            <form action="/firma/sair" method="post">
              <button className="f-btn f-btn-fantasma">Sair</button>
            </form>
          </section>
        ) : (
          children
        )}
      </main>
      {!esperando && <Abas />}
    </div>
  );
}
