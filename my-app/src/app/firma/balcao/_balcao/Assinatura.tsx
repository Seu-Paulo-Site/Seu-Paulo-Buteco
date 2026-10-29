'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

export type AssinaturaRef = { png: () => string | null; limpar: () => void };

/** Área para assinar com o dedo. O traço é creme na tela e é salvo em azul de caneta. */
const Assinatura = forwardRef<AssinaturaRef, { aoMudar?: (temTraco: boolean) => void }>(function Assinatura({ aoMudar }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pontos = useRef(0);
  const [vazia, setVazia] = useState(true);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    const escala = window.devicePixelRatio || 1;
    const ajustar = () => {
      const r = c.getBoundingClientRect();
      c.width = r.width * escala;
      c.height = r.height * escala;
      ctx.scale(escala, escala);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#f7f2e8';
      ctx.lineWidth = 3;
    };
    ajustar();

    let desenhando = false;
    let ultimo = { x: 0, y: 0 };
    const pos = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const inicio = (e: PointerEvent) => {
      desenhando = true;
      c.setPointerCapture(e.pointerId);
      ultimo = pos(e);
    };
    const mover = (e: PointerEvent) => {
      if (!desenhando) return;
      const p = pos(e);
      ctx.beginPath();
      ctx.moveTo(ultimo.x, ultimo.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ultimo = p;
      pontos.current++;
      if (pontos.current === 8) {
        setVazia(false);
        aoMudar?.(true);
      }
    };
    const fim = () => (desenhando = false);
    c.addEventListener('pointerdown', inicio);
    c.addEventListener('pointermove', mover);
    c.addEventListener('pointerup', fim);
    c.addEventListener('pointercancel', fim);
    return () => {
      c.removeEventListener('pointerdown', inicio);
      c.removeEventListener('pointermove', mover);
      c.removeEventListener('pointerup', fim);
      c.removeEventListener('pointercancel', fim);
    };
  }, [aoMudar]);

  useImperativeHandle(ref, () => ({
    png: () => {
      if (pontos.current < 8) return null;
      // Reduz para no máximo 480px de largura: suficiente para conferir e leve para a fila offline.
      const c = canvas.current!;
      const largura = Math.min(480, c.width);
      const out = document.createElement('canvas');
      out.width = largura;
      out.height = Math.round((c.height / c.width) * largura);
      const ctx = out.getContext('2d')!;
      ctx.drawImage(c, 0, 0, out.width, out.height);
      // Na tela o traço é creme (aparece no verde); salvo, vira azul de caneta, que
      // aparece na folha creme do painel e no PDF impresso.
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#1d2a5c';
      ctx.fillRect(0, 0, out.width, out.height);
      return out.toDataURL('image/png');
    },
    limpar: () => {
      const c = canvas.current!;
      c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
      pontos.current = 0;
      setVazia(true);
      aoMudar?.(false);
    },
  }));

  return (
    <div className="relative">
      <canvas
        ref={canvas}
        aria-label="Área de assinatura"
        className="h-44 w-full touch-none rounded-[14px] border border-cream/25 bg-ink/40"
        style={{ touchAction: 'none' }}
      />
      {vazia && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-lg text-cream/35">Assine aqui com o dedo</span>
      )}
      <span className="pointer-events-none absolute right-6 bottom-10 left-6 border-b border-dashed border-cream/20" />
    </div>
  );
});

export default Assinatura;
