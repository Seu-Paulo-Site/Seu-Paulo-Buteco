'use client';

import { useActionState } from 'react';
import { criarAtendente, criarTablet } from '@/firma/acoes/admin';
import Campo from '@/firma/ui/Campo';
import { Enviar, Formulario } from '@/firma/ui/Formulario';

export function CodigoTablet({ id }: { id?: string }) {
  const [estado, acao] = useActionState(criarTablet, null);
  if (estado?.codigo) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-[0.9375rem] text-cream/75">{estado.ok}</p>
        <p className="f-numero rounded-[14px] bg-ink/60 py-6 text-center text-6xl tracking-[0.25em] text-amber">{estado.codigo}</p>
      </div>
    );
  }
  return (
    <form action={acao} className="flex flex-col gap-4">
      {id ? <input type="hidden" name="id" value={id} /> : <Campo rotulo="Nome do tablet" name="nome" placeholder="Ex.: Balcão da entrada" required />}
      <p className="text-sm text-cream/55">Gera um código de 6 números que vale por 15 minutos. Pareando de novo, o aparelho antigo perde o acesso.</p>
      <Enviar>Gerar código</Enviar>
      {estado?.erro && <p className="f-erro">{estado.erro}</p>}
    </form>
  );
}

export function NovoAtendente() {
  return (
    <Formulario acao={criarAtendente} className="flex flex-col gap-4">
      <Campo rotulo="Nome" name="nome" required />
      <Campo rotulo="E-mail" name="email" type="email" required />
      <Campo rotulo="Senha inicial" name="senha" type="password" autoComplete="new-password" minLength={8} required ajuda="Combine com a pessoa e peça para não anotar no balcão." />
      <div>
        <label className="f-label" htmlFor="papel">Acesso</label>
        <select id="papel" name="papel" className="f-input" defaultValue="atendente">
          <option value="atendente">Atendente do balcão</option>
          <option value="admin">Restaurante (acesso total)</option>
        </select>
      </div>
      <Enviar>Criar acesso</Enviar>
    </Formulario>
  );
}
