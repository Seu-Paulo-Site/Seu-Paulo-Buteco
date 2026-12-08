import type { Metadata } from 'next';
import Link from 'next/link';
import { ativarConta } from '@/firma/acoes/publico';
import { lerLink } from '@/firma/lib/links';
import Campo from '@/firma/ui/Campo';
import { Enviar, Formulario } from '@/firma/ui/Formulario';
import Publica from '@/firma/ui/Publica';
import Termo from '@/firma/ui/Termo';

export const metadata: Metadata = { title: 'Criar senha' };

export default async function Ativar({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = '' } = await searchParams;
  const link = token ? await lerLink(token) : null;
  if (!link) {
    return (
      <Publica titulo="Link vencido" descricao="Esse link já foi usado ou passou do prazo. Peça um novo para quem te mandou (o RH da sua empresa ou o Seu Paulo).">
        <Link href="/firma/entrar" className="f-btn f-btn-fantasma">
          Ir para o login
        </Link>
      </Publica>
    );
  }
  const ativacao = link.tipo === 'ativacao';
  return (
    <Publica
      titulo={ativacao ? 'Falta só a senha' : 'Senha nova'}
      descricao={
        ativacao
          ? 'Seu RH já fez o cadastro. Crie uma senha e pronto: você entra com o CPF e ela.'
          : 'Escolha uma senha nova para entrar.'
      }
    >
      <Formulario acao={ativarConta} className="flex flex-col gap-5">
        <input type="hidden" name="token" value={token} />
        <Campo
          rotulo="Senha"
          name="senha"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          ajuda="Pelo menos 8 caracteres, misturando letras com números ou símbolos."
        />
        <Campo rotulo="Repita a senha" name="confirmacao" type="password" autoComplete="new-password" required />
        {ativacao && <Termo />}
        <Enviar className="f-btn f-btn-primario f-btn-grande mt-2 w-full">Salvar e entrar</Enviar>
      </Formulario>
    </Publica>
  );
}
