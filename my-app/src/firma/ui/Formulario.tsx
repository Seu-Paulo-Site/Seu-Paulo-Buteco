'use client';

import { useActionState, useEffect, useRef, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

export type EstadoBase = { erro?: string; ok?: string; resetar?: boolean };
export type Estado = EstadoBase | null;
export type Acao = (anterior: Estado, dados: FormData) => Promise<Estado>;

/**
 * Formulário ligado a uma Server Action. Mostra o erro ou a confirmação no próprio
 * formulário (nada de toast para o que já aparece na tela).
 */
export function Formulario({ acao, children, className }: { acao: Acao; children: ReactNode; className?: string }) {
  const [estado, despachar] = useActionState(acao, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado?.resetar) ref.current?.reset();
  }, [estado]);
  return (
    <form ref={ref} action={despachar} className={className} noValidate>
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
