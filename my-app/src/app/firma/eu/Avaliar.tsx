'use client';

import { Star } from 'lucide-react';
import { useActionState, useState } from 'react';
import { avaliar } from '@/firma/acoes/funcionario';
import { Enviar, useEnvioSemLimpar } from '@/firma/ui/Formulario';

/** Avaliação rápida: estrelas e, se quiser, um comentário. */
export default function Avaliar({ refeicaoId, prato, quando }: { refeicaoId: string; prato: string | null; quando: string }) {
  const [nota, setNota] = useState(0);
  const [estado, acao] = useActionState(avaliar, null);
  const enviar = useEnvioSemLimpar(acao);
  if (estado?.ok) {
    return <p className="f-aviso-ok">{estado.ok}</p>;
  }
  return (
    <section aria-labelledby="avaliar" className="f-card">
      <h2 id="avaliar" className="text-lg font-semibold">
        Como tava o almoço de {quando}?
      </h2>
      {prato && <p className="mt-1 text-sm text-cream/55">{prato}</p>}
      <form action={acao} onSubmit={enviar} className="mt-4 flex flex-col gap-4">
        <input type="hidden" name="refeicaoId" value={refeicaoId} />
        <input type="hidden" name="nota" value={nota} />
        <div className="flex gap-1" role="radiogroup" aria-label="Nota de 1 a 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={nota === n}
              aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`}
              onClick={() => setNota(n)}
              className="rounded-full p-1.5 transition-transform duration-200 hover:scale-110 active:scale-95"
            >
              <Star size={34} className={n <= nota ? 'fill-amber text-amber' : 'text-cream/30'} />
            </button>
          ))}
        </div>
        {nota > 0 && (
          <>
            <textarea name="comentario" maxLength={400} placeholder="Quer contar mais? (opcional)" aria-label="Comentário" className="f-input min-h-20" />
            <Enviar className="f-btn f-btn-creme">Enviar avaliação</Enviar>
          </>
        )}
        {estado?.erro && <p className="f-erro">{estado.erro}</p>}
      </form>
    </section>
  );
}
