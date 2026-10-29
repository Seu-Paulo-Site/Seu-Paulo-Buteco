import 'server-only';
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Todas as chaves saem de um segredo só (FIRMA_SECRET), uma por finalidade.
 * Assim vazar a chave do QR não ajuda a abrir CPF, e vice-versa.
 */
function chave(finalidade: string): Buffer {
  const segredo = process.env.FIRMA_SECRET;
  if (!segredo || segredo.length < 32) throw new Error('FIRMA_SECRET ausente ou curto demais');
  return Buffer.from(hkdfSync('sha256', segredo, 'seu-paulo-empresas', finalidade, 32));
}

const cache = new Map<string, Buffer>();
const k = (f: string) => cache.get(f) ?? (cache.set(f, chave(f)), cache.get(f)!);

export function hmac(finalidade: string, valor: string, bytes = 32): string {
  return createHmac('sha256', k(finalidade)).update(valor).digest().subarray(0, bytes).toString('base64url');
}

export function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const sha256 = (valor: string) => createHash('sha256').update(valor).digest('base64url');

export const tokenAleatorio = (bytes = 32) => randomBytes(bytes).toString('base64url');

/** AES-256-GCM. Formato: iv.tag.cifra, tudo em base64url. */
export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', k('cpf-cifra'), iv);
  const dados = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), dados].map((b) => b.toString('base64url')).join('.');
}

export function decifrar(valor: string): string {
  const [iv, tag, dados] = valor.split('.').map((p) => Buffer.from(p, 'base64url'));
  const d = createDecipheriv('aes-256-gcm', k('cpf-cifra'), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(dados), d.final()]).toString('utf8');
}

export const hashCpf = (cpf: string) => hmac('cpf-busca', cpf);
