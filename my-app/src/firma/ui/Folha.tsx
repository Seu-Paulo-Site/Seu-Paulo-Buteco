import type { ReactNode } from 'react';

export type LinhaFolha = {
  id: string;
  nome: string;
  hora: string;
  assinaturaId: string | null;
  detalhe?: ReactNode;
  cancelada?: boolean;
};

/**
 * A folha do balcão, agora gerada pelo sistema: creme, pautada, margem vermelha,
 * uma linha por almoço com a assinatura feita na tela. Sobram linhas em branco
 * no fim, como na folha de papel.
 */
export default function Folha({
  titulo,
  subtitulo,
  linhas,
  vazia = 'Ninguém assinou ainda.',
  minimoLinhas = 6,
  acao,
}: {
  titulo: string;
  subtitulo?: ReactNode;
  linhas: LinhaFolha[];
  vazia?: string;
  minimoLinhas?: number;
  acao?: ReactNode;
}) {
  const sobra = Math.max(0, minimoLinhas - linhas.length);
  return (
    <div className="f-folha">
      <div className="relative flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink/80 px-5 pt-5 pb-3">
        <div>
          <p className="font-display text-[1.375rem] leading-tight tracking-wide uppercase">{titulo}</p>
          {subtitulo && <p className="mt-1 font-mono text-xs text-ink/60">{subtitulo}</p>}
        </div>
        {acao}
      </div>
      <ol className="f-folha-pauta">
        {linhas.map((l, i) => (
          <li key={l.id} className="f-folha-linha">
            <span className="text-center font-mono text-sm text-ink/50">{i + 1}</span>
            <span className={`min-w-0 truncate pl-3 text-[0.9375rem] font-medium ${l.cancelada ? 'text-ink/40 line-through' : ''}`}>
              {l.nome}
              <span className="ml-2 font-mono text-xs font-normal text-ink/45">{l.hora}</span>
              {l.detalhe && <span className="ml-2 text-xs font-normal text-ink/55">{l.detalhe}</span>}
            </span>
            {l.assinaturaId ? (
              // eslint-disable-next-line @next/next/no-img-element -- imagem privada, servida por rota com sessão
              <img src={`/firma/api/arquivos/${l.assinaturaId}`} alt={`Assinatura de ${l.nome}`} className="f-assinatura" />
            ) : (
              <span className="font-mono text-xs text-ink/40">sem assinatura</span>
            )}
          </li>
        ))}
        {linhas.length === 0 && (
          <li className="f-folha-linha">
            <span />
            <span className="pl-3 text-[0.9375rem] text-ink/50">{vazia}</span>
            <span />
          </li>
        )}
        {Array.from({ length: Math.max(0, sobra - (linhas.length === 0 ? 1 : 0)) }, (_, i) => (
          <li key={`v${i}`} className="f-folha-linha" aria-hidden="true">
            <span className="text-center font-mono text-sm text-ink/25">{linhas.length + i + 1 + (linhas.length === 0 ? 1 : 0)}</span>
            <span />
            <span />
          </li>
        ))}
      </ol>
    </div>
  );
}
