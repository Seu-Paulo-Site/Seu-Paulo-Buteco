import type { InputHTMLAttributes, ReactNode } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & { rotulo: string; ajuda?: ReactNode; name: string };

export default function Campo({ rotulo, ajuda, id, name, ...resto }: Props) {
  const campoId = id ?? `campo-${name}`;
  return (
    <div>
      <label htmlFor={campoId} className="f-label">
        {rotulo}
      </label>
      {/* A dica fica ligada ao campo: o leitor de tela lê junto com o rótulo. */}
      <input id={campoId} name={name} className="f-input" aria-describedby={ajuda ? `${campoId}-ajuda` : undefined} {...resto} />
      {ajuda && (
        <p id={`${campoId}-ajuda`} className="f-ajuda">
          {ajuda}
        </p>
      )}
    </div>
  );
}
