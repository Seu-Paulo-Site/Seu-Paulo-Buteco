/**
 * Esqueleto mostrado na hora do clique, enquanto o servidor monta a página (loading.tsx).
 * A barra lateral do painel fica onde está; só o conteúdo troca. Sem isto, a tela
 * ficava parada até a resposta chegar e parecia que o clique não tinha pegado.
 */
export default function Carregando({ cards = 4, coluna = false }: { cards?: number; coluna?: boolean }) {
  const bloco = 'rounded-[14px] bg-cream/[0.06] motion-safe:animate-pulse';
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Carregando…</span>
      <div aria-hidden="true" className="flex flex-col gap-3">
        <div className={`${bloco} h-11 w-2/3 max-w-sm`} />
        <div className={`${bloco} h-4 w-full max-w-xl`} />
      </div>
      <div aria-hidden="true" className={coluna ? 'flex flex-col gap-3' : 'grid grid-cols-2 gap-3 lg:grid-cols-4'}>
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className={`${bloco} ${coluna ? 'h-28' : 'h-32'}`} />
        ))}
      </div>
      <div aria-hidden="true" className={`${bloco} h-64`} />
    </div>
  );
}
