'use client';

import QRCode from 'qrcode';
import { useCallback, useEffect, useRef, useState } from 'react';
import { OPCOES_QR } from './opcoes';

type Token = { token: string; inicio: number; fim: number };

/**
 * QR que muda a cada 30 s. O celular guarda um lote assinado pelo servidor para os
 * próximos minutos (sinal ruim no balcão não atrapalha) e corrige o próprio relógio
 * pela hora do servidor. Print não adianta: o código vence em menos de um minuto.
 */
export default function QrDinamico({ inicial }: { inicial: { servidor: number; lote: Token[]; svg: string } }) {
  const [lote, setLote] = useState<Token[]>(inicial.lote);
  const [desvio, setDesvio] = useState(0);
  // Começa na hora do servidor, igual no HTML e na hidratação; ao montar passa
  // para o relógio do celular, corrigido pela API logo em seguida.
  const [agora, setAgora] = useState(inicial.servidor);
  const [svg, setSvg] = useState(inicial.svg);
  const [erro, setErro] = useState<string | null>(null);
  const buscando = useRef(false);

  const buscar = useCallback(async () => {
    if (buscando.current) return;
    buscando.current = true;
    try {
      const r = await fetch('/firma/api/eu/qr', { cache: 'no-store' });
      if (r.status === 401) return void (window.location.href = '/firma/entrar');
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro ?? 'Erro ao gerar o QR.');
      const { servidor, lote } = (await r.json()) as { servidor: number; lote: Token[] };
      setDesvio(servidor - Date.now());
      setLote(lote);
      setErro(null);
    } catch (e) {
      setErro(e instanceof TypeError ? null : (e as Error).message);
    } finally {
      buscando.current = false;
    }
  }, []);

  useEffect(() => {
    // Acerta o relógio pela API mesmo com o lote inicial: se o navegador restaurar
    // esta página do cache (botão voltar), a hora que veio no HTML já está velha.
    buscar();
    setAgora(Date.now());
    const t = setInterval(() => setAgora(Date.now()), 250);
    // tela acesa enquanto o QR está aberto, para não apagar na fila do balcão
    let trava: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof trava> } }).wakeLock
      ?.request('screen')
      .then((w) => (trava = w))
      .catch(() => {});
    const voltou = () => document.visibilityState === 'visible' && buscar();
    document.addEventListener('visibilitychange', voltou);
    return () => {
      clearInterval(t);
      trava?.release().catch(() => {});
      document.removeEventListener('visibilitychange', voltou);
    };
  }, [buscar]);

  const relogio = agora + desvio;
  const atual = lote.find((t) => relogio >= t.inicio && relogio < t.fim);
  const restantesNoLote = lote.filter((t) => t.fim > relogio).length;

  // renova o lote com folga, antes de acabar
  useEffect(() => {
    if (lote.length && restantesNoLote < 6) buscar();
  }, [lote.length, restantesNoLote, buscar]);

  useEffect(() => {
    if (!atual) return;
    QRCode.toString(atual.token, OPCOES_QR).then(setSvg);
  }, [atual?.token]); // eslint-disable-line react-hooks/exhaustive-deps

  const segundos = atual ? Math.max(0, Math.ceil((atual.fim - relogio) / 1000)) : 0;

  if (erro) return <p className="f-erro text-left">{erro}</p>;
  if (!atual) {
    return (
      <div className="flex aspect-square w-full max-w-[340px] items-center justify-center rounded-[28px] bg-cream/5">
        <p className="text-cream/55">{lote.length ? 'Sem internet há um tempo. Conecte para renovar o QR.' : 'Gerando seu QR…'}</p>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <div className="relative w-full max-w-[340px] rounded-[28px] bg-cream p-5 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.7)]">
        <div
          role="img"
          aria-label="QR code para o balcão"
          data-token={process.env.NODE_ENV === 'production' ? undefined : atual.token}
          className="aspect-square w-full [&_svg]:h-full [&_svg]:w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <div className="absolute inset-x-5 bottom-2 h-1 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
          {/* scaleX em vez de width: a barra anda sem recalcular o layout a cada passo. */}
          <div
            className="h-full origin-left rounded-full bg-brand transition-transform duration-300 ease-linear"
            style={{ transform: `scaleX(${segundos / 30})` }}
          />
        </div>
      </div>
      <p className="text-sm text-cream/55" aria-live="off">
        Muda em {segundos}s. Mostre na câmera do balcão.
      </p>
      <p className="max-w-xs text-[0.8125rem] leading-relaxed text-cream/40">Dica: aumente o brilho da tela. Print não funciona, o código vence rapidinho.</p>
    </div>
  );
}
