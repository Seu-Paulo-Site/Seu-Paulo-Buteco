import type { ReactNode } from 'react';

/**
 * Botão que dispara uma Server Action com campos fixos. Os campos vão em inputs
 * ocultos: o name/value do próprio botão não chega à action nesta versão do Next.
 */
export default function BotaoAcao({
  acao,
  campos,
  children,
  className = 'f-btn f-btn-fantasma f-btn-pequeno',
}: {
  acao: (dados: FormData) => Promise<void>;
  campos: Record<string, string>;
  children: ReactNode;
  className?: string;
}) {
  return (
    <form action={acao}>
      {Object.entries(campos).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button className={className}>{children}</button>
    </form>
  );
}
