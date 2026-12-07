'use client';

import Link from 'next/link';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const Abertas = createContext(false);

export function ReservasLanding({ children }: { children: ReactNode }) {
  const [abertas, setAbertas] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let consultando = false;
    async function atualizar() {
      if (document.hidden || consultando) return;
      consultando = true;
      try {
        const resposta = await fetch('/reservar/status', { cache: 'no-store', signal: controller.signal });
        const ativas = resposta.ok && (await resposta.json()).ativas === true;
        if (!controller.signal.aborted) setAbertas(ativas);
      } catch {
        if (!controller.signal.aborted) setAbertas(false);
      } finally {
        consultando = false;
      }
    }
    void atualizar();
    const timer = window.setInterval(atualizar, 30_000);
    document.addEventListener('visibilitychange', atualizar);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, []);
  return <Abertas.Provider value={abertas}>{children}</Abertas.Provider>;
}

export function LinkReserva({ className }: { className?: string }) {
  return useContext(Abertas) ? <Link href="/reservar" prefetch={false} className={className}>Reservar mesa</Link> : null;
}
