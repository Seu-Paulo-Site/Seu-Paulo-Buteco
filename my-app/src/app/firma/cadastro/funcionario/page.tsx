import type { Metadata } from 'next';
import Link from 'next/link';
import { cadastrarFuncionario } from '@/firma/acoes/publico';
import Campo from '@/firma/ui/Campo';
import FotoCampo from '@/firma/ui/FotoCampo';
import { Enviar, Formulario } from '@/firma/ui/Formulario';
import Publica from '@/firma/ui/Publica';
import Termo from '@/firma/ui/Termo';

export const metadata: Metadata = { title: 'Cadastro do funcionário' };

export default async function CadastroFuncionario({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  const { codigo } = await searchParams;
  return (
    <Publica
      titulo="Seu crachá do almoço"
      descricao="Cadastre-se com o código que o RH te passou. Depois que a empresa aprovar, é só mostrar o QR no balcão."
    >
      <Formulario acao={cadastrarFuncionario} className="flex flex-col gap-5">
        <Campo
          rotulo="Código da empresa"
          name="codigo"
          defaultValue={codigo}
          autoCapitalize="characters"
          autoComplete="off"
          required
          placeholder="Ex.: K7Q2MX"
        />
        <Campo rotulo="Nome completo" name="nome" autoComplete="name" required />
        <Campo rotulo="CPF" name="cpf" inputMode="numeric" autoComplete="off" required placeholder="000.000.000-00" />
        <Campo rotulo="Celular" name="telefone" type="tel" autoComplete="tel" required placeholder="(31) 90000-0000" />
        <Campo rotulo="E-mail (opcional)" name="email" type="email" autoComplete="email" />
        <FotoCampo />
        <Campo
          rotulo="Crie uma senha"
          name="senha"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          ajuda="Pelo menos 8 caracteres, misturando letras com números ou símbolos. Você entra com o CPF e essa senha."
        />
        <Termo />
        <Enviar className="f-btn f-btn-primario f-btn-grande mt-2 w-full">Criar meu cadastro</Enviar>
      </Formulario>
      <p className="mt-8 text-[0.9375rem] text-cream/60">
        Já tem cadastro?{' '}
        <Link href="/firma/entrar" className="font-medium text-cream underline underline-offset-4">
          Entrar
        </Link>
      </p>
    </Publica>
  );
}
