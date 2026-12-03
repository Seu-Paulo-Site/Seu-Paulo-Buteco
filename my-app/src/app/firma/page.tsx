import type { Metadata } from 'next';
import Link from 'next/link';
import { INICIO, usuarioAtual } from '@/firma/lib/auth';
import { BAR } from '@/app/lib/bar';
import Logo from '@/firma/ui/Logo';
import OndeAlmocar from '@/firma/ui/OndeAlmocar';
import { preCarregarPapel } from '@/firma/ui/papel';

export const metadata: Metadata = { title: { absolute: 'Seu Paulo Empresas — o almoço da firma no Seu Paulo Buteco' } };

/** Linhas de exemplo da folha (nomes fictícios). */
const LINHAS = [
  { nome: 'Ana Beatriz Costa', hora: '11h42', assinatura: 'M4 30 C 20 6, 34 6, 40 26 S 62 40, 72 18 S 96 8, 108 28' },
  { nome: 'Carlos Henrique Melo', hora: '11h47', assinatura: 'M4 26 C 14 8, 30 36, 44 14 C 52 4, 60 34, 76 20 L 104 22' },
  { nome: 'Juliana Prado', hora: '11h55', assinatura: 'M6 28 Q 22 2, 34 26 T 62 22 Q 78 10, 90 30 T 112 16' },
  { nome: 'Roberto Alves Dias', hora: '12h03', assinatura: 'M4 20 C 18 36, 28 4, 42 22 S 60 30, 70 12 C 80 2, 94 34, 110 24' },
  { nome: 'Fernanda Lima', hora: '12h10', assinatura: 'M6 24 C 16 4, 26 40, 40 18 Q 52 4, 66 26 T 104 20' },
];

const PASSOS = [
  { titulo: 'A empresa se cadastra', texto: 'O RH preenche os dados e o Seu Paulo aprova e combina o valor da refeição.' },
  { titulo: 'O RH libera quem almoça', texto: 'Por código de convite, planilha ou um a um. Define dias e limites de cada pessoa.' },
  { titulo: 'O funcionário mostra o QR', texto: 'No celular, pela página do Seu Paulo. O código muda a cada 30 segundos.' },
  { titulo: 'O balcão confere e registra', texto: 'Verde, assina com o dedo, bom almoço. No fim do mês o fechamento sai pronto.' },
];

