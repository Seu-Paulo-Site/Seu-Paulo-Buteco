import type { InputHTMLAttributes, ReactNode } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & { rotulo: string; ajuda?: ReactNode; name: string };

export default function Campo({ rotulo, ajuda, id, name, ...resto }: Props) {
  const campoId = id ?? `campo-${name}`;
  return (
    <div>
      <label htmlFor={campoId} className="f-label">
        {rotulo}
      </label>
      <input id={campoId} name={name} className="f-input" {...resto} />
      {ajuda && <p className="f-ajuda">{ajuda}</p>}
    </div>
  );
}
