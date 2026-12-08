import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { entrar } from '@/firma/acoes/publico';
import { INICIO, usuarioAtual } from '@/firma/lib/auth';
import Campo from '@/firma/ui/Campo';
import { Enviar, Formulario } from '@/firma/ui/Formulario';
import Publica from '@/firma/ui/Publica';

export const metadata: Metadata = { title: 'Entrar' };

export default async function Entrar() {
  const u = await usuarioAtual();
  if (u) redirect(INICIO[u.papel]);
  return (
    <Publica titulo="Bora almoçar?" descricao="Funcionário entra com o CPF. RH e equipe do Seu Paulo entram com o e-mail.">
      <Formulario acao={entrar} className="flex flex-col gap-5">
        <Campo rotulo="CPF ou e-mail" name="identificador" autoComplete="username" required autoFocus />
        <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required />
        <Enviar className="f-btn f-btn-primario f-btn-grande mt-2 w-full">Entrar</Enviar>
      </Formulario>
      <div className="mt-10 flex flex-col gap-3 border-t border-cream/10 pt-8 text-[0.9375rem] text-cream/60">
        <p>
          Primeira vez?{' '}
          <Link href="/firma/cadastro/funcionario" className="font-medium text-cream underline underline-offset-4">
            Cadastre-se com o código da empresa
          </Link>
        </p>
        <p>Foi o RH que te cadastrou? Crie a senha pelo link que ele mandou. Esqueceu a senha? Funcionário pede um link novo para o RH; o RH da empresa pede ao Seu Paulo.</p>
        <p>
          É do RH e a empresa ainda não é parceira?{' '}
          <Link href="/firma/cadastro/empresa" className="font-medium text-cream underline underline-offset-4">
            Cadastrar empresa
          </Link>
        </p>
      </div>
    </Publica>
  );
}
