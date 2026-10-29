import 'server-only';
import { randomBytes } from 'node:crypto';
import { hmac, iguais } from './cripto';
import { agora as relogio } from './tempo';

/**
 * QR do funcionário: SP1.<funcionário>.<janela>.<nonce>.<assinatura>
 *
 * - Cada janela tem 30 s; o token vale da janela até 15 s depois dela (folga para
 *   a câmera ler), então um print vence em menos de um minuto.
 * - Assinado com HMAC no servidor; o tablet só repassa, quem decide é o backend.
 * - O celular recebe um lote para os próximos minutos, assim um sinal ruim no
 *   balcão não deixa ninguém sem QR.
 * - Formato curto de propósito: QR menos denso é lido mais rápido pela câmera.
 */
export const JANELA_MS = 30_000;
const FOLGA_ANTES_MS = 5_000;
const FOLGA_DEPOIS_MS = 15_000;

const uuidParaB64 = (uuid: string) => Buffer.from(uuid.replace(/-/g, ''), 'hex').toString('base64url');
const b64ParaUuid = (b64: string) => {
  const h = Buffer.from(b64, 'base64url').toString('hex');
  return h.length === 32 ? `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}` : null;
};

const assinar = (corpo: string) => hmac('qr', corpo, 12);

export function gerarToken(funcionarioId: string, janela: number): string {
  const corpo = `SP1.${uuidParaB64(funcionarioId)}.${janela.toString(36)}.${randomBytes(6).toString('base64url')}`;
  return `${corpo}.${assinar(corpo)}`;
}

export function gerarLote(funcionarioId: string, agora = relogio().getTime(), quantidade = 20) {
  const primeira = Math.floor(agora / JANELA_MS);
  return Array.from({ length: quantidade }, (_, i) => {
    const janela = primeira + i;
    return { token: gerarToken(funcionarioId, janela), inicio: janela * JANELA_MS, fim: (janela + 1) * JANELA_MS };
  });
}

export type LeituraQr =
  | { ok: true; funcionarioId: string; jti: string }
  | { ok: false; motivo: 'qr_invalido' | 'qr_expirado' };

/** `quando` é o instante da leitura (no modo offline, a hora em que o tablet leu). */
export function lerToken(token: string, quando = relogio().getTime()): LeituraQr {
  const partes = token.trim().split('.');
  if (partes.length !== 5 || partes[0] !== 'SP1') return { ok: false, motivo: 'qr_invalido' };
  const corpo = partes.slice(0, 4).join('.');
  if (!iguais(assinar(corpo), partes[4])) return { ok: false, motivo: 'qr_invalido' };

  const funcionarioId = b64ParaUuid(partes[1]);
  const janela = parseInt(partes[2], 36);
  if (!funcionarioId || !Number.isFinite(janela)) return { ok: false, motivo: 'qr_invalido' };

  const inicio = janela * JANELA_MS;
  if (quando < inicio - FOLGA_ANTES_MS || quando > inicio + JANELA_MS + FOLGA_DEPOIS_MS) {
    return { ok: false, motivo: 'qr_expirado' };
  }
  return { ok: true, funcionarioId, jti: `${partes[1]}.${partes[2]}.${partes[3]}` };
}