export default async function Inicio({ searchParams }: { searchParams: Promise<{ excluido?: string }> }) {
  preCarregarPapel();
  const u = await usuarioAtual();
  const { excluido } = await searchParams;
  return (
    <div className="px-4 sm:px-8">
      <header className="mx-auto flex max-w-6xl items-center justify-between py-8">
        <Logo />
        <nav className="flex items-center gap-2" aria-label="Acesso">
          <a href="#onde" className="px-2 text-sm text-cream/55 hover:text-cream sm:px-3">
            Onde fica
          </a>
          <Link href="/" className="hidden px-3 text-sm text-cream/55 hover:text-cream sm:inline">
            Site do Seu Paulo
          </Link>
          <Link href={u ? INICIO[u.papel] : '/firma/entrar'} className="f-btn f-btn-fantasma f-btn-pequeno">
            {u ? 'Ir para o meu painel' : 'Entrar'}
          </Link>
        </nav>
      </header>

      <main id="conteudo" className="mx-auto max-w-6xl">
        {excluido && (
          <p className="f-aviso-ok mb-6" role="status">
            Pronto: seus dados pessoais foram apagados e o acesso foi encerrado. Obrigado por almoçar com a gente!
          </p>
        )}
        <section className="grid items-center gap-12 pt-6 pb-20 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pt-12">
          <div>
            <h1 className="f-titulo text-[clamp(3rem,8vw,6.25rem)]">
              O almoço da firma, sem folha de papel.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-cream/70">
              Sua empresa paga o almoço da equipe no Seu Paulo e a conta fecha sozinha no fim do mês. Cada
              funcionário mostra o QR no balcão, assina na tela e vai comer. Comida boa, conta certa e nada de
              rasura.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/firma/cadastro/empresa" className="f-btn f-btn-primario f-btn-grande">
                Cadastrar minha empresa
              </Link>
              <Link href="/firma/cadastro/funcionario" className="f-btn f-btn-fantasma f-btn-grande">
                Tenho um código de convite
              </Link>
            </div>
          </div>

          {/* A folha de sempre, agora preenchida pelo sistema. */}
          <figure className="relative mx-auto w-full max-w-md lg:rotate-[1.5deg]">
            <div className="f-folha">
              <div className="relative border-b-2 border-ink/80 px-5 pt-5 pb-3">
                <p className="font-display text-[1.375rem] tracking-wide uppercase">Lista almoço Construtora Horizonte</p>
                <p className="mt-1 font-mono text-xs text-ink/60">Quarta, 28 de outubro · 5 de 27 confirmados</p>
              </div>
              <div className="f-folha-pauta">
                {LINHAS.map((l, i) => (
                  <div key={l.nome} className="f-folha-linha">
                    <span className="text-center font-mono text-sm text-ink/50">{i + 1}</span>
                    <span className="pl-3 text-[0.9375rem] font-medium">
                      {l.nome}
                      <span className="ml-2 font-mono text-xs font-normal text-ink/45">{l.hora}</span>
                    </span>
                    <svg viewBox="0 0 116 44" className="h-10 w-28" aria-hidden="true">
                      <path d={l.assinatura} fill="none" stroke="#1d2a5c" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </div>
                ))}
                <div className="f-folha-linha">
                  <span className="text-center font-mono text-sm text-ink/30">6</span>
                  <span />
                  <span />
                </div>
              </div>
            </div>
            <figcaption className="mt-4 text-center text-sm text-cream/45">
              A mesma folha do balcão, agora sem rasura, com hora certa e sem ninguém assinando por outro.
            </figcaption>
          </figure>
        </section>

        <section className="border-t border-cream/10 py-20" aria-labelledby="como">
          <h2 id="como" className="f-titulo text-4xl sm:text-5xl">
            Como funciona
          </h2>
          <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {PASSOS.map((p, i) => (
              <li key={p.titulo} className="flex flex-col gap-3">
                <span className="f-numero text-5xl text-brand-2">{i + 1}</span>
                <h3 className="text-lg font-semibold">{p.titulo}</h3>
                <p className="text-[0.9375rem] leading-relaxed text-cream/60">{p.texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-12 border-t border-cream/10 py-20 lg:grid-cols-3" aria-label="Para cada um">
          <div>
            <h2 className="text-xl font-semibold">Para o RH</h2>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-cream/60">
              Quem almoçou hoje, o custo do mês e o extrato dia a dia, igualzinho ao que o restaurante cobra. Dá
              para conferir linha por linha antes de pagar.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-semibold">Para quem almoça</h2>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-cream/60">
              O prato do dia de manhã, um toque em &quot;Vou almoçar hoje&quot; e o calendário com cada almoço. Sem
              instalar nada: é só abrir a página no celular.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-semibold">Para o balcão</h2>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-cream/60">
              Tela verde ou vermelha, legível de longe, com o motivo escrito. Se a internet cair, o tablet anota e
              confere quando ela voltar.
            </p>
          </div>
        </section>

        <OndeAlmocar />
      </main>

      <footer className="mx-auto flex max-w-6xl flex-col gap-2 border-t border-cream/10 py-10 text-sm text-cream/45 sm:flex-row sm:justify-between">
        <p>
          Seu Paulo Buteco · {BAR.endereco}, {BAR.bairro} ·{' '}
          <Link href="/" className="text-cream/70 underline underline-offset-4 hover:text-cream">
            Site do Seu Paulo
          </Link>
        </p>
        <p>
          Dúvidas sobre o convênio?{' '}
          <a href={BAR.whatsapp} className="text-cream/70 underline underline-offset-4 hover:text-cream">
            Chama no WhatsApp
          </a>
        </p>
      </footer>
    </div>
  );
}
