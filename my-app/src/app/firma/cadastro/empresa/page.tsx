import type { Metadata } from 'next';
import Link from 'next/link';
import { cadastrarEmpresa } from '@/firma/acoes/publico';
import Campo from '@/firma/ui/Campo';
import { Enviar, Formulario } from '@/firma/ui/Formulario';
import Publica from '@/firma/ui/Publica';

export const metadata: Metadata = { title: 'Cadastrar empresa' };

export default function CadastroEmpresa() {
  return (
    <Publica
      titulo="Traga sua firma pro Seu Paulo"
      descricao="Preencha os dados da empresa. A gente confere, combina o valor da refeição com você e libera o acesso, normalmente no mesmo dia."
      largura="max-w-2xl"
    >
      <Formulario acao={cadastrarEmpresa} className="flex flex-col gap-8">
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 text-lg font-semibold">A empresa</legend>
          <Campo rotulo="CNPJ" name="cnpj" inputMode="numeric" placeholder="00.000.000/0000-00" required />
          <Campo rotulo="Nome fantasia" name="nomeFantasia" required />
          <div className="sm:col-span-2">
            <Campo rotulo="Razão social" name="razaoSocial" required />
          </div>
        </fieldset>
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 text-lg font-semibold">Quem vai cuidar do almoço</legend>
          <div className="sm:col-span-2">
            <Campo rotulo="Nome do responsável" name="responsavel" autoComplete="name" required />
          </div>
          <Campo
            rotulo="E-mail"
            name="email"
            type="email"
            autoComplete="email"
            required
            ajuda="É o seu login e onde chega o fechamento do mês."
          />
          <Campo rotulo="Telefone" name="telefone" type="tel" autoComplete="tel" placeholder="(31) 90000-0000" required />
          <Campo
            rotulo="Crie uma senha"
            name="senha"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            ajuda="Pelo menos 8 caracteres, misturando letras com números ou símbolos."
          />
        </fieldset>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Enviar className="f-btn f-btn-primario f-btn-grande">Cadastrar empresa</Enviar>
          <Link href="/firma/entrar" className="text-sm text-cream/60 underline-offset-4 hover:underline">
            Já tenho cadastro
          </Link>
        </div>
      </Formulario>
    </Publica>
  );
}
