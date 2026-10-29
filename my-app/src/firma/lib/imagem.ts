import 'server-only';

/**
 * Confere uma imagem enviada pelo navegador (data URL). O navegador já reduz a foto
 * antes de mandar; aqui só checamos tipo de verdade (pelos bytes) e tamanho.
 */
const ASSINATURAS: Record<string, (b: Buffer) => boolean> = {
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/webp': (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP',
};

export function lerImagem(dataUrl: string | null | undefined, maxBytes: number, tipos = Object.keys(ASSINATURAS)) {
  if (!dataUrl) return null;
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || !tipos.includes(m[1])) return null;
  const dados = Buffer.from(m[2], 'base64');
  if (dados.length === 0 || dados.length > maxBytes || !ASSINATURAS[m[1]](dados)) return null;
  return { mime: m[1], dados };
}
