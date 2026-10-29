'use client';

import { CameraOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/**
 * Câmera lendo QR. Usa o BarcodeDetector nativo quando o navegador tem (Chrome no
 * Android) e cai para o ZXing quando não tem. Pausa enquanto `ativo` for falso.
 */
export default function Leitor({ ativo, aoLer }: { ativo: boolean; aoLer: (texto: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const ultimo = useRef<{ texto: string; quando: number }>({ texto: '', quando: 0 });
  const ativoRef = useRef(ativo);
  ativoRef.current = ativo;
  const aoLerRef = useRef(aoLer);
  aoLerRef.current = aoLer;

  useEffect(() => {
    let parar = () => {};
    let cancelado = false;

    const entregar = (texto: string) => {
      const agora = Date.now();
      // o mesmo QR parado na frente da câmera não dispara de novo por 4 s
      if (!ativoRef.current || (texto === ultimo.current.texto && agora - ultimo.current.quando < 4000)) return;
      ultimo.current = { texto, quando: agora };
      aoLerRef.current(texto);
    };

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'user' }, width: { ideal: 1280 } },
          audio: false,
        });
        if (cancelado) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const pararStream = () => stream.getTracks().forEach((t) => t.stop());

        const Nativo = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
        if (Nativo) {
          const det = new Nativo({ formats: ['qr_code'] });
          let quadro = 0;
          const laco = async () => {
            if (cancelado) return;
            if (ativoRef.current && v.readyState >= 2) {
              const achados = await det.detect(v).catch(() => []);
              if (achados[0]) entregar(achados[0].rawValue);
            }
            quadro = window.setTimeout(laco, 180);
          };
          laco();
          parar = () => {
            clearTimeout(quadro);
            pararStream();
          };
        } else {
          const { BrowserQRCodeReader } = await import('@zxing/browser');
          const leitor = new BrowserQRCodeReader(undefined, { delayBetweenScanAttempts: 200 });
          const controle = await leitor.decodeFromVideoElement(v, (r) => r && entregar(r.getText()));
          parar = () => {
            controle.stop();
            pararStream();
          };
        }
      } catch {
        setErro('Não deu para abrir a câmera. Libere a câmera para este site ou use a busca por nome.');
      }
    })();

    return () => {
      cancelado = true;
      parar();
    };
  }, []);

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[14px] bg-ink-2">
      <video ref={video} muted playsInline className="h-full w-full -scale-x-100 object-cover" />
      {/* mira */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="aspect-square w-[52%] rounded-[24px] border-2 border-cream/70 shadow-[0_0_0_100vmax_rgb(18_16_16/0.45)]" />
      </div>
      {erro && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink-2 p-8 text-center">
          <CameraOff size={32} className="text-amber" aria-hidden="true" />
          <p className="max-w-sm text-cream/75">{erro}</p>
        </div>
      )}
    </div>
  );
}
