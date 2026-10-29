'use client';

import { Camera } from 'lucide-react';
import { useRef, useState } from 'react';

/**
 * Escolhe a foto e já reduz no próprio celular (400px, WebP/JPEG) antes de enviar:
 * sobe rápido no 4G e o servidor só guarda o tamanho que o balcão precisa.
 */
export default function FotoCampo({ name = 'foto' }: { name?: string }) {
  const [previa, setPrevia] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  async function escolher(arquivo: File | undefined) {
    setErro(null);
    if (!arquivo) return;
    try {
      const bitmap = await createImageBitmap(arquivo);
      const lado = Math.min(bitmap.width, bitmap.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 400;
      // corte quadrado no centro: no balcão o rosto aparece num círculo
      canvas
        .getContext('2d')!
        .drawImage(bitmap, (bitmap.width - lado) / 2, (bitmap.height - lado) / 2, lado, lado, 0, 0, 400, 400);
      let url = canvas.toDataURL('image/webp', 0.8);
      if (!url.startsWith('data:image/webp')) url = canvas.toDataURL('image/jpeg', 0.82);
      setPrevia(url);
    } catch {
      setErro('Não deu para abrir essa imagem. Tenta outra foto.');
    }
  }

  return (
    <div>
      <span className="f-label">Foto (recomendada)</span>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => entrada.current?.click()}
          className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-dashed border-cream/25 bg-ink-2 transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
          aria-label={previa ? 'Trocar foto' : 'Escolher foto'}
        >
          {previa ? (
            // eslint-disable-next-line @next/next/no-img-element -- prévia local
            <img src={previa} alt="" className="h-full w-full object-cover" />
          ) : (
            <Camera size={22} className="text-cream/50" aria-hidden="true" />
          )}
        </button>
        <p className="text-[0.8125rem] leading-relaxed text-cream/50">
          Rosto de frente, sem óculos escuros. O atendente confere com ela quando você esquecer o celular.
        </p>
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        capture="user"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => escolher(e.target.files?.[0])}
      />
      <input type="hidden" name={name} value={previa ?? ''} />
      {erro && <p className="f-erro mt-3">{erro}</p>}
    </div>
  );
}
