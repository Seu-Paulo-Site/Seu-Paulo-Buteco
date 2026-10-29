import type { ReactNode } from 'react';

/** Um número que importa, com o que ele significa embaixo. */
export default function Numero({ valor, rotulo, detalhe, tom }: { valor: ReactNode; rotulo: string; detalhe?: ReactNode; tom?: 'ok' | 'alerta' }) {
  const cor = tom === 'ok' ? 'text-ok-2' : tom === 'alerta' ? 'text-amber' : 'text-cream';
  return (
    <div className="f-card flex flex-col gap-2">
      <span className="text-sm text-cream/55">{rotulo}</span>
      <span className={`f-numero text-4xl sm:text-5xl ${cor}`}>{valor}</span>
      {detalhe && <span className="text-[0.8125rem] text-cream/45">{detalhe}</span>}
    </div>
  );
}
