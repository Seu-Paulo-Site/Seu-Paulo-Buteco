import { DIAS_CURTOS, diaDaSemana, limitesDoMes } from '../lib/tempo';

/**
 * Calendário do mês. Cada dia mostra quantos almoços (ou um ponto, se `marcar`).
 * A intensidade do âmbar acompanha o número, para ver o ritmo do mês de relance.
 */
export default function Calendario({
  competencia,
  valores,
  hoje,
  rotulo,
  marcar = false,
}: {
  competencia: string;
  valores: Map<string, number>;
  hoje: string;
  rotulo: (n: number) => string;
  marcar?: boolean;
}) {
  const { inicio, fim } = limitesDoMes(competencia);
  const total = Number(fim.slice(8));
  const deslocamento = diaDaSemana(inicio);
  const maximo = Math.max(1, ...valores.values());
  const ordem = [0, 1, 2, 3, 4, 5, 6];

  return (
    <div>
      <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-xs text-cream/40" aria-hidden="true">
        {ordem.map((d) => (
          <span key={d}>{DIAS_CURTOS[d]}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: deslocamento }, (_, i) => (
          <li key={`x${i}`} aria-hidden="true" />
        ))}
        {Array.from({ length: total }, (_, i) => {
          const dia = `${competencia}-${String(i + 1).padStart(2, '0')}`;
          const n = valores.get(dia) ?? 0;
          const futuro = dia > hoje;
          const intensidade = n ? 0.18 + (n / maximo) * 0.62 : 0;
          return (
            <li
              key={dia}
              title={n ? rotulo(n) : undefined}
              aria-label={`Dia ${i + 1}${n ? `: ${rotulo(n)}` : ''}`}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-[10px] text-sm ${
                dia === hoje ? 'ring-1 ring-cream/70' : ''
              } ${futuro ? 'text-cream/25' : n ? 'text-cream' : 'text-cream/45'}`}
              style={n && !marcar ? { backgroundColor: `rgb(217 164 65 / ${intensidade})` } : n ? { backgroundColor: 'rgb(63 122 74 / 0.45)' } : { backgroundColor: 'rgb(247 242 232 / 0.03)' }}
            >
              <span className={n && !marcar ? 'text-[0.6875rem] opacity-70' : ''}>{i + 1}</span>
              {n > 0 && !marcar && <span className="f-numero text-base leading-none">{n}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
