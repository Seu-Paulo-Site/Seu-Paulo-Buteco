'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

/** Texto com botão de copiar. A confirmação aparece no próprio botão, sem toast. */
export default function Copiar({ texto, rotulo = 'Copiar', exibir }: { texto: string; rotulo?: string; exibir?: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-[14px] border border-cream/12 bg-ink/60 p-1.5 pl-4">
      <code className="min-w-0 flex-1 truncate font-mono text-[0.8125rem] text-cream/80">{exibir ?? texto}</code>
      <button
        type="button"
        className="f-btn f-btn-creme f-btn-pequeno"
        onClick={async () => {
          await navigator.clipboard.writeText(texto);
          setCopiado(true);
          setTimeout(() => setCopiado(false), 1800);
        }}
      >
        {copiado ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        {copiado ? 'Copiado' : rotulo}
      </button>
    </div>
  );
}
