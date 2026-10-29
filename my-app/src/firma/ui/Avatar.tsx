import { iniciais } from '../lib/formatos';

/** Foto do funcionário (rota autenticada) ou iniciais quando não tem foto. */
export default function Avatar({ nome, fotoId, tamanho = 40 }: { nome: string; fotoId?: string | null; tamanho?: number }) {
  const estilo = { width: tamanho, height: tamanho, fontSize: tamanho * 0.38 };
  if (fotoId) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- imagem privada, servida por rota com sessão
      <img src={`/firma/api/arquivos/${fotoId}`} alt="" style={estilo} className="shrink-0 rounded-full object-cover ring-1 ring-cream/15" />
    );
  }
  return (
    <span style={estilo} aria-hidden="true" className="inline-flex shrink-0 items-center justify-center rounded-full bg-ink-4 font-semibold text-cream/80">
      {iniciais(nome)}
    </span>
  );
}
