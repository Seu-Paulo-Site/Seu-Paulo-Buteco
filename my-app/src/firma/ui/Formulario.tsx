'use client';

import { startTransition, useActionState, useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

export type EstadoBase = { erro?: string; ok?: string; resetar?: boolean };
export type Estado = EstadoBase | null;
export type Acao = (anterior: Estado, dados: FormData) => Promise<Estado>;

/**
 * Envia o formulário pela Server Action sem deixar o React 19 limpar os campos.
 *
 * Com `<form action={fn}>` o React reseta o formulário depois de toda action, até
 * quando o servidor devolve erro: a pessoa perdia tudo o que tinha digitado. Aqui o
 * envio passa pelo onSubmit (o React não reseta), e o `action` continua no form para
 * funcionar antes de o JavaScript carregar. O `useFormStatus` do botão segue valendo.
 */
export function useEnvioSemLimpar(despachar: (dados: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const dados = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => despachar(dados));
  };
}

/**
 * Formulário ligado a uma Server Action. Mostra o erro ou a confirmação no próprio
 * formulário (nada de toast para o que já aparece na tela). Só limpa os campos quando
 * a action pede (`resetar`), ou seja, depois de dar certo.
 */
export function Formulario({ acao, children, className }: { acao: Acao; children: ReactNode; className?: string }) {
  const [estado, despachar] = useActionState(acao, null);
  const enviar = useEnvioSemLimpar(despachar);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado?.resetar) ref.current?.reset();
  }, [estado]);
  return (
    <form ref={ref} action={despachar} onSubmit={enviar} className={className} noValidate>
      {children}
      <div aria-live="polite" className="empty:hidden mt-4">
        {estado?.erro && <p className="f-erro">{estado.erro}</p>}
        {estado?.ok && <p className="f-aviso-ok">{estado.ok}</p>}
      </div>
    </form>
  );
}

export function Enviar({ children, className = 'f-btn f-btn-primario', pendente = 'Um instante…' }: { children: ReactNode; className?: string; pendente?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-disabled={pending}>
      {pending ? pendente : children}
    </button>
  );
}
