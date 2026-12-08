import { Clock } from 'lucide-react';
import { exigir } from '@/firma/lib/auth';
import { empresa, pendentesDeAprovacao } from '@/firma/servicos/consultas';
import Logo from '@/firma/ui/Logo';
import Painel from '@/firma/ui/Painel';

export default async function LayoutGestor({ children }: { children: React.ReactNode }) {
  const u = await exigir('gestor');
  const e = (await empresa(u.empresaId!))!;

  if (e.status !== 'ativa') {
    const mensagens = {
      em_analise: {
        titulo: 'Cadastro em análise',
        texto: `Recebemos o cadastro da ${e.nomeFantasia}. A equipe do Seu Paulo confere os dados e entra em contato pelo ${e.email} para combinar o valor da refeição. Assim que aprovar, esta página libera sozinha.`,
      },
      recusada: {
        titulo: 'Cadastro não aprovado',
        texto: 'O convênio não foi aprovado desta vez. Para entender o motivo, chama o Seu Paulo no WhatsApp (31) 7352-9146.',
      },
      desativada: {
        titulo: 'Convênio pausado',
        texto: 'O convênio da sua empresa está pausado. Fala com o Seu Paulo no WhatsApp (31) 7352-9146 para reativar.',
      },
    } as const;
    const m = mensagens[e.status];
    return (
      <div className="flex min-h-dvh flex-col px-4 py-8 sm:px-8">
        <header className="mx-auto flex w-full max-w-3xl items-center justify-between">
          <Logo />
          <form action="/firma/sair" method="post">
            <button className="f-btn f-btn-fantasma f-btn-pequeno">Sair</button>
          </form>
        </header>
        <main id="conteudo" className="mx-auto w-full max-w-3xl flex-1 py-20">
          <Clock size={32} className="text-amber" aria-hidden="true" />
          <h1 className="f-titulo mt-6 text-5xl">{m.titulo}</h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-cream/70">{m.texto}</p>
        </main>
      </div>
    );
  }

  const pendentes = await pendentesDeAprovacao(e.id);
  return (
    <Painel
      contexto={e.nomeFantasia}
      usuario={u.nome}
      itens={[
        { href: '/firma/gestor', nome: 'Painel', icone: 'painel' },
        { href: '/firma/gestor/funcionarios', nome: 'Funcionários', icone: 'pessoas', selo: pendentes },
        { href: '/firma/gestor/convidados', nome: 'Convidados', icone: 'convidados' },
        { href: '/firma/gestor/extrato', nome: 'Extrato do mês', icone: 'extrato' },
        { href: '/firma/gestor/empresa', nome: 'Empresa', icone: 'ajustes' },
        { href: '/firma/gestor/conta', nome: 'Minha conta', icone: 'conta' },
      ]}
    >
      {children}
    </Painel>
  );
}
