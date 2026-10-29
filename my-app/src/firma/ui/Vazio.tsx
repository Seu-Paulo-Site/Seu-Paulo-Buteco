import type { ReactNode } from 'react';

export default function Vazio({ titulo, children, acao }: { titulo: string; children?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-[14px] border border-dashed border-cream/15 px-6 py-10">
      <p className="text-lg font-semibold text-cream">{titulo}</p>
      {children && <p className="max-w-md text-sm leading-relaxed text-cream/55">{children}</p>}
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  );
}
