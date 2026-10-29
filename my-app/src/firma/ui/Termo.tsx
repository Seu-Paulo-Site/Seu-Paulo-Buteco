import { TERMO, VERSAO_TERMO } from '../lib/lgpd';

/** Termo de uso dos dados (LGPD), curto e legível, com aceite obrigatório. */
export default function Termo() {
  return (
    <div className="rounded-[14px] border border-cream/10 bg-ink-2/60 p-5">
      <details>
        <summary className="cursor-pointer text-[0.9375rem] font-medium text-cream">
          Como a gente cuida dos seus dados
        </summary>
        <dl className="mt-4 flex flex-col gap-4 text-sm leading-relaxed">
          {TERMO.map((t) => (
            <div key={t.titulo}>
              <dt className="font-medium text-cream/90">{t.titulo}</dt>
              <dd className="mt-1 text-cream/60">{t.texto}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-cream/40">Versão {VERSAO_TERMO}</p>
      </details>
      <label className="mt-4 flex cursor-pointer items-start gap-3 text-[0.9375rem]">
        <input type="checkbox" name="lgpd" required className="mt-1 h-5 w-5 shrink-0 accent-[#a42129]" />
        <span className="text-cream/80">Li e aceito o uso dos meus dados para o controle do almoço.</span>
      </label>
    </div>
  );
}
