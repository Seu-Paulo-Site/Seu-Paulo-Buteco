import { DIAS_CURTOS } from '../lib/tempo';

/** Seletor de dias da semana como chips. A semana do bar começa na terça (segunda é fechado). */
const ORDEM = [2, 3, 4, 5, 6, 0, 1];

export default function Dias({ name, mascara, desabilitarSegunda = true }: { name: string; mascara: number; desabilitarSegunda?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2" role="group">
      {ORDEM.map((d) => (
        <label key={d} className="f-dia" title={d === 1 && desabilitarSegunda ? 'Segunda a casa não abre' : undefined}>
          <input type="checkbox" name={name} value={d} defaultChecked={(mascara & (1 << d)) !== 0} disabled={d === 1 && desabilitarSegunda} />
          <span>{DIAS_CURTOS[d]}</span>
        </label>
      ))}
    </div>
  );
}

export function mascaraDeDias(valores: FormDataEntryValue[]): number {
  return valores.map(Number).filter((d) => d >= 0 && d <= 6).reduce((m, d) => m | (1 << d), 0);
}
