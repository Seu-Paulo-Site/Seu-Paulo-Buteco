'use client';

import { X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';

/**
 * Bottom sheet no celular, janela centralizada no desktop. Usa <dialog> nativo:
 * foco preso, Esc fecha e o leitor de tela entende sozinho.
 */
export default function Dialogo({
  gatilho,
  titulo,
  children,
  classeGatilho = 'f-btn f-btn-fantasma',
}: {
  gatilho: ReactNode;
  titulo: string;
  children: ReactNode;
  classeGatilho?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={classeGatilho} onClick={() => ref.current?.showModal()}>
        {gatilho}
      </button>
      <dialog
        ref={ref}
        className="f-dialogo sm:max-w-lg"
        aria-label={titulo}
        onClick={(e) => e.target === ref.current && ref.current.close()}
      >
        <div className="f-sheet f-vidro max-h-[88dvh] overflow-y-auto p-6 sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <h2 className="text-xl font-semibold">{titulo}</h2>
            <button
              type="button"
              className="-m-2 rounded-full p-2 text-cream/60 hover:text-cream"
              onClick={() => ref.current?.close()}
              aria-label="Fechar"
            >
              <X size={20} />
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
